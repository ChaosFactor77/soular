'use strict';
const { createHash } = require('node:crypto');
const { chartFromRequest } = require('./chart.js');
const { toBasicPreview } = require('./_lib/preview.cjs');
const { BirthInputError } = require('./_lib/chart.cjs');
const { BirthplaceError } = require('./_lib/location.cjs');
const { checkProductionPreviewLimit } = require('./_lib/preview-rate-limit.cjs');

// Per-instance rate limiting for local and preview deployments.
// Public production requests instead use a shared atomic Redis limiter,
// which fails closed if configuration or connectivity is missing.
const windows = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
function rateKey(req) {
  const ip = (req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || 'unknown');
  const first = String(ip).split(',')[0].trim().slice(0,100);
  return createHash('sha256').update(first).digest('hex').slice(0,20);
}
function allowed(req) {
  const now = Date.now();
  if (windows.size > 2000) {
    for (const [key,value] of windows) {
      if (value.until <= now) windows.delete(key);
    }
    if (windows.size > 2000) windows.clear();
  }
  const key = rateKey(req);
  let entry = windows.get(key);
  if (!entry || entry.until <= now) {
    entry = {until:now + WINDOW_MS, count:0};
    windows.set(key,entry);
  }
  if (entry.count >= MAX_REQUESTS) return false;
  entry.count++;
  return true;
}
async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed.'});
  if (process.env.VERCEL_ENV === 'production' &&
      process.env.PREVIEW_PUBLIC_ENABLED !== 'true') {
    return res.status(503).json({error:'Free chart preview is not enabled yet.'});
  }
  const length = Number(req.headers?.['content-length'] || 0);
  if (length > 1600) return res.status(413).json({error:'Request is too large.'});
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) ||
      JSON.stringify(req.body).length > 1600) {
    return res.status(422).json({error:'Enter your birth date, exact time and birthplace.'});
  }
  // Production always uses shared Redis when public access is enabled.
  // Preview can opt in for integration testing without touching production.
  const useSharedLimiter =
    process.env.VERCEL_ENV === 'production' ||
    (process.env.VERCEL_ENV === 'preview' &&
      process.env.PREVIEW_REDIS_TEST_ENABLED === 'true');
  if (useSharedLimiter) {
    const limit = await checkProductionPreviewLimit(req);
    if (!limit.allowed) {
      if (limit.unavailable) {
        return res.status(503).json({error:'Free chart preview is temporarily unavailable.'});
      }
      res.setHeader('Retry-After', String(limit.retryAfter || 60));
      return res.status(429).json({error:'Too many previews. Please try again later.'});
    }
  } else if (!allowed(req)) {
    return res.status(429).json({error:'Too many previews. Please try again later.'});
  }
  try {
    // No Supabase write, no account creation, no AI provider call.
    const chart = chartFromRequest(req.body);
    return res.status(200).json({preview:toBasicPreview(chart)});
  } catch(err) {
    if (err instanceof BirthInputError || err instanceof BirthplaceError) {
      return res.status(422).json({error:err.message});
    }
    console.error('Free chart preview failed:',err.name);
    return res.status(500).json({error:'Your preview could not be calculated. Please try again.'});
  }
}
module.exports = handler;

'use strict';
const {createHmac} = require('node:crypto');
const {isIP} = require('node:net');

// Shared, atomic counters across all serverless instances. No client IPs or
// birth details are stored in Redis. The Redis token is never sent to browsers.
const PER_IP_REQUESTS = 5;
const PER_IP_WINDOW_MS = 10 * 60 * 1000;
const GLOBAL_REQUESTS = 600;
const GLOBAL_WINDOW_MS = 10 * 60 * 1000;

const ATOMIC_LIMIT_SCRIPT = `
local per = tonumber(redis.call('GET', KEYS[1]) or '0')
local total = tonumber(redis.call('GET', KEYS[2]) or '0')
local permax = tonumber(ARGV[1])
local totalmax = tonumber(ARGV[3])
if per >= permax or total >= totalmax then
  local ttl = 0
  if per >= permax then ttl = math.max(ttl, redis.call('PTTL', KEYS[1])) end
  if total >= totalmax then ttl = math.max(ttl, redis.call('PTTL', KEYS[2])) end
  return {0, math.max(1, math.ceil(ttl / 1000))}
end
per = redis.call('INCR', KEYS[1])
if per == 1 then redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[2])) end
total = redis.call('INCR', KEYS[2])
if total == 1 then redis.call('PEXPIRE', KEYS[2], tonumber(ARGV[4])) end
return {1, 0}
`;

function trustedClientIp(req) {
  // Vercel supplies/overwrites this header, unlike caller-controlled headers.
  // Never trust a request body or a custom "client IP" header for counting.
  const value = req.headers?.['x-vercel-forwarded-for'];
  if (typeof value !== 'string') return null;
  const first = value.split(',')[0].trim();
  return isIP(first) ? first : null;
}

async function checkProductionPreviewLimit(req) {
  // Upstash's Vercel Marketplace connection provides the KV_* names.
  // Prefer an explicitly configured UPSTASH_* pair; never mix credentials.
  const hasExplicitUpstash = Boolean(
    process.env.UPSTASH_REDIS_REST_URL || process.env.UPSTASH_REDIS_REST_TOKEN
  );
  const endpoint = hasExplicitUpstash
    ? process.env.UPSTASH_REDIS_REST_URL : process.env.KV_REST_API_URL;
  const token = hasExplicitUpstash
    ? process.env.UPSTASH_REDIS_REST_TOKEN : process.env.KV_REST_API_TOKEN;
  const ip = trustedClientIp(req);
  if (!endpoint || !token || !ip) return {allowed:false, unavailable:true};

  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.username || url.password ||
        url.search || url.hash) return {allowed:false, unavailable:true};

    const key = createHmac('sha256', token).update(ip).digest('hex');
    const body = JSON.stringify([
      'EVAL', ATOMIC_LIMIT_SCRIPT, '2',
      'soular:chart-preview:v1:ip:' + key,
      'soular:chart-preview:v1:all',
      String(PER_IP_REQUESTS), String(PER_IP_WINDOW_MS),
      String(GLOBAL_REQUESTS), String(GLOBAL_WINDOW_MS)
    ]);
    const response = await fetch(url.toString(), {
      method:'POST',
      headers:{
        Authorization:'Bearer ' + token,
        'Content-Type':'application/json'
      },
      body,
      signal:AbortSignal.timeout(2000)
    });
    if (!response.ok) throw new Error('Counter service unavailable');
    const payload = await response.json();
    if (payload?.error || !Array.isArray(payload?.result) ||
        payload.result.length !== 2 ||
        ![0,1].includes(Number(payload.result[0]))) {
      throw new Error('Invalid counter response');
    }
    if (Number(payload.result[0]) === 1) return {allowed:true};
    const seconds = Number(payload.result[1]);
    return {
      allowed:false,
      retryAfter:Number.isFinite(seconds) && seconds > 0 ?
        Math.min(Math.ceil(seconds), 600) : 60
    };
  } catch (_error) {
    // Fail closed. Never run the expensive calculation if Redis is down.
    // Do not log birth data, client IPs, credentials, or provider URLs.
    console.error('Preview distributed rate limiter unavailable');
    return {allowed:false, unavailable:true};
  }
}

module.exports = {
  checkProductionPreviewLimit,
  trustedClientIp
};

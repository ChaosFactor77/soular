const { authenticatedDatabase, AuthenticationError } = require('./_lib/auth.cjs');
const { BirthInputError } = require('./_lib/chart.cjs');
const { BirthplaceError } = require('./_lib/location.cjs');
const { chartFromRequest } = require('./chart.js');
const { parseChatMessages, makeCosmyraPrompt, ChatInputError } = require('./_lib/cosmyra-prompt.cjs');
const { memberCanUseDeepReading } = require('./_lib/entitlements.cjs');

async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed.'});
  try {
    const {db,user} = await authenticatedDatabase(req);
    if (!await memberCanUseDeepReading(db,user.id)) {
      return res.status(403).json({error:'Cosmyra in-depth readings require an active Cosmic or Oracle membership.'});
    }
    const messages = parseChatMessages(req.body);
    // Do not accept chart or prompt from browser. Recompute on trusted server.
    // A valid account may calculate its own chart; no other user's data is read.
    const chart = chartFromRequest(req.body.birth);
    const system = makeCosmyraPrompt(chart);
    const key = process.env.ANTHROPIC_KEY;
    if (!key) return res.status(503).json({error:'Cosmyra is not configured yet.'});
    const provider = await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'x-api-key':key,
        'anthropic-version':'2023-06-01'
      },
      body:JSON.stringify({
        model:process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
        max_tokens:650,
        system,
        messages
      })
    });
    if (!provider.ok) {
      console.error('Cosmyra provider returned HTTP',provider.status);
      return res.status(502).json({error:'Cosmyra is unavailable right now. Please try again.'});
    }
    const result=await provider.json();
    const reply=Array.isArray(result.content) &&
      result.content.find(p=>p.type==='text' && typeof p.text==='string')?.text;
    if (!reply) return res.status(502).json({error:'Cosmyra returned an empty answer.'});
    return res.status(200).json({content:[{type:'text',text:reply}]});
  } catch(err) {
    if (err instanceof AuthenticationError) {
      return res.status(401).json({error:'Your session has expired. Please sign in again.'});
    }
    if (err instanceof ChatInputError || err instanceof BirthInputError || err instanceof BirthplaceError) {
      return res.status(422).json({error:err.message});
    }
    console.error('Cosmyra request failed:',err.name);
    return res.status(500).json({error:'The stars are quiet for a moment. Please try again.'});
  }
}
module.exports=handler;

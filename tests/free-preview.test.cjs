'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {chartFromRequest}=require('../api/chart.js');
const {toBasicPreview}=require('../api/_lib/preview.cjs');
const {isDeepTier}=require('../api/_lib/entitlements.cjs');
const publicEndpoint=require('../api/chart-preview.js');
const fixture={
  birth_date:'1990-05-15',birth_time:'10:30',
  birth_city:'Chicago',birth_state:'Illinois',birth_country:'United States'
};
function response(){
 const state={status:200,payload:null,headers:{}};
 const res={
   setHeader(k,v){state.headers[k]=v;return res;},
   status(v){state.status=v;return res;},
   json(v){state.payload=v;return res;}
 };
 return {res,state};
}
test('basic preview contains only Sun/Moon/Rising and HD type/authority',()=>{
 const preview=toBasicPreview(chartFromRequest(fixture));
 assert.deepEqual(Object.keys(preview.astrology).sort(),['moonSign','risingSign','sunSign']);
 assert.deepEqual(Object.keys(preview.humanDesign).sort(),['authority','type']);
 assert.equal(preview.astrology.sunSign,'Taurus');
 const s=JSON.stringify(preview);
 for(const forbidden of ['birth_date','birth_city','longitude','channels','gate','personality','definedChannels','1990-05-15','Chicago']){
   assert.equal(s.toLowerCase().includes(forbidden.toLowerCase()),false,forbidden);
 }
});
test('free tier cannot unlock in-depth readings',()=>{
 for(const t of ['free','stargazer','trial','',null,undefined])assert.equal(isDeepTier(t),false);
 for(const t of ['cosmic','oracle','Cosmic'])assert.equal(isDeepTier(t),true);
});
test('public preview accepts fictional birth data without a Supabase token or AI',async()=>{
 const {res,state}=response();
 await publicEndpoint({method:'POST',headers:{'x-forwarded-for':'test-preview-success'},body:fixture},res);
 assert.equal(state.status,200);
 assert.ok(state.payload.preview);
 assert.equal(state.payload.chart,undefined);
 assert.equal(state.headers['Cache-Control'],'no-store');
});
test('public preview rejects invalid and oversized input without echoing details',async()=>{
 const a=response();
 await publicEndpoint({method:'POST',headers:{'x-forwarded-for':'test-preview-invalid'},body:{...fixture,birth_city:'UnknownFantasyTownXYZ'}},a.res);
 assert.equal(a.state.status,422);
 const b=response();
 await publicEndpoint({method:'POST',headers:{'content-length':'4000'},body:fixture},b.res);
 assert.equal(b.state.status,413);
});
test('public preview denies non-POST methods',async()=>{
 const {res,state}=response();
 await publicEndpoint({method:'GET',headers:{},body:{}},res);
 assert.equal(state.status,405);
});

test('public preview remains disabled in production unless explicitly enabled',async()=>{
 const oldVercel=process.env.VERCEL_ENV;
 const oldEnabled=process.env.PREVIEW_PUBLIC_ENABLED;
 try{
   process.env.VERCEL_ENV='production';
   delete process.env.PREVIEW_PUBLIC_ENABLED;
   const {res,state}=response();
   await publicEndpoint({method:'POST',headers:{'x-forwarded-for':'test-preview-production-gate'},body:fixture},res);
   assert.equal(state.status,503);
   assert.equal(state.payload.preview,undefined);
 }finally{
   if(oldVercel===undefined)delete process.env.VERCEL_ENV;
   else process.env.VERCEL_ENV=oldVercel;
   if(oldEnabled===undefined)delete process.env.PREVIEW_PUBLIC_ENABLED;
   else process.env.PREVIEW_PUBLIC_ENABLED=oldEnabled;
 }
});
test('guest requests are throttled without returning chart or birth details',async()=>{
 const invalid={...fixture,birth_city:'UnknownFantasyTownXYZ'};
 const headers={'x-forwarded-for':'test-preview-throttle-unique'};
 for(let i=0;i<5;i++){
   const {res,state}=response();
   await publicEndpoint({method:'POST',headers,body:invalid},res);
   assert.equal(state.status,422);
 }
 const {res,state}=response();
 await publicEndpoint({method:'POST',headers,body:invalid},res);
 assert.equal(state.status,429);
 assert.equal(state.payload.preview,undefined);
 assert.equal(JSON.stringify(state.payload).includes(fixture.birth_date),false);
});
test('free entry points and privacy links stay accessible without signup',()=>{
 const fs=require('node:fs');
 const path=require('node:path');
 const app=fs.readFileSync(path.join(__dirname,'../src/App.js'),'utf8');
 const auth=fs.readFileSync(path.join(__dirname,'../src/Auth.js'),'utf8');
 assert.ok(app.includes('className="btn-primary">View your free chart</a>'));
 assert.ok(app.includes('setPage("preview"); }} className="btn-primary">View your free chart</a>'));
 assert.ok(app.includes('<a href="/privacy.html">Privacy</a>'));
 assert.ok(app.includes('<a href="/terms.html">Terms</a>'));
 assert.ok(auth.includes('placeholder="Your name"'));
 assert.ok(!auth.includes('placeholder="Lainie Sisson"'));
});

test('production refuses missing shared limiter configuration even when preview is enabled',async()=>{
 const previous={
   vercel:process.env.VERCEL_ENV,
   enabled:process.env.PREVIEW_PUBLIC_ENABLED,
   url:process.env.UPSTASH_REDIS_REST_URL,
   token:process.env.UPSTASH_REDIS_REST_TOKEN
 };
 try{
   process.env.VERCEL_ENV='production';
   process.env.PREVIEW_PUBLIC_ENABLED='true';
   delete process.env.UPSTASH_REDIS_REST_URL;
   delete process.env.UPSTASH_REDIS_REST_TOKEN;
   const {res,state}=response();
   await publicEndpoint({method:'POST',headers:{'x-vercel-forwarded-for':'203.0.113.40'},body:fixture},res);
   assert.equal(state.status,503);
   assert.equal(state.payload.preview,undefined);
 }finally{
   for(const [name,key] of [
     ['VERCEL_ENV','vercel'],['PREVIEW_PUBLIC_ENABLED','enabled'],
     ['UPSTASH_REDIS_REST_URL','url'],['UPSTASH_REDIS_REST_TOKEN','token']
   ]) {
     if(previous[key]===undefined)delete process.env[name];
     else process.env[name]=previous[key];
   }
 }
});

test('distributed production limiter is consulted before chart calculation',async()=>{
 const previous={
   vercel:process.env.VERCEL_ENV,
   enabled:process.env.PREVIEW_PUBLIC_ENABLED,
   url:process.env.UPSTASH_REDIS_REST_URL,
   token:process.env.UPSTASH_REDIS_REST_TOKEN,
   fetch:global.fetch
 };
 try {
   process.env.VERCEL_ENV='production';
   process.env.PREVIEW_PUBLIC_ENABLED='true';
   process.env.UPSTASH_REDIS_REST_URL='https://example-counter.upstash.io';
   process.env.UPSTASH_REDIS_REST_TOKEN='test-only-server-secret';
   const calls=[];
   global.fetch=async (url,options)=>{
     calls.push({url,options});
     return {ok:true,json:async()=>({result:[1,0]})};
   };
   const {res,state}=response();
   await publicEndpoint({
     method:'POST',
     headers:{
       'x-vercel-forwarded-for':'203.0.113.41',
       'x-forwarded-for':'198.51.100.5'
     },
     body:fixture
   },res);
   assert.equal(state.status,200);
   assert.ok(state.payload.preview);
   assert.equal(calls.length,1);
   assert.equal(calls[0].url,'https://example-counter.upstash.io/');
   assert.equal(calls[0].options.headers.Authorization,'Bearer test-only-server-secret');
   const parsed=JSON.parse(calls[0].options.body);
   assert.equal(parsed[0],'EVAL');
   assert.equal(parsed[2],'2');
   assert.equal(parsed[5],'5');
   assert.equal(parsed[7],'600');
   assert.ok(!calls[0].options.body.includes('203.0.113.41'));
   assert.ok(!calls[0].options.body.includes('198.51.100.5'));
   assert.ok(!calls[0].options.body.includes(fixture.birth_date));
   assert.equal(state.headers['Cache-Control'],'no-store');
 }finally{
   global.fetch=previous.fetch;
   for(const [name,key] of [
     ['VERCEL_ENV','vercel'],['PREVIEW_PUBLIC_ENABLED','enabled'],
     ['UPSTASH_REDIS_REST_URL','url'],['UPSTASH_REDIS_REST_TOKEN','token']
   ]) {
     if(previous[key]===undefined)delete process.env[name];
     else process.env[name]=previous[key];
   }
 }
});

test('production rate exhaustion returns 429 and Retry-After without chart',async()=>{
 const previous={
   vercel:process.env.VERCEL_ENV,
   enabled:process.env.PREVIEW_PUBLIC_ENABLED,
   url:process.env.UPSTASH_REDIS_REST_URL,
   token:process.env.UPSTASH_REDIS_REST_TOKEN,
   fetch:global.fetch
 };
 try{
   process.env.VERCEL_ENV='production';
   process.env.PREVIEW_PUBLIC_ENABLED='true';
   process.env.UPSTASH_REDIS_REST_URL='https://example-counter.upstash.io';
   process.env.UPSTASH_REDIS_REST_TOKEN='test-only-server-secret';
   global.fetch=async()=>({ok:true,json:async()=>({result:[0,120]})});
   const {res,state}=response();
   await publicEndpoint({method:'POST',headers:{'x-vercel-forwarded-for':'203.0.113.42'},body:fixture},res);
   assert.equal(state.status,429);
   assert.equal(state.headers['Retry-After'],'120');
   assert.equal(state.payload.preview,undefined);
 }finally{
   global.fetch=previous.fetch;
   for(const [name,key] of [
     ['VERCEL_ENV','vercel'],['PREVIEW_PUBLIC_ENABLED','enabled'],
     ['UPSTASH_REDIS_REST_URL','url'],['UPSTASH_REDIS_REST_TOKEN','token']
   ]) {
     if(previous[key]===undefined)delete process.env[name];
     else process.env[name]=previous[key];
   }
 }
});

test('invalid or missing trusted IP is blocked in production despite spoofed forwarded headers',async()=>{
 const {trustedClientIp}=require('../api/_lib/preview-rate-limit.cjs');
 assert.equal(trustedClientIp({headers:{'x-forwarded-for':'198.51.100.5'}}),null);
 assert.equal(trustedClientIp({headers:{'x-vercel-forwarded-for':'not-an-ip'}}),null);
 assert.equal(trustedClientIp({headers:{'x-vercel-forwarded-for':'203.0.113.45, 198.51.100.7'}}),'203.0.113.45');
});

test('production shared-counter outage fails closed',async()=>{
 const previous={
   vercel:process.env.VERCEL_ENV,
   enabled:process.env.PREVIEW_PUBLIC_ENABLED,
   url:process.env.UPSTASH_REDIS_REST_URL,
   token:process.env.UPSTASH_REDIS_REST_TOKEN,
   fetch:global.fetch,
   error:console.error
 };
 try{
   process.env.VERCEL_ENV='production';
   process.env.PREVIEW_PUBLIC_ENABLED='true';
   process.env.UPSTASH_REDIS_REST_URL='https://example-counter.upstash.io';
   process.env.UPSTASH_REDIS_REST_TOKEN='test-only-server-secret';
   let attempted=0;
   global.fetch=async()=>{attempted++;throw new Error('mock network outage');};
   console.error=()=>{};
   const {res,state}=response();
   await publicEndpoint({method:'POST',headers:{'x-vercel-forwarded-for':'203.0.113.50'},body:fixture},res);
   assert.equal(attempted,1);
   assert.equal(state.status,503);
   assert.equal(state.payload.preview,undefined);
 }finally{
   console.error=previous.error;
   global.fetch=previous.fetch;
   for(const [name,key] of [
     ['VERCEL_ENV','vercel'],['PREVIEW_PUBLIC_ENABLED','enabled'],
     ['UPSTASH_REDIS_REST_URL','url'],['UPSTASH_REDIS_REST_TOKEN','token']
   ]) {
     if(previous[key]===undefined)delete process.env[name];
     else process.env[name]=previous[key];
   }
 }
});


test('preview redis opt-in uses Vercel-provided KV credentials and throttles the sixth request',async()=>{
 const vars=['VERCEL_ENV','PREVIEW_REDIS_TEST_ENABLED','KV_REST_API_URL','KV_REST_API_TOKEN',
   'UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'];
 const prior=Object.fromEntries(vars.map(k=>[k,process.env[k]]));
 const oldFetch=global.fetch;
 try {
   process.env.VERCEL_ENV='preview';
   process.env.PREVIEW_REDIS_TEST_ENABLED='true';
   process.env.KV_REST_API_URL='https://example-preview.upstash.io';
   process.env.KV_REST_API_TOKEN='fictional-preview-secret';
   delete process.env.UPSTASH_REDIS_REST_URL;
   delete process.env.UPSTASH_REDIS_REST_TOKEN;
   let calls=0;
   global.fetch=async(url,options)=>{
     calls++;
     assert.equal(url,'https://example-preview.upstash.io/');
     assert.equal(options.headers.Authorization,'Bearer fictional-preview-secret');
     assert.equal(JSON.parse(options.body)[0],'EVAL');
     assert.ok(!options.body.includes('203.0.113.60'));
     assert.ok(!options.body.includes(fixture.birth_date));
     return {ok:true,json:async()=>({result:calls<=5?[1,0]:[0,90]})};
   };
   for(let i=0;i<6;i++){
     const {res,state}=response();
     await publicEndpoint({method:'POST',headers:{'x-vercel-forwarded-for':'203.0.113.60'},body:fixture},res);
     assert.equal(state.status,i<5?200:429);
     if(i===5){
       assert.equal(state.headers['Retry-After'],'90');
       assert.equal(state.payload.preview,undefined);
     }
   }
   assert.equal(calls,6);
 } finally {
   global.fetch=oldFetch;
   for(const k of vars){
     if(prior[k]===undefined)delete process.env[k];
     else process.env[k]=prior[k];
   }
 }
});

test('preview redis outage fails closed when explicitly enabled',async()=>{
 const vars=['VERCEL_ENV','PREVIEW_REDIS_TEST_ENABLED','KV_REST_API_URL','KV_REST_API_TOKEN',
   'UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN'];
 const prior=Object.fromEntries(vars.map(k=>[k,process.env[k]]));
 const oldFetch=global.fetch;
 const oldError=console.error;
 try{
   process.env.VERCEL_ENV='preview';
   process.env.PREVIEW_REDIS_TEST_ENABLED='true';
   process.env.KV_REST_API_URL='https://example-preview.upstash.io';
   process.env.KV_REST_API_TOKEN='fictional-preview-secret';
   delete process.env.UPSTASH_REDIS_REST_URL;
   delete process.env.UPSTASH_REDIS_REST_TOKEN;
   global.fetch=async()=>{throw new Error('simulated Upstash outage')};
   console.error=()=>{};
   const {res,state}=response();
   await publicEndpoint({method:'POST',headers:{'x-vercel-forwarded-for':'203.0.113.61'},body:fixture},res);
   assert.equal(state.status,503);
   assert.equal(state.payload.preview,undefined);
 }finally{
   console.error=oldError;
   global.fetch=oldFetch;
   for(const k of vars){
     if(prior[k]===undefined)delete process.env[k];
     else process.env[k]=prior[k];
   }
 }
});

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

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

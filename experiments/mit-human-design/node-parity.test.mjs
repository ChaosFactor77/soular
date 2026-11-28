import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { computeChart } = require('./node-corrected.cjs');
const { computeChart: originalComputeChart } = require('free-human-design');

// Fictional examples only. Independently calculated reference values from
// PySwissEph 2.10.03: swe.calc_ut using FLG_MOSEPH true lunar node.
// Design Julian days independently obtained by solving for an 88-degree
// earlier Sun longitude in Swiss/Moshier, not by reusing candidate output.
const samples = [
  {
    name: 'New York 1990',
    input: { birthdate:'1990-05-15',birthtime:'10:30',
      timezone:'America/New_York',location:{lat:40.7128,lng:-74.006} },
    personalityNorth: 310.250670327,
    designNorth: 316.415686660,
    designJD: 2447937.955058283,
  },
  {
    name: 'New York 1945',
    input: { birthdate:'1945-01-15',birthtime:'12:00',
      timezone:'America/New_York',location:{lat:40.7128,lng:-74.006} },
    personalityNorth: 108.435033688,
    designNorth: 112.263576784,
    designJD: 2431384.19431418,
  },
  {
    name: 'Chicago 1974',
    input: { birthdate:'1974-01-20',birthtime:'12:00',
      timezone:'America/Chicago',location:{lat:41.8781,lng:-87.6298} },
    personalityNorth: 268.423697945,
    designNorth: 270.189386392,
    designJD: 2441981.334227452,
  }
];
function distance(a,b){return Math.abs(((a-b+540)%360)-180);}
function getActivation(activations,body){
  const a=activations.find(p=>p.body===body);
  assert.ok(a, 'missing '+body);
  return a;
}

for(const sample of samples){
  test('corrected lunar nodes at birth AND Design moment: '+sample.name,()=>{
    const chart=computeChart(sample.input);
    assert.ok(Math.abs(chart._meta.jd_design-sample.designJD)<0.03,
      'Design date differs from independent 88-degree solar solution');
    for(const [side,expected] of [
      ['personality',sample.personalityNorth],
      ['design',sample.designNorth]
    ]){
      const activations=chart.bodygraph.activations[side];
      const north=getActivation(activations,'north_node');
      const south=getActivation(activations,'south_node');
      const err=distance(north.longitude,expected);
      assert.ok(err<0.02,side+' North Node error '+err+' degrees');
      assert.ok(distance(south.longitude,(north.longitude+180)%360)<1e-8,
        side+' South Node not opposite North');
      assert.ok(Number.isInteger(north.gate) && north.gate>=1 && north.gate<=64);
      assert.ok(Number.isInteger(north.line) && north.line>=1 && north.line<=6);
    }
    const pSun=getActivation(chart.bodygraph.activations.personality,'sun');
    const dSun=getActivation(chart.bodygraph.activations.design,'sun');
    assert.ok(Math.abs(distance(pSun.longitude,dSun.longitude)-88)<0.00001);
    assert.equal(chart.bodygraph.profile,pSun.line+'/'+dSun.line);
  });
}

test('corrected 1990 node improves substantially on five-term node',()=>{
  const sample=samples[0];
  const baseline=originalComputeChart(sample.input);
  const fixed=computeChart(sample.input);
  const north = x => getActivation(x.bodygraph.activations.personality,'north_node').longitude;
  const before=distance(north(baseline),sample.personalityNorth);
  const after=distance(north(fixed),sample.personalityNorth);
  assert.ok(before>0.2,'baseline regression fixture changed: re-evaluate');
  assert.ok(after<0.02,'corrected position outside expected tolerance');
  assert.ok(after<before/10,'correction did not materially improve position');
});

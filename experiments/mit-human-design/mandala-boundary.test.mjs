import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { mapStandardGate, computeChart } = require('./node-corrected.cjs');

// Generic public Rave Mandala geometry (not a person's chart).
// Gate 41 starts at 302.0 tropical degrees (2 degrees Aquarius).
// Each gate spans 5.625 degrees and each line spans 0.9375 degrees.
const WHEEL = [
  41,19,13,49,30,55,37,63,22,36,25,17,21,51,42,3,
  27,24,2,23,8,20,16,35,45,12,15,52,39,53,62,56,
  31,33,7,4,29,59,40,64,47,6,46,18,48,57,32,50,
  28,44,1,43,14,34,9,5,26,11,10,58,38,54,61,60
];

test('Gate 41 starts exactly at 2 degrees Aquarius, not 2 degrees 2.5 minutes', () => {
  const start = mapStandardGate(302);
  assert.equal(start.gate, 41);
  assert.equal(start.line, 1);
  assert.equal(mapStandardGate(302 - 0.00001).gate, 60);
});

test('all 64 gates and all six lines use the documented 302-degree anchor', () => {
  for (let i = 0; i < 64; i++) {
    for (let l = 1; l <= 6; l++) {
      const lon = (302 + i * 5.625 + (l - 0.5) * 0.9375) % 360;
      const actual = mapStandardGate(lon);
      assert.equal(actual.gate, WHEEL[i], 'gate at wheel index ' + i);
      assert.equal(actual.line, l, 'line ' + l + ' at gate ' + WHEEL[i]);
    }
  }
});
test('opposite points produce complementary gate pairs with same line', () => {
  const examples = [302.2, 24.5, 177.15, 259.0, 342.32];
  for (const lon of examples) {
    assert.equal(mapStandardGate(lon).line, mapStandardGate(lon + 180).line);
  }
});

for (const sample of [
  { birthdate:'1990-05-15',birthtime:'10:30',
    timezone:'America/New_York', location:{lat:40.7128,lng:-74.006} },
  { birthdate:'1945-01-15',birthtime:'12:00',
    timezone:'America/New_York', location:{lat:40.7128,lng:-74.006} }
]) {
  test('every chart output agrees after mandala correction: '+sample.birthdate, () => {
    const chart = computeChart(sample);
    const p = chart.bodygraph.activations.personality;
    const d = chart.bodygraph.activations.design;
    for (const [key, activation] of [['p_',p],['d_',d]]) {
      const oldMap = chart.bodygraph[key];
      for (const [name, details] of Object.entries(oldMap)) {
        const newPlacement = activation.find(x => x.body === name);
        assert.ok(newPlacement, 'missing '+key+name);
        assert.equal(details.gate, newPlacement.gate);
        assert.equal(details.line, newPlacement.line);
        assert.equal(details.hexagram, newPlacement.gate);
      }
    }
    for (const [key, data] of Object.entries(chart.hexagrams)) {
      const match = /^([pd])_(.+)$/.exec(key);
      if(!match) continue;
      const a = (match[1] === 'p' ? p : d).find(x => x.body === match[2]);
      if (!a) continue;
      assert.equal(data.hexagram,a.gate);
      assert.equal(data.line,a.line);
    }
    assert.equal(p.length,13);
    assert.equal(d.length,13);
    assert.match(chart.bodygraph.profile, /^[1-6][/][1-6]$/);
    for (const a of [...p,...d]) {
      const expected=mapStandardGate(a.longitude);
      assert.equal(a.gate,expected.gate);
      assert.equal(a.line,expected.line);
    }
  });
}

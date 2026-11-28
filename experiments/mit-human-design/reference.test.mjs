import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { computeChart } = require('./node-corrected.cjs');
const { CHANNELS, CENTERS } = require('free-human-design');
const { license, version } = require('free-human-design/package.json');

function angularDifference(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

// Independent Moshier / Swiss Ephemeris reference longitudes in tropical
// degrees. All test births are fictional. None are a user's personal data.
// Differences up to 0.1 degree are allowed for a FIRST-PASS cross-engine check.
// This does NOT establish line-boundary or arcsecond precision.
const samples = [
  {
    name: 'New York 1990',
    birthdate: '1990-05-15', birthtime: '10:30',
    timezone: 'America/New_York', location: { lat: 40.7128, lng: -74.006 },
    utc: '1990-05-15T14:30:00.000Z',
    longitudes: {
      sun: 54.49655551, moon: 298.45007159, mercury: 38.00033868,
      venus: 12.93714241, mars: 348.41121828, jupiter: 99.56140657,
      saturn: 295.24767492, uranus: 279.18135007, neptune: 284.35136993,
      pluto: 226.16455507, north_node: 310.25067033
    }
  },
  {
    name: 'New York wartime 1945',
    birthdate: '1945-01-15', birthtime: '12:00',
    timezone: 'America/New_York', location: { lat: 40.7128, lng: -74.006 },
    utc: '1945-01-15T16:00:00.000Z',
    longitudes: {
      sun: 295.16758290, moon: 314.19085384, mercury: 271.67795748,
      venus: 341.12099940, mars: 277.37524029, jupiter: 177.47755351,
      saturn: 95.90310447, uranus: 69.52232221, neptune: 186.41545366,
      pluto: 129.41735297, north_node: 108.43503369
    }
  },
  {
    name: 'Chicago emergency DST 1974',
    birthdate: '1974-01-20', birthtime: '12:00',
    timezone: 'America/Chicago', location: { lat: 41.8781, lng: -87.6298 },
    utc: '1974-01-20T17:00:00.000Z',
    longitudes: {
      sun: 300.26466104, moon: 270.59542829, mercury: 307.72507657,
      venus: 305.44122616, mars: 40.67293192, jupiter: 318.87376802,
      saturn: 89.08600711, uranus: 207.71964207, neptune: 248.92660213,
      pluto: 186.78897976, north_node: 268.42369794
    }
  }
];

test('candidate is commercially usable MIT package pinned for evaluation', () => {
  assert.equal(license, 'MIT');
  assert.equal(version, '2.0.0');
  assert.equal(CHANNELS.length, 36);
  assert.equal(CENTERS.length, 9);
});

for (const sample of samples) {
  test('candidate chart astronomy and bodygraph invariants: ' + sample.name, () => {
    const chart = computeChart(sample);
    assert.equal(chart.input.birth_utc, sample.utc,
      'A mistaken historical offset makes all derived gates unreliable.');
    assert.equal(chart.bodygraph.activations.personality.length, 13);
    assert.equal(chart.bodygraph.activations.design.length, 13);

    const placements = chart.bodygraph.activations.personality;
    for (const [body, expected] of Object.entries(sample.longitudes)) {
      const placement = placements.find((p) => p.body === body);
      assert.ok(placement, 'Missing ' + body);
      assert.ok(Number.isFinite(placement.longitude), 'Invalid longitude for ' + body);
      const diff = angularDifference(placement.longitude, expected);
      assert.ok(diff <= 0.1, body + ': calculated ' + placement.longitude +
        ', independent reference ' + expected + ', difference ' + diff + ' deg');
    }

    for (const a of [...chart.bodygraph.activations.personality, ...chart.bodygraph.activations.design]) {
      assert.ok(Number.isInteger(a.gate) && a.gate >= 1 && a.gate <= 64);
      assert.ok(Number.isInteger(a.line) && a.line >= 1 && a.line <= 6);
    }
    const gates = new Set(chart.bodygraph.activatedGates);
    const defined = new Set(chart.bodygraph.definedCenters);
    for (const channel of chart.bodygraph.definedChannels) {
      for (const gate of channel.gates) assert.ok(gates.has(gate));
      for (const center of channel.centers) assert.ok(defined.has(center));
    }
    for (const center of chart.bodygraph.openCenters) assert.ok(!defined.has(center));
    assert.equal(chart.bodygraph.openCenters.length + defined.size, 9);
    assert.match(chart.bodygraph.profile, /^[1-6][/][1-6]$/);
    assert.ok(chart.bodygraph.type && chart.bodygraph.authority);
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateNatalChart } from './calculator.mjs';

// Independent reference generated with PySwissEph 2.10.03 using
// FLG_MOSEPH | FLG_SPEED (Moshier algorithm), not Swiss ephemeris data files.
// Julian day UT: 2448027.1041666665, 1990-05-15T14:30:00Z.
// Fictional public demo, no user's private birth information.
// Moshier vs Swiss positions may differ slightly; these tolerances detect
// gross UTC, sign, angle, coordinate, and house errors, NOT arcsecond accuracy.
const reference = {
  sun: 54.49655551,
  moon: 298.45007159,
  mercury: 38.00033868,
  venus: 12.93714241,
  mars: 348.41121828,
  jupiter: 99.56140657,
  saturn: 295.24767492,
  uranus: 279.18135007,
  neptune: 284.35136993,
  pluto: 226.16455507,
  trueNorthNode: 310.25067033
};
const input = {
  birthDate: '1990-05-15',
  birthTime: '10:30',
  timeZone: 'America/New_York',
  latitude: 40.7128,
  longitude: -74.006
};
function angularDistance(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}

test('fictional example matches independent Moshier planetary references', () => {
  const chart = calculateNatalChart(input);
  assert.equal(chart.time.utcISO, '1990-05-15T14:30:00Z');
  assert.ok(Math.abs(chart.time.julianDayUT - 2448027.1041666665) < 1e-6);
  for (const [name, expected] of Object.entries(reference)) {
    const actual = chart.positions[name]?.longitude;
    assert.ok(Number.isFinite(actual), name + ' missing valid longitude');
    const difference = angularDistance(actual, expected);
    assert.ok(difference <= 0.1, name + ': expected about ' + expected +
      ' degrees, got ' + actual + ' (difference ' + difference + ')');
  }
});

test('fictional example Placidus angles match independent reference', () => {
  const chart = calculateNatalChart(input);
  const angles = [
    ['ascendant', chart.angles.ascendant, 122.20366455],
    ['midheaven', chart.angles.midheaven, 17.95004099]
  ];
  for (const [name, actual, expected] of angles) {
    assert.ok(angularDistance(actual, expected) < 0.1, name + ': expected about ' +
      expected + ' degrees, got ' + actual);
  }
});

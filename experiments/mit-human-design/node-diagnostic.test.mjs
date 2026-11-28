import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const A = require('astronomia');
const { computeChart } = require('free-human-design');

function normalize(deg) { return (deg % 360 + 360) % 360; }
function difference(a, b) { return ((a - b + 540) % 360) - 180; }
function jdeFromJulianDay(jdUT) {
  const cal = A.julian.JDToCalendar(jdUT);
  const yearFraction = cal.year + (cal.month - 1) / 12;
  return jdUT + A.deltat.deltaT(yearFraction) / 86400;
}
function vector(jde) {
  const m = A.moonposition.position(jde);
  const { lon, lat, range } = m;
  return [range * Math.cos(lat) * Math.cos(lon),
          range * Math.cos(lat) * Math.sin(lon),
          range * Math.sin(lat)];
}
function osculatingNode(jde, hDays) {
  const p = vector(jde);
  const before = vector(jde - hDays);
  const after = vector(jde + hDays);
  const v = p.map((_, i) => (after[i] - before[i]) / (2 * hDays));
  const hx = p[1] * v[2] - p[2] * v[1];
  const hy = p[2] * v[0] - p[0] * v[2];
  return normalize(Math.atan2(hx, -hy) * 180 / Math.PI +
    A.nutation.nutation(jde)[0] * 180 / Math.PI);
}

for (const scenario of [
  {
    label: 'New York 1990', birthdate: '1990-05-15', birthtime: '10:30',
    timezone: 'America/New_York',
    reference: 310.25067033
  },
  {
    label: 'New York 1945', birthdate: '1945-01-15', birthtime: '12:00',
    timezone: 'America/New_York',
    reference: 108.43503369
  },
  {
    label: 'Chicago 1974', birthdate: '1974-01-20', birthtime: '12:00',
    timezone: 'America/Chicago',
    reference: 268.42369794
  }
]) {
  test('diagnostic lunar node models: ' + scenario.label, () => {
    const chart = computeChart(scenario);
    const jd = jdeFromJulianDay(chart._meta.jd_personality);
    const approximate = chart.bodygraph.activations.personality
      .find(p => p.body === 'north_node').longitude;
    const measured = [0.001, 0.01, 0.05]
      .map(h => ({h, value: osculatingNode(jd, h)}));
    console.log(JSON.stringify({
      sample: scenario.label, reference: scenario.reference,
      fiveTermApproximation: approximate,
      fiveTermError: difference(approximate, scenario.reference),
      geometricNode: measured.map(({h, value}) =>
        ({hDays:h, longitude:value, error: difference(value, scenario.reference)}))
    }));
    assert.ok(measured.every(x => Number.isFinite(x.value)));
  });
}

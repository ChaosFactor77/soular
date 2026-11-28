import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBirthInstant } from './time.mjs';
import { calculateNatalChart } from './calculator.mjs';

// Fictional public test inputs only. DO NOT add a real person's birth details.
// Expected time-zone outputs checked independently using Python zoneinfo.
// Results depend on the IANA historical time-zone database; local civil-time
// history can be uncertain and must be verified separately for production.
const timeCases = [
  {
    name: '1918 New York first nationwide DST season',
    date: '1918-04-01', time: '12:00', zone: 'America/New_York',
    expected: '1918-04-01T16:00:00Z', offset: '-04:00'
  },
  {
    name: '1941 New York standard winter time',
    date: '1941-01-15', time: '12:00', zone: 'America/New_York',
    expected: '1941-01-15T17:00:00Z', offset: '-05:00'
  },
  {
    name: '1945 New York winter War Time',
    date: '1945-01-15', time: '12:00', zone: 'America/New_York',
    expected: '1945-01-15T16:00:00Z', offset: '-04:00'
  },
  {
    name: '1974 Chicago emergency winter daylight time',
    date: '1974-01-20', time: '12:00', zone: 'America/Chicago',
    expected: '1974-01-20T17:00:00Z', offset: '-05:00'
  },
  {
    name: '1975 Chicago standard winter time',
    date: '1975-02-01', time: '12:00', zone: 'America/Chicago',
    expected: '1975-02-01T18:00:00Z', offset: '-06:00'
  },
  {
    name: '1900 Paris historical seconds-based local offset',
    date: '1900-01-01', time: '12:00', zone: 'Europe/Paris',
    expected: '1900-01-01T11:50:39Z', offset: '+00:09:21'
  },
  {
    name: '2000 leap day accepted',
    date: '2000-02-29', time: '12:00', zone: 'America/New_York',
    expected: '2000-02-29T17:00:00Z', offset: '-05:00'
  }
];
for (const sample of timeCases) {
  test('historical timezone: ' + sample.name, () => {
    const result = resolveBirthInstant({
      birthDate: sample.date, birthTime: sample.time, timeZone: sample.zone
    });
    assert.equal(result.utcISO, sample.expected);
    assert.equal(result.offset, sample.offset);
  });
}

for (const sample of [
  ['1918 spring skipped hour', '1918-03-31', '02:30'],
  ['1918 fall repeated hour', '1918-10-27', '01:30'],
  ['1974 emergency DST skipped hour', '1974-01-06', '02:30']
]) {
  test('reject historical ambiguous/nonexistent time: ' + sample[0], () => {
    assert.throws(() => resolveBirthInstant({
      birthDate: sample[1], birthTime: sample[2], timeZone: 'America/New_York'
    }), /invalid or ambiguous/);
  });
}
test('reject 1900-02-29, a non-leap century date', () => {
  assert.throws(() => resolveBirthInstant({
    birthDate: '1900-02-29', birthTime: '12:00', timeZone: 'Europe/Paris'
  }), /Invalid birth date/);
});

// Positions below were independently produced with PySwissEph 2.10.03,
// SWIEPH's Moshier calculation algorithm (FLG_MOSEPH | FLG_SPEED) and
// Placidus houses_ex. The Node prototype must use actual Swiss ephemeris
// data files and matches within 0.1 degrees, NOT an arcsecond precision claim.
// Decimal degrees are tropical ecliptic longitudes, modulo 360.
const historicalCharts = [
  {
    name: '1918 New York',
    input: { birthDate: '1918-04-01', birthTime: '12:00',
      timeZone: 'America/New_York', latitude: 40.7128, longitude: -74.006 },
    utc: '1918-04-01T16:00:00Z',
    positions: {
      sun: 11.110577, moon: 246.80933690, mercury: 28.69738488,
      venus: 326.60678131, mars: 167.56594729, jupiter: 67.78789800,
      saturn: 127.67027543, uranus: 326.23725943,
      neptune: 124.36046388, pluto: 93.47456835,
      trueNorthNode: 265.00069342
    },
    ascendant: 104.92270201, midheaven: 354.76266236,
    cusps: [
      104.92270201, 124.45131662, 146.67197442, 174.76266236,
      210.75144655, 250.38159115, 284.92270201, 304.45131662,
      326.67197442, 354.76266236, 30.75144655, 70.38159115
    ]
  },
  {
    name: '1945 New York',
    input: { birthDate: '1945-01-15', birthTime: '12:00',
      timeZone: 'America/New_York', latitude: 40.7128, longitude: -74.006 },
    utc: '1945-01-15T16:00:00Z',
    positions: {
      sun: 295.16758290, moon: 314.19085384, mercury: 271.67795748,
      venus: 341.12099940, mars: 277.37524029, jupiter: 177.47755351,
      saturn: 95.90310447, uranus: 69.52232221,
      neptune: 186.41545366, pluto: 129.41735297,
      trueNorthNode: 108.43503369
    },
    ascendant: 18.42037793, midheaven: 279.86222097,
    cusps: [
      18.42037793, 54.52060695, 78.83861105, 99.86222097,
      122.50373809, 152.62054343, 198.42037793, 234.52060695,
      258.83861105, 279.86222097, 302.50373809, 332.62054343
    ]
  },
  {
    name: '1974 Chicago',
    input: { birthDate: '1974-01-20', birthTime: '12:00',
      timeZone: 'America/Chicago', latitude: 41.8781, longitude: -87.6298 },
    utc: '1974-01-20T17:00:00Z',
    positions: {
      sun: 300.26466104, moon: 270.59542829, mercury: 307.72507657,
      venus: 305.44122616, mars: 40.67293192, jupiter: 318.87376802,
      saturn: 89.08600711, uranus: 207.71964207,
      neptune: 248.92660213, pluto: 186.78897976,
      trueNorthNode: 268.42369794
    },
    ascendant: 29.41258086, midheaven: 285.72515877,
    cusps: [
      29.41258086, 62.28627379, 85.09083493, 105.72515877,
      128.97767362, 161.15555632, 209.41258086, 242.28627379,
      265.09083493, 285.72515877, 308.97767362, 341.15555632
    ]
  }
];

function angularDistance(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}
function nearAngle(actual, expected, label) {
  assert.ok(Number.isFinite(actual), label + ' returned a nonfinite number');
  const error = angularDistance(actual, expected);
  assert.ok(error <= 0.1,
    label + ': expected ' + expected + ', got ' + actual +
    ', angular error ' + error);
}

for (const sample of historicalCharts) {
  test('historical chart versus independent Moshier reference: ' + sample.name, () => {
    const chart = calculateNatalChart(sample.input);
    assert.equal(chart.time.utcISO, sample.utc);
    for (const [body, longitude] of Object.entries(sample.positions)) {
      nearAngle(chart.positions[body]?.longitude, longitude, sample.name + ' ' + body);
    }
    nearAngle(chart.angles.ascendant, sample.ascendant, sample.name + ' ascendant');
    nearAngle(chart.angles.midheaven, sample.midheaven, sample.name + ' midheaven');
    assert.equal(chart.houseCusps.length, 12);
    for (let index = 0; index < 12; index++) {
      nearAngle(chart.houseCusps[index], sample.cusps[index],
        sample.name + ' house ' + (index + 1));
    }
  });
}

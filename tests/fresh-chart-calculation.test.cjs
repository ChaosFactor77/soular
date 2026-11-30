'use strict';

// Regression checks with fictional birth inputs only.
// These tests intentionally do NOT reuse historical Soular database chart results.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createVerifiedChart, validateBirthInput } = require('../api/_lib/chart.cjs');

const newYork = {
  birthDate: '1990-05-15',
  birthTime: '10:30',
  timeZone: 'America/New_York',
  latitude: 40.7128,
  longitude: -74.0060
};
const chicagoSameInstant = {
  birthDate: '1990-05-15',
  birthTime: '09:30',
  timeZone: 'America/Chicago',
  latitude: 41.8781,
  longitude: -87.6298
};
const anotherBirth = {
  birthDate: '2001-07-03',
  birthTime: '12:00',
  timeZone: 'America/New_York',
  latitude: 40.7128,
  longitude: -74.0060
};

test('same instant, different birthplaces: planets and Human Design remain consistent; houses differ', () => {
  assert.equal(validateBirthInput(newYork).utcISO, validateBirthInput(chicagoSameInstant).utcISO);
  const a = createVerifiedChart(newYork);
  const b = createVerifiedChart(chicagoSameInstant);

  assert.equal(a.astrology.sunSign, b.astrology.sunSign);
  for (const body of ['sun', 'moon', 'north_node']) {
    const getLongitude = chart => chart.astrology.positions.find(p => p.body === body).longitude;
    assert.ok(Math.abs(getLongitude(a) - getLongitude(b)) < 0.00001, body + ' changed at the same UTC instant');
  }
  assert.deepEqual(
    a.humanDesign.personality.map(x => [x.body, x.gate, x.line]),
    b.humanDesign.personality.map(x => [x.body, x.gate, x.line])
  );
  assert.deepEqual(
    a.humanDesign.design.map(x => [x.body, x.gate, x.line]),
    b.humanDesign.design.map(x => [x.body, x.gate, x.line])
  );
  assert.notDeepEqual(a.astrology.houseCusps, b.astrology.houseCusps);
  assert.notEqual(a.astrology.ascendantLongitude, b.astrology.ascendantLongitude);
});

test('distinct birth dates produce distinct Sun placements and chart summaries', () => {
  const a = createVerifiedChart(newYork);
  const b = createVerifiedChart(anotherBirth);
  assert.notEqual(a.astrology.sunSign, b.astrology.sunSign);
  assert.notDeepEqual(a.astrology.positions, b.astrology.positions);
  assert.notDeepEqual(a.humanDesign.personality, b.humanDesign.personality);
  assert.notDeepEqual(a, b);
});

test('reject unverified invalid birth time zones', () => {
  assert.throws(() => validateBirthInput({ ...newYork, timeZone: 'America/NotReal' }));
});

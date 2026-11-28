import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveBirthInstant } from './time.mjs';

test('summer Eastern time is UTC-4', () => {
  const result = resolveBirthInstant({
    birthDate: '2024-07-01', birthTime: '12:00', timeZone: 'America/New_York'
  });
  assert.equal(result.utcISO, '2024-07-01T16:00:00Z');
});

test('winter Eastern time is UTC-5', () => {
  const result = resolveBirthInstant({
    birthDate: '2024-01-01', birthTime: '12:00', timeZone: 'America/New_York'
  });
  assert.equal(result.utcISO, '2024-01-01T17:00:00Z');
});

test('reject skipped local hour when daylight saving starts', () => {
  assert.throws(() => resolveBirthInstant({
    birthDate: '2024-03-10', birthTime: '02:30', timeZone: 'America/New_York'
  }), /invalid or ambiguous/);
});

test('reject repeated local hour when daylight saving ends', () => {
  assert.throws(() => resolveBirthInstant({
    birthDate: '2024-11-03', birthTime: '01:30', timeZone: 'America/New_York'
  }), /invalid or ambiguous/);
});

test('do not manufacture a birth time', () => {
  assert.throws(() => resolveBirthInstant({
    birthDate: '1990-05-15', birthTime: '', timeZone: 'America/New_York'
  }), /exact birthTime/);
});

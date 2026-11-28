'use strict';

// Server-only chart calculation. Intentionally no real birth information in source.
const { Temporal } = require('@js-temporal/polyfill');
const { computeChart } = require('../../experiments/mit-human-design/node-corrected.cjs');

class BirthInputError extends Error {
  constructor(message) { super(message); this.name = 'BirthInputError'; }
}
const BODIES = [
  'sun', 'earth', 'moon', 'north_node', 'south_node', 'mercury',
  'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'
];

function validateBirthInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new BirthInputError('Birth information is required.');
  }
  const { birthDate, birthTime, timeZone, latitude, longitude } = input;
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw new BirthInputError('Enter a valid birth date (YYYY-MM-DD).');
  }
  if (typeof birthTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(birthTime)) {
    throw new BirthInputError('An exact birth time is required for a complete chart.');
  }
  if (typeof timeZone !== 'string' || timeZone.length > 80 || !timeZone.includes('/')) {
    throw new BirthInputError('Select the verified time zone of your birthplace.');
  }
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) ||
      latitude < -90 || latitude > 90 ||
      typeof longitude !== 'number' || !Number.isFinite(longitude) ||
      longitude < -180 || longitude > 180) {
    throw new BirthInputError('Choose a verified birthplace with coordinates.');
  }
  let local;
  let instant;
  try {
    local = Temporal.PlainDateTime.from(birthDate + 'T' + birthTime, { overflow: 'reject' });
    instant = local.toZonedDateTime(timeZone, { disambiguation: 'reject' }).toInstant();
  } catch (_) {
    throw new BirthInputError('Birth time or time zone is invalid or ambiguous; please check it.');
  }
  return {
    birthDate, birthTime, timeZone, latitude, longitude,
    utcISO: instant.toString(), epochMilliseconds: Number(instant.epochMilliseconds)
  };
}

function round(deg) {
  if (!Number.isFinite(deg)) throw new Error('Invalid astronomical position.');
  return Math.round(deg * 1e6) / 1e6;
}
const ZODIAC = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo',
  'Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function signOf(lon) {
  return ZODIAC[Math.floor(((lon % 360) + 360) % 360 / 30)];
}
function summarizeStream(activations) {
  if (!Array.isArray(activations) || activations.length !== 13) {
    throw new Error('Incomplete planetary activation list.');
  }
  const map = new Map(activations.map(a => [a.body, a]));
  if (map.size !== 13 || BODIES.some(body => !map.has(body))) {
    throw new Error('Missing or duplicate planetary activations.');
  }
  return BODIES.map(body => {
    const a = map.get(body);
    if (!Number.isInteger(a.gate) || a.gate < 1 || a.gate > 64 ||
        !Number.isInteger(a.line) || a.line < 1 || a.line > 6) {
      throw new Error('Invalid Human Design gate or line for ' + body);
    }
    return {
      body, gate: a.gate, line: a.line, longitude: round(a.longitude)
    };
  });
}

function createVerifiedChart(input) {
  const valid = validateBirthInput(input);
  const result = computeChart({
    birthdate: valid.birthDate,
    birthtime: valid.birthTime,
    timezone: valid.timeZone,
    location: { lat: valid.latitude, lng: valid.longitude },
    houseSystem: 'placidus'
  });
  if (new Date(result.input.birth_utc).getTime() !== valid.epochMilliseconds) {
    throw new BirthInputError('Historical birth-time conversion disagrees; please check the birthplace and time zone.');
  }
  if (!result.astrology?.angles?.ascendant ||
      !Array.isArray(result.astrology?.houses?.cusps) ||
      result.astrology.houses.cusps.length !== 12) {
    throw new Error('Astronomical house calculation is incomplete.');
  }
  const p = summarizeStream(result.bodygraph.activations.personality);
  const d = summarizeStream(result.bodygraph.activations.design);
  const asc = result.astrology.angles.ascendant;
  const mc = result.astrology.angles.mc;
  const sun = p.find(a => a.body === 'sun');
  return {
    schemaVersion: 1,
    engine: 'mit-human-design-corrected',
    astrology: {
      zodiac: 'tropical',
      houseSystem: 'placidus',
      sunSign: signOf(sun.longitude),
      risingSign: signOf(round(asc.longitude)),
      ascendantLongitude: round(asc.longitude),
      midheavenLongitude: round(mc.longitude),
      houseCusps: result.astrology.houses.cusps.map(h => round(h.longitude)),
      positions: p
    },
    humanDesign: {
      type: result.bodygraph.type,
      authority: result.bodygraph.authority,
      profile: result.bodygraph.profile,
      definition: result.bodygraph.definition,
      definedChannels: result.bodygraph.definedChannels.map(c => c.key),
      definedCenters: result.bodygraph.definedCenters,
      openCenters: result.bodygraph.openCenters,
      personality: p,
      design: d
    }
  };
}

module.exports = { BirthInputError, validateBirthInput, createVerifiedChart };

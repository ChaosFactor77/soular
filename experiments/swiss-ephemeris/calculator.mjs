import {
  dateToJulianDay, calculatePosition, calculateHouses,
  Planet, LunarPoint, HouseSystem, CalculationFlag
} from '@swisseph/node';
import { resolveBirthInstant } from './time.mjs';

// Isolated learning prototype: NOT connected to birth records, Cosmyra, or the live site.
const bodies = {
  sun: Planet.Sun, moon: Planet.Moon, mercury: Planet.Mercury,
  venus: Planet.Venus, mars: Planet.Mars, jupiter: Planet.Jupiter,
  saturn: Planet.Saturn, uranus: Planet.Uranus, neptune: Planet.Neptune,
  pluto: Planet.Pluto, trueNorthNode: LunarPoint.TrueNode
};

export function calculateNatalChart(input) {
  const { birthDate, birthTime, timeZone, latitude, longitude } = input || {};
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError('Latitude must be a number from -90 to 90.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError('Longitude must be a number from -180 to 180.');
  }

  const resolved = resolveBirthInstant({ birthDate, birthTime, timeZone });
  const julianDayUT = dateToJulianDay(resolved.utcDate);
  const flags = CalculationFlag.SwissEphemeris | CalculationFlag.Speed;
  const positions = {};

  for (const [name, body] of Object.entries(bodies)) {
    const result = calculatePosition(julianDayUT, body, flags);
    if (!Number.isFinite(result.longitude) || !Number.isFinite(result.latitude)) {
      throw new Error('Invalid planetary position returned for ' + name);
    }
    // Do not mistake the library's automatic fallback for a Swiss-file calculation.
    if ((result.flags & CalculationFlag.SwissEphemeris) === 0) {
      throw new Error('Swiss Ephemeris files were not used for ' + name);
    }
    positions[name] = {
      longitude: result.longitude,
      latitude: result.latitude,
      longitudeSpeed: result.longitudeSpeed,
      returnedFlags: result.flags
    };
  }

  const houses = calculateHouses(julianDayUT, latitude, longitude, HouseSystem.Placidus);
  const houseCusps = Array.from({ length: 12 }, (_, i) => houses.cusps[i + 1]);
  if (!Number.isFinite(houses.ascendant) || !Number.isFinite(houses.mc) ||
      !houseCusps.every(Number.isFinite)) {
    throw new Error('House calculations failed at this time or latitude.');
  }

  return {
    schemaVersion: 1,
    experimental: true,
    engine: '@swisseph/node',
    zodiac: 'tropical',
    houseSystem: 'Placidus',
    birth: { birthDate, birthTime, timeZone, latitude, longitude },
    time: { utcISO: resolved.utcISO, utcOffset: resolved.offset, julianDayUT },
    positions,
    angles: { ascendant: houses.ascendant, midheaven: houses.mc },
    houseCusps
  };
}

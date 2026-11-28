import { Temporal } from '@js-temporal/polyfill';

// A birth city's time zone must be looked up separately and checked.
// Never assume the visitor's current zone is their birthplace's time zone.
export function resolveBirthInstant({ birthDate, birthTime, timeZone }) {
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw new TypeError('birthDate must be YYYY-MM-DD.');
  }
  if (typeof birthTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(birthTime)) {
    throw new TypeError('An exact birthTime in HH:MM format is required; do not invent a missing time.');
  }
  if (typeof timeZone !== 'string' || !timeZone.includes('/')) {
    throw new TypeError('timeZone must be a verified IANA zone, e.g. America/Chicago.');
  }

  let local;
  try {
    local = Temporal.PlainDateTime.from(birthDate + 'T' + birthTime, { overflow: 'reject' });
  } catch (error) {
    throw new RangeError('Invalid birth date or time: ' + error.message);
  }

  let zoned;
  try {
    // Reject the hour skipped or repeated during daylight saving transitions.
    // A user's explicit clarification is safer than quietly guessing.
    zoned = local.toZonedDateTime(timeZone, { disambiguation: 'reject' });
  } catch (error) {
    throw new RangeError('Birth time/time zone is invalid or ambiguous: ' + error.message);
  }

  const instant = zoned.toInstant();
  return {
    utcISO: instant.toString(),
    utcDate: new Date(Number(instant.epochMilliseconds)),
    timeZone: zoned.timeZoneId,
    offset: zoned.offset
  };
}

'use strict';
const cities = require('city-timezones');

class BirthplaceError extends Error {
  constructor(message) { super(message); this.name = 'BirthplaceError'; }
}
function norm(value) {
  return String(value ?? '').normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}
function validText(value, label, mandatory = true) {
  if (typeof value !== 'string' || value.length > 100 ||
      (mandatory && !value.trim())) {
    throw new BirthplaceError('Enter a valid ' + label + '.');
  }
  return value.trim();
}
function matchesCountry(value, record) {
  const wanted = norm(value);
  const us = ['us', 'usa', 'unitedstates', 'unitedstatesofamerica'];
  if (us.includes(wanted)) return norm(record.iso2) === 'us';
  const uk = ['uk', 'gb', 'gbr', 'unitedkingdom', 'greatbritain'];
  if (uk.includes(wanted)) return norm(record.iso2) === 'gb';
  return [record.country,record.iso2,record.iso3].some(x => norm(x) === wanted);
}
function matchesRegion(region, record) {
  if (!region) return true;
  const wanted = norm(region);
  return [record.province,record.state_ansi,record.exactProvince].some(x => norm(x) === wanted);
}
function resolveBirthplace({birth_city,birth_state,birth_country} = {}) {
  const city = validText(birth_city, 'birth city');
  const region = birth_state ? validText(birth_state, 'state or province') : '';
  const country = validText(birth_country, 'birth country');
  const matches = cities.lookupViaCity(city).filter(x =>
    [x.city,x.city_ascii,x.exactCity].some(y => norm(y) === norm(city)) &&
    matchesCountry(country,x) && matchesRegion(region,x) &&
    Number.isFinite(x.lat) && Number.isFinite(x.lng) &&
    typeof x.timezone === 'string' && x.timezone.includes('/')
  );
  if (!matches.length) {
    throw new BirthplaceError(
      'Birthplace not found in the local city database. Check the spelling or ask for help finding its historical time zone.'
    );
  }
  const distinct = [...new Map(matches.map(x => [
    [norm(x.city),norm(x.province),norm(x.country),x.lat,x.lng,x.timezone].join('|'),x
  ])).values()];
  if (distinct.length !== 1) {
    throw new BirthplaceError('More than one birthplace matches. Add the state or province to identify the exact city.');
  }
  const selected = distinct[0];
  return { latitude:selected.lat, longitude:selected.lng, timeZone:selected.timezone };
}
module.exports={BirthplaceError,resolveBirthplace};

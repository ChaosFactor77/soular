import { calculateNatalChart } from './calculator.mjs';

// Historical example, not a real user's birth data.
const chart = calculateNatalChart({
  birthDate: '1990-05-15',
  birthTime: '10:30',
  timeZone: 'America/New_York',
  latitude: 40.7128,
  longitude: -74.006
});

console.log(JSON.stringify(chart, null, 2));

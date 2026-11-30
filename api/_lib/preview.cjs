'use strict';
const ZODIAC = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function zodiacSign(longitude) {
  if (!Number.isFinite(longitude)) throw new Error('Invalid lunar longitude.');
  return ZODIAC[Math.floor((((longitude % 360) + 360) % 360) / 30)];
}
function toBasicPreview(chart) {
  const moon = chart?.astrology?.positions?.find(position => position.body === 'moon');
  if (!moon) throw new Error('An accurate Moon position is required for a preview.');
  return {
    astrology: {
      sunSign: chart.astrology.sunSign,
      moonSign: zodiacSign(moon.longitude),
      risingSign: chart.astrology.risingSign
    },
    humanDesign: {
      type: chart.humanDesign.type,
      authority: chart.humanDesign.authority
    }
  };
}
module.exports = { toBasicPreview, zodiacSign };

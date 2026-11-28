// Accuracy adapter for the MIT-licensed pure-JS Human Design candidate.
// Stays in an isolated, non-deployed experiment; no birth records or live site.
// Two independently identified differences are corrected here:
// 1) The original five-term true lunar node can be inaccurate near line borders.
// 2) Its mandala map starts Gate 41 at 302° 02' 30" instead of the
//    commonly used 302° 00' 00" (2 degrees Aquarius). The offset matters.
// This adapter does not replace independent validation, time-zone checks,
// licensing review, or production security.
const A = require('astronomia');
const {
  computeChart: upstreamComputeChart,
  computeBodygraph
} = require('free-human-design');

const WHEEL = Object.freeze([
  41,19,13,49,30,55,37,63,22,36,25,17,21,51,42,3,
  27,24,2,23,8,20,16,35,45,12,15,52,39,53,62,56,
  31,33,7,4,29,59,40,64,47,6,46,18,48,57,32,50,
  28,44,1,43,14,34,9,5,26,11,10,58,38,54,61,60
]);
const GATE_START = 302;
const GATE_WIDTH = 360 / 64; // 5.625°
const LINE_WIDTH = GATE_WIDTH / 6; // 0.9375°
const COLOR_WIDTH = LINE_WIDTH / 6;
const RAD_TO_DEG = 180 / Math.PI;
const DAY_STEP = 0.01;

function normalize(degrees) {
  return (degrees % 360 + 360) % 360;
}
function signedAngleDiff(a, b) {
  return ((a - b + 540) % 360) - 180;
}
function mapStandardGate(longitude) {
  if (!Number.isFinite(longitude)) throw new TypeError('Invalid longitude');
  const offset = normalize(longitude - GATE_START);
  const idx = Math.floor(offset / GATE_WIDTH);
  const withinGate = offset - idx * GATE_WIDTH;
  const line = Math.min(6, Math.floor(withinGate / LINE_WIDTH) + 1);
  const withinLine = withinGate - (line - 1) * LINE_WIDTH;
  const color = Math.min(6, Math.floor(withinLine / COLOR_WIDTH) + 1);
  return { gate: WHEEL[idx], hexagram: WHEEL[idx], line, color };
}
function utJulianToJde(jdUT) {
  const calendar = A.julian.JDToCalendar(jdUT);
  const yearFraction = calendar.year + (calendar.month - 1) / 12;
  return jdUT + A.deltat.deltaT(yearFraction) / 86400;
}
function moonVector(jde) {
  const { lon, lat, range } = A.moonposition.position(jde);
  const cosLat = Math.cos(lat);
  return [
    range * cosLat * Math.cos(lon),
    range * cosLat * Math.sin(lon),
    range * Math.sin(lat)
  ];
}
function osculatingNorthNode(jde) {
  const p = moonVector(jde);
  const before = moonVector(jde - DAY_STEP);
  const after = moonVector(jde + DAY_STEP);
  const v = p.map((_, i) => (after[i] - before[i]) / (2 * DAY_STEP));
  // h = r cross v; ascending node N = k cross h = (-hy, hx).
  const hx = p[1] * v[2] - p[2] * v[1];
  const hy = p[2] * v[0] - p[0] * v[2];
  const dPsiDegrees = A.nutation.nutation(jde)[0] * RAD_TO_DEG;
  return normalize(Math.atan2(hx, -hy) * RAD_TO_DEG + dPsiDegrees);
}
function correctStream(source, jdUT) {
  const jde = utJulianToJde(jdUT);
  const north = osculatingNorthNode(jde);
  const speed = signedAngleDiff(
    osculatingNorthNode(jde + 0.05),
    osculatingNorthNode(jde - 0.05)
  ) / 0.1;
  return source.map((activation) => {
    const isNode = ['north_node','south_node'].includes(activation.body);
    const longitude = isNode
      ? activation.body === 'south_node' ? normalize(north + 180) : north
      : activation.longitude;
    const mapped = mapStandardGate(longitude);
    return {
      ...activation,
      longitude,
      gate: mapped.gate,
      line: mapped.line,
      color: mapped.color,
      retrograde: isNode ? speed < 0 : activation.retrograde
    };
  });
}
function updateLegacyStream(original, activations) {
  if (!original) return original;
  const byBody = new Map(activations.map(x => [x.body, x]));
  return Object.fromEntries(Object.entries(original).map(([body, old]) => {
    const updated = byBody.get(body);
    if (!updated) return [body, old];
    return [body, {
      ...old,
      gate: updated.gate,
      hexagram: updated.gate,
      line: updated.line,
      color: updated.color,
      longitude: updated.longitude,
      retrograde: updated.retrograde
    }];
  }));
}
function updateHexagrams(original, personality, design) {
  const p = new Map(personality.map(x=>[x.body,x]));
  const d = new Map(design.map(x=>[x.body,x]));
  return Object.fromEntries(Object.entries(original).map(([key, old]) => {
    const match = /^([pd])_(.+)$/.exec(key);
    const a = match && (match[1] === 'p' ? p : d).get(match[2]);
    return [key, a ? { ...old, hexagram: a.gate, line: a.line } : old];
  }));
}
function updateAstrology(original) {
  if (!original) return original;
  const point = x => {
    if (!x || !Number.isFinite(x.longitude) || !x.gateLine) return x;
    const m = mapStandardGate(x.longitude);
    return { ...x, gateLine: { ...x.gateLine, gate: m.gate, line: m.line } };
  };
  return {
    ...original,
    angles: original.angles
      ? Object.fromEntries(Object.entries(original.angles).map(([k,v])=>[k,point(v)]))
      : original.angles,
    houses: original.houses
      ? { ...original.houses,
          cusps: Array.isArray(original.houses.cusps)
            ? original.houses.cusps.map(point)
            : original.houses.cusps }
      : original.houses
  };
}
function computeChart(input) {
  const base = upstreamComputeChart(input);
  const personality = correctStream(
    base.bodygraph.activations.personality, base._meta.jd_personality
  );
  const design = correctStream(
    base.bodygraph.activations.design, base._meta.jd_design
  );
  const derived = computeBodygraph({ personality, design });
  return {
    ...base,
    hexagrams: updateHexagrams(base.hexagrams, personality, design),
    astrology: updateAstrology(base.astrology),
    bodygraph: {
      ...base.bodygraph,
      ...derived,
      p_: updateLegacyStream(base.bodygraph.p_, personality),
      d_: updateLegacyStream(base.bodygraph.d_, design),
      activations: { personality, design }
    }
  };
}

module.exports = {
  computeChart, mapStandardGate, osculatingNorthNode, utJulianToJde
};

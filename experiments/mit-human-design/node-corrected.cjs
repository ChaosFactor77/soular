// Isolated accuracy adapter for the MIT-licensed free-human-design engine.
// IMPORTANT: Candidate's 5-term approximation for the lunar true node can
// differ significantly from an independently calculated osculating node.
// Instead derive the orbital-plane node geometrically from the instantaneous
// Moon position AND velocity (numerical central difference in TT).
// Only public, fictional examples are allowed in source-controlled tests.
// Not connected to live site or personal records.
const A = require('astronomia');
const {
  computeChart: upstreamComputeChart,
  computeBodygraph, mapLongitudeDegrees,
} = require('free-human-design');

const RAD_TO_DEG = 180 / Math.PI;
const DAY_STEP = 0.01;

function normalize(degrees) {
  return (degrees % 360 + 360) % 360;
}
function signedAngleDiff(a, b) {
  return ((a - b + 540) % 360) - 180;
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
  // Orbital angular momentum h=r x v; ascending node N=k x h=(-hy,hx).
  const hx = p[1] * v[2] - p[2] * v[1];
  const hy = p[2] * v[0] - p[0] * v[2];
  const dPsiDegrees = A.nutation.nutation(jde)[0] * RAD_TO_DEG;
  return normalize(Math.atan2(hx, -hy) * RAD_TO_DEG + dPsiDegrees);
}
function correctedNodeActivation(activation, nodeLongitude, velocity) {
  const longitude = activation.body === 'south_node'
    ? normalize(nodeLongitude + 180)
    : nodeLongitude;
  const mapped = mapLongitudeDegrees(longitude);
  return {
    ...activation,
    longitude,
    gate: mapped.hexagram,
    line: mapped.line,
    color: mapped.color,
    retrograde: velocity < 0
  };
}
function correctStream(source, jdUT) {
  const jde = utJulianToJde(jdUT);
  const north = osculatingNorthNode(jde);
  const speed = signedAngleDiff(
    osculatingNorthNode(jde + 0.05),
    osculatingNorthNode(jde - 0.05)
  ) / 0.1;
  return source.map((a) => (
    a.body === 'north_node' || a.body === 'south_node'
      ? correctedNodeActivation(a, north, speed)
      : a
  ));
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
    bodygraph: {
      ...base.bodygraph,
      ...derived,
      activations: { personality, design }
    }
  };
}

module.exports = { computeChart, osculatingNorthNode, utJulianToJde };

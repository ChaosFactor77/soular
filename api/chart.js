const { authenticatedDatabase, AuthenticationError } = require('./_lib/auth.cjs');
const { BirthplaceError, resolveBirthplace } = require('./_lib/location.cjs');
const { BirthInputError, createVerifiedChart } = require('./_lib/chart.cjs');

function chartFromRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BirthInputError('Enter your birth date, exact time, and birthplace.');
  }
  const location = resolveBirthplace(body);
  return createVerifiedChart({
    birthDate:body.birth_date,
    birthTime:body.birth_time,
    timeZone:location.timeZone,
    latitude:location.latitude,
    longitude:location.longitude
  });
}

async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') return res.status(405).json({error:'Method not allowed.'});
  try {
    // Require a real Supabase user, even for chart calculations.
    await authenticatedDatabase(req);
    return res.status(200).json({chart:chartFromRequest(req.body)});
  } catch(err) {
    if (err instanceof AuthenticationError) {
      return res.status(401).json({error:'Please sign in before generating a chart.'});
    }
    if (err instanceof BirthInputError || err instanceof BirthplaceError) {
      return res.status(422).json({error:err.message});
    }
    // Do not leak provider secrets, birth data, or stack traces.
    console.error('Chart calculation failed:',err.name);
    return res.status(500).json({error:'The chart could not be calculated. Please check your birth information or try again.'});
  }
}
module.exports=handler;
module.exports.chartFromRequest=chartFromRequest;

'use strict';
// Values are read from the server-controlled profile tier, never user metadata.
const DEEP_TIERS = new Set(['cosmic', 'oracle']);
function isDeepTier(tier) {
  return typeof tier === 'string' && DEEP_TIERS.has(tier.toLowerCase());
}
async function memberCanUseDeepReading(db, userId) {
  const { data, error } = await db.from('profiles')
    .select('subscription_tier')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error('Could not verify member entitlement.');
  return isDeepTier(data?.subscription_tier);
}
module.exports = {isDeepTier, memberCanUseDeepReading};

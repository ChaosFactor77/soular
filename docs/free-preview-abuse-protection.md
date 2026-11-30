# Soular free chart preview: abuse-protection release checklist

**Status:** Development implementation only. Do **not** enable on production until the full checklist is complete.

## How it works

- The free preview route (`POST /api/chart-preview`) calculates basic chart fields without a Supabase write or Cosmyra/AI call.
- Production previews remain **disabled** unless `PREVIEW_PUBLIC_ENABLED=true`.
- If enabled in production, every valid preview request must first pass a **shared, atomic Redis limiter**. It is not tied to a single Vercel function instance.
- Limit defaults (review against legitimate demand): **5 requests per public IP per 10 minutes**, plus **600 total requests per 10 minutes** across the deployed app using the same Redis database/key prefix.
- Redis stores a keyed digest of each client IP, not the raw IP or birth data; keys expire. The counter store's provider and any infrastructure logs must be included in the privacy review.
- The limiter relies on `x-vercel-forwarded-for`, a Vercel-provided client IP header. It is designed for Vercel deployments, not arbitrary hosts.
- If the client IP is unavailable, Redis credentials are missing, the store errors/times out, or it returns an invalid response, **return HTTP 503** instead of calculating the chart.
- On exhaustion, **return HTTP 429** with a `Retry-After` header.
- Development/local builds continue to use the existing in-process limiter. **Do not mistake this local limiter for production protection.**

## Required Vercel production environment variables

Set these in the hosting service's **server-side production environment**, never in browser JavaScript or in GitHub source:

- `UPSTASH_REDIS_REST_URL`: HTTPS REST endpoint of a provisioned Upstash Redis database.
- `UPSTASH_REDIS_REST_TOKEN`: write-capable server-side REST token. Treat as a secret; do not use a read-only token.
- `PREVIEW_PUBLIC_ENABLED=true`: release switch; leave **unset** until verification and launch approval.

Creating or funding a Redis resource is **not** part of this code change and may have usage costs. Never commit credentials.

## Required launch checks

1. Provision a suitable shared Redis service and configure the **production-only** secret variables. Verify credentials from a protected test environment.
2. Test one valid fictional birth input; verify HTTP 200 with **only** Sun/Moon/Rising and Human Design type/authority, no sensitive raw input echoed.
3. Test six eligible requests from one client within ten minutes; confirm excess requests return 429 and `Retry-After`. Verify the counters are shared across function instances.
4. Check that missing credentials, malformed IP headers, invalid counter responses, and Redis downtime yield 503 **without** chart calculation.
5. Check abnormal high-volume traffic and whether the global quota needs tuning before launch.
6. **Add Vercel WAF/firewall rate-limiting and suspicious-bot protections ahead of the Function** for `/api/chart-preview` (especially POST). This limits expensive function invocations even when abusive clients exhaust the application quota. Begin with **logging**, examine real traffic, then test enforcement in preview before production.
7. Confirm serverless errors and request logs do not capture birth data, token values, or raw client IPs. Confirm provider data processing, region and retention terms are documented.
8. Verify the entire privacy-first guest flow, review public privacy content and obtain launch approval before setting `PREVIEW_PUBLIC_ENABLED=true`.

## External documentation

- [Vercel request headers](https://vercel.com/docs/headers/request-headers)
- [Vercel Firewall](https://vercel.com/docs/vercel-firewall)
- [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/custom-rules)
- [Upstash Redis REST API](https://upstash.com/docs/redis/features/restapi)

No changes to the live site or member records are required for this development branch implementation.

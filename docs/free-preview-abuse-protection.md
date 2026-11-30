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

## Vercel Marketplace Redis and staging setup

The Upstash Marketplace connection for project `soular-14` currently provides
`KV_REST_API_URL` and `KV_REST_API_TOKEN` to **Preview only**, along with other
`KV_*` / `REDIS_URL` variables. Do not copy these secrets into source or
expose them to browser JavaScript. The limiter can also use an explicitly
configured `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` pair.
If either of the explicit `UPSTASH_*` variables is configured, both must be
present; the limiter does not mix credential pairs.

- Preview: `PREVIEW_REDIS_TEST_ENABLED=true` opts Preview deployments into the
  **same shared, fail-closed limiter** used for public production previews.
  Leave this flag unset for ordinary previews until deliberate rate-limit testing.
  This flag is **not** the production launch switch.
- Production: `PREVIEW_PUBLIC_ENABLED=true` is the launch switch; **leave it
  unset** until privacy, firewall, and end-to-end verification have passed and
  public launch is explicitly approved.
- Production also requires a server-side write-capable Redis REST endpoint and
  token in the Production environment. Existing Preview-only secrets do **not**
  automatically supply Production.

Preview verification: deploy the feature branch after setting
`PREVIEW_REDIS_TEST_ENABLED=true` for Preview. Use only fictional birth inputs.
Confirm requests 1-5 pass, request 6 responds 429 with Retry-After,
and a Redis outage/missing credentials responds 503 before chart calculation.
Check the deployed endpoint and logs; passing mocked unit tests alone does not
prove connectivity to the real Upstash database.

Creating or upgrading a Redis resource may have usage costs. Never commit credentials.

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

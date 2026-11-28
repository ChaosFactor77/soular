# Soular: Swiss Ephemeris calculation experiment

**Status: experimental, not deployed, not integrated with Soular's live website.**

This folder is an isolated test of natal-chart calculations. It intentionally does NOT
alter the application's birth form, database records, or Cosmyra's prompts. The live
branch remains `master`.

## Cost and licensing

No paid license is needed for local evaluation of this experiment. Swiss Ephemeris is
dual-licensed: AGPL and a paid professional license. The `@swisseph/node`
dependency itself is AGPL-3.0. Do not integrate this code into a public service
until a compliant distribution/source-sharing plan has been established. The
project owner has stated that buying the professional license is not an option.
A free, appropriately licensed alternative remains a fallback if the AGPL terms
do not fit Soular's intended public website.

Official licensing: https://www.astro.com/swisseph/swephinfo_e.htm

## Purpose

1. Convert a **verified birthplace time zone** and local birth time to UTC,
   accounting for historical time-zone and daylight-saving-time rules.
2. Use Swiss Ephemeris for planetary positions and Placidus house angles.
3. Refuse to pretend Swiss ephemeris data were used if the library falls back
   to another calculation mode.
4. Produce machine-readable **numbers only**; AI interpretation comes later.

The program requires pre-resolved latitude, longitude and IANA time zone.
It does not yet geocode a birthplace or handle disputed historical timezone
records. Missing birth times must never produce invented Ascendants or houses.

## Run locally

From this directory, with Node.js 22:

```sh
npm install
npm test
npm run demo
```

The supplied demo uses a fictional test case (1990-05-15 at 10:30 in New York).
A successful demo does **not** prove chart accuracy; results must be compared
against independent references and trusted test charts.

## Known unfinished work

- Check whether native package and ephemeris files install in Soular's target
  deployment environment; prefer server-only execution.
- Verify planetary coordinates numerically against independent reference charts.
- Verify timezone and geocoding for both normal dates and historical exceptions.
- Handle unknown or ambiguous birth times appropriately in the product.
- Implement Human Design's additional calculations separately, and compare
  gates, channels and centers against the Lyndell Stuart reference chart.
- Check application security, API authentication, usage limits, and licenses
  before any public launch.
- Obtain the owner's approval before changing the main website or deploying.

**No edits to live code or deployment settings are part of this experiment.**

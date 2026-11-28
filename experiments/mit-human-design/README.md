# Evaluation: MIT-licensed Human Design calculator

This is a **non-deployed, isolated comparison** on Soular's development branch.

Candidate: `free-human-design@2.0.0` (MIT, copyright notice required).
It uses `astronomia`, not Swiss Ephemeris, so it may avoid the AGPL
requirements of the existing Swiss Ephemeris prototype. License and
transitive dependencies still require final review.

`npm test` checks three fictional charts against independently generated
Swiss/Moshier reference longitudes (0.1-degree first-pass tolerance),
historical UTC conversions, and consistency of channels and centers.

This is NOT a complete accuracy certification. Before public use:

* Verify gate AND line values against trusted BodyGraphs, especially near
  line boundaries; keep all personal data outside this public repository.
* Reject nonexistent and ambiguous local times instead of silently shifting
  or choosing an offset; the candidate's Luxon parser needs an adapter.
* Validate birthplace using actual city coordinates and the historically
  correct IANA time zone; do NOT silently use a timezone's representative city.
* Confirm full 26 activations, channels, centers, Type, Strategy, Authority,
  Profile and Definition on trusted independent references.
* Review upstream package security, pinned dependencies, license notices,
  and regression behavior.
* Add server-side authentication and usage limits before enabling Cosmyra.
* Do not merge or deploy without explicit approval.

This folder does not change Soular's live website or existing application code.

## Lunar true-node accuracy investigation

The original candidate uses a short five-term analytic true-node formula. On
one fictional 1990 chart, its lunar node differed from the independent Moshier
true-node reference by **0.2474 degrees**, exceeding the agreed 0.1-degree
tolerance and potentially changing Human Design line assignments.

`node-corrected.cjs` is an experimental local wrapper: it derives the lunar
orbital ascending node from the Moon's position and velocity using
`astronomia`, then recalculates the North/South Node activations and all
derived BodyGraph properties. Other planets are not modified. This is NOT an
upstream fix, not a replacement for independent Swiss comparisons, and not
connected to the live site.

The corrected nodes must be checked independently, including *both* the
Personality and Design moments, multiple eras, and locations, before launch.

## Gate/line boundary correction and private reference validation

The MIT candidate's upstream mapping starts the gate wheel at 302° 02' 30"
for Gate 41, rather than 302° 00' 00" (2° Aquarius). Near a line boundary,
that 0.0416667° offset changes the resulting line. The isolated adapter in
`node-corrected.cjs` now remaps **all 26** planetary activations from their
longitudes using the conventional 302° Gate 41 anchor, in addition to its
geometric true-node correction. It also updates the returned hexagram/profile
fields and derived BodyGraph to avoid inconsistent outputs.

A trusted chart was privately compared against an independent Swiss Ephemeris
(Moshier mode) implementation using this same corrected mandala geometry.
The full 26 gate-line activations agreed. **No names, actual birth details,
reference PDF, or personal chart values are committed to this public repo**.
All public reproducible tests use fictional examples and generic boundaries.
The private comparison does not itself prove that the npm package has been run
end-to-end on the personal chart. This remains a production validation task,
as does handling nonexistent/ambiguous times and chart rendering.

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

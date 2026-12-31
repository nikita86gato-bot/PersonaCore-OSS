# Changelog

## Unreleased — proposed 0.2.0 experimental

Local development version: `0.2.0-dev.1`. No release or tag has been created.
The final version is pending remote tag/release verification and maintainer approval.

### Fixed

- Validate complete custom profiles before arithmetic; reject non-finite scales.
- Use the same custom base for proposals, record keys, bounds, decay, series,
  summarized changes, and final profiles. Saturation no longer records phantom shifts.
- Handle empty observations as explicit checkpoints without inventing evidence.
- Bound experience time, batches, observations, and cards before simulation.
- Bound JSON bytes before parsing, actions before replay, and action field lengths.
- Validate signals, evidence signs, identifiers, times, chronology, and half-life.
- Deep-freeze scenario fixtures and return independently owned schedules.
- Reject invalid complete histories even when inspecting an earlier time.
- Prevent huge finite clock inputs from leaving a non-finite clock remainder.

### Infrastructure and documentation

- Pin checkout v7.0.1 and setup-node v7.2.0 to verified full release commit SHAs.
- Disable checkout credential persistence and package manager caching; configure
  read-only CI on Node.js 22 and 24 with a job timeout.
- Add regression tests, bilingual Quick Start and CI links, an API contract,
  threat model, vulnerability reporting policy, and draft release/validation notes.
- Clarify that imported history is not proof of consent or provenance.

### Compatibility and migration

- Stricter validation rejects partial profiles, coercible strings, invalid signs,
  non-finite values, unbounded times, oversized imports and excessive histories
  that could previously be accepted or fail unpredictably.
- Complete a partial profile with `{...BASE, ...overrides}` and validate overrides.
  Bound data at the application boundary; do not silently truncate decision histories.
- Recompute custom-base experience outputs: they now use true baseline-relative
  bounds and decay rather than post-processing default-base output. These outputs
  are not the version-1 manual persistence format.
- Valid manual version-1 JSON within the new limits remains supported. The storage
  key and persistence schema version are unchanged.
- 0.2.0 is proposed instead of 0.1.1 because accepted input and custom-base
  semantics change. This remains an experimental tool, not a production-ready SDK.

### Independent audit follow-up (dev.1)

- Reject conflicting evidence identities and reuse of completed sessions in the low-level experience API.
- Deduplicate trial reinforcement by independent session and respect evidence expiry.
- Return undefined for unknown inherited target names; reject numeric-string and other coercible checkpoint inputs.
- Add four regression tests; all 95 tests passed independently on Node.js 24.24.0.

## 0.1.0

- Extracted the standalone deterministic Evolution Lab.
- Included synthetic scenarios, dialogue fixtures, profile control and replay.
- Added a dependency-free command-line example and automated tests.
- Added initial bilingual documentation and a proposed CI workflow.
- MIT-licensed standalone release.

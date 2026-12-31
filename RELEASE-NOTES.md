# Draft: PersonaCore OSS 0.2.0 — experimental

**Unpublished draft.** Local package version: `0.2.0-dev.1`. No release or tag has
been created. Remote tags/releases still need verification before selecting the
final version. Publishing and merging require maintainer approval.

This candidate strengthens the deterministic Evolution Lab's input boundaries
and fixes consistency when simulating a custom baseline. It remains an
experimental tool, not a production-ready SDK.

## Changes

- Reject malformed or incomplete profiles before arithmetic, preventing NaN scales.
- Calculate custom-base proposals, history keys, bounds, decay, series, and final
  profiles together. Saturated scales no longer produce phantom change records.
- Treat empty observation sessions as checkpoints without new evidence.
- Limit manual imports to 256 KiB UTF-8 and 256 actions; validate canonical action
  fields and replay before replacing a controller run.
- Bound experience to 730 days, 1,000 sessions/generated batches and 10,000
  observations/cards. Manual runs retain their 90-day horizon.
- Validate signals, evidence directions, identifiers, times and half-life.
- Deep-freeze scenario and comparison fixtures and isolate generated schedules.
- Prevent invalid histories from bypassing validation through historical inspection.
- Prevent huge clock ticks from poisoning playback state with a non-finite remainder.
- Add 22 regression tests; update bilingual README, API contract, threat model,
  private vulnerability reporting, and CI configuration.

- Reject conflicting evidence IDs, reused completed sessions and duplicate trial reinforcement; enforce the documented checkpoint and label contracts.

## Compatibility

0.2.0 is proposed because accepted input and custom-base semantics change. Use a
complete profile such as `{...BASE, initiative: 12}`. Recompute saved scripted
experience outputs against their custom base. Do not truncate histories to bypass
limits; preserve them outside the toolkit and handle size failures explicitly.

Valid version-1 manual histories within the new limits remain readable. The manual
storage key and persistence schema version are unchanged. Experience output is not
an importable manual run. Imported history is not proof of consent or authorship;
real integrations must obtain consent independently.

## Validation and release gates

- Node.js 22.22.1: 91 tests passed in dev.0, according to the original local validation.
- Node.js 24.24.0: 91/91 dev.0 and 95/95 dev.1 tests passed in independent local runs.
- `npm test`: exit 0. Direct per-file execution confirms individual case counts.
- `npm run demo`: exit 0; initiative 57 → 58 after approval → 57 after rollback.
- Workflow configured for Node.js 22 and 24, pinned official release commit SHAs,
  read-only contents permission, no persisted checkout credentials or npm cache.
- Node.js 22 execution of dev.1, a remote CI run, remote tag/release inventory, and Git
  history secret review remain pending. See [VALIDATION.md](VALIDATION.md).

Before publishing: verify version availability, run CI on both Node.js versions,
review the complete upstream history and final diff, verify private vulnerability
reporting availability, and obtain maintainer approval. No adoption statistics,
user testimonials, or performance claims are asserted.

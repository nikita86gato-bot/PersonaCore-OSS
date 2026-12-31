# Local validation of the experimental candidate

This document records local checks, not a production security certification or a
remote CI result. Work used the owner-supplied public repository archive. It has no
upstream Git history or tag metadata. The archive was copied to an isolated local
workspace; the supplied source copy was preserved.

## Prior candidate (dev.0): original local test results

Runtime: **Node.js 22.22.1**. The unchanged existing tests and added regression file
were executed individually to confirm case counts:

| File | Passed | Failed |
| --- | ---: | ---: |
| evolution/evolution.test.mjs | 39 | 0 |
| evolution/experience.test.mjs | 9 | 0 |
| evolution/replay.test.mjs | 25 | 0 |
| evolution/hardening.test.mjs | 18 | 0 |
| Total | 91 | 0 |

All four commands exited 0. `npm test` also exited 0. The local `node --test`
reporter lists four successful file processes rather than individual cases; the
direct runs above supply the individual count. `npm run demo` exited 0 and showed
initiative 57, proposed 58, approved 58, and rollback to 57.

Coverage includes all built-in experience topics, lengths and orderings from the
existing suite; new regressions cover invalid custom profiles, custom-base record
consistency and saturation/decay, empty observations, horizons/collection limits,
signal/direction/time/half-life validation, UTF-8 import boundaries, action limits
and schemas, failed-import atomicity, historical inspection, nested immutability,
output isolation and large clock ticks.

## Infrastructure and public data review

- The workflow YAML parses and its matrix, full 40-character Action SHA pins,
  read-only permissions, timeout and disabled credential persistence/cache were
  checked locally. Full Action SHAs were resolved from official release pages;
  sources are listed in [docs/CI.md](docs/CI.md).
- The code diff was reviewed for input handling, state ownership and trust
  boundaries. No confirmed additional security finding was identified in that
  scope. This is not a full audit of the Actions' bundled source or runner.
- Files in the public archive and prepared working tree were reviewed for private
  keys, common provider tokens, credential assignments, email addresses, local
  user paths and IP literals. All 27 working-tree files were checked; no matching
  candidates were found. Fixtures remain
  synthetic. This bounded pattern review does not prove that no secret can exist.
- No private project contents, credentials, personal conversations or deployment
  configuration were used. No network settings were changed.
- Workflow configuration assertions, local Markdown file links, and
  `git diff --check` passed. SHA-256 comparisons confirmed that all 18 files in the
  supplied archive remain identical to the local baseline import.

## Pending checks and limitations

- Node.js 24 was not installed in the original local runtime. See the independent
  dev.1 follow-up below for the newer local results. Remote CI is still pending.
- Remote tags/releases could not be enumerated. The final proposed version 0.2.0
  is conditional; the package uses the unpublished `0.2.0-dev.1` development version.
- The archive lacks upstream history. Its prior commits cannot be reviewed for
  secrets or confidential data, and its exact upstream commit is not established.
- GitHub private vulnerability reporting availability is unverified. SECURITY.md
  provides a fallback that requests a channel without exposing vulnerability details.
- Limits bound per-call work, not total application traffic or wall-clock latency.
  The toolkit has no authentication or proof of consent/provenance.
- No remote branch, PR, tag or release was published; no application was submitted.

The original dev.0 local branch is `fix/experimental-hardening`; dev.1 is a separate proposed source archive without Git history. Its baseline is a local archive
import, not the upstream main branch. Transfer the content patch onto a fresh
upstream branch and review compatibility before any future push; do not merge or
force-push the synthetic archive history into upstream.

## Changed files

- `.github/workflows/tests.yml`: pinned Actions, Node.js matrix and job limits.
- `evolution/engine.mjs`: shared-base calculation and validated state/import helpers.
- `evolution/experience.mjs`: profile validation, bounded sessions and empty observations.
- `evolution/scenarios.mjs`, `evolution/pairs.mjs`, `evolution/freeze.mjs`: frozen fixtures.
- `evolution/simulator.mjs`: safe clock saturation.
- `evolution/validation.mjs`: shared numeric and collection limits.
- `evolution/hardening.test.mjs`: regression cases.
- `package.json`: unpublished development version.
- `README.md`, `README.ru.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`,
  `RELEASE-NOTES.md`, `VALIDATION.md`, `docs/API.md`, `docs/THREAT-MODEL.md`,
  `docs/CI.md`: contracts, safety, compatibility, release preparation and validation.

## Independent audit follow-up (dev.1, 2026-12-31)

- Original input ZIP: 27 files, integrity check passed. On Node.js 24.24.0: dev.0 91/91 tests and demo passed.
- Additional probes found inconsistent reuse of an evidence ID, duplicate-session trial reinforcement, coercible checkpoint inputs, and inherited target names exposing non-label values.
- Proposed fixes in engine.mjs and simulator.mjs, with four additional regression tests in hardening.test.mjs. On Node.js 24.24.0: dev.1 95/95 tests and demo passed. The original source archive was not modified.
- Verified both CI Action commit SHAs against the official GitHub release links; this is not a full supply-chain audit. Pattern scan of original 27 source files found no common token prefixes, private-key headers, email addresses or local user paths.
- New development label 0.2.0-dev.1 is not a release/tag. No remote branch, PR, tag or release was published. Node.js 22 retest of dev.1 and actual PR CI are pending. Apply the source changes to a branch based on verified upstream main; do not replace Git history with archive history.

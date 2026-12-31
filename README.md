# PersonaCore OSS — Evolution Lab

[![Tests](https://github.com/nikita86gato-bot/PersonaCore-OSS/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/nikita86gato-bot/PersonaCore-OSS/actions/workflows/tests.yml)

**Experimental development snapshot · 0.2.0-dev.1 · MIT.** [Русский](README.ru.md)

A deterministic toolkit for exploring configurable AI assistant personalities. It
separates temporary simulated behavior from long-term proposed profile changes,
with review, explicit decisions, history, and rollback. It is an experimental tool,
not a production-ready SDK, AI model, complete assistant, or medical application.
It makes no claim that AI has emotions or consciousness.

## Quick Start

Use Node.js 22 or 24. After downloading and extracting the repository, open its
folder in a terminal and run:

```sh
npm test
npm run demo
```

No dependency installation, API keys, accounts, model provider, or network access
is needed to run the toolkit. The demo uses a synthetic seven-day scenario:
initiative **57 → proposed 58 → approved 58 → rolled back 57**.
The CI badge shows the remote main branch, not unpublished local changes.

## What is included

- Seven virtual scenarios and seven bounded, decaying behavior dimensions.
- Sixteen profile scales, locked settings, and protected core invariants.
- Evidence origin/session deduplication, age weighting, and conflict checks.
- Manual preview, approval/rejection, evidence revocation, replay, and rollback.
- A separate scripted experience simulator with synthetic dialogue fixtures.
- Strict profile/input validation, bounded import and simulation, immutable scenarios.
- Deterministic unit, replay, persistence, and regression tests.

```js
import {BASE} from './evolution/engine.mjs';
import {simulate} from './evolution/experience.mjs';

const result = simulate(
  {version: 3, scenario: 'creative', order: 'natural', length: 100},
  [],
  {...BASE, initiative: 12},
);
console.log(result.profile.traits.initiative);
```

Custom bases require a complete validated profile. Records, proposal keys, series,
and final values use that same base. The experience simulator follows scripted
fixture decisions automatically; it does not obtain approval from a real user.
Fixtures and some labels remain in Russian; localization is incomplete.

## Limits and safety

Manual run imports accept at most **256 KiB of UTF-8 JSON** and **256 actions**.
Manual runs end at 90 virtual days; experience ends at 730 days, with at most
1,000 sessions/generated batches and 10,000 observations/cards per path.
See the [API contract](docs/API.md) for precise inclusive limits and schemas.

**Importing history is not proof of user consent**, authorship, or authorization.
A valid replay proves internal consistency only. A host must establish consent
independently and provide authentication, safe rendering, isolated storage,
retention/deletion rules, and appropriate resource controls.

Passing tests demonstrates software behavior, not psychological validity, clinical
benefit, real-world model performance, or production security. Parameter thresholds
are experimental. Do not put real conversations, credentials, or personal profiles
in public fixtures or issue reports.

## Documentation and development

| File | Purpose |
| --- | --- |
| [API contract](docs/API.md) | Modules, schemas, units, validation, limits, and ownership |
| [Threat model](docs/THREAT-MODEL.md) | Trust boundaries, controls, and remaining risks |
| [Security policy](SECURITY.md) | Private vulnerability reporting |
| [CI](docs/CI.md) | Node.js matrix and verified Action SHA pins |
| [Validation](VALIDATION.md) | Actual local results and pending remote checks |
| [Changelog](CHANGELOG.md) | Changes and compatibility notes |
| [Draft release notes](RELEASE-NOTES.md) | Unpublished experimental release candidate |
| [Contributing](CONTRIBUTING.md) | Synthetic fixtures and contribution expectations |

Source modules are in `evolution/`; `demo.mjs` is the executable example. There are
no npm dependencies. CI is configured for Node.js 22 and 24. This development
snapshot is not a published release; the final version and tag require verification
of existing remote tags/releases and maintainer approval.

## License

[MIT](LICENSE).

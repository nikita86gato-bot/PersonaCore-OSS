# PersonaCore OSS — Evolution Lab

**Experimental release · 0.1.0 · MIT License.**

An experimental, deterministic toolkit for developers exploring configurable AI assistant personalities. It separates temporary simulated behavior from long-term proposed profile changes and lets a human review, approve or reverse changes.

The aim is reusable, auditable personalization rather than unsolicited or opaque changes to an assistant's character. This is a simulation toolkit, not an AI model, a complete assistant, a medical application, or a claim that AI has emotions or consciousness.

## Quick start

Requires Node.js 22 or newer. No npm dependencies, accounts, API keys, model providers or network access are required.

```sh
npm run demo
npm test
```

The example advances seven virtual days in a synthetic scenario, presents a one-point change in initiative, approves it, and rolls it back.

## What is included

- Seven virtual scenarios, from everyday interaction to disagreement and conflicting evidence.
- Seven temporary behavior dimensions with bounded, decaying responses.
- Sixteen configurable personality parameters and protected invariants.
- Distinct evidence origins and sessions, age weighting and conflict checks.
- Preview, explicit decisions, version records, restoration and rollback.
- A separate scripted experience simulation using synthetic dialogue fixtures, without model inference.
- Reproducible tests for deterministic replay, boundaries, conflicts, persistence and locked settings.

The supplied fixtures and source code contain Russian labels and examples. English developer-facing documentation is an initial draft; localization is not complete.

## Structure

| Module | Responsibility |
|---|---|
| evolution/engine.mjs | Deterministic state, evidence, decisions and snapshots |
| evolution/scenarios.mjs | Virtual time, synthetic stimuli and parameter definitions |
| evolution/simulator.mjs | Simulation controller and injected storage interface |
| evolution/dialogues.mjs | Synthetic dialogue fixtures |
| evolution/experience.mjs | Encoded experience and scripted simulation |
| evolution/pairs.mjs | Rubrics for future comparative evaluation |
| evolution/*.test.mjs | Unit and replay tests |
| demo.mjs | Minimal executable demonstration |

## Limits and safety

Parameter values and thresholds are experimental. Passing tests demonstrates software behavior, not psychological validity, clinical benefit, real-world model performance or security in a production deployment. The experience simulator applies fixed scripted decisions; it must not be interpreted as permission for automatic changes in a production assistant.

No personal conversations, model credentials, network integrations, downloaded research publications or private deployment history are required. The package is not yet a production SDK. Any integration with a real assistant should introduce independent security, consent, data-retention and behavioral evaluations.

## Proposed next steps

- Add an English version of fixtures and API documentation.
- Add a small standalone browser demonstration and public issue templates.
- Invite real developer feedback and track adoption honestly.
- Assess separate research-backed micro-habit and self-reflection modules for future inclusion, including source rights and appropriate boundaries.

## License

Released under the [MIT License](LICENSE).

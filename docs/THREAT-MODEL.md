# Threat model

## Scope and trust boundaries

The toolkit runs deterministic synthetic scenarios in the caller's JavaScript
process. It has no model inference, built-in network requests, authentication,
telemetry, encryption, or remote storage. `Simulator` uses only an optional storage
adapter supplied by the caller. The adapter and application code are trusted.

Assets are profile integrity, replay consistency, deterministic fixtures, bounded
resource use, and any data a host chooses to store. The toolkit does not protect
secrets inside a compromised process. Public examples must remain synthetic.

Treat JSON files, persisted strings, action histories, and external observations
as untrusted data. The JavaScript object APIs assume ordinary data objects, not
hostile executable getters, proxies, or monkey-patched built-ins. Executing
untrusted JavaScript requires a separate isolation boundary.

## Threats and controls

| Threat | Control | Remaining limitation |
| --- | --- | --- |
| Oversized JSON or history | UTF-8 byte limit before JSON parsing; action count and field limits before replay | A caller may already have loaded a huge file; bound reads at the application boundary too |
| Invalid numbers, signals or decay | Strict types, finite values, bounded integer time, known signals and targets, signed evidence | Thresholds are experimental, not evidence of behavioral validity |
| Unbounded virtual time or observation volume | Finite horizons and collection limits before simulation | Work is synchronous; repeated allowed calls can still consume CPU |
| Forged or reordered decisions | Action schema, chronological checks and deterministic proposal replay | A coherent forged history can pass; there is no authentication or provenance verification |
| Fixture mutation | Deeply frozen scenarios and horizons; fresh schedules and copied experience input | Caller-owned result objects remain mutable |
| Base/history mismatch | One validated custom base for proposals, bounds, decay, records and output | Scripted experience results are not compatible with the manual run JSON format |
| Corrupt import replacing a controller run | Restore completes before controller mutation or persistence | Storage adapter failures and application mutations need host handling |
| Compromised CI dependency | Actions pinned to verified release commit SHAs; read-only contents permission; no persisted Git credentials | SHA pinning does not audit an action or prevent runner/platform compromise |

## Consent and integration responsibilities

Importing history is not proof of user consent. An `accept` entry establishes only
that the simulation can replay a decision. It does not establish who made it,
whether a real user understood it, or whether the choice remains authorized.
Scripted experience automatically follows fixed fixture decisions and must never
be used as authorization to change a real assistant.

A host must provide authentication, independent consent and authorization, storage
isolation, retention and deletion controls, and safe output rendering. Never
execute imported strings or render them as HTML. Limit file reads before passing
strings to `restore`; consider a worker/process and application rate limits for
untrusted workloads. The storage comparison helps avoid stale-tab overwrites but
is not an atomic transaction or a multi-user access-control system.

Passing tests and a pattern scan do not establish production security. This work
does not validate psychological claims, clinical outcomes, or real model behavior.

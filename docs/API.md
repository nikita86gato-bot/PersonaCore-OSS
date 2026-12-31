# Experimental API contract

Node.js 22 or 24, ECMAScript modules, no npm dependencies. Import source modules
directly. `package.json` remains `private: true` to prevent accidental npm publishing.
The development version is not a published release. Errors are synchronous
exceptions; exact messages and localization are not a stable interface.

## Units and validation

`DAY = 1440`: all virtual timestamps are integer **minutes**, not Unix timestamps.
Evidence half-life is a finite positive number in **days**; it may be fractional.
No numeric string coercion is performed. Profiles have exactly the 16 own,
enumerable keys in `BASE`, with integer values from 0 to 100. Partial profiles,
extra enumerable keys, arrays, `NaN`, infinities and fractional scales are rejected.
Supply `{...BASE, initiative: 12}` when changing only one baseline value.

`LIMITS`, exported by `engine.mjs`, is frozen:

| Limit | Value |
| --- | --- |
| Imported JSON | 262,144 UTF-8 bytes (256 KiB), inclusive |
| Manual history actions | 256, inclusive |
| Proposal key | 1–4,096 JavaScript string code units |
| String evidence/session identifiers and revoke IDs | 1–256 code units |
| Manual run time | 0–129,600 minutes (90 days), inclusive |
| Experience and low-level numeric helper time | 0–1,051,200 minutes (730 days), inclusive |
| Experience sessions or generated batches | 1,000 per call; empty lists allowed |
| Events/observations and cards | 10,000 each per experience path; helper collections also bounded to 10,000 |

Collections must be dense arrays, without extra enumerable properties. All events
are checked even if they are too old or too far in the future to affect a result.
String evidence origins/session identifiers or positive safe integers are accepted
by low-level helpers; `encode` uses positive safe integer origins and sessions.
Evidence direction must be exactly `-1` or `1`. `boundedTraitStep` also accepts a
finite signed magnitude, reduces it to its sign, and accepts zero for no change.

## Manual runs: `evolution/engine.mjs`

```js
import {newRun, advance, inspect, apply, restore} from './evolution/engine.mjs';
import {DAY} from './evolution/scenarios.mjs';

let run = advance(newRun('ideas'), 7 * DAY);
const proposal = inspect(run).proposals.find(p => p.target === 'initiative');
run = apply(run, {type: 'accept', key: proposal.key});
const restored = restore(JSON.stringify(run));
run = apply(restored, {type: 'rollback', id: inspect(restored).records.at(-1).id});
```

| Export | Contract |
| --- | --- |
| `newRun(scenario = 'calm')` | Creates `{version: 1, scenario, time: 0, actions: []}` for a known string scenario |
| `advance(run, time)` | Validates the run and moves time forward or leaves it equal, up to 90 days |
| `inspect(run, time = run.time)` | Validates the entire run, then returns a snapshot at a nonfuture time; does not accept decisions |
| `apply(run, command)` | Validates and returns a new run with one decision at current run time; old run is not mutated |
| `restore(serialized)` | Validates a JSON string and replays all actions before returning a canonical run |
| `profileSnapshot(traits)` | Validates and copies the full profile; adds copies of core and locked lists |
| `dynamicState(events, time)` | Bounded temporary dynamics from `{time, signal}` events; signal must be a key of `SIGNALS` |
| `evidenceBalance(cards, time, halfLife)` | Weighted balance from `{time, origin, session, direction}`; first origin/session wins, future and expired cards do not count |
| `boundedTraitStep(target, before, direction, time, changes, base = BASE)` | At most one point, within five of the validated base and 0–100; two recent changes exhaust the seven-day budget; `changes` contains nonfuture `{time}` entries |
| `targetLabel(target)` | Display label for a known target, otherwise `undefined` |
| `validateLocked(locked)` | Validates a dense array of known trait/track names (up to 20 entries); duplicates have no additional effect |

Manual commands are `{type:'accept'|'reject', key}`,
`{type:'revoke', id: <string card ID>}`, or
`{type:'rollback', id: <positive safe integer record ID>}`.
Proposal keys come from `inspect`; stale or fabricated keys are rejected.

The JSON envelope is `{version:1, scenario:<known string>, time:<minutes>, actions:[]}`.
Each action also contains `time`, nondecreasing and no greater than the run's time.
Only canonical envelope and action fields are retained by `restore`; unknown
fields are discarded. Bad versions, action kinds, field types, chronology,
unavailable cards/records and replay-inconsistent decisions are rejected.
`restore` is not a merge operation and does not import arbitrary events or profiles.
Existing valid version-1 histories within the new limits remain supported.

`BASE`, `CORE`, `LOCKED`, `DYNAMICS`, `VERSION`, and `LIMITS` describe defaults and
schema constants. Manual runs always use `BASE`; custom bases are for experience
simulation. Shared run/result objects are not frozen: callers should not mutate
previous runs or assume returned data is an access-control boundary.

## Scripted experience

`simulate(spec, locked = [], base = BASE)` in `experience.mjs` accepts exactly
`{version:3, scenario, order, length}`. `TOPICS`, `ORDERS`, and `LENGTHS` in
`dialogues.mjs` enumerate supported choices; lengths are 50, 100, 300 or 1000
synthetic dialogue lines. `dialogue(spec)` returns fresh fixture sessions and
`validateSpec(spec)` checks the selection.

`encode({action, result, origin}, session, time)` accepts only these outcome pairs:

| Action | Result |
| --- | --- |
| discuss | neutral |
| suggest | useful, missed |
| check | caught, redundant |
| challenge | verified |
| paper | verified, refuted |
| print, sky | discovery |
| demand | praise |

`accumulate(sessions, locked = [], base = BASE)` accepts sessions shaped as
`{start, session?, observations, spacing?}`. Observations contain the encode fields
and may provide `session` when the enclosing session omits it. Default spacing is
10 integer minutes; custom spacing must be a positive safe integer. Each checkpoint
is five minutes after the last event; for empty observations it is `start + 5`.
Subsequent session starts must be strictly after the previous checkpoint.
An explicit session ID, even on an empty session, cannot be reused after completion.
Within one batch, each session contributes at most one vote per target; conflicting
votes withhold change except for the special view-refutation rule.

Long gaps over 60 days add empty checkpoints every 30 days; these count toward the
1,000 generated-batch limit. The final checkpoint must fit within 730 days. An empty
session creates no evidence but can trigger existing experience decay. An empty
session list produces the initial profile and dynamics.

`experiencePath(batches, locked = [], base = BASE)` in `engine.mjs` is the lower-level
equivalent: `{time, line, events}` batches, strictly increasing checkpoints; event
times strictly increase across and within batches and never exceed their checkpoint.
`line` is a nonnegative safe integer display counter. Events have a known signal,
session identity, and cards with `{target, id, origin, direction}`. Targets are keys
of `BASE`, `TRACKS`, or `interest:sky`. Input events/cards are validated and copied. Session identifiers may recur within
a batch but cannot recur after that batch has completed. An evidence ID must
refer to one target, origin and direction throughout the run; conflicting reuse
is rejected. Repeated identical evidence does not increase weight. Trial
reinforcement requires distinct sessions within the evidence age window. Use
accumulate for higher-level vote normalization; low-level events are expected to
be prepared observations.

The return value includes `profile`, `series`, `records`, `items`, `dynamics`, and
`conflicts`; accumulate/simulate also add vote counts, `line`, and `changes`.
Records, proposal keys, series and changes all use the same custom baseline,
including saturation and decay. Long-term changes here follow scripted automatic
decisions. They are experimental outputs, not user approvals. These outputs cannot
be loaded as manual run JSON. Imported history is not proof of consent.

## Fixtures and controller

`SCENARIOS` and its nested objects/arrays are deeply frozen. `HORIZONS`, `TRAITS`,
`TRACKS`, and `SIGNALS` are immutable constants; `schedule(id)` returns a fresh
event/card tree. Labels and dialogue text remain partly Russian. `pairs.mjs`
contains deeply frozen synthetic comparison rubrics, not measured model outcomes.

`Simulator(store?)` supports a synchronous `getItem(key)` / `setItem(key, value)`
adapter. `serialize`, `load`, `reset`, `start`, `pause`, `tick(seconds)`,
`checkpoint(day)`, `command(command)`, and `snapshot` manage a manual run.
`checkpoint` uses numeric **days** without coercion; `tick` takes elapsed **seconds** and uses a positive,
finite `speed` multiplier. Nonpositive/nonfinite seconds are ignored; huge finite
ticks saturate at day 90. A failed `load` leaves the run, playback state and storage
unchanged. Storage failures are reflected in `saved`/`message`; they are not a
transaction guarantee. The exported `STORAGE_KEY` retains its version-1 value.

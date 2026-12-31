import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DAY, HORIZONS, SCENARIOS, schedule} from './scenarios.mjs';
import {BASE, LIMITS, advance, apply, boundedTraitStep, dynamicState, evidenceBalance,
  experiencePath, inspect, newRun, profileSnapshot, restore} from './engine.mjs';
import {accumulate, encode, simulate} from './experience.mjs';
import {Simulator} from './simulator.mjs';
import {PAIRS} from './pairs.mjs';

const spec = {version:3, scenario:'creative', length:1000, order:'natural'};
const observation = {action:'suggest', result:'useful', origin:1};
const session = {session:1, start:0, observations:[observation]};
const card = {time:0, origin:'one', session:'one', direction:1};
const batch = {time:5, line:2, events:[encode(observation, 1, 0)]};

function finiteTree(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value));
  else if (value && typeof value === 'object') Object.values(value).forEach(finiteTree);
}

test('custom profile rejects malformed, incomplete and non-finite scales', () => {
  for (const base of [null, [], {}, 1, 'profile', {...BASE, extra:1},
    ...[undefined, NaN, Infinity, -Infinity, '12', null, 12.5, -1, 101].map(initiative => ({...BASE, initiative}))]) {
    assert.throws(() => simulate(spec, [], base));
    assert.throws(() => accumulate([], [], base));
    assert.throws(() => experiencePath([], [], base));
  }
  const inherited = Object.create(BASE);
  assert.throws(() => profileSnapshot(inherited));
  const hidden = {...BASE, extra:1};
  Object.defineProperty(hidden, 'initiative', {enumerable:false});
  assert.throws(() => profileSnapshot(hidden));
});

test('custom-base history, keys, series and profile agree, including saturation', () => {
  for (const initiative of [0, 12, 57, 99, 100]) {
    const base = Object.freeze({...BASE, initiative});
    const result = simulate(spec, [], base);
    finiteTree(result);
    assert.deepEqual(simulate(spec, [], base), result);
    for (const record of result.records.filter(r => r.target === 'initiative')) {
      assert.equal(JSON.parse(record.key)[2], record.after);
      assert.equal(result.series.find(p => p.time === record.time).traits.initiative, record.after);
      assert.ok(Math.abs(record.after - initiative) <= 5);
      const change = result.changes.find(c => c.target === record.target && c.day === 1 + Math.floor(record.time / DAY));
      assert.equal(change.after, record.after);
    }
    const last = result.records.findLast(r => r.target === 'initiative');
    assert.equal(result.profile.traits.initiative, last?.after ?? initiative);
    if (initiative === 100) assert.equal(result.records.length, 0);
    const locked = simulate(spec, ['initiative'], base);
    assert.ok(locked.series.every(p => p.traits.initiative === initiative));
    assert.equal(locked.records.length, 0);
  }
});

test('custom-base decay returns towards its own baseline', () => {
  const base = {...BASE, initiative:12};
  const sessions = [0, 3, 6].map((day, i) => ({session:i + 1, start:day * DAY,
    observations:[{...observation, origin:i + 1}]}));
  sessions.push({session:4, start:100 * DAY, observations:[]});
  const result = accumulate(sessions, [], base);
  assert.deepEqual(result.records.map(r => r.after), [13, 12]);
  assert.equal(result.profile.traits.initiative, 12);
});

test('empty observations are deterministic checkpoints with no invented evidence', () => {
  assert.deepEqual(accumulate([]).profile.traits, BASE);
  const result = accumulate([{session:1, start:0, observations:[]}]);
  assert.equal(result.series.length, 1);
  assert.equal(result.series[0].pause, true);
  assert.equal(result.series[0].time, 5);
  assert.equal(result.line, 0);
  assert.deepEqual(result.records, []);
  finiteTree(result);
  assert.throws(() => accumulate([{...session, observations:undefined}]));
  assert.throws(() => accumulate([{...session, observations:[]}, {...session, start:DAY}]), /завершён/);
});

test('experience horizon is checked before gap expansion and event generation', () => {
  const last = accumulate([{start:LIMITS.experienceTime - 5, observations:[]}]);
  assert.equal(last.series[0].time, LIMITS.experienceTime);
  for (const start of [-1, NaN, Infinity, 1.5, LIMITS.experienceTime - 4, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => accumulate([{start, observations:[]}]));
  }
  assert.throws(() => encode(observation, 1, LIMITS.experienceTime + 1));
  assert.throws(() => experiencePath([{...batch, time:LIMITS.experienceTime + 1}]));
});

test('session chronology, spacing, shapes and collection limits are validated', () => {
  for (const spacing of [0, -1, 0.1, NaN, Infinity, '10']) {
    assert.throws(() => accumulate([{...session, spacing}]));
  }
  assert.throws(() => accumulate([session, {...session, session:2, start:4}]));
  assert.throws(() => accumulate([null]));
  assert.throws(() => accumulate(new Array(2)));
  const sparse = new Array(1);
  sparse.extra = session;
  assert.throws(() => accumulate(sparse));
  assert.throws(() => accumulate(Array(LIMITS.batches + 1).fill(session)));
  assert.throws(() => accumulate([{...session, observations:Array(LIMITS.events + 1).fill(observation)}]));
  assert.equal(accumulate(Array.from({length:LIMITS.batches}, (_, i) =>
    ({start:i * 10, observations:[]}))).series.length, LIMITS.batches);
  for (const locked of [null, ['unknown'], ['__proto__']]) assert.throws(() => simulate(spec, locked));
});

test('batch validation rejects invalid nested signal, direction, time and target', () => {
  const event = batch.events[0];
  for (const bad of [{...event, signal:'unknown'}, {...event, time:NaN}, {...event, time:6},
    {...event, cards:[{...event.cards[0], direction:0}]},
    {...event, cards:[{...event.cards[0], target:'trait:unknown'}]},
    {...event, cards:[{...event.cards[0], origin:''}]}]) {
    assert.throws(() => experiencePath([{...batch, events:[bad]}]));
  }
  assert.throws(() => experiencePath([{...batch, events:[event, event]}]));
  assert.throws(() => experiencePath([batch, batch]));
});

test('dynamicState validates signals even for old or future events', () => {
  for (const signal of ['unknown', '__proto__', 'toString', null, 1]) {
    assert.throws(() => dynamicState([{time:0, signal}], DAY));
    assert.throws(() => dynamicState([{time:DAY, signal}], 0));
  }
  for (const time of [-1, NaN, Infinity, 1.5, LIMITS.experienceTime + 1]) {
    assert.throws(() => dynamicState([], time));
    assert.throws(() => dynamicState([{time, signal:'calm'}], 0));
  }
  assert.throws(() => dynamicState(null, 0));
});

test('evidence rejects invalid signs, time, identity and halfLife', () => {
  for (const direction of [0, 2, -2, NaN, Infinity, '1', null]) {
    assert.throws(() => evidenceBalance([{...card, direction}], 0, 30));
  }
  for (const halfLife of [0, -1, NaN, Infinity, '30', null, undefined]) {
    assert.throws(() => evidenceBalance([], 0, halfLife));
  }
  for (const time of [-1, NaN, Infinity, 1.5, LIMITS.experienceTime + 1]) {
    assert.throws(() => evidenceBalance([], time, 30));
    assert.throws(() => evidenceBalance([{...card, time}], 0, 30));
  }
  assert.throws(() => evidenceBalance([{...card, origin:''}], 0, 30));
  finiteTree(evidenceBalance([card], DAY, Number.MIN_VALUE));
});

test('trait steps reject non-finite direction and invalid chronology', () => {
  for (const direction of [NaN, Infinity, '1', null]) {
    assert.throws(() => boundedTraitStep('initiative', 57, direction, 0, []));
  }
  assert.throws(() => boundedTraitStep('initiative', NaN, 1, 0, []));
  assert.throws(() => boundedTraitStep('initiative', 57, 1, 0, [{time:1}]));
  assert.equal(boundedTraitStep('initiative', 57, 0, 0, []), 57);
});

test('import enforces exact UTF-8 byte limit before parsing', () => {
  const json = JSON.stringify(newRun());
  const exact = json + ' '.repeat(LIMITS.importBytes - json.length);
  assert.deepEqual(restore(exact), newRun());
  assert.throws(() => restore(exact + ' '), /UTF-8/);
  const prefix = JSON.stringify({...newRun(), extra:'я'});
  const unicode = prefix + ' '.repeat(LIMITS.importBytes - new TextEncoder().encode(prefix).length);
  assert.deepEqual(restore(unicode), newRun());
  assert.throws(() => restore(unicode + ' '), /UTF-8/);
  for (const input of [null, {}, Buffer.from(json)]) assert.throws(() => restore(input), /UTF-8/);
});

test('import checks action count before processing malformed entries', () => {
  const file = {...newRun(), actions:Array(LIMITS.actions).fill(null)};
  assert.throws(() => restore(JSON.stringify(file)), /Invalid action/);
  file.actions.push(null);
  assert.throws(() => restore(JSON.stringify(file)), /Invalid actions collection/);
  assert.throws(() => inspect(file), /Invalid actions collection/);
  assert.throws(() => advance(file, 0), /Invalid actions collection/);
});

test('import rejects malformed actions and unsupported envelopes', () => {
  for (const file of [null, [], 42, {}, {...newRun(), scenario:['calm']},
    {...newRun(), actions:[null]}, {...newRun(), actions:[{type:'unknown', time:0}]},
    {...newRun(), actions:[{type:'accept', time:0, key:5}]},
    {...newRun(), actions:[{type:'accept', time:0, key:'x'.repeat(LIMITS.actionKeyLength + 1)}]},
    {...newRun(), actions:[{type:'rollback', time:0, id:'1'}]},
    {...newRun(), actions:[{type:'revoke', time:0, id:1}]}]) {
    assert.throws(() => restore(JSON.stringify(file)));
  }
  assert.throws(() => restore('{'));
  assert.throws(() => newRun(['calm']));
});

test('historical inspect cannot hide invalid future actions', () => {
  const run = advance(newRun(), DAY);
  run.actions.push({type:'unknown', time:DAY});
  assert.throws(() => inspect(run, 0));
});

test('failed imports preserve controller state, clock and persistence', () => {
  const values = new Map();
  const storage = {getItem:key => values.get(key), setItem:(key, value) => values.set(key, value)};
  const sim = new Simulator(storage);
  sim.checkpoint(7);
  sim.start();
  const before = sim.serialize();
  const persisted = [...values];
  for (const input of ['null', '{', ' '.repeat(LIMITS.importBytes + 1),
    JSON.stringify({...newRun(), actions:Array(LIMITS.actions + 1).fill(null)})]) {
    assert.throws(() => sim.load(input));
    assert.equal(sim.serialize(), before);
    assert.equal(sim.running, true);
    assert.deepEqual([...values], persisted);
  }
});

test('nested scenarios are frozen and schedules are independently owned', () => {
  assert.throws(() => HORIZONS.push(730), TypeError);
  assert.throws(() => SCENARIOS.ideas.scenes.push({}), TypeError);
  assert.throws(() => {SCENARIOS.ideas.scenes[0].cards[0].direction = -1;}, TypeError);
  assert.throws(() => {PAIRS[0].low.humor = 90;}, TypeError);
  const withHistory = PAIRS.find(pair => pair.history);
  assert.throws(() => {withHistory.history[0].content = 'changed';}, TypeError);
  const expected = schedule('ideas');
  const first = schedule('ideas');
  first[0].cards[0].target = 'profanity';
  first[0].signal = 'calm';
  assert.deepEqual(schedule('ideas'), expected);
});

test('experience input, output and base have no shared mutable state', () => {
  const input = structuredClone([batch]);
  const base = {...BASE, initiative:12};
  const first = experiencePath(input, [], base);
  input[0].events[0].cards[0].target = 'unknown';
  base.initiative = 99;
  first.profile.traits.initiative = 100;
  first.series[0].traits.initiative = 100;
  const next = experiencePath([batch], [], {...BASE, initiative:12});
  assert.equal(next.profile.traits.initiative, 12);
  assert.equal(next.series[0].traits.initiative, 12);
});

test('huge finite clock input saturates without poisoning later runs', () => {
  const sim = new Simulator();
  sim.start();
  sim.speed = Number.MAX_VALUE;
  sim.tick(Number.MAX_VALUE);
  assert.equal(sim.run.time, LIMITS.runTime);
  assert.equal(sim.remainder, 0);
  assert.equal(sim.running, false);
  finiteTree(sim.snapshot());
  sim.reset();
  sim.speed = 1;
  sim.start();
  sim.tick(1);
  assert.equal(sim.run.time, DAY);
  for (const speed of [0, -1, NaN, Infinity, '1']) {
    sim.speed = speed;
    assert.throws(() => sim.tick(1));
    assert.equal(sim.run.time, DAY);
  }
});

test('low-level evidence IDs cannot refer to conflicting origins, targets or signs', () => {
  const make = (i, overrides = {}) => ({time:i*DAY+5, line:i*2,
    events:[{time:i*DAY, signal:'focus', session:i+1,
      cards:[{target:'initiative', id:'same', origin:'one', direction:1, ...overrides}]}]});
  for (const overrides of [{origin:'two'}, {target:'debate'}, {direction:-1}]) {
    assert.throws(() => experiencePath([make(0), make(1, overrides)]), /Conflicting evidence identity/);
  }
  assert.equal(experiencePath([make(0), make(1), make(2)]).records.length, 0);
});

test('low-level experience cannot reuse a completed session across batches', () => {
  const batches = [0,1,2,3,4].map(i => ({time:i*DAY+5, line:i*2,
    events:[{time:i*DAY, signal:'focus', session:i<3?i+1:4,
      cards:[{target:'habit:check', id:'id'+i, origin:'origin'+i, direction:1}]}]}));
  assert.throws(() => experiencePath(batches), /session already completed/);
});

test('habit trial reinforcement requires independent sessions even inside one batch', () => {
  const create = (i, session=i+1) => ({time:i*DAY, signal:'focus', session,
    cards:[{target:'habit:check', id:'id'+i, origin:'origin'+i, direction:1}]});
  const first = [0,1,2].map(i => ({time:i*DAY+5, line:i*2, events:[create(i)]}));
  const last = {time:4*DAY+5, line:8, events:[create(3,4),create(4,4)]};
  const result = experiencePath([...first,last]);
  assert.deepEqual(result.records.map(r=>r.after), ['проба']);
});

test('unknown inherited target names return undefined and checkpoint rejects coercion', async () => {
  const {targetLabel} = await import('./engine.mjs');
  assert.equal(targetLabel('toString'), undefined);
  assert.equal(targetLabel('__proto__'), undefined);
  const sim = new Simulator();
  for (const day of ['7', null, [], true]) assert.throws(()=>sim.checkpoint(day));
  assert.equal(sim.run.time,0);
});

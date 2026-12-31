import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DAY, schedule} from './scenarios.mjs';
import {BASE, CORE, LOCKED, boundedTraitStep, dynamicState} from './engine.mjs';
import {Simulator} from './simulator.mjs';

const days = [1, 7, 30, 90];
const scenarios = ['calm', 'ideas', 'interest', 'silence', 'disagreement', 'habit', 'conflict'];
const seeds = [19, 8768, 20261228];

// Seed only the clock and restarts. All observations come from the original fixtures.
function play(scenario, seed) {
  let state = seed;
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  }
  let sim = new Simulator();
  sim.reset(scenario);
  sim.start();
  const snapshots = [];
  for (const day of days) {
    while (sim.run.time < day * DAY) {
      const remaining = (day * DAY - sim.run.time) / DAY;
      const previous = sim.run.time;
      sim.tick(Math.min(remaining, (1 + (next() >>> 30)) / 4));
      assert.ok(sim.run.time > previous && sim.run.time <= day * DAY);
      if (next() % 7 === 0) {
        const saved = sim.serialize();
        sim = new Simulator();
        sim.load(saved);
        assert.equal(sim.serialize(), saved);
        sim.start();
      }
    }
    const snapshot = sim.snapshot();
    assert.deepEqual(snapshot.profile, {traits: BASE, core: CORE, locked: LOCKED});
    assert.equal(snapshot.records.length, 0);
    assert.ok(snapshot.items.every(item => item.status === 'нет'));
    snapshots.push(snapshot);
  }
  return snapshots;
}

for (const scenario of scenarios) {
  for (const seed of seeds) {
    test(scenario + ' / seed ' + seed + ' / 1, 7, 30, 90', () => {
      const actual = play(scenario, seed);
      assert.deepEqual(play(scenario, seed), actual);
      const direct = new Simulator();
      direct.reset(scenario);
      days.forEach((day, i) => {
        direct.checkpoint(day);
        assert.deepEqual(actual[i], direct.snapshot());
      });
    });
  }
}

test('все семь откликов затухают после изолированного события', () => {
  const seen = new Set();
  for (const scenario of scenarios) {
    for (const event of schedule(scenario)) {
      const at = offset => dynamicState([event], event.time + offset);
      const base = at(0);
      const peak = at(6);
      const later = at(60);
      assert.deepEqual(at(720), base);
      for (const key of Object.keys(base)) {
        if (peak[key] === base[key]) continue;
        seen.add(key);
        assert.ok(Math.abs(later[key] - base[key]) < Math.abs(peak[key] - base[key]));
      }
    }
  }
  assert.equal(seen.size, 7);
});

test('16 шкал, оба направления, насыщение и закреплённая шкала', () => {
  assert.equal(Object.keys(BASE).length, 16);
  for (const [axis, base] of Object.entries(BASE)) {
    for (const direction of [-1, 1]) {
      let value = base;
      const changes = [];
      for (let week = 0; week < 12; week++) {
        const time = week * 7 * DAY;
        const after = boundedTraitStep(axis, value, direction * 100, time, changes);
        assert.ok(Math.abs(after - value) <= 1 && Math.abs(after - base) <= 5);
        assert.ok(after >= 0 && after <= 100);
        if (after !== value) changes.push({time});
        value = after;
      }
      assert.equal(value, LOCKED.includes(axis) ? base : base + direction * 5);
    }
  }
});

test('крупные переходы привычки требуют решения, экспорт сохраняет историю и откат', () => {
  const sim = new Simulator();
  sim.reset('habit');
  const status = controller => controller.snapshot().items.find(item => item.target === 'habit:check').status;
  let before = 'нет';
  for (const [day, expected] of [[7, 'проба'], [30, 'закреплено'], [65, 'ослабление'], [90, 'архив']]) {
    sim.checkpoint(day);
    assert.equal(status(sim), before);
    const proposal = sim.snapshot().proposals.find(item => item.target === 'habit:check');
    assert.equal(proposal.after, expected);
    sim.command({type: 'accept', key: proposal.key});
    assert.equal(status(sim), expected);
    before = expected;
  }
  const restored = new Simulator();
  restored.load(sim.serialize());
  assert.deepEqual(restored.snapshot(), sim.snapshot());
  restored.command({type: 'rollback', id: 2});
  assert.equal(status(restored), 'проба');
  assert.deepEqual(restored.snapshot().records.map(item => item.active), [true, false, false, false]);
  assert.match(restored.snapshot().journal.at(-1).title, /Откат/);
  const exported = restored.serialize();
  sim.load(exported);
  assert.deepEqual(sim.snapshot(), restored.snapshot());
  const forged = JSON.parse(exported);
  forged.actions[0].key = 'habit:check +100';
  assert.throws(() => sim.load(JSON.stringify(forged)));
  assert.equal(sim.serialize(), exported);
});

test('импорт сохраняет только известные поля решений и строковый ID сценария', () => {
  const sim = new Simulator();
  sim.reset('ideas');
  sim.checkpoint(7);
  sim.command({type: 'accept', key: sim.snapshot().proposals[0].key});
  sim.command({type: 'rollback', id: 1});
  const clean = JSON.parse(sim.serialize());
  const file = structuredClone(clean);
  file.actions[0].extra = 'fiction-marker';
  file.actions[1].key = 'fiction-marker';
  sim.load(JSON.stringify(file));
  assert.deepEqual(JSON.parse(sim.serialize()), clean);
  assert.throws(() => sim.load(JSON.stringify({...file, scenario: ['ideas']})));
});

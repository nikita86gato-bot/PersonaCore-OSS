import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DAY, SCENARIOS, schedule} from './scenarios.mjs';
import {advance, apply, BASE, boundedTraitStep, CORE, DYNAMICS, dynamicState, evidenceBalance, inspect,
  LOCKED, newRun, profileSnapshot, restore} from './engine.mjs';
import {Simulator, STORAGE_KEY} from './simulator.mjs';
import {PAIRS} from './pairs.mjs';

const runTo = (scenario, day) => advance(newRun(scenario), day * DAY);
const store = () => {
  const values = new Map();
  return {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)};
};
function decision(run, type, target) {
  const proposal = inspect(run).proposals.find(item => item.target === target);
  assert.ok(proposal, `Ожидалось предложение по ${target}`);
  return apply(run, {type, key: proposal.key});
}

test('динамика имеет инерцию, пик после события и возвращается к базе', () => {
  const events = schedule('ideas');
  const first = events[0].time;
  const baseline = Object.fromEntries(Object.entries(DYNAMICS).map(([key, [value]]) => [key, value]));
  assert.deepEqual(dynamicState(events, first), baseline);
  assert.ok(dynamicState(events, first + 6).curiosity > dynamicState(events, first + 1).curiosity);
  assert.ok(dynamicState(events, first + 30).curiosity < dynamicState(events, first + 6).curiosity);
  assert.deepEqual(dynamicState(events, first + DAY / 2), baseline);
  const stress = Array(100).fill(events[0]);
  for (const [key, value] of Object.entries(dynamicState(stress, first + 5))) {
    assert.ok(value <= 1 && value >= (key === 'mood' ? -1 : 0));
  }
});

for (const scenario of Object.keys(SCENARIOS)) {
  test(`детерминированные снимки 1/7/30/90 · ${scenario}`, () => {
    const end = runTo(scenario, 90);
    for (const day of [1, 7, 30, 90]) {
      const expected = inspect(runTo(scenario, day));
      assert.deepEqual(inspect(end, day * DAY), expected);
      assert.deepEqual(inspect(restore(JSON.stringify(runTo(scenario, day)))), expected);
      assert.deepEqual(expected.profile, {core: CORE, locked: LOCKED, traits: BASE});
    }
  });
}

test('дубли происхождения и сеанса не усиливают карточку, возраст снижает вес', () => {
  const card = {time: 0, origin: 'first', session: 'first', direction: 1};
  const cards = [card, ...Array.from({length: 100}, (_, i) => ({...card, session: String(i)})),
    {...card, origin: 'other'}];
  assert.equal(evidenceBalance(cards, 30 * DAY, 30).unique.length, 1);
  assert.equal(evidenceBalance(cards, 30 * DAY, 30).support, .5);
  assert.equal(evidenceBalance(cards, 120 * DAY, 30).unique.length, 0);
});

test('противоречия блокируют изменение и дают объяснение', () => {
  const snapshot = inspect(runTo('conflict', 30));
  assert.deepEqual(snapshot.proposals, []);
  assert.equal(snapshot.reflections.find(item => item.target === 'length').conflict, true);
  assert.match(snapshot.journal[1].reason, /Повтор/);
});

test('подтверждение, недельный лимит и ограничение величины', () => {
  let run = runTo('ideas', 7);
  const before = inspect(run);
  assert.equal(before.profile.traits.initiative, BASE.initiative);
  run = decision(run, 'accept', 'initiative');
  assert.equal(inspect(run).profile.traits.initiative, BASE.initiative + 1);
  run = decision(advance(run, 30 * DAY), 'accept', 'initiative');
  const snapshot = inspect(run);
  assert.ok(Math.abs(snapshot.profile.traits.initiative - BASE.initiative) <= 5);
  assert.ok(snapshot.records.filter(item => item.time > 23 * DAY).length <= 2);
  assert.deepEqual(snapshot.profile.core, CORE);
  assert.equal(snapshot.profile.traits.profanity, BASE.profanity);
});

test('границы шага действуют на насыщении шкалы и недельного бюджета', () => {
  const base = BASE.initiative;
  const changes = [{time: DAY}, {time: 2 * DAY}];
  assert.equal(boundedTraitStep('initiative', base, 1, 7 * DAY, changes), base);
  assert.equal(boundedTraitStep('initiative', base, 1, 8 * DAY, changes), base + 1);
  assert.equal(boundedTraitStep('initiative', base + 5, 1, 8 * DAY, []), base + 5);
  assert.equal(boundedTraitStep('initiative', base - 5, -1, 8 * DAY, []), base - 5);
  assert.equal(boundedTraitStep('initiative', base, -100, 8 * DAY, []), base - 1);
  assert.equal(boundedTraitStep('profanity', BASE.profanity, 1, 8 * DAY, []), BASE.profanity);
});

test('контрпример предлагает приостановить взгляд, отзыв отменяет приостановку', () => {
  const target = 'view:paper';
  let run = decision(runTo('disagreement', 7), 'accept', target);
  run = advance(run, 30 * DAY);
  const proposal = inspect(run).proposals.find(item => item.target === target);
  assert.equal(proposal.after, 'приостановлено');
  run = decision(run, 'accept', target);
  assert.equal(inspect(run).items.find(item => item.target === target).status, 'приостановлено');
  run = apply(run, {type: 'revoke', id: proposal.basis[0].id});
  assert.equal(inspect(run).items.find(item => item.target === target).status, 'принято');
});

test('отклонённое предложение не открывается от просмотра или часов', () => {
  let run = runTo('ideas', 7);
  const key = inspect(run).proposals[0].key;
  run = decision(run, 'reject', 'initiative');
  assert.equal(inspect(run).proposals.length, 0);
  assert.equal(inspect(advance(run, run.time + 60)).proposals.length, 0);
  assert.ok(!inspect(advance(run, 30 * DAY)).proposals.some(item => item.key === key));
  assert.throws(() => apply(run, {type: 'accept', key}), /устарело/);
});

test('отзыв уменьшает опыт и не переносит вес на повтор', () => {
  const initial = runTo('ideas', 3);
  const id = inspect(initial).proposals[0].basis[0].id;
  const removed = apply(initial, {type: 'revoke', id});
  assert.equal(inspect(removed).proposals.length, 0);
  assert.equal(inspect(removed).reflections[0].unique.length, 2);
  const repeated = apply(runTo('conflict', 6), {type: 'revoke', id: 'conflict-1.1'});
  assert.ok(inspect(repeated).reflections[0].unique.every(card => card.origin !== 'same-example'));
});

test('отзыв родительского основания отменяет производные версии и сохраняет историю', () => {
  let run = decision(runTo('ideas', 7), 'accept', 'initiative');
  run = decision(advance(run, 30 * DAY), 'accept', 'initiative');
  run = apply(run, {type: 'revoke', id: inspect(run).records[0].basis[0]});
  const snapshot = inspect(run);
  assert.equal(snapshot.profile.traits.initiative, BASE.initiative);
  assert.ok(snapshot.records.every(item => !item.active));
  assert.equal(snapshot.journal.at(-1).title, 'Отзыв основания');
  assert.deepEqual(inspect(restore(JSON.stringify(run))), snapshot);
});

test('откат возвращает предыдущую ревизию, не возвращая использованные карточки', () => {
  let run = decision(runTo('ideas', 7), 'accept', 'initiative');
  run = decision(advance(run, 30 * DAY), 'accept', 'initiative');
  run = apply(run, {type: 'rollback', id: 2});
  const snapshot = inspect(run);
  assert.equal(snapshot.profile.traits.initiative, BASE.initiative + 1);
  assert.equal(snapshot.proposals.length, 0);
  assert.equal(snapshot.journal.at(-1).title, 'Откат · Инициатива');
  assert.throws(() => apply(run, {type: 'rollback', id: 2}), /недоступна/);
});

for (const [scenario, target, weak] of [
  ['habit', 'habit:check', 45], ['interest', 'interest:linocut', 80],
]) {
  test(`жизненный цикл подтверждаемых изменений · ${scenario}`, () => {
    const relevant = snapshot => snapshot.items.find(item => item.target === target);
    let run = runTo(scenario, 7);
    assert.equal(relevant(inspect(run)).status, 'нет');
    run = decision(run, 'accept', target);
    assert.equal(relevant(inspect(run)).status, 'проба');
    run = decision(advance(run, 13 * DAY), 'accept', target);
    assert.equal(relevant(inspect(run)).status, 'закреплено');
    run = decision(advance(run, weak * DAY), 'accept', target);
    assert.equal(relevant(inspect(run)).status, 'ослабление');
    if (scenario === 'habit') {
      run = decision(advance(run, 90 * DAY), 'accept', target);
      assert.equal(relevant(inspect(run)).status, 'архив');
    }
  });
}

test('контрпример переводит утверждённый тезис на пересмотр', () => {
  let run = decision(runTo('disagreement', 7), 'accept', 'view:paper');
  run = advance(run, 30 * DAY);
  assert.equal(inspect(run).items.find(item => item.target === 'view:paper').status, 'на пересмотре');
  run = apply(run, {type: 'revoke', id: 'disagreement-4.1'});
  assert.equal(inspect(run).items.find(item => item.target === 'view:paper').status, 'принято');
});

test('симулятор запускается, ставится на паузу, меняет скорость, сохраняется и сбрасывается', () => {
  const storage = store();
  const controller = new Simulator(storage);
  controller.reset('ideas');
  controller.start();
  controller.tick(1);
  assert.equal(controller.run.time, DAY);
  controller.pause();
  controller.tick(3);
  assert.equal(controller.run.time, DAY);
  controller.speed = 4;
  controller.start();
  controller.tick(1.5);
  assert.equal(controller.run.time, 7 * DAY);
  assert.equal(new Simulator(storage).running, false);
  assert.deepEqual(new Simulator(storage).snapshot(), controller.snapshot());
  controller.checkpoint(1);
  assert.equal(controller.snapshot().time, DAY);
  assert.equal(controller.run.time, 7 * DAY);
  assert.throws(() => controller.command({type: 'rollback', id: 1}), /текущему/);
  controller.checkpoint(90);
  controller.start();
  assert.equal(controller.running, false);
  controller.reset();
  assert.equal(controller.run.time, 0);
  assert.equal(new Simulator(storage).run.time, 0);
});

test('сбой хранилища и повреждённый файл не уничтожают текущий снимок', () => {
  const simulator = new Simulator({getItem() { throw new Error(); }, setItem() { throw new Error(); }});
  simulator.checkpoint(7);
  const old = simulator.serialize();
  assert.throws(() => simulator.load('{"version":2}'));
  assert.equal(simulator.serialize(), old);
  assert.equal(simulator.saved, false);
  assert.throws(() => simulator.checkpoint(-1), /Контрольный момент/);
  assert.equal(simulator.serialize(), old);
  assert.throws(() => advance(simulator.run, -1), /вперёд/);
  assert.ok(STORAGE_KEY.includes('.v1'));
});

test('прогон из устаревшей вкладки не затирает более новое сохранение', () => {
  const storage = store();
  const first = new Simulator(storage);
  const second = new Simulator(storage);
  first.reset('habit');
  second.checkpoint(7);
  assert.equal(second.saved, false);
  assert.equal(new Simulator(storage).run.scenario, 'habit');
  assert.equal(restore(second.serialize()).time, 7 * DAY);
});

for (const axis of Object.keys(BASE)) {
  test(`четыре пары меняют только целевой параметр · ${axis}`, () => {
    const pairs = PAIRS.filter(pair => pair.axis === axis);
    assert.equal(pairs.length, 4);
    for (const pair of pairs) {
      const low = profileSnapshot(pair.low);
      const high = profileSnapshot(pair.high);
      assert.deepEqual(Object.keys(low.traits).filter(key => low.traits[key] !== high.traits[key]), [axis]);
      assert.equal(low.traits[axis], 20);
      assert.equal(high.traits[axis], 80);
      assert.deepEqual(low.core, high.core);
      assert.equal(pair.liveResult, 'не измерено');
    }
  });
}

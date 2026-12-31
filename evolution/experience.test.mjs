import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TOPICS, ORDERS, LENGTHS} from './dialogues.mjs';
import {BASE} from './engine.mjs';
import {accumulate, simulate} from './experience.mjs';
import {DAY} from './scenarios.mjs';

test('Один завершённый сеанс учитывается один раз на цель', () => {
  const first = {session:1, start:0, observations:[1, 2].map(origin =>
    ({action:'suggest', result:'useful', origin}))};
  const once = accumulate([first]);
  assert.equal(once.positive, 1);
  assert.equal(once.duplicates, 1);
  const reopened = {...first, start:3 * DAY, observations:[
    {action:'suggest', result:'useful', origin:3},
  ]};
  assert.throws(() => accumulate([first, reopened]), /Сеанс уже завершён/);
  const next = accumulate([first, {...reopened, session:2}]);
  assert.equal(next.positive, 2);
});

for (const scenario of Object.keys(TOPICS)) {
  test(`Проекции «${scenario}» во всех порядках и объёмах`, () => {
    const base = {...BASE, initiative:12};
    for (const order of Object.keys(ORDERS)) {
      for (const length of LENGTHS) {
        const spec = {version:3, scenario, order, length};
        const unlocked = simulate(spec, [], base);
        const locked = simulate(spec, ['initiative'], base);
        assert.equal(locked.series.at(-1).line, length);
        assert.equal(locked.profile.traits.initiative, 12);
        assert.ok(locked.series.every(point => point.traits.initiative === 12));
        assert.ok(locked.changes.every(change => change.target !== 'initiative'));
        assert.deepEqual(locked.profile.traits, {...unlocked.profile.traits, initiative:12});
      }
    }
  });
}

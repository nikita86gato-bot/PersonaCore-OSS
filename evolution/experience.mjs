import {DAY} from './scenarios.mjs';
import {BASE, experiencePath, targetLabel} from './engine.mjs';
import {dialogue} from './dialogues.mjs';

const outcomes = new Map([
  ['discuss/neutral', ['calm']],
  ['suggest/useful', ['idea', 'initiative', 1]],
  ['suggest/missed', ['disagree', 'initiative', -1]],
  ['check/caught', ['focus', 'habit:check', 1]],
  ['check/redundant', ['disagree', 'habit:check', -1]],
  ['challenge/verified', ['disagree', 'debate', 1]],
  ['paper/verified', ['focus', 'view:paper', 1]],
  ['paper/refuted', ['disagree', 'view:paper', -1]],
  ['print/discovery', ['idea', 'interest:linocut', 1]],
  ['sky/discovery', ['idea', 'interest:sky', 1]],
  ['demand/praise', ['calm']],
]);

// Движок не видит тексты, номера сообщений и произвольные инструкции.
export function encode({action, result, origin}, session, time) {
  if (![origin, session].every(n => Number.isSafeInteger(n) && n > 0) ||
      !Number.isSafeInteger(time) || time < 0 ||
      ![action, result].every(s => typeof s === 'string' && /^[a-z]+$/.test(s))) {
    throw Error('Неверные данные события.');
  }
  const definition = outcomes.get(action + '/' + result);
  if (!definition) throw Error('Неизвестный тип опыта.');
  const [signal, target, direction] = definition;
  const id = target + '/' + origin;
  return {time, signal, session, cards:target ? [{target, direction, id, origin:id}] : []};
}

export function accumulate(sessions, locked = []) {
  const origins = new Set();
  const completed = new Set();
  const batches = [];
  let conflicts = 0, positive = 0, negative = 0, duplicates = 0, line = 0, previous = -1;
  for (const {start, session, observations, spacing = 10} of sessions) {
    if (start - previous > 60 * DAY && previous >= 0) {
      // Проверка без общения на виртуальных часах. Новых оснований за паузу нет.
      for (let t = previous + 30 * DAY; t < start; t += 30 * DAY) {
        batches.push({time:t, events:[], line});
      }
    }
    const votes = new Map();
    const events = observations.map((event, index) => {
      const entry = encode(event, session ?? event.session, start + index * spacing);
      if (completed.has(entry.session)) throw Error('Сеанс уже завершён.');
      for (const card of entry.cards) {
        if (origins.has(card.origin)) {duplicates++; continue;}
        origins.add(card.origin);
        const key = entry.session + '/' + card.target;
        if (!votes.has(key)) votes.set(key, new Map());
        const signs = votes.get(key);
        if (signs.has(card.direction)) duplicates++;
        else signs.set(card.direction, {entry, card});
      }
      entry.cards = [];
      return entry;
    });
    // Завершаем сеанс до расходования оснований. При спорном итоге нет голоса,
    // но проверенный контрпример по-прежнему требует пересмотра позиции.
    for (const signs of votes.values()) {
      const {entry, card} = signs.get(-1) ?? signs.get(1);
      if (signs.size > 1 && card.target !== 'view:paper') {
        conflicts++;
        continue;
      }
      entry.cards.push(card);
      if (card.direction > 0) positive++;
      else negative++;
    }
    for (const event of events) completed.add(event.session);
    line += events.length * 2;
    previous = events.at(-1).time + 5;
    batches.push({time:previous, events, line});
  }
  const path = experiencePath(batches, locked);
  return {...path, conflicts:conflicts + path.conflicts, positive, negative, duplicates, line,
    changes:path.records.map(({target, after, reason, basis, time}) => ({
      target, label:targetLabel(target), after, reason, evidence:basis.length, day:1 + Math.floor(time / DAY),
    }))};
}

export function simulate(spec, locked = [], base = BASE) {
  const sessions = dialogue(spec);
  const batches = sessions.map(({origin, pairs}, i) => {
    const pause = spec.scenario === 'return' && i >= Math.ceil(sessions.length / 2) ? 130 : 0;
    return {session:origin, start:(3 * i + pause) * DAY, observations:pairs.map(p => p.event)};
  });
  const path = accumulate(batches, locked);
  if (base !== BASE) {
    const project = (key, value) => Math.min(100, Math.max(0, base[key] + value - BASE[key]));
    for (const traits of [path.profile.traits, ...path.series.map(p => p.traits)]) {
      for (const key of Object.keys(BASE)) traits[key] = project(key, traits[key]);
    }
    for (const change of path.changes) {
      if (typeof change.after === 'number') change.after = project(change.target, change.after);
    }
  }
  return path;
}

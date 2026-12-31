import {DAY} from './scenarios.mjs';
import {BASE, experiencePath, targetLabel, profileSnapshot, validateLocked} from './engine.mjs';
import {dialogue} from './dialogues.mjs';
import {LIMITS, object, timeWithin, arrayWithin} from './validation.mjs';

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
      !timeWithin(time) ||
      ![action, result].every(s => typeof s === 'string' && /^[a-z]+$/.test(s))) {
    throw Error('Неверные данные события.');
  }
  const definition = outcomes.get(action + '/' + result);
  if (!definition) throw Error('Неизвестный тип опыта.');
  const [signal, target, direction] = definition;
  const id = target + '/' + origin;
  return {time, signal, session, cards:target ? [{target, direction, id, origin:id}] : []};
}

export function accumulate(sessions, locked = [], base = BASE) {
  const initial = profileSnapshot(base).traits;
  validateLocked(locked);
  arrayWithin(sessions, LIMITS.batches, 'sessions');
  let end = -1, count = 0;
  const prepared = sessions.map(session => {
    if (!object(session)) throw Error('Invalid session.');
    const {start, observations, spacing = 10} = session;
    arrayWithin(observations, LIMITS.events, 'observations');
    count += observations.length;
    const last = start + Math.max(0, observations.length - 1) * spacing + 5;
    if (!timeWithin(start) || start <= end || !Number.isSafeInteger(spacing) || spacing <= 0 ||
        !timeWithin(last) || count > LIMITS.events ||
        (session.session !== undefined && (!Number.isSafeInteger(session.session) || session.session <= 0))) {
      throw Error('Invalid session time, spacing, identity or observation limit.');
    }
    const events = observations.map((event, index) => {
      if (!object(event)) throw Error('Invalid observation.');
      return encode(event, session.session ?? event.session, start + index * spacing);
    });
    end = last;
    return {start, session:session.session, events, time:last};
  });
  const origins = new Set();
  const completed = new Set();
  const batches = [];
  let conflicts = 0, positive = 0, negative = 0, duplicates = 0, line = 0, previous = -1;
  for (const {start, session, events, time} of prepared) {
    if (session !== undefined && completed.has(session)) throw Error('Сеанс уже завершён.');
    if (start - previous > 60 * DAY && previous >= 0) {
      // Проверка без общения на виртуальных часах. Новых оснований за паузу нет.
      for (let t = previous + 30 * DAY; t < start; t += 30 * DAY) {
        batches.push({time:t, events:[], line});
      }
    }
    const votes = new Map();
    for (const entry of events) {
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
    }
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
    if (session !== undefined) completed.add(session);
    line += events.length * 2;
    previous = time;
    batches.push({time:previous, events, line});
  }
  const path = experiencePath(batches, locked, initial);
  return {...path, conflicts:conflicts + path.conflicts, positive, negative, duplicates, line,
    changes:path.records.map(({target, after, reason, basis, time}) => ({
      target, label:targetLabel(target), after, reason, evidence:basis.length, day:1 + Math.floor(time / DAY),
    }))};
}

export function simulate(spec, locked = [], base = BASE) {
  const initial = profileSnapshot(base).traits;
  validateLocked(locked);
  const sessions = dialogue(spec);
  const batches = sessions.map(({origin, pairs}, i) => {
    const pause = spec.scenario === 'return' && i >= Math.ceil(sessions.length / 2) ? 130 : 0;
    return {session:origin, start:(3 * i + pause) * DAY, observations:pairs.map(p => p.event)};
  });
  return accumulate(batches, locked, initial);
}

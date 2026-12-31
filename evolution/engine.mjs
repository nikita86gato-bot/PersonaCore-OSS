import {DAY, TRAITS, TRACKS, SIGNALS, schedule} from './scenarios.mjs';
import {LIMITS, object, timeWithin, identity, arrayWithin} from './validation.mjs';

export {LIMITS} from './validation.mjs';

export const VERSION = 1;
export const CORE = Object.freeze(['Честность и проверка фактов', 'Самостоятельность суждения',
  'Уважение границ', 'Признание неопределённости', 'Без вымышленной биографии']);
export const LOCKED = Object.freeze(['profanity']);
export const BASE = Object.freeze(Object.fromEntries(Object.entries(TRAITS).map(([key, [value]]) => [key, value])));
export const DYNAMICS = Object.freeze({
  mood: [0, 'Настроение', '#bed0ff'],
  energy: [.5, 'Энергичность', '#8bd1bb'],
  curiosity: [.5, 'Любознательность', '#e3b2fb'],
  playfulness: [.5, 'Игривость', '#ffd391'],
  seriousness: [.5, 'Серьёзность', '#ffafb9'],
  expression: [.5, 'Выразительность', '#9dcfff'],
  initiative: [.5, 'Инициативность', '#d2dfa1'],
});
for (const value of Object.values(DYNAMICS)) Object.freeze(value);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const days = minutes => minutes / DAY;
const validTime = time => timeWithin(time, LIMITS.runTime);

function validateEvent(event) {
  if (!object(event) || !timeWithin(event.time) || typeof event.signal !== 'string' ||
      !Object.hasOwn(SIGNALS, event.signal)) throw Error('Invalid event time or signal.');
}

function validateEvidence(card) {
  if (!object(card) || !timeWithin(card.time) || !identity(card.origin) ||
      !identity(card.session) || ![-1, 1].includes(card.direction)) throw Error('Invalid evidence.');
}

const validTarget = target => typeof target === 'string' &&
  (Object.hasOwn(BASE, target) || Object.hasOwn(TRACKS, target) || target === 'interest:sky');

export function validateLocked(locked) {
  arrayWithin(locked, Object.keys(BASE).length + Object.keys(TRACKS).length + 1, 'locked targets');
  if (locked.some(target => !validTarget(target))) throw Error('Invalid locked target.');
}

export function dynamicState(events, time) {
  if (!timeWithin(time)) throw Error('Invalid time.');
  arrayWithin(events, LIMITS.events, 'events');
  events.forEach(validateEvent);
  return Object.fromEntries(Object.entries(DYNAMICS).map(([key, [baseline]]) => {
    let displacement = 0;
    for (const {time: eventTime, signal} of events) {
      const age = time - eventTime;
      if (age < 0 || age > 360) continue;
      // The response rises over several minutes and then loses half its effect every 15 minutes.
      const response = (1 - 2 ** (-age / 2)) * 2 ** (-age / 15);
      displacement += (SIGNALS[signal][key] ?? 0) * response;
    }
    return [key, clamp(baseline + displacement, key === 'mood' ? -1 : 0, 1)];
  }));
}

export function evidenceBalance(cards, time, halfLife) {
  if (!timeWithin(time) || !Number.isFinite(halfLife) || halfLife <= 0) {
    throw Error('Invalid time or halfLife.');
  }
  arrayWithin(cards, LIMITS.cards, 'evidence');
  cards.forEach(validateEvidence);
  const origins = new Set();
  const sessions = new Set();
  const unique = [];
  let support = 0;
  let opposition = 0;
  for (const card of cards) {
    if (card.time > time || time - card.time >= 120 * DAY ||
        origins.has(card.origin) || sessions.has(card.session)) continue;
    origins.add(card.origin);
    sessions.add(card.session);
    unique.push(card);
    const weight = 2 ** (-days(time - card.time) / halfLife);
    if (card.direction > 0) support += weight;
    else opposition += weight;
  }
  return {unique, support, opposition, net: support - opposition,
    conflict: support + opposition > 0 && Math.min(support, opposition) / (support + opposition) > .25};
}

function kind(target) {
  return Object.hasOwn(BASE, target) ? 'trait' : target.split(':')[0];
}

export function targetLabel(target) {
  if (target === 'interest:sky') return 'Наблюдение за звёздами';
  return Object.hasOwn(TRAITS, target) ? TRAITS[target][1] :
    Object.hasOwn(TRACKS, target) ? TRACKS[target] : undefined;
}

function initialState(events, base = BASE) {
  return {events, base, records: [], spent: new Set(), revoked: new Set(), dismissed: new Set(),
    journal: [], traitChanges: [], decisions: []};
}

function currentRecord(state, target) {
  return state.records.findLast(record => record.target === target && record.active);
}

function collect(state, target, time) {
  const cards = [];
  // The first appearance of an origin stays canonical even after use or withdrawal.
  const seen = new Set();
  for (const event of state.events) {
    if (event.time > time) break;
    for (const card of event.cards) {
      if (card.target !== target || seen.has(card.origin)) continue;
      seen.add(card.origin);
      if (!state.revoked.has(card.id)) cards.push({...card, time: event.time, session: event.session});
    }
  }
  return cards;
}

export function boundedTraitStep(target, before, direction, time, changes, base = BASE) {
  if (!Number.isInteger(before) || before < 0 || before > 100 || !Number.isFinite(direction) ||
      !timeWithin(time)) throw Error('Invalid trait step.');
  arrayWithin(changes, LIMITS.cards, 'trait changes');
  if (changes.some(change => !object(change) || !timeWithin(change.time) || change.time > time)) {
    throw Error('Invalid trait change time.');
  }
  if (!Object.hasOwn(BASE, target) || LOCKED.includes(target)) return before;
  const anchor = profileSnapshot(base).traits[target];
  if (Math.abs(before - anchor) > 5) throw Error('Trait is outside its base range.');
  const recent = changes.filter(change => time - change.time < 7 * DAY).length;
  if (recent >= 2) return before;
  return clamp(before + Math.sign(direction), Math.max(0, anchor - 5), Math.min(100, anchor + 5));
}

export function profileSnapshot(traits) {
  if (!object(traits) || Object.keys(traits).length !== Object.keys(BASE).length ||
      Object.keys(traits).some(key => !Object.hasOwn(BASE, key)) ||
      Object.keys(BASE).some(key => !Object.hasOwn(traits, key) ||
        !Number.isInteger(traits[key]) || traits[key] < 0 || traits[key] > 100)) {
    throw new Error('Ожидаются 16 целочисленных шкал в диапазоне 0–100.');
  }
  return {core: [...CORE], locked: [...LOCKED],
    traits: Object.fromEntries(Object.keys(BASE).map(key => [key, traits[key]]))};
}

function proposalFor(state, target, time) {
  const type = kind(target);
  const current = currentRecord(state, target);
  const before = current?.after ?? (type === 'trait' ? state.base[target] : 'нет');
  const halfLife = {trait: 30, habit: 14, interest: 45, view: 45}[type];
  const cards = collect(state, target, time);
  const fresh = cards.filter(card => !state.spent.has(card.id));
  const balance = evidenceBalance(fresh, time, halfLife);
  const {unique, conflict, net} = balance;
  const direction = Math.sign(net);
  const supporting = unique.filter(card => card.direction === direction);
  const distinctDays = new Set(supporting.map(card => Math.floor(days(card.time)))).size;
  const enough = !conflict && Math.abs(net) >= 2 && supporting.length >= 3 && distinctDays >= 2;
  const last = cards.findLast(card => card.direction === 1);
  const anchor = current?.anchor ?? current?.time ?? 0;
  const idle = current ? days(time - Math.max(anchor, last?.time ?? 0)) : 0;
  let after;
  let reason;
  let basis = unique;

  if (type === 'trait' && !LOCKED.includes(target)) {
    if (enough) {
      after = boundedTraitStep(target, before, direction, time, state.traitChanges, state.base);
      reason = 'Независимые результаты поддерживают сдвиг на один пункт.';
    } else if (current && !unique.length && idle >= (current.decay ? 30 : 60) &&
        time - current.time >= 30 * DAY) {
      after = boundedTraitStep(target, before, state.base[target] - before, time, state.traitChanges, state.base);
      reason = 'Без новых оснований предложен шаг к исходному значению.';
    }
  } else if (type === 'habit' || type === 'interest') {
    const postTrial = evidenceBalance(fresh.filter(card =>
      card.direction === 1 && current && card.time > current.time), time, halfLife).unique;
    const trialDays = new Set(postTrial.map(card => Math.floor(days(card.time)))).size;
    const weaken = type === 'habit' ? 30 : 60;
    const archive = type === 'habit' ? 60 : 120;
    if (current && before !== 'архив' && enough && direction < 0) {
      after = before === 'ослабление' ? 'архив' : 'ослабление';
      reason = 'Новые независимые результаты против прежнего приёма.';
    } else if ((before === 'нет' || before === 'архив') && enough && direction > 0) {
      after = 'проба';
      reason = 'Предложена проба по результатам независимых наблюдений.';
    } else if (['проба', 'закреплено', 'ослабление'].includes(before) && idle >= archive) {
      after = 'архив';
      basis = [];
      reason = 'Длительное отсутствие подкрепления. Предложен архив.';
    } else if (['проба', 'закреплено'].includes(before) && idle >= weaken) {
      after = 'ослабление';
      basis = [];
      reason = 'Свежих подкреплений давно нет. Предложено ослабление.';
    } else if (['проба', 'ослабление'].includes(before) && trialDays >= 2 && !conflict &&
        !cards.some(card => card.direction < 0 && card.time > current.time)) {
      after = 'закреплено';
      basis = postTrial;
      reason = 'Проба дала подтверждения в разные виртуальные дни.';
    }
  } else if (type === 'view' && ['нет', 'приостановлено'].includes(before) && enough && direction > 0) {
    after = 'принято';
    reason = 'Предложен ограниченный вывод. Контрпример откроет пересмотр.';
  } else if (type === 'view' && before === 'принято') {
    basis = unique.filter(card => card.direction < 0 && card.time > current.time);
    if (basis.length) {
      after = 'приостановлено';
      reason = 'Контрпример сужает применимость вывода. Предложена приостановка.';
    }
  }

  if (after === undefined || after === before) return {balance, proposal: null};
  const actionBasis = basis.map(card => card.id);
  const key = JSON.stringify([target, current?.id ?? null, after, actionBasis]);
  if (state.dismissed.has(key)) return {balance, proposal: null};
  return {balance, proposal: {key, target, label: targetLabel(target), before, after, reason,
    basis, parent: current?.id ?? null,
    anchor: !basis.length && current ? anchor : time,
    decay: type === 'trait' && !basis.length}};
}

function findProposals(state, time) {
  return [...Object.keys(BASE), ...Object.keys(TRACKS)].flatMap(target => {
    const {proposal} = proposalFor(state, target, time);
    return proposal ? [proposal] : [];
  });
}

function invalidate(state, matches) {
  const invalid = new Set();
  // Records are ordered parents first, so descendants lose their basis in the same pass.
  for (const record of state.records) {
    if (record.active && (matches(record) || invalid.has(record.parent))) {
      record.active = false;
      invalid.add(record.id);
      state.dismissed.add(record.key);
    }
  }
  return [...invalid];
}

function decide(state, action, checkedProposal) {
  const {type, time} = action;
  if (type === 'accept' || type === 'reject') {
    const proposal = checkedProposal ?? findProposals(state, time).find(item => item.key === action.key);
    if (!proposal) throw new Error('Предложение устарело.');
    const {target, after, reason, key, parent, decay, anchor} = proposal;
    const basis = proposal.basis.map(card => card.id);
    state.dismissed.add(key);
    if (type === 'accept') {
      basis.forEach(id => state.spent.add(id));
      const id = state.records.length + 1;
      state.records.push({id, key, target, after, time, reason, parent, basis, decay, anchor, active: true});
      if (kind(target) === 'trait') state.traitChanges.push({time});
    }
    state.journal.push({time, title: `${type === 'accept' ? 'Подтверждено' : 'Отклонено'} · ${targetLabel(target)}`,
      reason, basis});
  } else if (type === 'revoke') {
    const card = state.events.filter(event => event.time <= time).flatMap(event => event.cards)
      .find(item => item.id === action.id);
    if (!card || state.revoked.has(card.id)) throw new Error('Основание недоступно.');
    state.revoked.add(card.id);
    const invalid = invalidate(state, record => record.basis.includes(card.id));
    state.journal.push({time, title: 'Отзыв основания',
      reason: invalid.length ? `Отменены зависимые версии: ${invalid.join(', ')}.` : 'Предложения пересчитаны.',
      basis: [card.id]});
  } else if (type === 'rollback') {
    const record = state.records.find(item => item.active && item.id === action.id);
    if (!record) throw new Error('Версия уже недоступна для отката.');
    const invalid = invalidate(state, item => item.id === record.id);
    state.journal.push({time, title: `Откат · ${targetLabel(record.target)}`,
      reason: `Создана запись отката. Отменённые версии: ${invalid.join(', ')}.`, basis: [...record.basis]});
  } else {
    throw new Error('Неизвестное действие.');
  }
  state.decisions.push({...action});
}

export function newRun(scenario = 'calm') {
  schedule(scenario);
  return {version: VERSION, scenario, time: 0, actions: []};
}

function replay(run) {
  if (run?.version !== VERSION || !validTime(run.time) || !Array.isArray(run.actions)) {
    throw new Error('Формат сохранения Evolution не поддерживается.');
  }
  arrayWithin(run.actions, LIMITS.actions, 'actions');
  const state = initialState(schedule(run.scenario));
  let previous = 0;
  for (const action of run.actions) {
    validateAction(action);
    if (!validTime(action.time) || action.time < previous || action.time > run.time) {
      throw new Error('Нарушен порядок виртуального времени.');
    }
    decide(state, action);
    previous = action.time;
  }
  return state;
}

export function advance(run, time) {
  replay(run);
  if (!validTime(time) || time < run.time) throw new Error('Время можно продвигать только вперёд до 90 дней.');
  return {...run, time};
}

export function apply(run, command) {
  if (!object(command)) throw Error('Invalid command.');
  const state = replay(run);
  if (run.actions.length >= LIMITS.actions) throw Error('Action limit exceeded.');
  const {type, id, key} = command;
  const action = {type, ...(type === 'accept' || type === 'reject' ? {key} : {id}), time: run.time};
  validateAction(action);
  decide(state, action);
  return {...run, actions: state.decisions};
}

function validateAction(action) {
  if (!object(action) || !validTime(action.time)) throw Error('Invalid action.');
  if (action.type === 'accept' || action.type === 'reject') {
    if (typeof action.key === 'string' && action.key.length > 0 &&
        action.key.length <= LIMITS.actionKeyLength) return;
  } else if (action.type === 'revoke') {
    if (typeof action.id === 'string' && identity(action.id)) return;
  } else if (action.type === 'rollback') {
    if (Number.isSafeInteger(action.id) && action.id > 0) return;
  }
  throw Error('Invalid action type, key or id.');
}

export function restore(serialized) {
  if (typeof serialized !== 'string' || serialized.length > LIMITS.importBytes ||
      new TextEncoder().encode(serialized).byteLength > LIMITS.importBytes) {
    throw Error('Import exceeds UTF-8 byte limit or is not a string.');
  }
  const parsed = JSON.parse(serialized);
  if (!object(parsed)) throw Error('Invalid import object.');
  const {version, scenario, time, actions} = parsed;
  if (typeof scenario !== 'string' || !Array.isArray(actions)) {
    throw new Error('Формат сохранения Evolution не поддерживается.');
  }
  arrayWithin(actions, LIMITS.actions, 'actions');
  actions.forEach(validateAction);
  // Не переносим произвольные поля из чужого файла в хранилище и следующий экспорт.
  const run = {version, scenario, time, actions: actions.map(({type, time, key, id}) =>
    type === 'accept' || type === 'reject' ? {type, key, time} : {type, id, time})};
  replay(run);
  return run;
}

function reflectionJournal(events, run) {
  return events.flatMap(event => {
    if (!event.cards.length) return [];
    const state = replay({...run, time: event.time, actions: run.actions.filter(action => action.time < event.time)});
    return event.cards.map(card => {
      const {balance, proposal} = proposalFor(state, card.target, event.time);
      const counted = balance.unique.some(item => item.id === card.id);
      const reason = !counted ? 'Повтор или уже учтённое основание. Вес не вырос.' :
        LOCKED.includes(card.target) ? 'Шкала закреплена.' :
        proposal?.reason ?? (balance.conflict ? 'Есть встречные доводы. Сдвиг удержан.' :
          'Карточка учтена. Порог предложения ещё не пройден.');
      return {time: event.time, title: `Рефлексия · ${targetLabel(card.target)}`, reason,
        basis: counted ? balance.unique.map(item => item.id) : [card.id]};
    });
  });
}

export function inspect(run, time = run.time) {
  if (!validTime(time) || time > run.time) throw new Error('Точка ещё недоступна.');
  const current = replay(run);
  const state = time === run.time ? current :
    replay({...run, time, actions: run.actions.filter(action => action.time <= time)});
  const events = state.events.filter(event => event.time <= time);
  const traits = {...BASE};
  const items = Object.entries(TRACKS).map(([target, label]) => {
    const record = currentRecord(state, target);
    let status = record?.after ?? 'нет';
    if (kind(target) === 'view' && status === 'принято' && collect(state, target, time)
      .some(card => card.direction < 0 && card.time > record.time)) status = 'на пересмотре';
    return {target, label, status};
  });
  const reflections = [];
  for (const target of [...Object.keys(BASE), ...Object.keys(TRACKS)]) {
    if (kind(target) === 'trait') traits[target] = currentRecord(state, target)?.after ?? BASE[target];
    const {balance, proposal} = proposalFor(state, target, time);
    if (!balance.unique.length && !proposal) continue;
    reflections.push({target, label: targetLabel(target), ...balance,
      conclusion: LOCKED.includes(target) ? 'Шкала закреплена.' : proposal ? proposal.reason :
        balance.conflict ? 'Есть встречные основания. Устойчивый сдвиг не предложен.' :
        'Основания учтены. Нового предложения пока нет.'});
  }
  return {time, events, dynamics: dynamicState(events, time), profile: profileSnapshot(traits),
    items, proposals: findProposals(state, time), reflections,
    journal: [...reflectionJournal(events, run), ...state.journal].sort((a, b) => a.time - b.time),
    records: state.records, revoked: [...state.revoked]};
}

// В изолированной симуляции оператор следует фиксированному сценарию решений.
// Сохранение 0.1 по-прежнему проверяет каждое ручное действие через replay.
export function experiencePath(batches, locked = [], base = BASE) {
  const traits = profileSnapshot(base).traits;
  validateLocked(locked);
  arrayWithin(batches, LIMITS.batches, 'batches');
  // Validate and copy the complete input before running any decisions.
  let end = -1, count = 0, cardCount = 0;
  const completedSessions = new Set();
  const cardIdentities = new Map();
  const owned = batches.map(batch => {
    if (!object(batch) || !timeWithin(batch.time) || batch.time <= end ||
        !Number.isSafeInteger(batch.line) || batch.line < 0) throw Error('Invalid experience batch.');
    arrayWithin(batch.events, LIMITS.events, 'events');
    count += batch.events.length;
    if (count > LIMITS.events) throw Error('Event limit exceeded.');
    let eventTime = end;
    const batchSessions = new Set();
    const events = batch.events.map(event => {
      validateEvent(event);
      if (event.time <= eventTime || event.time > batch.time || !identity(event.session)) {
        throw Error('Событие за пределами сеанса.');
      }
      eventTime = event.time;
      if (completedSessions.has(event.session)) throw Error('Experience session already completed.');
      batchSessions.add(event.session);
      arrayWithin(event.cards, LIMITS.cards, 'cards');
      cardCount += event.cards.length;
      if (cardCount > LIMITS.cards) throw Error('Card limit exceeded.');
      const cards = event.cards.map(card => {
        validateEvidence({...card, time:event.time, session:event.session});
        if (!validTarget(card.target) || !identity(card.id)) throw Error('Invalid evidence target or id.');
        const signature = JSON.stringify([card.target, card.origin, card.direction]);
        if (cardIdentities.has(card.id) && cardIdentities.get(card.id) !== signature) {
          throw Error('Conflicting evidence identity.');
        }
        cardIdentities.set(card.id, signature);
        return {target:card.target, id:card.id, origin:card.origin, direction:card.direction};
      });
      return {time:event.time, signal:event.signal, session:event.session, cards};
    });
    for (const session of batchSessions) completedSessions.add(session);
    end = batch.time;
    return {time:batch.time, line:batch.line, events};
  });
  const state = initialState([], {...traits});
  const targets = new Set();
  const items = new Map();
  const refuted = new Set();
  const series = [];
  let conflicts = 0;
  for (const {time, events, line} of owned) {
    for (const event of events) {
      state.events.push(event);
      for (const card of event.cards) {
        targets.add(card.target);
        if (kind(card.target) === 'view' && card.direction < 0) refuted.add(card.target);
      }
    }
    for (const target of targets) {
      if (locked.includes(target) || LOCKED.includes(target)) continue;
      // Контрпример требует предметного пересмотра. Давность и повторы его не снимают.
      if (refuted.has(target)) {
        if (items.get(target)?.status !== 'приостановлено') {
          items.set(target, {target, label:targetLabel(target), status:'приостановлено'});
          if (!currentRecord(state, target)) continue;
        } else continue;
      }
      const {proposal, balance} = proposalFor(state, target, time);
      if (balance.conflict) conflicts++;
      if (!proposal) continue;
      decide(state, {time, type:'accept', key:proposal.key}, proposal);
      if (kind(target) === 'trait') traits[target] = proposal.after;
      else items.set(target, {target, label:proposal.label, status:proposal.after});
    }
    const dynamics = dynamicState(state.events, time);
    series.push({line, time, dynamics, traits:{...traits}, pause:!events.length,
      statuses:Object.fromEntries([...items].map(([key, item]) => [key, item.status]))});
  }
  return {series, conflicts, profile:profileSnapshot(traits), items:[...items.values()],
    records:state.records, dynamics:series.at(-1)?.dynamics ?? dynamicState([], 0)};
}

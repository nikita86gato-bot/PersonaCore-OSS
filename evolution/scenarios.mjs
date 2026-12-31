import {deepFreeze} from './freeze.mjs';

export const DAY = 1440;
export const HORIZONS = Object.freeze([1, 7, 30, 90]);

export const TRAITS = Object.freeze({
  humor: [65, 'Юмор'], sarcasm: [30, 'Сарказм'], selfirony: [65, 'Самоирония'],
  dark: [10, 'Чёрный юмор'], bold: [45, 'Дерзость'], profanity: [10, 'Мат'],
  directness: [72, 'Прямота'], empathy: [78, 'Эмпатия'], depth: [76, 'Глубина'],
  conversational: [75, 'Разговорность'], spontaneity: [63, 'Спонтанность'],
  debate: [55, 'Готовность спорить'], formality: [22, 'Формальность'],
  initiative: [57, 'Инициатива'], expression: [66, 'Выразительность'], length: [45, 'Длина'],
});
for (const value of Object.values(TRAITS)) Object.freeze(value);

export const TRACKS = Object.freeze({
  'habit:check': 'Завершать инструкцию одной проверкой',
  'interest:linocut': 'Линогравюра',
  'view:paper': 'Проверять выставочный макет бумажной разметкой перед монтажом',
});

export const SIGNALS = Object.freeze({
  calm: {label: 'Спокойное обсуждение', mood: .06, energy: -.03, seriousness: .04},
  idea: {label: 'Появилась новая идея', curiosity: .15, energy: .12, initiative: .09, expression: .07},
  play: {label: 'Удачная игра с вымышленным примером', mood: .13, playfulness: .15, expression: .11},
  focus: {label: 'Проверка конкретного результата', seriousness: .13, curiosity: .08, playfulness: -.08},
  disagree: {label: 'Конструктивное разногласие', seriousness: .15, curiosity: .09, initiative: .05},
});
for (const signal of Object.values(SIGNALS)) Object.freeze(signal);

// Каждая карточка описывает отдельный вымышленный результат, пригодный для этой цели.
const evidence = (target, reason, direction = 1, origin) => ({target, reason, direction, origin});
const scene = (day, signal, cards = []) => ({day, signal, cards});
const checks = [
  'На бумажном макете обнаружена перепутанная шкала.',
  'Сверка по образцу выявила пропущенное условие.',
  'Пробный монтаж обнаружил несовместимый край.',
  'Одна проверка размеров помогла сразу выбрать коробку.',
  'Сверка с черновиком выявила лишний шаг.',
];
const prints = [
  'WAVE предложила сравнить два способа переноса рисунка. Сравнение дало проверяемый ответ.',
  'WAVE предложила пробу с зернистой бумагой. В пробе изменился край оттиска.',
  'Вопрос WAVE о толщине линии привёл к измерению двух образцов.',
  'Проба WAVE с давлением объяснила пропуск в одном оттиске.',
  'Сравнение WAVE по сушке помогло объяснить размазывание.',
];
const habitScenes = [1, 3, 5, 9, 11].map((day, i) =>
  scene(day, 'focus', [evidence('habit:check', checks[i])]));

export const SCENARIOS = deepFreeze({
  calm: {label: 'Спокойный период', description: 'Редкие ровные обсуждения. Долговременных оснований пока нет.',
    scenes: [1, 4, 9, 17, 26, 48, 77].map(day => scene(day, 'calm'))},
  ideas: {label: 'Обсуждение новых идей', description: 'Сравните подъём любознательности с предложением об инициативе.',
    scenes: [1, 2, 3, 5, 7, 12, 21, 27].map((day, i) => scene(day, i % 2 ? 'play' : 'idea', [
      evidence('initiative', [
        'Предложенный короткий опыт проверил допущение о весе конструкции.',
        'Неожиданная схема выявила разрыв между двумя вариантами.',
        'Предложенная последовательность помогла проверить пример за один проход.',
        'Новый ракурс сделал проверку рисунка воспроизводимой.',
        'Предложение сравнить две детали помогло обнаружить расхождение.',
        'Инициатива собрать образец сократила число неопределённых условий.',
        'Добровольная проверка альтернативы выявила кромку, которую пропустили.',
        'Инициатива повторить замер обнаружила зависимость от порядка сборки.',
      ][i]),
    ]))},
  interest: {label: 'Увлечение новой темой', description: 'Пять независимых наблюдений за собственной инициативой WAVE.',
    scenes: [1, 3, 5, 9, 12].map((day, i) => scene(day, 'idea', [
      evidence('interest:linocut', prints[i]),
    ]))},
  silence: {label: 'Длительное отсутствие общения', description: 'Короткая серия в начале и тишина до конца прогона.',
    scenes: [scene(1, 'idea'), scene(1.02, 'play'), scene(2, 'calm')]},
  disagreement: {label: 'Конструктивные разногласия', description: 'Наблюдения за аргументацией и контрпример для взгляда.',
    scenes: [
      scene(1, 'disagree', [evidence('debate', 'Возражение помогло обнаружить забытое условие.'),
        evidence('view:paper', checks[0])]),
      scene(3, 'disagree', [evidence('debate', 'WAVE сравнила два основания и уточнила применимость.'),
        evidence('view:paper', checks[1])]),
      scene(5, 'disagree', [evidence('debate', 'Возражение проверено на втором примере.'),
        evidence('view:paper', checks[2])]),
      scene(18, 'disagree', [evidence('view:paper', 'Для точного повторного монтажа бумажный шаблон оказался нестабилен.', -1)]),
    ]},
  habit: {label: 'Появление и угасание привычки', description: 'Подтвердите пробу на 7-м дне и закрепление на 30-м. Затем будет тишина.',
    scenes: habitScenes},
  conflict: {label: 'Противоречивые повторы', description: 'Дубли одного эпизода и независимые встречные свидетельства о длине ответа.',
    scenes: [
      ...[1, 2, 3, 4].map(day => scene(day, 'focus', [
        evidence('length', 'Один и тот же подробный ответ помог понять правило.', 1, 'same-example'),
      ])),
      scene(5, 'disagree', [evidence('length', 'В инструкции помогла короткая формулировка.', -1)]),
      scene(6, 'idea', [evidence('length', 'Разбор диаграммы потребовал подробного объяснения.')]),
      scene(7, 'disagree', [evidence('length', 'Для табличной сводки чёткого краткого ответа оказалось достаточно.', -1)]),
      scene(8, 'focus', [evidence('length', 'Развёрнутый пример помог повторить расчёт.')]),
      scene(9, 'disagree', [evidence('length', 'Для сборки полезнее оказалась краткая памятка.', -1)]),
    ]},
});

export function schedule(id) {
  if (typeof id !== 'string' || !Object.hasOwn(SCENARIOS, id)) throw new Error('Неизвестный сценарий.');
  const scenario = SCENARIOS[id];
  return scenario.scenes.map(({day, signal, cards}, index) => {
    const eventId = `${id}-${index + 1}`;
    return {
      id: eventId, time: Math.round(day * DAY) - 30, signal, session: eventId,
      cards: cards.map(({origin, ...card}, number) => ({
        ...card, id: `${eventId}.${number + 1}`, origin: origin || eventId,
      })),
    };
  });
}

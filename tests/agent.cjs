// Offline tests for repeats, reminders, tools (against real SQLite), the agent loop (scripted Groq)
// and the bundled exercise drawings.
// Run with sh tests/run-agent.sh
const Module = require('module');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const [compiled, dbFile] = process.argv.slice(2);

process.env.EXPO_PUBLIC_GROQ_API_KEY = 'test-key';
delete process.env.EXPO_PUBLIC_HF_API_KEY;

// ── Stand-ins ──
let rawDb;
const sqliteShim = {
  openDatabaseAsync: async () => {
    rawDb = rawDb ?? new DatabaseSync(dbFile);
    const db = rawDb;
    const bind = (p) => (p === undefined ? [] : Array.isArray(p) ? p : [p]);
    return {
      withTransactionSync: (fn) => {
        db.exec('BEGIN');
        try { fn(); db.exec('COMMIT'); }
        catch (error) { db.exec('ROLLBACK'); throw error; }
      },
      getFirstSync: (sql, p) => db.prepare(sql).get(...bind(p)),
      runSync: (sql, p) => db.prepare(sql).run(...bind(p)),
      execAsync: async (sql) => db.exec(sql),
      runAsync: async (sql, p) => { const r = db.prepare(sql).run(...bind(p)); return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) }; },
      getAllAsync: async (sql, p) => db.prepare(sql).all(...bind(p)).map((r) => ({ ...r })),
      getFirstAsync: async (sql, p) => { const r = db.prepare(sql).get(...bind(p)); return r ? { ...r } : null; },
    };
  },
};
const scheduled = new Map();
let nextId = 0;
let failScheduleAfter = Infinity; // simulate a scheduling failure part-way
const notifications = {
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', TIME_INTERVAL: 'timeInterval' },
  scheduleNotificationAsync: async ({ content, trigger }) => {
    if (scheduled.size >= failScheduleAfter) throw new Error('denied');
    const id = `n${++nextId}`;
    scheduled.set(id, { body: content.body, trigger });
    return id;
  },
  cancelScheduledNotificationAsync: async (id) => { scheduled.delete(id); },
};
const origLoad = Module._load;
const fs = require('fs');
Module._load = function (req, ...rest) {
  // Bundled images: Metro turns require('x.png') into an asset; here, a stub naming the file.
  if (/\.(png|jpe?g)$/.test(req)) return { asset: req };
  if (req === 'expo-sqlite') return sqliteShim;
  if (req === 'expo-notifications') return notifications;
  if (req === 'react-native') return { AppState: { addEventListener: () => ({ remove() {} }) }, Platform: { OS: 'android' }, Linking: {} };
  if (req === 'react-native-health-connect') return { SdkAvailabilityStatus: {} };
  if (req === 'expo-sensors') return { Pedometer: {} };
  return origLoad.call(this, req, ...rest);
};

let fails = 0;
const check = (label, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
};
const section = (name) => console.log(`\n── ${name} ──`);
const req = (p) => require(path.join(compiled, p));

(async () => {
  // ── An install from before repeats existed: old table, single reminder id ──
  rawDb = new DatabaseSync(dbFile);
  rawDb.exec(`CREATE TABLE RoutineTask (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'morning',
    completed INTEGER NOT NULL DEFAULT 0, time TEXT NOT NULL DEFAULT '', recurring_daily INTEGER NOT NULL DEFAULT 0, date TEXT NOT NULL,
    notes TEXT, notification_id TEXT, reminder_at TEXT, created_at TEXT NOT NULL)`);
  rawDb.prepare(`INSERT INTO RoutineTask (id, title, category, completed, time, recurring_daily, date, notification_id, reminder_at, created_at)
    VALUES ('old-1', 'Old task', 'morning', 0, '7:00 AM', 0, '2026-12-08', 'legacy-id', '2099-01-01T00:00:00.000Z', '2026-12-01')`).run();

  const db = req('services/offlineDatabase.js');
  const sched = req('utils/routineSchedule.js');
  const reminders = req('services/reminders.js');
  const { useRoutineStore } = req('store/useRoutineStore.js');
  const { useUserStore } = req('store/useUserStore.js');
  const { AGENT_TOOLS, ToolInputError } = req('services/agent/tools.js');
  const agent = req('services/agent/agent.js');
  const { toLocalDateKey } = req('utils/date.js');
  const tool = (name) => AGENT_TOOLS.find((t) => t.name === name);
  const now = new Date();
  const day = (n) => toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
  const TODAY = day(0);
  const settle = () => new Promise((r) => setTimeout(r, 100));

  section('Upgrade from an older install');
  await db.initializeDatabase();
  const cols = rawDb.prepare(`PRAGMA table_info(RoutineTask)`).all().map((c) => c.name);
  check('new columns added', ['repeat', 'completed_dates', 'remind'].every((c) => cols.includes(c)), cols.join(','));
  await useRoutineStore.getState().loadTasks();
  const old = useRoutineStore.getState().tasks.find((t) => t.id === 'old-1');
  check('old single reminder id loads as a list', JSON.stringify(old?.notificationIds) === '["legacy-id"]');
  check('old task has no repeat', old && old.repeat === undefined && old.completedDates === undefined);

  section('Repeat rules');
  const t = (o) => ({ id: 'x', title: 'X', category: 'morning', completed: false, time: '', recurringDaily: false, date: '2026-12-07', ...o });
  // 2026-12-07 is a Monday.
  check('daily: not before start', !sched.occursOn(t({ repeat: 'daily' }), '2026-12-06'));
  check('daily: every day after', sched.occursOn(t({ repeat: 'daily' }), '2026-12-25'));
  check('weekdays: Friday yes, Saturday no', sched.occursOn(t({ repeat: 'weekdays' }), '2026-12-11') && !sched.occursOn(t({ repeat: 'weekdays' }), '2026-12-12'));
  check('weekly: next Monday yes, Tuesday no', sched.occursOn(t({ repeat: 'weekly' }), '2026-12-14') && !sched.occursOn(t({ repeat: 'weekly' }), '2026-12-15'));
  check('monthly: 7th of next month', sched.occursOn(t({ repeat: 'monthly' }), '2027-01-07') && !sched.occursOn(t({ repeat: 'monthly' }), '2027-01-08'));
  check('monthly on the 31st skips short months', !sched.occursOn(t({ repeat: 'monthly', date: '2026-12-31' }), '2027-02-28'));
  check('old "recurringDaily" still means daily', sched.occursOn(t({ recurringDaily: true }), '2026-12-20'));
  check('per-day done for repeating tasks', sched.isDoneOn(t({ repeat: 'daily', completedDates: ['2026-12-09'] }), '2026-12-09') && !sched.isDoneOn(t({ repeat: 'daily', completedDates: ['2026-12-09'] }), '2026-12-10'));
  check('describe weekly', sched.describeRepeat(t({ repeat: 'weekly' })) === 'Every Monday');
  check('describe monthly 21st/22nd/23rd/11th', ['21', '22', '23', '11'].map((d) => sched.describeRepeat(t({ repeat: 'monthly', date: `2026-12-${d}` }))).join('|') === 'Monthly on the 21st|Monthly on the 22nd|Monthly on the 23rd|Monthly on the 11th');

  section('Reminders');
  let r = await reminders.scheduleTaskReminders({ title: 'Wd', date: TODAY, time: '7:30 AM', repeat: 'weekdays' });
  const wd = r.notificationIds.map((id) => scheduled.get(id).trigger);
  check('weekdays → 5 weekly triggers Mon–Fri', wd.length === 5 && wd.map((x) => x.weekday).join() === '2,3,4,5,6' && wd.every((x) => x.type === 'weekly' && x.hour === 7 && x.minute === 30));
  r = await reminders.scheduleTaskReminders({ title: 'M', date: '2026-12-15', time: '9:00 AM', repeat: 'monthly' });
  check('monthly → day 15', scheduled.get(r.notificationIds[0]).trigger.day === 15);
  r = await reminders.scheduleTaskReminders({ title: 'Past', date: day(-1), time: '9:00 AM' });
  check('one-off in the past → nothing scheduled', !r.notificationIds);
  const before = scheduled.size;
  failScheduleAfter = scheduled.size + 2;
  r = await reminders.scheduleTaskReminders({ title: 'Half', date: TODAY, time: '6:00 AM', repeat: 'weekdays' });
  failScheduleAfter = Infinity;
  check('partial failure leaves nothing behind', !r.notificationIds && scheduled.size === before);

  section('Tools');
  await db.saveUserProfile({ name: 'Arjun', age: 25, gender: 'male', unitSystem: 'metric', height: 175, weight: 70, activityLevel: 'moderate', goal: 'build_muscle', imageUri: null, stepGoal: 8000, calorieGoal: 2600, proteinGoal: 140, sleepGoal: 8, isProfileComplete: true });
  useUserStore.getState().setFromProfile(await db.getUserProfile());

  const rejects = async (name, args, re) => {
    try { await tool(name).run(args); return false; } catch (e) { return e instanceof ToolInputError && re.test(e.message); }
  };
  check('bad date rejected', await rejects('add_task', { title: 'A', date: '2026-02-30' }, /real date/));
  check('date over a year away rejected', await rejects('add_task', { title: 'A', date: '2030-01-01' }, /within a year/));
  check('bad time rejected', await rejects('add_task', { title: 'A', time: '25:00' }, /HH:MM/));
  check('reminder without time rejected', await rejects('add_task', { title: 'A', reminder: true }, /needs a "time"/));
  check('silly sleep rejected', await rejects('log_sleep', { hours: 30 }, /between/));
  check('goal out of range rejected', await rejects('set_goal', { goal: 'steps', value: 200 }, /between/));

  const added = await tool('add_task').run({ title: 'Stretch', time: '23:59', repeat: 'daily' });
  const stretch = useRoutineStore.getState().tasks.find((x) => x.title === 'Stretch');
  check('repeating task saved with reminder', stretch.repeat === 'daily' && stretch.remind && stretch.notificationIds.length === 1);
  check('duplicate title on same day blocked', await rejects('add_task', { title: 'stretch' }, /already on/));

  const tick = await tool('update_task').run({ task: 'Stretch', done: true });
  let s2 = useRoutineStore.getState().tasks.find((x) => x.id === stretch.id);
  check('repeating task ticked for today only', sched.isDoneOn(s2, TODAY) && !sched.isDoneOn(s2, day(1)) && s2.completed === false);
  await tick.action.undo();
  s2 = useRoutineStore.getState().tasks.find((x) => x.id === stretch.id);
  check('undo un-ticks it', !sched.isDoneOn(s2, TODAY));

  const oldIds = s2.notificationIds;
  const moved = await tool('update_task').run({ task: 'Stretch', time: '22:15' });
  s2 = useRoutineStore.getState().tasks.find((x) => x.id === stretch.id);
  const newIds = s2.notificationIds;
  check('moving cancels old reminder and schedules new', oldIds.every((id) => !scheduled.has(id)) && newIds.every((id) => scheduled.get(id)?.trigger.hour === 22));
  await moved.action.undo();
  s2 = useRoutineStore.getState().tasks.find((x) => x.id === stretch.id);
  check('undo of move restores time and an 11:59 PM reminder', s2.time === '11:59 PM' && newIds.every((id) => !scheduled.has(id)) && s2.notificationIds.every((id) => scheduled.get(id)?.trigger.hour === 23));

  check('ambiguous title lists choices', await (async () => {
    useRoutineStore.getState().addTask(t({ id: 'w1', title: 'Water plants', date: TODAY }));
    useRoutineStore.getState().addTask(t({ id: 'w2', title: 'Water bottle refill', date: TODAY }));
    return rejects('update_task', { task: 'water', done: true }, /More than one task/);
  })());

  const slept = await tool('log_sleep').run({ hours: 7.5 });
  await settle();
  check('sleep logged and daily total saved', (await db.getTotalSleepByDate(TODAY)) === 7.5 && (await db.getDailyMetrics(TODAY)).sleep_hours === 7.5);
  await slept.action.undo();
  check('undo removes the sleep entry and total', (await db.getTotalSleepByDate(TODAY)) === 0 && (await db.getDailyMetrics(TODAY)).sleep_hours === 0);

  const goal = await tool('set_goal').run({ goal: 'sleep_hours', value: 7.3 });
  check('sleep goal rounds to half hours', useUserStore.getState().user.sleepGoal === 7.5);
  await goal.action.undo();
  check('undo restores the previous goal', useUserStore.getState().user.sleepGoal === 8);

  const mem = await tool('remember').run({ fact: 'Knee injury, avoid jumping' });
  check('fact remembered', (await db.getUserMemories()).some((m) => m.value.startsWith('Knee')));
  await mem.action.undo();
  check('undo forgets it', !(await db.getUserMemories()).some((m) => m.value.startsWith('Knee')));

  const dayOut = (await tool('get_day').run({})).output;
  check('get_day lists today\'s tasks', dayOut.tasks.some((x) => x.title === 'Stretch') && dayOut.goals.protein_g === 140);

  section('Stream parser');
  const tokens = [];
  const parser = agent.createRoundParser((tk) => tokens.push(tk));
  parser.push('data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"c1","function":{"name":"add_','');
  parser.push('task","arguments":"{\\"title\\":"}}]}}]}\n');
  parser.push('data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"Run\\"}"}}]}}]}\n');
  parser.push('data: {"choices":[{"delta":{"tool_calls":[{"index":1,"id":"c2","function":{"name":"get_day","arguments":"{}"}}]}}]}\ndata: [DONE]');
  const parsed = parser.finish();
  check('text streamed to the screen', tokens.join('') === 'Hi');
  check('fragmented tool call reassembled', parsed.toolCalls[0].name === 'add_task' && parsed.toolCalls[0].arguments === '{"title":"Run"}');
  check('second call kept in order', parsed.toolCalls[1].name === 'get_day' && parsed.toolCalls.length === 2);

  section('Agent loop (scripted Groq)');
  const sse = (obj) => `data: ${JSON.stringify(obj)}\n\ndata: [DONE]\n\n`;
  const toolCallReply = (calls) => sse({ choices: [{ delta: { tool_calls: calls.map((c, i) => ({ index: i, id: `id${i}${Math.random()}`, function: { name: c[0], arguments: JSON.stringify(c[1]) } })) } }] });
  const textReply = (text) => sse({ choices: [{ delta: { content: text } }] });
  let script = [];
  let requests = [];
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push(body);
    const next = script.shift();
    if (!next) throw new Error('no scripted reply');
    if (next.status) return new Response(next.body ?? '{}', { status: next.status });
    return new Response(next, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };
  const msg = (text) => [{ role: 'user', text, timestamp: Date.now() }];

  script = [toolCallReply([['add_task', { title: 'Loop task' }]]), textReply('Added it.')];
  requests = [];
  let res = await agent.runAgent({ messages: msg('add loop task') });
  check('tool call → result → final answer', res.text === 'Added it.' && res.actions.length === 1 && requests.length === 2);
  check('tool result sent back to the model', requests[1].messages.some((m) => m.role === 'tool' && m.content.includes('Loop task')));
  check('date and time given to the model', /Today is .*\(\d{4}-\d{2}-\d{2}\)/.test(requests[0].messages[0].content));
  check('tool calls use low temperature', requests[0].temperature === 0.3 && requests[0].tool_choice === 'auto');

  script = [{ status: 429, body: '{"error":{"message":"Rate limit"}}' }, textReply('From the smaller model.')];
  requests = [];
  res = await agent.runAgent({ messages: msg('hello') });
  check('rate limit falls back to the second model', res.text === 'From the smaller model.' && requests[0].model === 'openai/gpt-oss-120b' && requests[1].model === 'openai/gpt-oss-20b');

  script = [{ status: 400, body: '{"error":{"message":"bad","code":"tool_use_failed","failed_generation":"x"}}' }, textReply('Second try worked.')];
  requests = [];
  res = await agent.runAgent({ messages: msg('hello') });
  check('malformed tool call retried at temperature 0', res.text === 'Second try worked.' && requests[1].temperature === 0 && requests[1].model === requests[0].model);

  script = [toolCallReply([['add_task', { title: 'Before limit' }]]), { status: 429 }, { status: 429 }];
  res = await agent.runAgent({ messages: msg('add before limit') });
  check('failure after a change keeps the change', res.actions.length === 1 && /Done: Added "Before limit"/.test(res.text), res.text);

  script = [{ status: 429 }, { status: 429 }];
  let threw = false;
  try { await agent.runAgent({ messages: msg('hello') }); } catch (e) { threw = /429/.test(e.message); }
  check('failure before any change is reported', threw);

  script = [toolCallReply([1, 2, 3, 4, 5, 6].map((i) => ['add_task', { title: `Many ${i}` }])), textReply('ok')];
  res = await agent.runAgent({ messages: msg('add six') });
  check('at most 5 changes per message', res.actions.length === 5 && !useRoutineStore.getState().tasks.some((x) => x.title === 'Many 6'));

  script = [toolCallReply([['add_task', '{not json']]), textReply('Sorry.')];
  // Arguments that are not valid JSON go back to the model as an error.
  script[0] = sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'bad', function: { name: 'add_task', arguments: '{not json' } }] } }] });
  requests = [];
  res = await agent.runAgent({ messages: msg('x') });
  check('invalid arguments reported to the model, nothing changed', res.actions.length === 0 && requests[1].messages.some((m) => m.role === 'tool' && /not valid JSON/.test(m.content)));

  section('Correcting add_task mistakes');
  const corrected = (args, request) => {
    const copy = { ...args };
    agent.correctTaskArgs(copy, request);
    return copy;
  };
  let c = corrected({ title: 'Stretching', date: day(1), time: '07:00' }, 'Every Monday is my rest day, so add a stretching session tomorrow at 7 am');
  check('one-off stays one-off when a weekly habit is mentioned', c.repeat === undefined && c.date === day(1), JSON.stringify(c));
  c = corrected({ title: 'Call mom', date: day(1), time: '18:00', reminder: true }, 'Remind me to call mom tomorrow at 6 pm, she always calls every Sunday');
  check('one-off reminder stays one-off', c.repeat === undefined && c.weekday === undefined && c.date === day(1), JSON.stringify(c));
  c = corrected({ title: 'Badminton', date: TODAY, time: '18:30', repeat: 'weekdays' }, 'I play badminton every Monday at 6:30 pm');
  check('"weekdays" for "every Monday" becomes weekly on Monday', c.repeat === 'weekly' && c.weekday === 'monday' && c.date === undefined, JSON.stringify(c));
  c = corrected({ title: 'Swim', date: '2026-12-20', repeat: 'weekly' }, 'Swimming every Friday from 2026-12-20');
  check('explicit start date is kept', c.weekday === 'friday' && c.date === '2026-12-20', JSON.stringify(c));
  c = corrected({ title: 'Yoga', repeat: 'weekly', weekday: 'monday' }, 'Yoga every Monday and Thursday');
  check('two days are left to the model', c.weekday === 'monday', JSON.stringify(c));
  c = corrected({ title: 'Buy milk', time: '18:00', reminder: true }, 'add buy milk to my to-do list');
  check('plain to-do: invented time and reminder removed', c.time === undefined && c.reminder === false, JSON.stringify(c));
  c = corrected({ title: 'Gym', time: '18:00' }, 'add gym to my list at 6');
  check('to-do with a time keeps it', c.time === '18:00', JSON.stringify(c));

  // End to end: the model's one-off task is saved as a one-off.
  for (const [say, args] of [
    ['Every Monday is my rest day, so add a stretching session tomorrow at 7 am', { title: 'Stretching session', date: day(1), time: '07:00' }],
    ['Remind me to call mom tomorrow at 6 pm, she always calls every Sunday', { title: 'Call mom', date: day(1), time: '18:00', reminder: true }],
  ]) {
    script = [toolCallReply([['add_task', args]]), textReply('ok')];
    res = await agent.runAgent({ messages: msg(say) });
    const saved = useRoutineStore.getState().tasks.find((x) => x.title === args.title);
    check(`saved as one-off: "${args.title}"`, saved && !saved.repeat && saved.date === day(1), saved && `${saved.repeat ?? 'one-off'} ${saved.date}`);
  }

  section('Food lookup');
  const food = req('services/nutrition/foodLookup.js');
  const key = (name) => food.findFood(name)?.key ?? null;
  const lookups = [
    ['rice', 'rice_cooked'], ['250 gm of rice', 'rice_cooked'], ['raw rice', 'rice_raw'], ['chawal', 'rice_cooked'],
    ['rotis', 'roti'], ['2 chapatis', 'roti'], ['moong dal', 'dal'], ['boiled eggs', 'egg_boiled'],
    ['masala dosa', 'masala_dosa'], ['dosa', 'dosa'], ['chicken curry', 'chicken_curry'], ['chicken', 'chicken_breast'],
    ['a katori of dal', 'dal'], ['veg sabzi', 'veg_curry'], ['macher jhol', 'fish_curry'], ['doi', 'curd'],
    // Indian dishes added as Vyana recipes, and their regional names.
    ['kanda poha', 'poha'], ['chana masala', 'chole'], ['rajma', 'rajma_curry'], ['gajar ka halwa', 'gajar_halwa'],
    ['halwa', 'suji_halwa'], ['chai', 'masala_chai'], ['2 gulab jamuns', 'gulab_jamun'], ['butter chicken', 'butter_chicken'],
    ['chicken tikka masala', 'butter_chicken'], ['chicken tikka', 'chicken_tikka'], ['egg curry', 'egg_curry'], ['sambhar', 'sambar'],
    ['khichdi', 'khichdi'], ['jeera rice', 'jeera_rice'], ['pulao', 'veg_pulao'], ['veg biryani', 'biryani_veg'],
    ['vada pav', 'vada_pav'], ['vada', 'vada'], ['dahi chawal', 'curd_rice'], ['rosogolla', 'rasgulla'],
  ];
  for (const [name, expected] of lookups) check(`"${name}" → ${expected}`, key(name) === expected, String(key(name)));
  for (const name of ['brown rice', 'rajma chawal', 'paneer bhurji', 'chole bhature', 'almond milk']) {
    check(`"${name}" is not guessed`, key(name) === null, String(key(name)));
  }
  const rice = food.findFood('rice');
  let n = food.nutrientsFor(rice, food.toGrams(rice, 250, 'g').grams);
  check('250 g cooked rice ≈ 325 kcal, 6.7 g protein', n.kcal === 325 && n.protein === 6.7, JSON.stringify(n));
  check('2 rotis = 80 g', food.toGrams(food.findFood('roti'), 2, 'piece').grams === 80);
  check('a glass of milk = 250 g', food.toGrams(food.findFood('milk'), 1, 'glass').grams === 250);
  const curdBowl = food.toGrams(food.findFood('curd'), 1, 'bowl');
  check('bowl of curd uses its katori size', curdBowl.grams === 150 && !curdBowl.assumption);
  const cokeCup = food.toGrams(food.findFood('dal'), 1, 'tbsp');
  check('generic size is flagged as an assumption', cokeCup.grams === 15 && /≈ 15 g/.test(cokeCup.assumption));
  check('unknown piece size refused', food.toGrams(food.findFood('rice'), 1, 'piece') === null);
  const { FOOD_TABLE } = req('data/foodTable.js');
  const paneer = food.findFood('paneer').per100g;
  check('paneer has realistic numbers (high protein, few carbs)', paneer.protein >= 18 && paneer.carbs <= 5, JSON.stringify(paneer));
  const recipes = FOOD_TABLE.filter((f) => f.source.startsWith('Vyana recipe'));
  check('Indian dishes added as recipes', recipes.length >= 50, String(recipes.length));
  const offEnergy = recipes.filter((f) => {
    const p = f.per100g, fromMacros = 4 * p.protein + 4 * p.carbs + 9 * p.fat;
    return Math.abs(p.kcal - fromMacros) > 0.15 * p.kcal;
  });
  check('every recipe\'s calories match its protein, carbs and fat', offEnergy.length === 0, offEnergy.map((f) => f.key).join(', '));
  check('every recipe has a serving size', recipes.every((f) => Object.keys(f.portions).length > 0));
  n = food.nutrientsFor(food.findFood('gulab jamun'), food.toGrams(food.findFood('gulab jamun'), 2, 'piece').grams);
  check('2 gulab jamuns ≈ 250 kcal', n.kcal >= 200 && n.kcal <= 320, JSON.stringify(n));

  section('log_food');
  const logFood = tool('log_food');
  const mealsToday = () => db.getMealLogsByDate(TODAY);
  const logged = await logFood.run({ items: [{ name: 'rice', amount: 250, unit: 'g' }, { name: 'roti', amount: 2, unit: 'piece' }, { name: 'dal', amount: 1, unit: 'katori' }], meal: 'lunch' });
  let rows = await mealsToday();
  check('three items saved with full nutrition', rows.length === 3 && rows.every((r) => r.calories > 0 && r.meal_type === 'lunch' && r.source === 'table'), rows.map((r) => r.meal_name).join(' | '));
  check('totals add up', logged.output.total.kcal === rows.reduce((s, r) => s + r.calories, 0));
  await settle();
  check('daily protein total saved', Math.abs((await db.getDailyMetrics(TODAY)).protein_grams - rows.reduce((s, r) => s + r.protein_grams, 0)) < 0.01);
  check('summary reads well', /^Logged lunch: .* kcal · .* g protein$/.test(logged.action.summary), logged.action.summary);

  let rejected = '';
  try { await logFood.run({ items: [{ name: 'egg', amount: 2 }, { name: 'rajma chawal', amount: 1, unit: 'plate' }] }); } catch (e) { rejected = e.message; }
  check('unknown dish asks for an estimate and logs nothing', /Not in the food table: rajma chawal/.test(rejected) && (await mealsToday()).length === 3, rejected);

  const estimated = await logFood.run({ items: [{ name: 'egg', amount: 2 }, { name: 'rajma chawal', amount: 1, unit: 'plate', estimate: { kcal: 480, protein_g: 16, carbs_g: 80, fat_g: 9 } }], meal: 'dinner' });
  rows = await mealsToday();
  const rajma = rows.find((r) => /rajma/i.test(r.meal_name));
  check('estimate saved and marked', rajma && rajma.source === 'estimate' && rajma.calories === 480 && /estimated/.test(rajma.meal_name));
  check('2 eggs from the table = 100 g', rows.some((r) => r.source === 'table' && r.grams === 100 && /Egg/.test(r.meal_name)));
  await estimated.action.undo();
  check('undo removes both items', (await mealsToday()).length === 3);
  await logged.action.undo();
  await settle();
  check('undo clears lunch and the protein total', (await mealsToday()).length === 0 && (await db.getDailyMetrics(TODAY)).protein_grams === 0);

  let tooBig = '';
  try { await logFood.run({ items: [{ name: 'rice', amount: 25, unit: 'kg' }] }); } catch (e) { tooBig = e.message; }
  check('silly amounts refused', /looks wrong/.test(tooBig), tooBig);
  check('meal picked from the time of day', tool('log_food') && ['breakfast', 'lunch', 'snack', 'dinner'].includes(req('services/agent/tools.js').mealForTime(new Date().getHours())));

  section('Repeat breakfast from Calories');
  const { breakfastPortion, resizeBreakfast } = req('services/nutrition/breakfast.js');
  check('no repeat without a prior breakfast', (await db.getLastBreakfast(TODAY)).length === 0);
  await logFood.run({ date: day(-3), meal: 'breakfast', items: [{ name: 'egg', amount: 1 }] });
  await logFood.run({ date: day(-1), meal: 'breakfast', items: [
    { name: 'roti', amount: 2, unit: 'piece' }, { name: 'curd', amount: 100, unit: 'g' },
  ] });
  const lastBreakfast = await db.getLastBreakfast(TODAY);
  check('latest prior breakfast includes both portions', lastBreakfast.length === 2 && breakfastPortion(lastBreakfast[0]).amount === 2);
  const changed = resizeBreakfast(lastBreakfast[0], 1);
  check('two rotis become one with half the calories and weight', changed.grams === lastBreakfast[0].grams / 2 &&
    changed.calories === Math.round(lastBreakfast[0].calories / 2) && breakfastPortion(changed).amount === 1);
  const unchanged = resizeBreakfast(lastBreakfast[1], 100);
  check('unchanged curd keeps its original nutrients', unchanged === lastBreakfast[1]);
  let rolledBack = false;
  try { await db.saveRepeatedBreakfast([changed, { ...unchanged, meal_name: null }], TODAY); } catch { rolledBack = true; }
  check('failed repeat leaves no partial breakfast', rolledBack && (await mealsToday()).length === 0);
  await db.saveRepeatedBreakfast([changed, unchanged], TODAY);
  rows = await mealsToday();
  check('today receives two fresh entries and the protein total', rows.length === 2 && rows.every(r => r.date === TODAY && r.meal_type === 'breakfast') &&
    Math.abs((await db.getDailyMetrics(TODAY)).protein_grams - changed.protein_grams - unchanged.protein_grams) < 0.001);
  let duplicate = false;
  try { await db.saveRepeatedBreakfast(lastBreakfast, TODAY); } catch { duplicate = true; }
  check('second confirmation cannot duplicate breakfast', duplicate && (await mealsToday()).length === 2);
  check('original breakfast keeps the larger portion', (await db.getLastBreakfast(TODAY))[0].grams === lastBreakfast[0].grams);

  section('Exercise pictures and steps');
  const { EXERCISE_POSES } = req('data/exerciseImages.js');
  const { getExercisePoses, getExerciseFigure, getExerciseDetail } = req('data/exerciseDetails.js');
  const { EXERCISE_FIGURES } = req('data/exerciseFigures.js');
  const { figureShapes } = req('utils/figureGeometry.js');
  const { allExercises } = req('utils/exerciseCatalog.js');
  const { curatedWorkoutPlans } = req('data/workoutPlans.js');
  const { planCoverImage } = req('data/planCovers.js');
  const catalogNames = new Set(allExercises.map((e) => e.name));
  const planNames = new Set(curatedWorkoutPlans.flatMap((p) => p.days.flatMap((d) => d.exercises.map((e) => e.name))));
  const unknown = Object.keys(EXERCISE_POSES).filter((n) => !catalogNames.has(n) && !planNames.has(n));
  check('every drawing is mapped to a real exercise name', unknown.length === 0, unknown.join(', '));
  const assetFile = (stub) => path.join(process.cwd(), 'src/data', stub.asset);
  const isPng = (file) => fs.existsSync(file) && fs.readFileSync(file).subarray(1, 4).toString() === 'PNG';
  const badFiles = Object.values(EXERCISE_POSES).flatMap((p) => [p.relaxed, p.contracted]).filter((s) => !isPng(assetFile(s)));
  check('every drawing file is in assets/exercises', badFiles.length === 0, badFiles.map((s) => s.asset).join(', '));
  const covered = allExercises.filter((e) => getExercisePoses(e.name)).length;
  check('most catalog exercises have a drawing', covered >= 80, `${covered}/${allExercises.length}`);
  check('names match loosely (case, hyphens)', getExercisePoses('PULL-UP') === getExercisePoses('Pull Up') && getExercisePoses('pull up') !== null);
  check('no drawing gives null, not a wrong picture', getExercisePoses('Burpees') === null && getExercisePoses('An exercise the user made up') === null);
  const allNames = [...catalogNames, ...planNames];
  const pictureless = allNames.filter((n) => !getExercisePoses(n) && !getExerciseFigure(n));
  check('every catalog and plan exercise has a drawing or a figure', pictureless.length === 0, pictureless.join(', '));
  const unknownFigures = Object.keys(EXERCISE_FIGURES).filter((n) => !catalogNames.has(n) && !planNames.has(n));
  check('every figure is for a real exercise name', unknownFigures.length === 0, unknownFigures.join(', '));
  const doubled = Object.keys(EXERCISE_FIGURES).filter((n) => getExercisePoses(n));
  check('no exercise has both a drawing and a figure', doubled.length === 0, doubled.join(', '));
  const numbers = (shape) => Object.values(shape).flatMap((v) => (Array.isArray(v) ? v.flatMap((p) => [p.x, p.y]) : [v])).filter((v) => typeof v === 'number');
  const broken = Object.entries(EXERCISE_FIGURES).filter(([, pair]) => [pair.relaxed, pair.contracted].some((pose) => {
    const { shapes, box } = figureShapes(pose);
    return shapes.length < 8 || ![...shapes.flatMap(numbers), box.x, box.y, box.w, box.h].every(Number.isFinite) || box.w <= 0 || box.h <= 0;
  }));
  check('every figure draws with valid numbers', broken.length === 0, broken.map(([n]) => n).join(', '));
  const same = Object.entries(EXERCISE_FIGURES).filter(([, pair]) => JSON.stringify(figureShapes(pair.relaxed).shapes) === JSON.stringify(figureShapes(pair.contracted).shapes));
  check('every figure shows two different positions', same.length === 0, same.map(([n]) => n).join(', '));
  const badCovers = curatedWorkoutPlans.filter((p) => !fs.existsSync(assetFile(planCoverImage(p.cover))));
  check('every plan cover is bundled', badCovers.length === 0, badCovers.map((p) => p.name).join(', '));
  check('no plan or exercise links to the web', !JSON.stringify(curatedWorkoutPlans).includes('http'));
  const fallback = getExerciseDetail('An exercise the user made up');
  const generic = allExercises.filter((e) => getExerciseDetail(e.name) === fallback || getExerciseDetail(e.name).instructions[0] === fallback.instructions[0]);
  check('every catalog exercise has its own steps', generic.length === 0, generic.map((e) => e.name).join(', '));
  const thin = allExercises.filter((e) => getExerciseDetail(e.name).instructions.length < 3 || getExerciseDetail(e.name).tips.length < 1);
  check('every exercise has at least 3 steps and a tip', thin.length === 0, thin.map((e) => e.name).join(', '));

  section('Workouts saved on the phone');
  // Each check saves through a store, empties the store (like a fresh app start) and loads again.
  const { useWorkoutStore, workoutWrites } = req('store/useWorkoutStore.js');
  const { useSavedWorkoutStore, savedWorkoutWrites } = req('store/useSavedWorkoutStore.js');
  const { useWorkoutPlanStore, workoutPlanWrites } = req('store/useWorkoutPlanStore.js');
  const restartHistory = async () => { await workoutWrites.settled(); useWorkoutStore.setState({ workouts: [] }); await useWorkoutStore.getState().loadWorkouts(); return useWorkoutStore.getState().workouts; };
  const restartSaved = async () => { await savedWorkoutWrites.settled(); useSavedWorkoutStore.setState({ savedWorkouts: [] }); await useSavedWorkoutStore.getState().loadSavedWorkouts(); return useSavedWorkoutStore.getState().savedWorkouts; };
  const restartPlans = async () => { await workoutPlanWrites.settled(); useWorkoutPlanStore.setState({ customPlans: [], savedPlanIds: [] }); await useWorkoutPlanStore.getState().loadPlans(); return useWorkoutPlanStore.getState(); };

  check('workout history starts empty, with no sample data', useWorkoutStore.getState().workouts.length === 0);
  useWorkoutStore.getState().addWorkout({ id: 'w1', workoutType: 'chest', exerciseName: 'Barbell Bench Press', sets: 3, reps: 8, weight: 60, notes: '', date: TODAY });
  useWorkoutStore.getState().addWorkout({ id: 'w2', workoutType: 'chest', exerciseName: 'Barbell Bench Press', sets: 3, reps: 8, weight: 62.5, notes: 'felt strong', date: TODAY });
  let history = await restartHistory();
  check('history survives a restart, newest first', history.length === 2 && history[0].id === 'w2' && history[0].weight === 62.5 && history[0].notes === 'felt strong', JSON.stringify(history));
  useWorkoutStore.getState().deleteWorkout('w1');
  history = await restartHistory();
  check('deleted history stays deleted', history.map((w) => w.id).join() === 'w2');

  const session = { id: 's1', name: 'Push day', exercises: [{ name: 'Barbell Bench Press', category: 'Chest', sets: 3, reps: '8', weight: '62.5' }], durationSeconds: 2700, date: TODAY, totalVolume: 1500 };
  useSavedWorkoutStore.getState().addSavedWorkout(session);
  let savedSessions = await restartSaved();
  check('saved workouts survive a restart', require('util').isDeepStrictEqual(savedSessions, [session]), JSON.stringify(savedSessions));
  rawDb.prepare(`INSERT INTO SavedWorkout (id, name, date, duration_seconds, total_volume, exercises, created_at) VALUES ('broken', 'x', ?, 1, 1, '{not json', '2000-01-01')`).run(TODAY);
  savedSessions = await restartSaved();
  check('an unreadable saved workout is skipped, not a crash', savedSessions.length === 1 && savedSessions[0].id === 's1');
  useSavedWorkoutStore.getState().deleteSavedWorkout('s1');
  useSavedWorkoutStore.getState().deleteSavedWorkout('broken');
  check('deleted saved workouts stay deleted', (await restartSaved()).length === 0);

  const myPlan = { ...curatedWorkoutPlans[0], id: 'custom-plan-1', name: 'My plan', isCustom: true };
  useWorkoutPlanStore.getState().addCustomPlan(myPlan);
  useWorkoutPlanStore.getState().updateCustomPlan('custom-plan-1', { name: 'My renamed plan' });
  useWorkoutPlanStore.getState().saveCuratedPlan(curatedWorkoutPlans[0].id);
  useWorkoutPlanStore.getState().saveCuratedPlan(curatedWorkoutPlans[0].id);
  useWorkoutPlanStore.getState().saveCuratedPlan(curatedWorkoutPlans[1].id);
  useWorkoutPlanStore.getState().unsaveCuratedPlan(curatedWorkoutPlans[1].id);
  let plans = await restartPlans();
  check('custom plans survive a restart, with edits', plans.customPlans.length === 1 && plans.customPlans[0].name === 'My renamed plan' && plans.customPlans[0].days.length === myPlan.days.length);
  check('saved ready-made plans survive a restart, once each', plans.savedPlanIds.join() === curatedWorkoutPlans[0].id, plans.savedPlanIds.join());
  check('My Routines lists both after a restart', plans.getMyRoutines().map((p) => p.id).join() === `custom-plan-1,${curatedWorkoutPlans[0].id}`);
  plans.deleteCustomPlan('custom-plan-1');
  plans.unsaveCuratedPlan(curatedWorkoutPlans[0].id);
  plans = await restartPlans();
  check('deleted and unsaved plans stay gone', plans.customPlans.length === 0 && plans.savedPlanIds.length === 0);

  await db.setStoredJson('gym.activeWorkout', { startedAt: 1700000000000, exercises: [{ id: 'e1', template: { name: 'Squat' }, sets: [] }], minimized: true });
  const active = await db.getStoredJson('gym.activeWorkout');
  check('the workout in progress is saved and read back', active?.startedAt === 1700000000000 && active.exercises[0].template.name === 'Squat' && active.minimized === true);
  await db.setStoredJson('gym.activeWorkout', null);
  check('finishing a workout clears the saved one', (await db.getStoredJson('gym.activeWorkout')) === null);
  rawDb.prepare(`INSERT OR REPLACE INTO KeyValue (key, value, updated_at) VALUES ('gym.settings', '{not json', 'x')`).run();
  check('unreadable saved settings are ignored', (await db.getStoredJson('gym.settings')) === null);

  section('Workout history and rest timer');
  const restartSessions = async () => { await workoutWrites.settled(); useWorkoutStore.setState({ sessions: [] }); await useWorkoutStore.getState().loadWorkouts(); return useWorkoutStore.getState().sessions; };
  const finished = {
    id: 'session-1', name: 'Chest workout', date: TODAY, durationSeconds: 1800, totalVolume: 960,
    exercises: [{ name: 'Barbell Bench Press', category: 'Chest', sets: 2, reps: '8', weight: '60', notes: 'pause at the bottom',
      setLog: [{ weight: 60, reps: 8, completed: true }, { weight: 60, reps: 8, completed: false }] }],
  };
  useWorkoutStore.getState().addSession(finished);
  let sessions = await restartSessions();
  check('every finished workout is kept, with each set and its note', require('util').isDeepStrictEqual(sessions, [finished]), JSON.stringify(sessions));
  useWorkoutStore.getState().deleteSession('session-1');
  check('deleted history stays deleted', (await restartSessions()).length === 0);

  // An install from before history existed: its saved workouts become history, once.
  rawDb.prepare(`DELETE FROM KeyValue WHERE key = 'migration.workoutSessions'`).run();
  rawDb.prepare(`INSERT INTO SavedWorkout (id, name, date, duration_seconds, total_volume, exercises, created_at) VALUES ('saved-old', 'Old push day', ?, 2400, 3000, '[{"name":"Push Ups","category":"Chest","sets":3,"reps":"12","weight":"0"}]', '2026-11-01T10:00:00.000Z')`).run(TODAY);
  await db.initializeDatabase();
  sessions = await restartSessions();
  check('older saved workouts are copied into history on upgrade', sessions.length === 1 && sessions[0].id === 'saved-old' && sessions[0].exercises[0].name === 'Push Ups');
  useWorkoutStore.getState().deleteSession('saved-old');
  await workoutWrites.settled();
  await db.initializeDatabase();
  check('the copy happens once: a deleted one does not come back', (await restartSessions()).length === 0);
  check('saved workouts themselves are left alone', (await db.getSavedWorkouts()).some((w) => w.id === 'saved-old'));
  rawDb.prepare(`DELETE FROM SavedWorkout WHERE id = 'saved-old'`).run();

  const restId = await reminders.scheduleRestTimerAlert(90, 'Squat');
  const restAlert = scheduled.get(restId);
  check('rest alert fires after the rest, naming the exercise', restAlert && restAlert.trigger.type === 'timeInterval' && restAlert.trigger.seconds === 90 && /Squat/.test(restAlert.body), JSON.stringify(restAlert));
  await reminders.cancelReminders([restId]);
  check('a skipped rest cancels its alert', !scheduled.has(restId));
  check('no alert for a rest that has already ended', (await reminders.scheduleRestTimerAlert(0.4, 'Squat')) === null);

  section('Starting workouts and the finish summary');
  const start = req('utils/workoutStart.js');
  const { summarizeWorkout } = req('utils/workoutSummary.js');
  const categories = [['Quads & Glutes', 'Legs'], ['Lats', 'Back'], ['Rear Delts', 'Shoulders'], ['Biceps & Forearms', 'Biceps'], ['Upper Chest', 'Chest'],
    ['Posterior Chain', 'Back'], ['Core & Cardio', 'Abs'], ['Full Body & Cardio', 'Legs'], ['Side Delts', 'Shoulders'], ['Mid Back', 'Back'], ['Calves', 'Legs'], ['Triceps', 'Triceps']];
  const wrongCategory = categories.filter(([label, want]) => start.categoryFor(label) !== want);
  check('plan muscle labels map to the right muscle group', wrongCategory.length === 0, wrongCategory.map(([l]) => `${l} → ${start.categoryFor(l)}`).join(', '));
  const allPlanExercises = curatedWorkoutPlans.flatMap((plan) => plan.days.flatMap((day) => start.fromPlanDay(plan, day).exercises));
  check('every plan exercise can be started', allPlanExercises.length > 0 && allPlanExercises.every((e) => e.template.name && ['Chest', 'Back', 'Shoulders', 'Legs', 'Abs', 'Biceps', 'Triceps'].includes(e.template.category) && e.sets >= 1));
  const firstPlan = curatedWorkoutPlans[0], firstDay = firstPlan.days[0];
  const dayRequest = start.fromPlanDay(firstPlan, firstDay);
  const bench = dayRequest.exercises[0];
  check('a plan day keeps its name, sets, target and rest', dayRequest.title === `${firstPlan.name} · ${firstDay.dayName}` && bench.template.category === 'Chest'
    && bench.sets === firstDay.exercises[0].sets && bench.targetReps === firstDay.exercises[0].reps && bench.restSeconds === firstDay.exercises[0].restSeconds, JSON.stringify(bench));
  check('catalog exercises keep their catalog details', bench.template.name === 'Barbell Bench Press' && bench.template.equipment === 'Barbell');
  const pullUp = start.templateFor('Pull-Up (or Lat Pulldown)', 'Lats');
  check('exercises outside the catalog get a muscle group from the plan', pullUp.category === 'Back' && pullUp.name === 'Pull-Up (or Lat Pulldown)');
  check('target reps start at the low end', start.firstNumber('8-12') === 8 && start.firstNumber('10 each side') === 10 && start.firstNumber(undefined) === null);

  const past = { id: 'p1', name: 'Push day', date: TODAY, durationSeconds: 1, totalVolume: 1, exercises: [
    { name: 'Barbell Bench Press', category: 'Chest', sets: 3, reps: '6', weight: '65', setLog: [{ weight: 60, reps: 8, completed: true }, { weight: 62.5, reps: 8, completed: true }, { weight: 65, reps: 6, completed: false }] },
    { name: 'Push Ups', category: 'Chest', sets: 2, reps: '15', weight: '0' },
  ] };
  const again = start.fromSession(past);
  check('starting a past workout again keeps its exact sets', again.title === 'Push day' && again.exercises[0].setLog.length === 3 && again.exercises[0].setLog[1].weight === 62.5);
  check('older workouts without every set repeat their last set', again.exercises[1].sets === 2 && again.exercises[1].setLog.every((s) => s.reps === 15));
  const older = { ...past, id: 'p0', exercises: [{ ...past.exercises[0], setLog: [{ weight: 50, reps: 10, completed: true }] }] };
  const lastSets = start.lastSetsFor('barbell bench press', [past, older]);
  check('"previous" uses the most recent workout\'s done sets', lastSets.length === 2 && lastSets[1].weight === 62.5);

  const historyFor = (weight, reps) => ({ workouts: [{ id: 'h', workoutType: 'chest', exerciseName: 'Barbell Bench Press', sets: 3, reps, weight, notes: '', date: TODAY }], sessions: [] });
  const today = [{ name: 'Barbell Bench Press', sets: [{ weight: '60', reps: '8', completed: true }, { weight: '62.5', reps: '8', completed: true }, { weight: '65', reps: '5', completed: false }] }];
  let result = summarizeWorkout(today, historyFor(60, 8));
  check('summary counts ticked sets: sets done and volume', result.setsDone === 2 && result.volume === 980, JSON.stringify(result));
  check('better than last time, and a new record', result.exercises[0].change === 'up' && result.exercises[0].record && result.exercises[0].best.weight === 62.5);
  result = summarizeWorkout(today, historyFor(70, 5));
  check('lower than last time: no record', result.exercises[0].change === 'down' && !result.exercises[0].record);
  result = summarizeWorkout(today, { workouts: [], sessions: [] });
  check('first time doing an exercise is not called a record', result.exercises[0].change === 'first' && !result.exercises[0].record);
  result = summarizeWorkout(today, { workouts: [], sessions: [{ ...past, exercises: [{ ...past.exercises[0], setLog: [{ weight: 70, reps: 3, completed: true }] }] }] });
  check('records also count heavier sets in past workouts', !result.exercises[0].record);
  const unticked = [{ name: 'Squat', sets: [{ weight: '80', reps: '5', completed: false }, { weight: '80', reps: '5', completed: false }, { weight: '0', reps: '', completed: false }] }];
  result = summarizeWorkout(unticked, { workouts: [], sessions: [] });
  check('if nothing was ticked, every set with reps counts', result.setsDone === 2 && result.volume === 800);

  section('Progress: history, records, this week, plans');
  const progress = req('utils/workoutProgress.js');
  const ex = (name, category, setLog) => ({ name, category, sets: setLog.length, reps: String(setLog[setLog.length - 1].reps), weight: String(setLog[setLog.length - 1].weight), setLog: setLog.map(([weight, reps, completed = true]) => ({ weight, reps, completed })) });
  const progressSessions = [ // newest first
    { id: 's3', name: 'PPL day 1', date: '2026-12-09', durationSeconds: 1, totalVolume: 2305, planId: 'ppl-hypertrophy', planDay: 0,
      exercises: [ex('Barbell Bench Press', 'Chest', [[60, 8], [65, 5], [70, 2, false]]), ex('Squat', 'Legs', [[100, 5], [100, 5], [100, 5]])] },
    { id: 's2', name: 'Chest', date: '2026-12-07', durationSeconds: 1, totalVolume: 1000, exercises: [ex('Barbell Bench Press', 'Chest', [[62.5, 8], [62.5, 8]])] },
    { id: 's1', name: 'Old', date: '2026-11-30', durationSeconds: 1, totalVolume: 1440, exercises: [{ name: 'Barbell Bench Press', category: 'Chest', sets: 3, reps: '8', weight: '60' }] },
    { id: 's0', name: 'Legs', date: '2026-11-16', durationSeconds: 1, totalVolume: 1350, exercises: [ex('Squat', 'Legs', [[90, 5], [90, 5], [90, 5]])] },
  ];
  const progressLog = [
    { id: 'l2', workoutType: 'chest', exerciseName: 'Barbell Bench Press', sets: 2, reps: 8, weight: 62.5, notes: '', date: '2026-12-07' },
    { id: 'l1', workoutType: 'chest', exerciseName: 'Barbell Bench Press', sets: 3, reps: 10, weight: 55, notes: '', date: '2026-11-20' },
  ];
  check('one-rep max estimate (Epley), with reps above 12 counted as 12', progress.estimatedOneRepMax(100, 1) === 100 && progress.estimatedOneRepMax(60, 8) === 76 && progress.estimatedOneRepMax(40, 20) === 56);
  const benchHistory = progress.exerciseHistory('barbell bench press', progressSessions, progressLog);
  check('history is oldest first and merges the older log without doubling a day',
    benchHistory.map((h) => h.date).join() === '2026-11-20,2026-11-30,2026-12-07,2026-12-09', benchHistory.map((h) => h.date).join());
  check('history counts only ticked sets', benchHistory[3].sets.length === 2 && benchHistory[3].best.weight === 65);
  const benchRecords = progress.exerciseRecords(benchHistory);
  check('records: heaviest set, best one-rep max and best session volume',
    benchRecords.heaviest.weight === 65 && benchRecords.heaviest.reps === 5 && benchRecords.bestOneRepMax.value === 79.2 && benchRecords.bestOneRepMax.date === '2026-12-07'
    && benchRecords.bestVolume.value === 1000 && benchRecords.times === 4, JSON.stringify(benchRecords));
  const week = progress.weekSummary(progressSessions, new Date(2026, 11, 10));
  check('this week: workout days, sets and sets per muscle', week.days.join() === 'true,false,true,false,false,false,false' && week.workouts === 2 && week.setsDone === 7
    && week.setsByMuscle[0].muscle === 'Chest' && week.setsByMuscle[0].sets === 4 && week.setsByMuscle[1].sets === 3, JSON.stringify(week));
  check('this week against last week: volume', week.volume === 3305 && week.lastWeekVolume === 1440);
  check('streak counts weeks in a row with a workout', week.streakWeeks === 2);
  check('a week without a workout yet keeps last week\'s streak', progress.weekSummary(progressSessions, new Date(2026, 11, 14)).streakWeeks === 2);
  check('the streak ends after a week off', progress.weekSummary(progressSessions, new Date(2026, 11, 21)).streakWeeks === 0);
  const next = progress.nextPlanDay(progressSessions, curatedWorkoutPlans);
  check('the next plan day follows the last one done', next && next.plan.id === 'ppl-hypertrophy' && next.dayIndex === 1 && next.lastDate === '2026-12-09', next && `${next.plan.id} ${next.dayIndex}`);
  check('a plan that no longer exists is skipped', progress.nextPlanDay(progressSessions, []) === null);
  const lifts = progress.topLifts(progressSessions, progressLog, 4);
  check('most trained lifts first, with the trend since last time', lifts[0].name === 'Barbell Bench Press' && lifts[0].change === 'up' && lifts[0].latest.weight === 65
    && lifts[1].name === 'Squat' && lifts[1].change === 'up', JSON.stringify(lifts.map((l) => [l.name, l.change, l.latest])));

  section('Matching exercise names');
  const match = req('utils/exerciseMatch.js');
  const fresh = match.exerciseCandidates([], []);
  const meant = (q, c = fresh) => match.matchExercise(q, c)?.name ?? null;
  const sayings = [['bench', 'Barbell Bench Press'], ['squats', 'Squat'], ['pull-ups', 'Pull Up'], ['Pullups', 'Pull Up'], ['RDL', 'Barbell Stiff-Leg Deadlift'],
    ['chin ups', 'Pull Up with a Supinated Grip'], ['incline db press', 'Incline Dumbbell Press'], ['incline dumbbell bench', 'Incline Dumbbell Bench Press'], ['dips', 'Parallel Dip Bar'],
    ['tricep pushdowns', 'Triceps Pushdown'], ['calf raises', 'Standing Calf Raise'], ['barbell squats', 'Squat'], ['seated cable rows machine', 'Seated Cable Row'], ['Dumbbell Chest Press', 'Dumbbell Bench Press'], ['One‑Arm Dumbbell Row', 'Dumbbell Bent-Over Row (Single Arm)'], ['dumbbell lunges', 'Lunge'], ['face pulls', 'Face Pull'], ['bench press', 'Barbell Bench Press'], ['lat pulldown', 'Wide-Grip Pulldown']];
  const wrong = sayings.filter(([q, want]) => meant(q) !== want).map(([q, want]) => `${q} → ${meant(q)} (wanted ${want})`);
  check('everyday names find the right exercise', wrong.length === 0, wrong.join('; '));
  const mine = match.exerciseCandidates([
    { id: 'm1', name: 'x', date: '2026-12-01', durationSeconds: 1, totalVolume: 1, exercises: [
      { name: 'Barbell Deadlift', category: 'Back', sets: 1, reps: '5', weight: '100' },
      { name: 'Dumbbell Bent Over Rows', category: 'Back', sets: 1, reps: '10', weight: '20' },
      { name: 'Front Squat', category: 'Legs', sets: 1, reps: '5', weight: '60' }] },
  ], []);
  check('names the user has logged come first', meant('deadlift', mine) === 'Barbell Deadlift' && meant('rows', mine) === 'Dumbbell Bent Over Rows', `${meant('deadlift', mine)} / ${meant('rows', mine)}`);
  check('but a different variation is not the same exercise', meant('squats', mine) === 'Squat', meant('squats', mine));
  check('equipment read from a name kept as written', match.equipmentFromName('Renegade Row with dumbbells') === 'Dumbbells' && match.equipmentFromName('Banded Pull Apart') === 'Band' && match.equipmentFromName('Russian Twist') === '');
  check('no guess for an exercise not in the list, with close names offered',
    meant('smith machine squat') === null && meant('sissy squats') === null && match.closeExercises('smith machine squat', fresh).length > 0,
    `${meant('smith machine squat')} / ${meant('sissy squats')}`);

  section('log_workout');
  const logWorkout = tool('log_workout');
  const ws = () => useWorkoutStore.getState();
  for (const w of [...ws().workouts]) ws().deleteWorkout(w.id);
  for (const s of [...ws().sessions]) ws().deleteSession(s.id);
  ws().addSession({ id: 'prev', name: 'Chest workout', date: day(-7), durationSeconds: 3000, totalVolume: 1000,
    exercises: [{ name: 'Barbell Bench Press', category: 'Chest', sets: 2, reps: '8', weight: '62.5', setLog: [{ weight: 62.5, reps: 8, completed: true }, { weight: 62.5, reps: 8, completed: true }] }] });
  ws().addWorkout({ id: 'prev-0', workoutType: 'chest', exerciseName: 'Barbell Bench Press', sets: 2, reps: 8, weight: 62.5, notes: '', date: day(-7) });
  const loggedWorkout = await logWorkout.run({ exercises: [
    { name: 'squats', sets: 3, reps: 8, weight_kg: 60 },
    { name: 'bench', set_list: [{ reps: 8, weight_kg: 60 }, { reps: 6, weight_kg: 65 }] },
    { name: 'pull ups', sets: 3, reps: 10 },
  ], duration_minutes: 50 });
  const saved = ws().sessions[0];
  check('saved as one workout under the catalog names', saved.date === TODAY && saved.exercises.map((e) => e.name).join() === 'Squat,Barbell Bench Press,Pull Up'
    && saved.exercises.map((e) => e.setLog.length).join() === '3,2,3' && saved.durationSeconds === 3000, JSON.stringify(saved.exercises.map((e) => e.name)));
  check('volume counts every set', saved.totalVolume === 1440 + 480 + 390, String(saved.totalVolume));
  check('each exercise\'s best set becomes "last time"', ws().workouts.filter((w) => w.date === TODAY).map((w) => `${w.exerciseName} ${w.weight}x${w.reps}`).sort().join()
    === 'Barbell Bench Press 65x6,Pull Up 0x10,Squat 60x8', ws().workouts.map((w) => w.exerciseName).join());
  const benchResult = loggedWorkout.output.logged.exercises[1];
  check('compared with last time, with records', benchResult.vs_last_time === 'up' && benchResult.last_time === '62.5 kg × 8' && benchResult.heaviest_ever === true
    && loggedWorkout.output.logged.exercises[0].vs_last_time === 'first time logged', JSON.stringify(benchResult));
  check('summary reads well', loggedWorkout.action.summary === 'Logged workout: Squat 3×8 @ 60 kg + Barbell Bench Press 60×8, 65×6 + Pull Up 3×10 · 8 sets', loggedWorkout.action.summary);
  await restartHistory();
  check('a logged workout survives a restart', ws().sessions.some((s) => s.id === saved.id));

  let twice = '';
  try { await logWorkout.run({ exercises: [{ name: 'squats', sets: 3, reps: 8, weight_kg: 60 }, { name: 'bench', set_list: [{ reps: 8, weight_kg: 60 }, { reps: 6, weight_kg: 65 }] }, { name: 'pull ups', sets: 3, reps: 10 }] }); } catch (e) { twice = e.message; }
  check('the same workout twice is refused', /already logged/.test(twice), twice);
  let unknownExercise = '';
  const sessionsBefore = ws().sessions.length;
  try { await logWorkout.run({ exercises: [{ name: 'leg press', sets: 3, reps: 12, weight_kg: 100 }, { name: 'sissy squats', sets: 3, reps: 15 }] }); } catch (e) { unknownExercise = e.message; }
  check('an exercise not in the list is asked about, and nothing is logged', /Not in the exercise list: "sissy squats" \(close: .*Squat/.test(unknownExercise) && ws().sessions.length === sessionsBefore, unknownExercise);
  const sissy = await logWorkout.run({ exercises: [{ name: 'leg press', sets: 3, reps: 12, weight_kg: 100 }, { name: 'sissy squats', sets: 3, reps: 15, muscle_group: 'Legs' }] });
  check('with a muscle group it is logged as written', ws().sessions[0].exercises.map((e) => e.name).join() === 'Leg Press,Sissy Squats', ws().sessions[0].exercises.map((e) => e.name).join());
  await sissy.action.undo();
  check('undo removes the workout and its "last time" entries', ws().sessions.length === sessionsBefore && !ws().workouts.some((w) => w.exerciseName === 'Sissy Squats'));

  const earlier = await logWorkout.run({ exercises: [{ name: 'ohp', sets: 3, reps: 8, weight_kg: 61.235 }], date: day(-3) });
  const dates = ws().sessions.map((s) => s.date);
  check('an earlier day goes in date order, below today', dates[0] === TODAY && dates.join() === [...dates].sort().reverse().join() && earlier.action.summary.startsWith('Logged workout for '), dates.join());
  check('weights are rounded to the nearest 0.25 kg', ws().sessions.find((s) => s.date === day(-3)).exercises[0].setLog[0].weight === 61.25);
  let future = '';
  try { await logWorkout.run({ exercises: [{ name: 'squat', reps: 5 }], date: day(1) }); } catch (e) { future = e.message; }
  check('a future date is refused', /future/.test(future), future);
  await earlier.action.undo();

  const wargs = (request, input = {}) => { const copy = { ...input }; agent.correctWorkoutArgs(copy, request, new Date(2026, 11, 11)); return copy.date; };
  check('"yesterday" fills a date the model left out, and only then', wargs('Yesterday I did 4 sets of 10 pull-ups') === '2026-12-10' && wargs('day before yesterday: squats') === '2026-12-09'
    && wargs('did squats today') === undefined && wargs('yesterday I did squats', { date: '2026-12-08' }) === '2026-12-08');

  section('get_workouts');
  const getWorkouts = tool('get_workouts');
  const benchAsked = (await getWorkouts.run({ exercise: 'bench press' })).output;
  check('one exercise: history newest first, with records', benchAsked.exercise === 'Barbell Bench Press' && benchAsked.times_logged === 2
    && benchAsked.workouts[0].date === TODAY && benchAsked.workouts[0].best === '65 kg × 6' && /^65 kg × 6 on /.test(benchAsked.records.heaviest_set), JSON.stringify(benchAsked));
  check('one exercise: with a suggestion for next time', /^Try \d/.test(benchAsked.next_time ?? ''), benchAsked.next_time);
  const notDone = (await getWorkouts.run({ exercise: 'hip thrust' })).output;
  check('an exercise not logged yet says so and lists what was', notDone.found === false && notDone.logged_exercises.includes('Squat'), JSON.stringify(notDone));
  const overview = (await getWorkouts.run({ days: 14 })).output;
  check('recent workouts and this week', overview.workouts.length === 2 && overview.workouts[0].exercises.length === 3 && overview.this_week.workouts >= 1, JSON.stringify(overview));

  section('create_workout_plan');
  const createPlan = tool('create_workout_plan');
  const planCount = useWorkoutPlanStore.getState().customPlans.length;
  const made = await createPlan.run({ name: 'Two Day Strength', goal: 'Strength', level: 'Beginner', days: [
    { name: 'Day 1 - Lower', exercises: [{ name: 'squats', sets: 4, reps: '5' }, { name: 'rdl', sets: 3, reps: 8, rest_seconds: 120 }] },
    { name: 'Day 2 - Upper', focus: 'Chest, back', exercises: [{ name: 'bench', sets: 4, reps: '5' }, { name: 'face pulls', sets: 3, reps: '15-20', notes: 'Light' }] },
  ] });
  const madePlan = useWorkoutPlanStore.getState().customPlans[0];
  check('plan saved with catalog exercises, steps and a cover', useWorkoutPlanStore.getState().customPlans.length === planCount + 1 && madePlan.name === 'Two Day Strength'
    && madePlan.days[0].exercises.map((e) => e.name).join() === 'Squat,Barbell Stiff-Leg Deadlift' && madePlan.days[0].exercises[1].reps === '8' && madePlan.days[0].exercises[1].restSeconds === 120
    && madePlan.days.every((d) => d.exercises.every((e) => e.instructions.length > 0)) && Boolean(madePlan.cover) && madePlan.isCustom && madePlan.daysPerWeek === 2,
    JSON.stringify(madePlan.days.map((d) => d.exercises.map((e) => e.name))));
  check('a day without a focus gets its muscle groups', madePlan.days[0].focus === 'Legs' && madePlan.days[1].focus === 'Chest, back', `${madePlan.days[0].focus} / ${madePlan.days[1].focus}`);
  check('plan summary', made.action.summary === 'Created plan "Two Day Strength" · 2 days · 4 exercises', made.action.summary);
  check('the plan survives a restart', (await restartPlans()).customPlans.some((p) => p.name === 'Two Day Strength'));
  let sameName = '';
  try { await createPlan.run({ name: 'two day strength', days: [{ name: 'Day 1', exercises: [{ name: 'squat', sets: 3, reps: '5' }] }] }); } catch (e) { sameName = e.message; }
  check('a second plan with the same name is refused', /already exists/.test(sameName), sameName);
  let oddExercise = '';
  try { await createPlan.run({ name: 'Odd plan', days: [{ name: 'Day 1', exercises: [{ name: 'zercher carry', sets: 3, reps: '20 m' }] }] }); } catch (e) { oddExercise = e.message; }
  check('an unknown exercise is asked about, and no plan is saved', /Not in the exercise list: "zercher carry"/.test(oddExercise) && !useWorkoutPlanStore.getState().customPlans.some((p) => p.name === 'Odd plan'), oddExercise);
  await made.action.undo();
  check('undo removes the plan, also after a restart', !(await restartPlans()).customPlans.some((p) => p.name === 'Two Day Strength'));

  section('The coach sees your training');
  const coach = req('utils/workoutCoach.js');
  const told = coach.trainingSummaryForCoach(progressSessions, progressLog, curatedWorkoutPlans, new Date(2026, 11, 10));
  check('last workout, this week and streak', told.includes('Last workout: yesterday (2026-12-09).') && told.includes('This week (from Monday): 2 workouts, 7 sets (Chest 4, Legs 3), 3,305 kg lifted.')
    && told.includes('Streak: 2 weeks in a row'), told);
  check('recent workouts, plan and main lifts', told.includes('- 2026-12-09 (Wed) PPL day 1: Barbell Bench Press 2×, best 65 kg × 5; Squat 3×, best 100 kg × 5')
    && told.includes('next up: Day 2 - Pull') && told.includes('Barbell Bench Press 65 kg × 5, up from the time before'), told);
  check('nothing logged yet', coach.trainingSummaryForCoach([], [], curatedWorkoutPlans) === 'No workouts logged yet.');

  section('Calories from a workout');
  const { estimateWorkoutCalories, bodyWeightKg } = req('utils/workoutCalories.js');
  check('body weight in kg from the profile, in either unit', bodyWeightKg({ weight: 72, unitSystem: 'metric' }) === 72 && bodyWeightKg({ weight: 160, unitSystem: 'imperial' }) === 72.6
    && bodyWeightKg({ weight: null }) === null && bodyWeightKg(null) === null);
  check('about 175 kcal for an hour at 70 kg, on top of resting', estimateWorkoutCalories(3600, 70) === 175 && estimateWorkoutCalories(1800, 80) === 100);
  check('a timer left running counts 3 hours at most; no weight means 70 kg', estimateWorkoutCalories(5 * 3600, 70) === 525 && estimateWorkoutCalories(3600, null) === 175 && estimateWorkoutCalories(3600, 500) === 175);

  section('Home: today');
  const todayLib = req('utils/today.js');
  const task = (id, time, extra = {}) => ({ id, title: id, category: 'morning', completed: false, time, recurringDaily: false, date: '2026-12-11', ...extra });
  const dayTasks = [task('Walk', '7:00 AM', { completed: true }), task('Gym', '6:00 PM'), task('Study', '8:00 PM'), task('Call home', ''),
    task('Stretch', '', { date: '2026-12-01', repeat: 'daily', completedDates: ['2026-12-11'] }), task('Tomorrow', '9:00 AM', { date: '2026-12-12' })];
  const at7pm = todayLib.todayTasks(dayTasks, '2026-12-11', new Date(2026, 11, 11, 19, 0));
  check('up next: the first task still to come, with counts', at7pm.next.task.id === 'Study' && !at7pm.next.overdue && at7pm.done === 2 && at7pm.total === 5 && at7pm.open === 3, JSON.stringify({ next: at7pm.next?.task.id, done: at7pm.done, total: at7pm.total }));
  const at9pm = todayLib.todayTasks(dayTasks, '2026-12-11', new Date(2026, 11, 11, 21, 0));
  check('after the last time: the latest overdue task', at9pm.next.task.id === 'Study' && at9pm.next.overdue === true);
  const onlyUntimed = todayLib.todayTasks([task('Call home', '')], '2026-12-11', new Date(2026, 11, 11, 9, 0));
  check('a task with no time when nothing else is left', onlyUntimed.next.task.id === 'Call home');
  check('all done, and nothing planned', todayLib.todayTasks([task('Walk', '7:00 AM', { completed: true })], '2026-12-11', new Date()).next === null
    && todayLib.todayTasks([], '2026-12-11', new Date()).total === 0);

  const eaten = [
    { meal_name: 'White rice (250 g)', meal_type: 'lunch', calories: 325, protein_grams: 6.8 },
    { meal_name: 'Roti, whole wheat (2 pieces, 80 g)', meal_type: 'lunch', calories: 240, protein_grams: 7 },
    { meal_name: 'Protein', meal_type: null, protein_grams: 20 },
  ];
  const at1pm = todayLib.mealSlots(eaten, new Date(2026, 11, 11, 13, 0));
  const slotOf = (slots, type) => slots.find((x) => x.type === type);
  check('meals: logged, due and later', slotOf(at1pm, 'breakfast').state === 'due' && slotOf(at1pm, 'lunch').state === 'logged' && slotOf(at1pm, 'dinner').state === 'later',
    at1pm.map((x) => `${x.type}:${x.state}`).join());
  check('a logged meal lists short names and adds up', slotOf(at1pm, 'lunch').items.join() === 'White rice,Roti' && slotOf(at1pm, 'lunch').kcal === 565 && slotOf(at1pm, 'lunch').protein === 13.8);
  check('snacks only once logged; protein added by hand shows as Other', !slotOf(at1pm, 'snack') && slotOf(at1pm, 'other').items.join() === 'Protein');
  check('dinner is due in the evening', slotOf(todayLib.mealSlots([], new Date(2026, 11, 11, 20, 0)), 'dinner').state === 'due');

  check('water starts at 0 for the day', (await db.getWaterGlasses(TODAY)) === 0);
  await db.setWaterGlasses(3, TODAY);
  await db.setWaterGlasses(5, day(-1));
  check('water is saved per day', (await db.getWaterGlasses(TODAY)) === 3 && (await db.getWaterGlasses(day(-1))) === 5);
  check('water never goes below 0', (await db.setWaterGlasses(-2, TODAY)) === 0 && (await db.getWaterGlasses(TODAY)) === 0);
  await db.setWaterGlasses(4, TODAY);
  const dayRead = (await tool('get_day').run({})).output;
  check('the chat can read today\'s water', dayRead.water_glasses === 4 && dayRead.goals.water_glasses === 8, JSON.stringify({ w: dayRead.water_glasses, g: dayRead.goals.water_glasses }));

  section('Weight suggestions');
  const sug = req('utils/weightSuggestion.js');
  const entry = (date, sets) => { const list = sets.map(([weight, reps]) => ({ weight, reps })); return { date, sets: list, best: list[0], oneRepMax: 0, volume: 0 }; };
  const benchLift = { name: 'Barbell Bench Press', category: 'Chest' };
  const repRange = sug.parseRepRange('8-12');
  check('rep ranges read from a plan', repRange.low === 8 && repRange.high === 12 && sug.parseRepRange('5').high === 5 && sug.parseRepRange('10 each side').low === 10
    && sug.parseRepRange('30 sec') === null && sug.parseRepRange('AMRAP') === null && sug.parseRepRange('6 to 8').high === 8);
  const ws1 = sug.suggestNext([entry('d1', [[60, 12], [60, 12], [60, 12]])], benchLift, repRange);
  check('top of the range on every set: add weight, back to the bottom', ws1.change === 'up' && ws1.weight === 62.5 && ws1.reps === 8 && ws1.text === 'Try 62.5 kg × 8', JSON.stringify(ws1));
  const ws2 = sug.suggestNext([entry('d1', [[60, 10], [60, 9], [60, 9]])], benchLift, repRange);
  check('within the range: same weight, one more rep', ws2.change === 'same' && ws2.weight === 60 && ws2.reps === 10, JSON.stringify(ws2));
  const ws3 = sug.suggestNext([entry('d1', [[60, 8], [60, 7], [60, 6]])], benchLift, repRange);
  check('short of the range: stay and aim for the bottom', ws3.change === 'same' && ws3.weight === 60 && ws3.reps === 8, JSON.stringify(ws3));
  const ws4 = sug.suggestNext([entry('d0', [[60, 7], [60, 6]]), entry('d1', [[60, 8], [60, 7], [60, 6]])], benchLift, repRange);
  check('short twice at the same weight: about 10% lighter', ws4.change === 'down' && ws4.weight === 55 && ws4.reps === 8, JSON.stringify(ws4));
  const ws5 = sug.suggestNext([entry('d1', [[60, 8], [60, 8], [60, 8]])], benchLift);
  check('no plan: same reps on every set means more weight', ws5.change === 'up' && ws5.weight === 62.5 && ws5.reps === 8, JSON.stringify(ws5));
  const ws6 = sug.suggestNext([entry('d1', [[60, 8], [65, 6], [65, 5]])], benchLift);
  check('no plan: reps dropped, so stay; warm-up sets are ignored', ws6.change === 'same' && ws6.weight === 65 && ws6.reps === 6, JSON.stringify(ws6));
  check('heavy leg lifts and deadlifts go up 5 kg, light dumbbells 2 kg',
    sug.suggestNext([entry('d1', [[100, 5], [100, 5]])], { name: 'Squat', category: 'Legs' }).weight === 105
    && sug.suggestNext([entry('d1', [[80, 5]])], { name: 'Barbell Deadlift', category: 'Back' }).weight === 85
    && sug.suggestNext([entry('d1', [[8, 12], [8, 12]])], { name: 'Dumbbell Lateral Raise', category: 'Shoulders' }).weight === 10);
  const ws7 = sug.suggestNext([entry('d1', [[0, 10], [0, 10], [0, 10]])], { name: 'Pull Up', category: 'Back' });
  check('bodyweight: one more rep', ws7.weight === 0 && ws7.reps === 11 && ws7.text === 'Try 11 reps', JSON.stringify(ws7));
  check('nothing to go on: no suggestion', sug.suggestNext([], benchLift) === null);

  await settle();
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.error('ERROR', e);
  process.exit(1);
});

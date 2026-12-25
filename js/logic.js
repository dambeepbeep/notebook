// Pure rules: no DOM and no storage, so they can be tested in Node.
const pad = (n) => String(n).padStart(2, '0');
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const weekday = (s) => (parseISO(s).getDay() + 6) % 7; // 0 = Monday
export const mondayOf = (s) => addDays(s, -weekday(s));
export const monthOf = (s) => s.slice(0, 7);
export const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); return iso(new Date(y, mo - 1 + n, 1)).slice(0, 7); };
export const datesIn = (m) => {
  const [y, mo] = m.split('-').map(Number);
  return Array.from({ length: new Date(y, mo, 0).getDate() }, (_, i) => `${m}-${pad(i + 1)}`);
};

export const emptyState = (today) => ({
  version: 1, created: today, lastBackup: null,
  days: {}, goals: [], plan: [[], [], [], [], [], [], []], workouts: {}, duas: [], diary: [],
});

// ---- Sleep. Times are minutes after noon, so a normal night never wraps.
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const sleepInfo = (day) => {
  if (!day?.bed || !day?.wake || day.bed === day.wake) return null;
  const start = (toMin(day.bed) - 720 + 1440) % 1440;
  const mins = (toMin(day.wake) - toMin(day.bed) + 1440) % 1440;
  return { start, end: start + mins, mins };
};
export const sleepAxis = (list) => {
  const lo = Math.min(9 * 60, ...list.map((s) => s.start));
  const hi = Math.max(21 * 60, ...list.map((s) => s.end));
  return { min: Math.floor(lo / 180) * 180, max: Math.ceil(hi / 180) * 180 };
};
export const clock = (afterNoon) => {
  const t = (afterNoon + 720) % 1440;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${h % 12 || 12}${m ? ':' + pad(m) : ''}${h < 12 ? 'am' : 'pm'}`;
};
export const duration = (mins) => `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}`;

// ---- Goals run from one month up to, but not including, another.
export const goalsFor = (state, month) =>
  state.goals.filter((g) => g.from <= month && (!g.until || month < g.until));
export const addGoals = (state, text, month) => {
  for (const name of text.split('\n').map((s) => s.trim()).filter(Boolean)) {
    state.goals.push({ id: uid(), name: name.slice(0, 60), from: month, until: null });
  }
};

// ---- Workouts. The plan changes from this week on; ticks keep their own copy.
export const exercisesFor = (state, date) => {
  const log = state.workouts[date] || {};
  const planned = state.plan[weekday(date)].filter((e) => e.from <= date && (!e.until || date < e.until));
  const ids = new Set(planned.map((e) => e.id));
  const kept = Object.entries(log).filter(([id]) => !ids.has(id)).map(([id, e]) => ({ id, ...e, done: true, removed: true }));
  return [...planned.map((e) => ({ ...e, ...log[e.id], done: !!log[e.id] })), ...kept];
};
export const toggleExercise = (state, date, id) => {
  const log = (state.workouts[date] ||= {});
  if (log[id]) delete log[id];
  else {
    const e = state.plan[weekday(date)].find((x) => x.id === id);
    if (e) log[id] = { name: e.name, sets: e.sets, reps: e.reps };
  }
  if (!Object.keys(log).length) delete state.workouts[date];
};
export const addExercise = (state, dow, fields, today) => {
  state.plan[dow].push({ id: uid(), ...fields, from: mondayOf(today), until: null });
};
export const removeExercise = (state, dow, id, today) => {
  const e = state.plan[dow].find((x) => x.id === id);
  if (e) e.until = mondayOf(today);
};
export const updateExercise = (state, dow, id, fields, today) => {
  const monday = mondayOf(today);
  const i = state.plan[dow].findIndex((x) => x.id === id);
  if (i < 0) return;
  const old = state.plan[dow][i];
  let next = old;
  if (old.from < monday) {
    old.until = monday;
    next = { id: uid(), from: monday, until: null };
    state.plan[dow].splice(i + 1, 0, next);
  }
  Object.assign(next, fields);
  const log = state.workouts[addDays(monday, dow)];
  if (log?.[id]) { delete log[id]; log[next.id] = { ...fields }; }
};

// ---- Text
export const isArabic = (s) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s);
const fold = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u0640'’‘ʿʾ]/g, '').toLowerCase();
export const matches = (q, ...fields) => { const f = fold(q.trim()); return !f || fields.some((x) => fold(x || '').includes(f)); };
export const sortDuas = (list) => [...list].sort((a, b) => b.pinned - a.pinned || a.title.localeCompare(b.title));
export const sortDiary = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);

// ---- Backup
export const hasData = (s) => !!(Object.keys(s.days).length || s.goals.length || s.plan.flat().length || s.duas.length || s.diary.length);
export const needsBackup = (s, today) => hasData(s) && addDays(s.lastBackup || s.created, 7) <= today;
export const makeBackup = (state) => JSON.stringify({ app: 'daily-notebook', data: state }, null, 1);

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x, max = 1e6) => (typeof x === 'string' || typeof x === 'number' ? String(x).slice(0, max) : '');
const isDate = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && iso(parseISO(x)) === x;
const isMonth = (x) => typeof x === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(x);
const isTime = (x) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const exercise = (e) => ({ name: str(e.name, 80), sets: str(e.sets, 10), reps: str(e.reps, 20) });

export const readBackup = (text, today) => {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error('That file is damaged or is not a backup.'); }
  const d = file?.data;
  if (file?.app !== 'daily-notebook' || !isObj(d)) throw new Error('That file is not a backup from this app.');
  if (d.version !== 1) throw new Error('That backup was made by a newer version of this app.');
  if (!isObj(d.days) || !isObj(d.workouts) || ![d.goals, d.plan, d.duas, d.diary].every(Array.isArray)) {
    throw new Error('That backup is incomplete, so nothing was changed.');
  }
  const s = emptyState(isDate(d.created) ? d.created : today);
  s.lastBackup = isDate(d.lastBackup) ? d.lastBackup : null;
  for (const [date, v] of Object.entries(d.days)) {
    if (!isDate(date) || !isObj(v)) continue;
    const day = {};
    if (v.highlight) day.highlight = str(v.highlight, 300);
    if (isTime(v.bed)) day.bed = v.bed;
    if (isTime(v.wake)) day.wake = v.wake;
    if (isObj(v.goals)) day.goals = Object.fromEntries(Object.keys(v.goals).filter((k) => v.goals[k]).map((k) => [k, true]));
    s.days[date] = day;
  }
  s.goals = d.goals.filter((g) => isObj(g) && isMonth(g.from)).map((g) => ({ id: str(g.id) || uid(), name: str(g.name, 60), from: g.from, until: isMonth(g.until) ? g.until : null }));
  s.plan = s.plan.map((_, i) => (Array.isArray(d.plan[i]) ? d.plan[i] : []).filter((e) => isObj(e) && isDate(e.from))
    .map((e) => ({ id: str(e.id) || uid(), ...exercise(e), from: e.from, until: isDate(e.until) ? e.until : null })));
  for (const [date, log] of Object.entries(d.workouts)) {
    if (isDate(date) && isObj(log)) s.workouts[date] = Object.fromEntries(Object.entries(log).filter(([, e]) => isObj(e)).map(([id, e]) => [id, exercise(e)]));
  }
  s.duas = d.duas.filter(isObj).map((x) => ({ id: str(x.id) || uid(), title: str(x.title, 120), text: str(x.text), pinned: !!x.pinned }));
  s.diary = d.diary.filter((x) => isObj(x) && isDate(x.date)).map((x) => ({ id: str(x.id) || uid(), date: x.date, title: str(x.title, 120), text: str(x.text), created: Number(x.created) || 0 }));
  return s;
};

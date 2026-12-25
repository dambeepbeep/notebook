import * as L from './logic.js';
import { load, save } from './store.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (date, opts) => L.parseISO(date).toLocaleDateString('en-GB', opts);
const now = () => L.iso(new Date());
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const view = $('#view');
const sheet = $('#sheet');
let state;
let today = now();
const ui = { tab: 'today', date: today, month: L.monthOf(today), part: 'highlights', wdate: today, sleepDay: null, q: { dua: '', diary: '' }, openDua: null };

// ---- Saving
let timer;
const flush = async () => {
  clearTimeout(timer); timer = null;
  try { await save(state); $('#alert').hidden = true; }
  catch { showAlert('Your last change could not be saved. Free up some phone storage, then make the change again.'); }
};
const changed = () => { clearTimeout(timer); timer = setTimeout(flush, 250); };
const showAlert = (t) => { $('#alert').textContent = t; $('#alert').hidden = false; };
let toastTimer;
const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2600); };

// Keep a day only while something is written on it.
const editDay = (date, fn) => {
  const d = (state.days[date] ||= {});
  fn(d);
  for (const k of ['highlight', 'bed', 'wake']) if (!d[k]) delete d[k];
  if (d.goals && !Object.keys(d.goals).length) delete d.goals;
  if (!Object.keys(d).length) delete state.days[date];
  changed();
};
const toggleGoal = (date, id) => editDay(date, (d) => { d.goals ||= {}; if (d.goals[id]) delete d.goals[id]; else d.goals[id] = true; });

// ---- Pieces
const ICONS = {
  today: '<path d="M5 4h11l3 3v13H5z"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/>',
  month: '<path d="M4 5h16v15H4zM4 10h16M9.3 10v10M14.6 10v10M4 15h16"/>',
  workout: '<path d="M8 12h8M5.5 7.5v9M8 6v12M16 6v12M18.500 7.500v9M3 10.500v3M21 10.500v3"/>',
  dua: '<path d="M12 7c-2-1.700-4.600-2-8-2v13c3.400 0 6 .3 8 2 2-1.700 4.600-2 8-2V5c-3.400 0-6 .3-8 2zM12 7v13"/>',
  diary: '<path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19zM14 6.500l3.500 3.500"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const X = '<svg class="x" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3.500C8 8 12 12 16.500 16.800M16 3.800C12 8.500 7.500 12.500 3.800 16.500"/></svg>';
const stepper = (act, title, nextOff, sub = '') => `<header class="step">
  <button data-act="${act}" data-n="-1" aria-label="Previous">‹</button>
  <h1>${title}${sub ? `<small>${sub}</small>` : ''}</h1>
  <button data-act="${act}" data-n="1" aria-label="Next" ${nextOff ? 'disabled' : ''}>›</button></header>`;
const textBlock = (t) => t.split('\n').map((p) => (p.trim() ? `<p dir="auto"${L.isArabic(p) ? ' class="ar" lang="ar"' : ''}>${esc(p)}</p>` : '')).join('');
const autosize = (el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };

// ---- Tabs
const views = {
  today() {
    const { date } = ui;
    const d = state.days[date] || {};
    const goals = L.goalsFor(state, L.monthOf(date));
    const s = L.sleepInfo(d);
    const done = goals.filter((g) => d.goals?.[g.id]).length;
    return stepper('day', fmt(date, { weekday: 'long' }), date >= today, fmt(date, { day: 'numeric', month: 'long', year: 'numeric' }))
      + (date !== today ? '<button class="link" data-act="goto-today">Back to today</button>' : notices())
      + `<section><h2><label for="hl">Highlight of the day</label></h2>
        <textarea id="hl" class="pen" rows="2" maxlength="300" dir="auto" data-in="highlight" placeholder="One sentence about your day">${esc(d.highlight)}</textarea></section>
      <section><h2>Goals ${goals.length ? `<span class="count">${done} of ${goals.length}</span>` : ''}</h2>
        ${goals.length ? `<ul class="ticks">${goals.map((g) => `<li><button data-act="goal" data-date="${date}" data-id="${esc(g.id)}" aria-pressed="${!!d.goals?.[g.id]}"><span class="box">${d.goals?.[g.id] ? X : ''}</span><span dir="auto">${esc(g.name)}</span></button></li>`).join('')}</ul>` : '<p class="empty">Add the things you want to cross off every day.</p>'}
        <button class="link" data-act="edit-goals" data-month="${L.monthOf(date)}">${goals.length ? 'Edit goals' : 'Add goals'}</button></section>
      <section><h2>Sleep</h2><div class="pair">
        <label>Went to bed<input type="time" data-in="bed" value="${esc(d.bed)}"></label>
        <label>Woke up<input type="time" data-in="wake" value="${esc(d.wake)}"></label></div>
        <p id="slept" class="note">${sleptText(d, s)}</p></section>`;
  },

  month() {
    const parts = { highlights: 'Highlights', goals: 'Goals', sleep: 'Sleep' };
    return stepper('month', fmt(`${ui.month}-01`, { month: 'long', year: 'numeric' }), ui.month >= L.monthOf(today))
      + `<div class="seg" role="group" aria-label="Month page">${Object.entries(parts).map(([k, v]) => `<button data-act="part" data-id="${k}" aria-pressed="${ui.part === k}">${v}</button>`).join('')}</div>`
      + monthParts[ui.part](L.datesIn(ui.month));
  },

  workout() {
    const { wdate } = ui;
    const mon = L.mondayOf(wdate);
    const current = mon === L.mondayOf(today);
    const list = L.exercisesFor(state, wdate);
    const dow = L.weekday(wdate);
    return stepper('week', current ? 'This week' : 'Past week', current, `${fmt(mon, { day: 'numeric', month: 'short' })} to ${fmt(L.addDays(mon, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`)
      + `<div class="week">${DAYS.map((n, i) => {
        const date = L.addDays(mon, i);
        const ex = L.exercisesFor(state, date);
        const k = ex.filter((e) => e.done).length;
        return `<button data-act="wday" data-date="${date}" aria-pressed="${date === wdate}" class="${date === today ? 'now' : ''}" aria-label="${DAY_NAMES[i]}, ${k} of ${ex.length} done">${n}<b>${ex.length ? `${k}/${ex.length}` : '–'}</b></button>`;
      }).join('')}</div>
      <section><h2>${DAY_NAMES[dow]}</h2>
      ${list.length ? `<ul class="ticks">${list.map((e) => `<li><button data-act="exercise" data-id="${esc(e.id)}" aria-pressed="${e.done}" ${wdate > today ? 'disabled' : ''}><span class="box">${e.done ? X : ''}</span><span dir="auto">${esc(e.name)}<small>${esc(e.sets)} × ${esc(e.reps)}</small></span></button>${current && !e.removed ? `<button class="more" data-act="edit-ex" data-id="${esc(e.id)}" aria-label="Edit ${esc(e.name)}">Edit</button>` : ''}</li>`).join('')}</ul>`
        : `<p class="empty">${current ? `Nothing planned. Add an exercise and it will repeat every ${DAY_NAMES[dow]}.` : 'Nothing was planned on this day.'}</p>`}
      ${current ? '<button class="primary" data-act="edit-ex">Add exercise</button>' : ''}</section>`;
  },

  dua() {
    return `<header class="top"><h1>Du'a</h1><button class="primary" data-act="edit-dua">Add</button></header>
      ${state.duas.length ? `<input type="search" data-in="q-dua" value="${esc(ui.q.dua)}" placeholder="Search title or text" aria-label="Search du'as">` : ''}<div id="list">${lists.dua()}</div>`;
  },

  diary() {
    return `<header class="top"><h1>Diary</h1><button class="primary" data-act="edit-diary">Write</button></header>
      ${state.diary.length ? `<input type="search" data-in="q-diary" value="${esc(ui.q.diary)}" placeholder="Search your diary" aria-label="Search diary">` : ''}<div id="list">${lists.diary()}</div>`;
  },
};

const lists = {
  dua() {
    if (!state.duas.length) return '<p class="empty">Found a du\'a online? Copy its text, tap Add, and give it a title.</p>';
    const found = L.sortDuas(state.duas.filter((d) => L.matches(ui.q.dua, d.title, d.text)));
    if (!found.length) return '<p class="empty">No du\'a matches that search.</p>';
    return found.map((d) => {
      const open = ui.openDua === d.id;
      return `<article class="dua"><button class="head" data-act="open-dua" data-id="${esc(d.id)}" aria-expanded="${open}"><span dir="auto">${esc(d.title)}</span>${d.pinned ? '<em>Pinned</em>' : ''}</button>
      ${open ? `<div class="body">${textBlock(d.text)}</div><div class="row"><button data-act="pin" data-id="${esc(d.id)}">${d.pinned ? 'Unpin' : 'Pin to top'}</button><button data-act="edit-dua" data-id="${esc(d.id)}">Edit</button></div>` : ''}</article>`;
    }).join('');
  },
  diary() {
    if (!state.diary.length) return '<p class="empty">Write as much as you like. Entries are kept only on this phone.</p>';
    const found = L.sortDiary(state.diary.filter((d) => L.matches(ui.q.diary, d.title, d.text)));
    if (!found.length) return '<p class="empty">No entry matches that search.</p>';
    return found.map((d) => `<button class="entry" data-act="edit-diary" data-id="${esc(d.id)}"><small>${fmt(d.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</small>${d.title ? `<strong dir="auto">${esc(d.title)}</strong>` : ''}<span dir="auto">${esc(d.text.slice(0, 220))}</span></button>`).join('');
  },
};

const sleptText = (d, s) => (s ? `You slept ${L.duration(s.mins)}.` : d.bed && d.bed === d.wake ? 'Bedtime and wake time are the same. Check one of them.' : 'This is the sleep you woke up from on this day.');

const monthParts = {
  highlights: (dates) => `<ol class="lines">${dates.map((date, i) => `<li class="${date === today ? 'now' : ''}"><button data-act="open-day" data-date="${date}" ${date > today ? 'disabled' : ''} aria-label="${fmt(date, { day: 'numeric', month: 'long' })}: ${esc(state.days[date]?.highlight || 'empty')}"><b>${i + 1}</b><span class="pen" dir="auto">${esc(state.days[date]?.highlight)}</span></button></li>`).join('')}</ol>`,

  goals(dates) {
    const goals = L.goalsFor(state, ui.month);
    const edit = `<button class="link" data-act="edit-goals" data-month="${ui.month}">${goals.length ? 'Edit goals' : 'Add goals'}</button>`;
    if (!goals.length) return `<p class="empty">No goals for this month yet.</p>${edit}`;
    return `<div class="scroll"><table class="grid"><thead><tr><td></td>${goals.map((g) => `<th scope="col"><span dir="auto">${esc(g.name)}</span></th>`).join('')}</tr></thead><tbody>
      ${dates.map((date, i) => `<tr class="${date === today ? 'now' : ''}"><th scope="row">${i + 1}</th>${goals.map((g) => {
        const on = !!state.days[date]?.goals?.[g.id];
        return `<td><button data-act="goal" data-date="${date}" data-id="${esc(g.id)}" aria-pressed="${on}" aria-label="${esc(g.name)}, day ${i + 1}" ${date > today ? 'disabled' : ''}>${on ? X : ''}</button></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>${edit}`;
  },

  sleep(dates) {
    const nights = dates.map((date, i) => ({ date, i, s: L.sleepInfo(state.days[date]) })).filter((n) => n.s);
    if (!nights.length) return '<p class="empty">Log your bedtime and wake time on the Today tab. Each night becomes a pair of dots here.</p>';
    const { min, max } = L.sleepAxis(nights.map((n) => n.s));
    const W = 358, left = 26, right = 12, top = 26, row = 19;
    const H = top + dates.length * row + 6;
    const x = (m) => (left + ((m - min) / (max - min)) * (W - left - right)).toFixed(1);
    const y = (i) => top + (i + 0.5) * row;
    const ticks = [];
    for (let m = min; m <= max; m += 180) ticks.push(m);
    const line = (k) => `<polyline class="${k}" points="${nights.map((n) => `${x(n.s[k])},${y(n.i)}`).join(' ')}"/>`;
    const avg = Math.round(nights.reduce((a, n) => a + n.s.mins, 0) / nights.length);
    const pick = nights.find((n) => n.date === ui.sleepDay) || nights.at(-1);
    return `<div class="night" aria-live="polite"><strong>${fmt(pick.date, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
        <span>${L.clock(pick.s.start)} to ${L.clock(pick.s.end)}, ${L.duration(pick.s.mins)}</span><button class="link" data-act="open-day" data-date="${pick.date}">Edit</button></div>
      <p class="key"><span class="k start">Bedtime</span><span class="k end">Wake time</span><span>Average ${L.duration(avg)}</span></p>
      <svg class="sleep" viewBox="0 0 ${W} ${H}" role="group" aria-label="Sleep for each day of the month">
      ${ticks.map((m) => `<line class="gl" x1="${x(m)}" x2="${x(m)}" y1="${top}" y2="${H}"/><text x="${x(m)}" y="15" text-anchor="middle">${L.clock(m)}</text>`).join('')}
      ${dates.map((_, i) => `<text x="16" y="${y(i) + 4}" text-anchor="end">${i + 1}</text>`).join('')}
      <rect class="sel" x="${left}" y="${y(pick.i) - row / 2}" width="${W - left}" height="${row}"/>
      ${nights.map((n) => `<line class="span" x1="${x(n.s.start)}" x2="${x(n.s.end)}" y1="${y(n.i)}" y2="${y(n.i)}"/>`).join('')}
      ${line('start')}${line('end')}
      ${nights.map((n) => `<circle class="start" cx="${x(n.s.start)}" cy="${y(n.i)}" r="4.500"/><circle class="end" cx="${x(n.s.end)}" cy="${y(n.i)}" r="4.500"/><rect class="hit" data-act="night" data-date="${n.date}" tabindex="0" role="button" aria-label="${n.i + 1}: ${L.clock(n.s.start)} to ${L.clock(n.s.end)}" x="0" y="${y(n.i) - row / 2}" width="${W}" height="${row}"/>`).join('')}</svg>`;
  },
};

const isIPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const notices = () => {
  if (isIPhone && !installed) return '<div class="notice"><strong>Add this to your Home Screen first</strong><p>In Safari, tap Share, then Add to Home Screen. Open it from the new icon before you write anything, because Safari and the Home Screen app keep separate notes.</p></div>';
  if (L.needsBackup(state, today)) return '<div class="notice"><strong>Time for a backup</strong><p>Your notebook exists only on this phone. Save a copy to Files or iCloud Drive.</p><button data-act="backup">Back up</button></div>';
  return '';
};

const render = (toTop) => {
  view.innerHTML = views[ui.tab]() + (ui.tab === 'today' ? '<footer><button class="link" data-act="data">Backup and restore</button></footer>' : '');
  $('#tabs').innerHTML = Object.entries({ today: 'Today', month: 'Month', workout: 'Workout', dua: "Du'a", diary: 'Diary' })
    .map(([k, v]) => `<button data-act="tab" data-id="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(k)}${v}</button>`).join('');
  view.querySelectorAll('textarea').forEach(autosize);
  if (toTop) scrollTo(0, 0);
};
// Redraw after a tap without losing keyboard focus or the grid's sideways scroll.
const refresh = () => {
  const a = document.activeElement?.dataset;
  const key = a?.act && `[data-act="${a.act}"]${a.id ? `[data-id="${CSS.escape(a.id)}"]` : ''}${a.date ? `[data-date="${a.date}"]` : ''}${a.n ? `[data-n="${a.n}"]` : ''}`;
  const left = $('.scroll')?.scrollLeft;
  render();
  if (left && $('.scroll')) $('.scroll').scrollLeft = left;
  if (key) $(key)?.focus({ preventScroll: true });
};

// ---- Sheets
let onSheet = null;
const openSheet = (title, body, handlers = {}) => {
  onSheet = handlers;
  sheet.innerHTML = `<form method="dialog"><header class="top"><h2>${title}</h2><button type="button" data-act="close">${handlers.close || 'Cancel'}</button></header>${body}</form>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
};
// Tidy up here, not in the dialog's late "close" event, which could wipe a sheet opened right after.
const closeSheet = () => {
  if (!onSheet) return;
  const { done } = onSheet;
  onSheet = null;
  sheet.close();
  sheet.innerHTML = '';
  done?.();
  refresh();
};
sheet.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
sheet.addEventListener('close', () => { if (!sheet.open) closeSheet(); });
sheet.addEventListener('submit', (e) => { e.preventDefault(); onSheet?.submit?.(Object.fromEntries(new FormData(e.target))); });

const goalSheet = (month) => {
  const name = fmt(`${month}-01`, { month: 'long' });
  openSheet('Goals', `${L.goalsFor(state, month).map((g) => `<div class="edit"><input data-in="goal-name" data-id="${esc(g.id)}" value="${esc(g.name)}" maxlength="60" dir="auto" aria-label="Goal name"><button type="button" class="danger" data-act="remove-goal" data-id="${esc(g.id)}" data-month="${month}" aria-label="Remove ${esc(g.name)}">Remove</button></div>`).join('')}
    <label>New goals, one per line<textarea name="names" rows="4" dir="auto"></textarea></label>
    <button class="primary">Add goals</button><p class="note">New goals start in ${name}. Removing one keeps it in earlier months.</p>`,
  { close: 'Done', submit: ({ names }) => { if (!names.trim()) return; L.addGoals(state, names, month); changed(); goalSheet(month); } });
};
const exerciseSheet = (id) => {
  const dow = L.weekday(ui.wdate);
  const e = id ? state.plan[dow].find((x) => x.id === id) : { name: '', sets: '3', reps: '10' };
  openSheet(id ? 'Edit exercise' : `Add to ${DAY_NAMES[dow]}`, `<label>Exercise<input name="name" value="${esc(e.name)}" maxlength="80" required dir="auto" autocomplete="off"></label>
    <div class="pair"><label>Sets<input name="sets" value="${esc(e.sets)}" inputmode="numeric" pattern="[0-9]+" maxlength="3" required></label><label>Reps<input name="reps" value="${esc(e.reps)}" maxlength="20" required placeholder="10 or 30 sec"></label></div>
    <button class="primary">Save</button>${id ? `<button type="button" class="danger" data-act="remove-ex" data-id="${esc(id)}">Delete exercise</button>` : ''}`,
  { submit: (f) => {
    const fields = { name: f.name.trim(), sets: f.sets.trim(), reps: f.reps.trim() };
    if (!fields.name || !fields.reps) return;
    if (id) L.updateExercise(state, dow, id, fields, today); else L.addExercise(state, dow, fields, today);
    changed(); closeSheet();
  } });
};
const duaSheet = (id) => {
  const d = state.duas.find((x) => x.id === id) || { title: '', text: '' };
  openSheet(id ? "Edit du'a" : "New du'a", `<label>Title<input name="title" value="${esc(d.title)}" maxlength="120" required dir="auto" placeholder="Before sleeping" autocomplete="off"></label>
    <label>Du'a<textarea name="text" rows="10" required dir="auto" placeholder="Paste the Arabic, transliteration or meaning">${esc(d.text)}</textarea></label>
    <button class="primary">Save</button>${id ? `<button type="button" class="danger" data-act="remove-dua" data-id="${esc(id)}">Delete du'a</button>` : ''}`,
  { submit: ({ title, text }) => {
    if (!title.trim() || !text.trim()) return;
    const fields = { title: title.trim(), text: text.trim() };
    if (id) Object.assign(d, fields);
    else { const n = { id: L.uid(), ...fields, pinned: false }; state.duas.push(n); ui.openDua = n.id; ui.q.dua = ''; }
    changed(); closeSheet();
  } });
};
// Diary entries save while you type, so a phone call never costs you a page.
const diarySheet = (id) => {
  const d = state.diary.find((x) => x.id === id) || { id: L.uid(), date: today, title: '', text: '', created: Date.now() };
  openSheet(id ? 'Diary entry' : 'New entry', `<div class="diaryform"><label>Date<input type="date" name="date" value="${d.date}" max="${today}" required></label>
    <label>Title (optional)<input name="title" value="${esc(d.title)}" maxlength="120" dir="auto" autocomplete="off"></label>
    <label>Entry<textarea name="text" class="pen" rows="12" dir="auto">${esc(d.text)}</textarea></label></div>
    <p class="note">Saves as you type.</p>${id ? `<button type="button" class="danger" data-act="remove-diary" data-id="${esc(id)}">Delete entry</button>` : ''}`,
  { close: 'Done', input: (form) => {
    const f = Object.fromEntries(new FormData(form));
    Object.assign(d, { title: f.title, text: f.text, date: f.date || d.date });
    if (!state.diary.includes(d) && (d.title.trim() || d.text.trim())) state.diary.push(d);
    changed();
  }, done: () => { if (!d.title.trim() && !d.text.trim()) { state.diary = state.diary.filter((x) => x !== d); changed(); } } });
  autosize($('textarea', sheet));
};
const dataSheet = () => openSheet('Backup and restore', `<p>Your notebook is stored only on this device. ${state.lastBackup ? `Last backup: ${fmt(state.lastBackup, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'You have not backed it up yet.'}</p>
  <button type="button" class="primary" data-act="backup">Back up</button>
  <p class="note">On iPhone, choose Save to Files. The file is not locked, so anyone who opens it can read your diary.</p>
  <label>Restore from a backup file<input type="file" data-in="restore" accept=".json,application/json"></label>
  <p class="note">Restoring replaces everything in the app now.</p>`, { close: 'Done' });

const backup = async () => {
  const name = `notebook-${today}.json`;
  const text = L.makeBackup({ ...state, lastBackup: today });
  const file = new File([text], name, { type: 'application/json' });
  if (isIPhone && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name !== 'AbortError') toast('The backup did not finish. Try again.'); return; }
  } else {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  state.lastBackup = today;
  await flush();
  if (sheet.open) closeSheet(); else refresh();
  toast('Backup made');
};
const restore = async (input) => {
  const file = input.files[0];
  if (!file) return;
  try {
    const next = L.readBackup(await file.text(), today);
    const what = `${Object.keys(next.days).length} days, ${next.diary.length} diary entries and ${next.duas.length} du'as`;
    if (confirm(`Replace everything in the app with this backup (${what})?`)) {
      state = next; await flush(); closeSheet(); toast('Backup restored');
    }
  } catch (e) { alert(e.message); }
  input.value = '';
};

// ---- Taps
const actions = {
  tab: ({ id }) => { ui.tab = id; if (id === 'today') ui.date = today; render(true); },
  day: ({ n }) => { ui.date = L.addDays(ui.date, +n); refresh(); },
  'goto-today': () => { ui.date = today; render(true); },
  month: ({ n }) => { ui.month = L.addMonths(ui.month, +n); ui.sleepDay = null; refresh(); },
  part: ({ id }) => { ui.part = id; refresh(); },
  week: ({ n }) => { ui.wdate = L.addDays(ui.wdate, 7 * n); refresh(); },
  wday: ({ date }) => { ui.wdate = date; refresh(); },
  goal: ({ date, id }) => { toggleGoal(date, id); refresh(); },
  exercise: ({ id }) => { L.toggleExercise(state, ui.wdate, id); changed(); refresh(); },
  night: ({ date }) => { ui.sleepDay = date; refresh(); },
  'open-day': ({ date }) => { ui.tab = 'today'; ui.date = date; render(true); },
  'open-dua': ({ id }) => { ui.openDua = ui.openDua === id ? null : id; refresh(); },
  pin: ({ id }) => { const d = state.duas.find((x) => x.id === id); d.pinned = !d.pinned; changed(); refresh(); },
  'edit-goals': ({ month }) => goalSheet(month),
  'edit-ex': ({ id }) => exerciseSheet(id),
  'edit-dua': ({ id }) => duaSheet(id),
  'edit-diary': ({ id }) => diarySheet(id),
  data: dataSheet,
  backup,
  close: closeSheet,
  'remove-goal': ({ id, month }) => {
    const g = state.goals.find((x) => x.id === id);
    if (!confirm(`Remove "${g.name}" from ${fmt(`${month}-01`, { month: 'long', year: 'numeric' })} on?`)) return;
    g.until = month; changed(); goalSheet(month);
  },
  'remove-ex': ({ id }) => {
    if (!confirm('Delete this exercise? Days you already ticked are kept.')) return;
    L.removeExercise(state, L.weekday(ui.wdate), id, today); changed(); closeSheet();
  },
  'remove-dua': ({ id }) => { if (confirm("Delete this du'a? This cannot be undone.")) { state.duas = state.duas.filter((x) => x.id !== id); changed(); closeSheet(); } },
  'remove-diary': ({ id }) => { if (confirm('Delete this entry? This cannot be undone.')) { state.diary = state.diary.filter((x) => x.id !== id); changed(); closeSheet(); } },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && !el.disabled && state) actions[el.dataset.act]({ ...el.dataset });
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('rect[data-act]')) { e.preventDefault(); actions.night({ ...e.target.dataset }); }
});

// ---- Typing
const inputs = {
  highlight: (el) => editDay(ui.date, (d) => { d.highlight = el.value; }),
  bed: (el) => time('bed', el), wake: (el) => time('wake', el),
  'q-dua': (el) => { ui.q.dua = el.value; $('#list').innerHTML = lists.dua(); },
  'q-diary': (el) => { ui.q.diary = el.value; $('#list').innerHTML = lists.diary(); },
  'goal-name': (el) => { if (el.value.trim()) { state.goals.find((g) => g.id === el.dataset.id).name = el.value.trim(); changed(); } },
  restore,
};
const time = (k, el) => {
  editDay(ui.date, (d) => { d[k] = el.value; });
  const d = state.days[ui.date] || {};
  $('#slept').textContent = sleptText(d, L.sleepInfo(d));
};
document.addEventListener('input', (e) => {
  if (!state) return;
  if (e.target.matches('textarea')) autosize(e.target);
  inputs[e.target.dataset.in]?.(e.target);
  if (sheet.contains(e.target)) onSheet?.input?.(e.target.form);
});

// ---- Leaving and returning. The app can sit open past midnight.
document.addEventListener('visibilitychange', () => {
  if (!state) return;
  if (document.hidden) { if (timer) flush(); return; }
  if (today === now()) return;
  const old = today;
  today = now();
  if (ui.date === old) ui.date = today;
  if (ui.wdate === old) ui.wdate = today;
  if (ui.month === L.monthOf(old)) ui.month = L.monthOf(today);
  if (!sheet.open) render();
});
addEventListener('pagehide', () => { if (state && timer) flush(); });

try {
  state = (await load()) || L.emptyState(today);
  render();
  navigator.storage?.persist?.();
} catch {
  // Never start blank over notes that could not be read.
  showAlert('Your notebook could not be opened. Nothing was changed. Close the app and open it again.');
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

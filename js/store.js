/* Data layer: state, persistence (localStorage), migration, backup/restore. */
const Store = (() => {
  const KEY = "daily-routine-pro-v1", OLD_KEY = "daily-routine-default-v1";
  // Safety copies of your raw saved data. These keys are only ever written, never deleted by the app.
  const SNAP_V2 = "daily-routine-backup-before-v2", SNAP_RESTORE = "daily-routine-backup-before-restore", SNAP_RESET = "daily-routine-backup-before-reset";
  const DEFAULT_CATS = ["General", "Study", "College", "Gym", "Health", "Personal", "Work", "Fitness", "Projects", "Other"];
  const sameCat = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const uid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const listeners = [];
  let saveError = null;
  const undoStack = [], MAX_UNDO = 50;

  const empty = () => ({ v: 2, settings: { name: "", theme: "system", weekStart: 1, streakMin: 80, notify: { enabled: false, lead: 0 }, tracking: { mode: null, start: null, setupDone: false } }, tasks: [], log: {}, goals: {}, categories: { custom: [] } });
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/, validDate = x => typeof x === "string" && DATE_RE.test(x) && iso(parseISO(x)) === x;
  const addDaysISO = (x, n) => { const d = parseISO(x); d.setDate(d.getDate() + n); return iso(d); };
  // A task keeps a schedule history: sched = [{from: "YYYY-MM-DD" or "" (= since the beginning), days: [7 flags]}]. archivedOn = first day it no longer applies.
  const task = (name, order, extra = {}) => { const t = Object.assign({ id: uid(), name, time: "", category: "General", days: [1,1,1,1,1,1,1], notes: "", order, archivedOn: "" }, extra); t.sched = [{ from: "", days: t.days.slice() }]; return t; };
  const cleanSched = raw => {
    const list = (Array.isArray(raw) ? raw : []).filter(e => e && (e.from === "" || validDate(e.from)) && Array.isArray(e.days) && e.days.length === 7).map(e => ({ from: e.from, days: e.days.map(x => (x ? 1 : 0)) }));
    list.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
    return list.filter((e, i) => !list[i + 1] || list[i + 1].from !== e.from);
  };
  const seed = () => { const s = empty(); s.tasks = ["Wake up early","Exercise","Hydration","No junk food","Skill development","Working on project","6 hours sleep"].map((n, i) => task(n, i)); return s; };

  function validate(o) {
    if (!o || typeof o !== "object" || !Array.isArray(o.tasks) || typeof o.log !== "object" || o.log === null) throw new Error("This file is not a valid Daily Routine backup.");
    const s = empty();
    Object.assign(s.settings, o.settings || {});
    if (!["system","light","dark"].includes(s.settings.theme)) s.settings.theme = "system";
    if (![0,1,6].includes(Number(s.settings.weekStart))) s.settings.weekStart = 1;
    if (![50,80,100].includes(Number(s.settings.streakMin))) s.settings.streakMin = 80;
    const nf = Object.assign({ enabled: false, lead: 0 }, s.settings.notify || {}); nf.enabled = !!nf.enabled; nf.lead = [0,5,10,15].includes(Number(nf.lead)) ? Number(nf.lead) : 0; s.settings.notify = nf;
    s.tasks = o.tasks.filter(t => t && typeof t.name === "string" && t.name.trim()).map((t, i) => ({
      id: String(t.id || uid()), name: t.name.trim().slice(0, 80), time: /^\d{2}:\d{2}$/.test(t.time) ? t.time : "",
      category: String(t.category || "General").slice(0, 30), notes: String(t.notes || "").slice(0, 300), remind: !!t.remind && /^\d{2}:\d{2}$/.test(t.time), order: Number.isFinite(t.order) ? t.order : i,
      days: Array.isArray(t.days) && t.days.length === 7 ? t.days.map(x => (x ? 1 : 0)) : [1,1,1,1,1,1,1],
      sched: cleanSched(t.sched), archivedOn: validDate(t.archivedOn) ? t.archivedOn : "" }));
    s.tasks.forEach(t => { if (!t.sched.length) t.sched = [{ from: "", days: t.days.slice() }]; t.days = t.sched[t.sched.length - 1].days.slice(); });
    // Categories: keep the user's custom ones, and also register every category already used by a task (nothing is reset to General).
    const custom = [], known = n => DEFAULT_CATS.some(c => sameCat(c, n)) || custom.some(c => sameCat(c, n));
    const fromFile = o.categories && Array.isArray(o.categories.custom) ? o.categories.custom : [];
    fromFile.concat(s.tasks.map(t => t.category)).forEach(n => { n = String(n || "").trim().slice(0, 30); if (n && !known(n)) custom.push(n); });
    s.categories = { custom };
    Object.keys(o.log).forEach(k => { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(o.log[k])) s.log[k] = o.log[k].map(String); });
    // Tracking start date. Backups from before this feature get their start date from the first ticked day, so existing numbers do not change.
    const tk = (o.settings && o.settings.tracking) || null, firstDay = Object.keys(s.log).filter(k => s.log[k].length).sort()[0] || null;
    if (tk && typeof tk === "object") s.settings.tracking = { mode: ["date", "auto"].includes(tk.mode) ? tk.mode : null, start: validDate(tk.start) ? tk.start : null, setupDone: !!tk.setupDone };
    else s.settings.tracking = firstDay ? { mode: "date", start: firstDay, setupDone: true } : { mode: null, start: null, setupDone: false };
    Object.entries(o.goals || {}).forEach(([k, v]) => { if (/^\d{4}-\d{2}$/.test(k) && Number.isFinite(+v) && +v >= 10 && +v <= 100) s.goals[k] = Math.round(+v); });
    return s;
  }

  // Carry over data from the previous single-page tracker (first routine only).
  function migrateOld() {
    try {
      const o = JSON.parse(localStorage.getItem(OLD_KEY) || "null");
      if (!o || !Array.isArray(o.routines) || !o.routines.length) return null;
      const r = o.routines[0], s = empty();
      s.tasks = r.acts.map((a, i) => task(a.name, i, { id: "m" + a.id, days: a.days.map(x => (x ? 1 : 0)), notes: String(a.sub || "").replace(/\n/g, " ") }));
      Object.keys(o.days || {}).forEach(k => {
        const p = k.split("|"); if (p[0] !== r.id) return;
        const [y, m, d] = p[1].split("-").map(Number); s.log[`${y}-${pad(m)}-${pad(d)}`] = o.days[k].map(id => "m" + id);
      });
      return validate(s);
    } catch (e) { console.warn("Migration skipped:", e); return null; }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        // One-time safety copy of your data exactly as it was before this version touched it.
        try { if (!localStorage.getItem(SNAP_V2)) localStorage.setItem(SNAP_V2, raw); } catch (e) { console.warn("Could not store safety copy:", e); }
        return validate(JSON.parse(raw));
      }
    } catch (e) { console.error("Saved data unreadable:", e); }
    return migrateOld() || seed();
  }
  let state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveError = null; }
    catch (e) { saveError = "Could not save: browser storage is full or blocked. Download a backup."; console.error(e); }
    listeners.forEach(f => f());
  }
  const sorted = a => a.slice().sort((x, y) => (x.time && y.time ? x.time.localeCompare(y.time) : x.time ? -1 : y.time ? 1 : x.order - y.order));
  const active = (t, date) => {
    if (t.archivedOn && date >= t.archivedOn) return false;
    let e = null; for (const x of t.sched) if (x.from === "" || x.from <= date) e = x;
    return e ? !!e.days[parseISO(date).getDay()] : false;
  };
  const isActive = t => !t.archivedOn || t.archivedOn > iso(new Date());
  const hasTicks = () => Object.keys(state.log).some(k => state.log[k].length);
  const firstTick = () => Object.keys(state.log).filter(k => state.log[k].length).sort()[0] || null;
  // Tasks created before any tick exists count from the tracking start; later ones count from today (past days are not rewritten).
  const newFrom = () => (hasTicks() ? iso(new Date()) : "");
  const allCats = () => DEFAULT_CATS.concat(state.categories.custom);
  const canonCat = n => allCats().find(c => sameCat(c, n)) || null;
  const ensureCat = n => { n = String(n || "").trim().slice(0, 30); if (!n) return "General"; const c = canonCat(n); if (c) return c; state.categories.custom.push(n); return n; };
  const snapshot = key => { try { localStorage.setItem(key, localStorage.getItem(KEY) || JSON.stringify(state)); } catch (e) { console.warn("Could not store safety copy:", e); } };

  return {
    iso, parseISO, uid,
    get: () => state, error: () => saveError, onChange: f => listeners.push(f),
    tasksFor: date => sorted(state.tasks.filter(t => active(t, date))),
    allTasks: () => state.tasks.filter(isActive).sort((a, b) => a.order - b.order),
    hasTicks, firstTick, tracking: () => state.settings.tracking,
    setTracking(o) {
      const today = iso(new Date());
      if (o && o.mode === "auto") state.settings.tracking = { mode: "auto", start: firstTick(), setupDone: true };
      else {
        if (!o || !validDate(o.start)) throw new Error("Please choose a valid date.");
        if (o.start < "2020-01-01") throw new Error("Please choose a date in 2020 or later.");
        if (o.start > addDaysISO(today, 366)) throw new Error("That date is too far in the future.");
        state.settings.tracking = { mode: "date", start: o.start, setupDone: true };
      }
      save();
    },
    isDone: (date, id) => (state.log[date] || []).includes(id),
    toggle(date, id) {
      const previous = (state.log[date] || []).slice(), entry = { date, previous }, tk = state.settings.tracking;
      // Automatic mode (or not chosen yet): the first ticked task becomes the tracking start date.
      if (!previous.includes(id) && !tk.start && (tk.mode === "auto" || !tk.setupDone)) { entry.prevTracking = Object.assign({}, tk); state.settings.tracking = { mode: "auto", start: date, setupDone: true }; }
      undoStack.push(entry); if (undoStack.length > MAX_UNDO) undoStack.shift();
      const a = previous.slice(), i = a.indexOf(id); i >= 0 ? a.splice(i, 1) : a.push(id);
      state.log[date] = a; save();
    },
    undo() { if (!undoStack.length) return false; const last = undoStack.pop(); state.log[last.date] = last.previous; if (last.prevTracking) state.settings.tracking = last.prevTracking; save(); return true; },
    canUndo: () => undoStack.length > 0,
    resetDay(date) { delete state.log[date]; save(); },
    saveTask(t) {
      const name = (t.name || "").trim(); if (!name) throw new Error("Please enter a task name.");
      if (!t.days.some(Boolean)) throw new Error("Pick at least one day.");
      if (t.remind && !t.time) throw new Error("Set a time to use a reminder.");
      const clean = { name: name.slice(0, 80), time: t.time || "", category: ensureCat(t.category), days: t.days.map(x => (x ? 1 : 0)), notes: (t.notes || "").trim().slice(0, 300), remind: !!t.remind };
      if (t.id) {
        const x = state.tasks.find(y => y.id === t.id), changed = clean.days.join() !== x.days.join(); Object.assign(x, clean);
        if (changed) { const today = iso(new Date()), last = x.sched[x.sched.length - 1]; if (last.from === today) last.days = clean.days.slice(); else x.sched.push({ from: today, days: clean.days.slice() }); } // past days keep their old schedule
      } else state.tasks.push(Object.assign({ id: uid(), order: state.tasks.length }, clean, { sched: [{ from: newFrom(), days: clean.days.slice() }], archivedOn: "" }));
      save();
    },
    // "Delete" archives: the task stops appearing from today, but past days and their completion history are kept.
    deleteTask(id) { const t = state.tasks.find(x => x.id === id); if (t) t.archivedOn = iso(new Date()); save(); },
    move(id, dir) { const a = Store.allTasks(), i = a.findIndex(t => t.id === id), j = i + dir; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; a.forEach((t, k) => (t.order = k)); save(); },
    setGoal(ym, t) { t = Math.round(Number(t)); if (!Number.isFinite(t) || t < 10 || t > 100) throw new Error("Enter a target between 10 and 100."); state.goals[ym] = t; save(); },
    clearGoal(ym) { delete state.goals[ym]; save(); },
    goals: () => state.goals,
    applyTemplate(list, mode) {
      const today = iso(new Date()); if (mode === "replace") state.tasks.filter(isActive).forEach(t => { t.archivedOn = today; });
      const have = new Set(state.tasks.filter(isActive).map(t => t.name.toLowerCase())); let n = 0;
      list.forEach(t => { const k = t.name.toLowerCase(); if (have.has(k)) return; have.add(k); n++;
        state.tasks.push({ id: uid(), order: state.tasks.length, name: t.name, time: t.time || "", category: t.category || "General", days: (t.days || [1,1,1,1,1,1,1]).slice(), notes: t.notes || "", sched: [{ from: newFrom(), days: (t.days || [1,1,1,1,1,1,1]).slice() }], archivedOn: "" }); });
      state.tasks.forEach(t => ensureCat(t.category));
      save(); return n;
    },
    categories: allCats, defaultCategories: () => DEFAULT_CATS.slice(), isDefaultCat: n => DEFAULT_CATS.some(c => sameCat(c, n)), canonCat,
    categoryCount: n => state.tasks.filter(t => isActive(t) && sameCat(t.category, n)).length,
    addCategory(name) {
      name = String(name || "").trim().slice(0, 30); if (!name) throw new Error("Please enter a category name.");
      if (canonCat(name)) throw new Error(`"${canonCat(name)}" already exists.`);
      state.categories.custom.push(name); save(); return name;
    },
    renameCategory(oldName, newName) {
      const i = state.categories.custom.findIndex(c => sameCat(c, oldName)); if (i < 0) throw new Error("Only your own categories can be renamed.");
      newName = String(newName || "").trim().slice(0, 30); if (!newName) throw new Error("Please enter a category name.");
      if (!sameCat(oldName, newName) && canonCat(newName)) throw new Error(`"${canonCat(newName)}" already exists.`);
      const old = state.categories.custom[i]; state.categories.custom[i] = newName;
      state.tasks.forEach(t => { if (sameCat(t.category, old)) t.category = newName; }); save();
    },
    deleteCategory(name) {
      const i = state.categories.custom.findIndex(c => sameCat(c, name)); if (i < 0) throw new Error("Only your own categories can be deleted.");
      const old = state.categories.custom[i]; let moved = 0; state.categories.custom.splice(i, 1);
      state.tasks.forEach(t => { if (sameCat(t.category, old)) { t.category = "General"; moved++; } }); save(); return moved;
    },
    setSettings(p) { Object.assign(state.settings, p); save(); },
    exportJSON: () => JSON.stringify(Object.assign({ exportedAt: new Date().toISOString() }, state), null, 2),
    importJSON(text) { let o; try { o = JSON.parse(text); } catch { throw new Error("That file is not valid JSON."); } const next = validate(o); snapshot(SNAP_RESTORE); state = next; undoStack.length = 0; save(); },
    resetAll() { snapshot(SNAP_RESET); state = seed(); undoStack.length = 0; save(); },
  };
})();

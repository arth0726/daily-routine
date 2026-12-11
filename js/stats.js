/* Analytics and streak maths. Pure functions over Store data; nothing here is stored or faked.
   RULES
   - A day's completion = ticked tasks / tasks scheduled that day. Days with no scheduled tasks are ignored.
   - Tracking starts on the start date saved in Settings (chosen by the user, or set by the first ticked task in automatic mode). Earlier days are never counted.
   - Day status: before (not tracked) / future / none (nothing scheduled) / completed / partial / missed (past, nothing ticked) / incomplete (today, still open).
   - Perfect day = 100%. A day "keeps the streak" if completion >= the streak threshold (Settings, default 80%).
   - Current streak counts back from today. If today is still below the threshold it does not break the streak yet. */
const Stats = (() => {
  const today = () => Store.iso(new Date());
  const add = (s, n) => { const d = Store.parseISO(s); d.setDate(d.getDate() + n); return Store.iso(d); };
  const range = (a, b) => { const o = []; for (let d = a; d <= b; d = add(d, 1)) o.push(d); return o; };
  const day = date => { const ts = Store.tasksFor(date), done = ts.filter(t => Store.isDone(date, t.id)).length; return { date, total: ts.length, done, pct: ts.length ? done / ts.length : null }; };
  const start = () => Store.get().settings.tracking.start || null;
  const dayStatus = date => { const s = start(), t = today(); if (!s || date < s) return "before"; if (date > t) return "future"; const x = day(date); if (!x.total) return "none"; if (x.done === x.total) return "completed"; if (date === t) return "incomplete"; return x.done > 0 ? "partial" : "missed"; };
  const countedDays = s => { const t = today(); return s && s <= t ? range(s, t).filter(d => Store.tasksFor(d).length).length : 0; };
  const minPct = () => Store.get().settings.streakMin / 100;
  const tracked = () => { const s = start(), t = today(); return s && s <= t ? range(s, t).map(day).filter(x => x.total) : []; };
  const agg = list => { const done = list.reduce((a, x) => a + x.done, 0), total = list.reduce((a, x) => a + x.total, 0); return { done, total, pending: total - done, pct: total ? done / total : 0, days: list.length }; };
  const between = (a, b) => { const s = start(); return s ? agg(range(a < s ? s : a, b > today() ? today() : b).map(day).filter(x => x.total)) : agg([]); };
  const weekStart = date => add(date, -((Store.parseISO(date).getDay() - Store.get().settings.weekStart + 7) % 7));
  const monthBounds = ym => { const [y, m] = ym.split("-").map(Number); return [`${ym}-01`, Store.iso(new Date(y, m, 0))]; };

  function streaks() {
    const list = tracked(), min = minPct(); let best = 0, run = 0, perfect = 0;
    list.forEach(x => { if (x.pct === 1) perfect++; if (x.pct >= min) { run++; best = Math.max(best, run); } else run = 0; });
    let cur = 0, i = list.length - 1; if (i >= 0 && list[i].date === today() && list[i].pct < min) i--;
    for (; i >= 0 && list[i].pct >= min; i--) cur++;
    const week = list.filter(x => x.date > add(today(), -7)); // last 7 days
    return { current: cur, best, perfect, weekKept: week.filter(x => x.pct >= min).length, weekDays: week.length };
  }
  function weekdays() {
    const sum = [0,0,0,0,0,0,0], n = [0,0,0,0,0,0,0];
    tracked().forEach(x => { const g = Store.parseISO(x.date).getDay(); sum[g] += x.pct; n[g]++; });
    const avg = sum.map((s, g) => (n[g] ? s / n[g] : null)); let best = -1;
    avg.forEach((v, g) => { if (v !== null && (best < 0 || v > avg[best])) best = g; });
    return { avg, best };
  }
  function overview() {
    const list = tracked(), all = agg(list), t = today(), w = weekStart(t);
    return { all, avg: list.length ? list.reduce((a, x) => a + x.pct, 0) / list.length : 0, week: between(w, add(w, 6)), month: between(...monthBounds(t.slice(0, 7))), streak: streaks(), weekdays: weekdays(), hasData: list.length > 0 };
  }
  function goal(ym) {
    const target = Store.get().goals[ym]; if (!target) return null;
    const [m0, m1] = monthBounds(ym), t = today(), s = start(), from = s ? (m0 < s ? s : m0) : null;
    const days = from && from <= m1 ? range(from, m1).map(day).filter(x => x.total) : [];
    const total = days.reduce((a, x) => a + x.total, 0), done = days.filter(x => x.date <= t).reduce((a, x) => a + x.done, 0), left = days.filter(x => x.date > t).reduce((a, x) => a + x.total, 0);
    const needed = Math.ceil(target / 100 * total), more = Math.max(0, needed - done), daysLeft = m1 >= t ? Math.round((Store.parseISO(m1) - Store.parseISO(t)) / 864e5) + 1 : 0;
    const status = !total ? "none" : more === 0 ? "achieved" : ym < t.slice(0, 7) ? "missed" : more > left ? "out" : "on";
    return { target, total, done, left, needed, more, daysLeft, status, pct: total ? done / total : 0, finalPct: total ? done / total : 0 };
  }
  return { dayStatus, countedDays, goal, today, add, range, day, start, minPct, between, weekStart, monthBounds, overview, tracked, streaks };
})();

/* PDF reports (daily, weekly, monthly). All figures come from Stats/Store - nothing is invented. */
const Reports = (() => {
  const C = { brand: "#6366f1", ink: "#0f172a", mute: "#64748b", line: "#e5e9f0", ok: "#16a34a", warn: "#f59e0b", bad: "#ef4444", bg: "#f5f7fb" };
  const L = 40, R = PDF ? 595.28 - 40 : 555, CW = R - L, BOTTOM = 800;
  const pct = v => Math.round(v * 100) + "%";
  const pcol = v => (v >= 0.8 ? C.ok : v >= 0.5 ? C.brand : C.warn);
  const nice = d => Store.parseISO(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const who = () => Store.get().settings.name;
  const trk = d => { const s = Stats.start(); return !!s && d >= s && d <= Stats.today(); }; // inside the tracked period

  function header(p, title, sub) {
    p.rect(0, 0, 595.28, 92, C.brand);
    p.text(title, L, 28, { size: 22, bold: true, color: "#ffffff" }); p.text(sub, L, 58, { size: 11, color: "#e0e7ff" });
    if (who()) p.text(who(), R, 28, { size: 11, bold: true, color: "#ffffff", align: "right" });
    p.text("Daily Routine Tracker", R, 58, { size: 9, color: "#e0e7ff", align: "right" });
    return 112;
  }
  function cards(p, y, items) {
    const gap = 10, w = (CW - gap * (items.length - 1)) / items.length;
    items.forEach((it, i) => { const x = L + i * (w + gap); p.rect(x, y, w, 56, C.bg, C.line); p.text(String(it[0]), x + 10, y + 10, { size: 18, bold: true, color: it[2] || C.brand }); p.text(it[1], x + 10, y + 36, { size: 8, color: C.mute, maxW: w - 16 }); });
    return y + 72;
  }
  function section(p, y, title) { p.text(title, L, y, { size: 12, bold: true }); p.line(L, y + 18, R, y + 18, C.line); return y + 28; }
  function bars(p, y, h, items, labelEvery = 1) {
    const base = y + h, n = items.length, bw = CW / n;
    [0, 0.5, 1].forEach(g => { p.line(L, base - g * (h - 4), R, base - g * (h - 4), C.line, 0.5); p.text(Math.round(g * 100) + "%", L - 4, base - g * (h - 4) - 4, { size: 7, color: C.mute, align: "right" }); });
    items.forEach((it, i) => { const x = L + i * bw; if (it.pct != null) { const bh = Math.max(1.5, it.pct * (h - 4)); p.rect(x + bw * 0.15, base - bh, bw * 0.7, bh, pcol(it.pct)); }
      if (i % labelEvery === 0) p.text(it.label, x + bw / 2, base + 4, { size: 7, color: C.mute, align: "center" }); });
    return base + 22;
  }
  function table(p, y, cols, rows, empty) {
    const head = yy => { p.rect(L, yy, CW, 20, C.bg, C.line); let x = L + 6; cols.forEach(c => { p.text(c.h, c.right ? x + c.w - 12 : x, yy + 5, { size: 8, bold: true, color: C.mute, align: c.right ? "right" : "left" }); x += c.w; }); return yy + 20; };
    y = head(y);
    if (!rows.length) { p.text(empty || "Nothing to show.", L + 6, y + 8, { size: 9, color: C.mute }); return y + 28; }
    rows.forEach(r => {
      if (y > BOTTOM - 24) { p.addPage(); y = head(46); }
      let x = L + 6; cols.forEach((c, i) => { const v = r[i], o = typeof v === "object" ? v : { t: v }; p.text(String(o.t), c.right ? x + c.w - 12 : x, y + 6, { size: 9, color: o.color || C.ink, bold: !!o.bold, align: c.right ? "right" : "left", maxW: c.w - 12 }); x += c.w; });
      y += 21; p.line(L, y, R, y, C.line, 0.4);
    });
    return y + 14;
  }
  function ensure(p, y, need) { if (y + need > BOTTOM) { p.addPage(); return 50; } return y; }

  function taskRows(a, b) {
    const s = Stats.start(), t = Stats.today(), m = new Map();
    if (s) Stats.range(a, b).forEach(d => { if (d > t || d < s) return; Store.tasksFor(d).forEach(k => { const r = m.get(k.id) || { name: k.name, cat: k.category, done: 0, total: 0 }; r.total++; if (Store.isDone(d, k.id)) r.done++; m.set(k.id, r); }); });
    return [...m.values()].map(r => [r.name, r.cat, `${r.done} / ${r.total}`, { t: pct(r.done / r.total), bold: true, color: pcol(r.done / r.total) }]);
  }
  const taskCols = [{ h: "TASK", w: 215 }, { h: "CATEGORY", w: 100 }, { h: "DONE", w: 90, right: true }, { h: "COMPLETION", w: 110, right: true }];
  const finish = (p, name) => { const s = Stats.start(); return { blob: p.blob(`Generated ${new Date().toLocaleString("en-GB")}  |  Tracking start date: ${s ? nice(s) : "not started yet"}  |  Days before it are not counted`), name }; };

  function daily(date) {
    const p = new PDF(), tasks = Store.tasksFor(date), t0 = Stats.today(), s = Stats.start(), tr = trk(date), fut = date > t0;
    const done = tasks.filter(t => Store.isDone(date, t.id)).length, tot = tasks.length, lab = date < t0 ? "Missed" : "Pending";
    let y = header(p, "Daily Report", nice(date));
    if (!tr && !fut) { p.text(s ? `This day is before your tracking start date (${nice(s)}), so it is not counted in your statistics.` : "Tracking has not started yet, so nothing is counted in your statistics.", L, y - 2, { size: 9, color: C.warn }); y += 20; }
    y = cards(p, y, tr ? [[tot ? pct(done / tot) : "-", "Completion", tot ? pcol(done / tot) : C.mute], [done, "Completed", C.ok], [tot - done, lab, date < t0 ? C.bad : C.warn], [tot, "Scheduled tasks"]]
      : [["-", "Completion", C.mute], [done, "Ticked", C.ok], ["-", fut ? "Upcoming" : "Missed / pending", C.mute], [tot, "Scheduled tasks"]]);
    y = section(p, y, "Task checklist");
    const sorted = tasks.map(t => { const d = Store.isDone(date, t.id); return [d ? { t: "Done", color: C.ok, bold: true } : fut ? { t: "Upcoming", color: C.mute, bold: true } : !tr ? { t: "Not counted", color: C.mute, bold: true } : { t: lab, color: date < t0 ? C.bad : C.warn, bold: true }, t.name, t.time || "-", t.category, t.notes || ""]; });
    table(p, y, [{ h: "STATUS", w: 60 }, { h: "TASK", w: 170 }, { h: "TIME", w: 55 }, { h: "CATEGORY", w: 85 }, { h: "NOTES", w: 145 }], sorted, "No tasks were scheduled for this day.");
    return finish(p, `daily-report-${date}.pdf`);
  }

  function weekly(date) {
    const a = Stats.weekStart(date), b = Stats.add(a, 6), p = new PDF(), g = Stats.between(a, b), t0 = Stats.today();
    const days = Stats.range(a, b).map(d => ({ d, x: Stats.day(d) })), counted = days.filter(o => o.d <= t0 && Stats.start() && o.d >= Stats.start() && o.x.total);
    const perfect = counted.filter(o => o.x.pct === 1).length;
    let y = header(p, "Weekly Report", `${nice(a)}  to  ${nice(b)}`);
    y = cards(p, y, [[pct(g.pct), "Week completion", pcol(g.pct)], [g.done, "Tasks completed", C.ok], [g.pending, "Pending / missed", C.warn], [perfect, "Perfect days", C.brand]]);
    y = section(p, y, "Daily completion");
    y = bars(p, y + 4, 110, days.map(o => ({ label: o.d.slice(8) + " " + ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][Store.parseISO(o.d).getDay()], pct: trk(o.d) && o.x.total ? o.x.pct : null })));
    y = section(p, y, "Day by day");
    y = table(p, y, [{ h: "DATE", w: 150 }, { h: "DONE", w: 110, right: true }, { h: "COMPLETION", w: 130, right: true }, { h: "RESULT", w: 125, right: true }],
      days.map(o => [nice(o.d), o.x.total && trk(o.d) ? `${o.x.done} / ${o.x.total}` : "-", o.x.total && trk(o.d) ? pct(o.x.pct) : "-", o.d > t0 ? "Upcoming" : !trk(o.d) ? "Not tracked" : !o.x.total ? "No tasks" : o.x.pct === 1 ? { t: "Perfect", color: C.ok, bold: true } : o.x.pct > 0 ? "Partial" : { t: "Missed", color: C.bad }]));
    y = ensure(p, y, 90); y = section(p, y, "Completion by task");
    table(p, y, taskCols, taskRows(a, b), "No tracked days in this week yet.");
    return finish(p, `weekly-report-${a}.pdf`);
  }

  function monthly(ym) {
    const [m0, m1] = Stats.monthBounds(ym), p = new PDF(), g = Stats.between(m0, m1), t0 = Stats.today(), s = Stats.start();
    const days = Stats.range(m0, m1).map(d => ({ d, x: Stats.day(d) })), counted = days.filter(o => o.d <= t0 && s && o.d >= s && o.x.total), perfect = counted.filter(o => o.x.pct === 1).length;
    const label = Store.parseISO(m0).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    let y = header(p, "Monthly Report", label);
    y = cards(p, y, [[pct(g.pct), "Month completion", pcol(g.pct)], [g.done, "Tasks completed", C.ok], [g.pending, "Pending / missed", C.warn], [perfect, "Perfect days", C.brand]]);
    const goal = Stats.goal(ym);
    if (goal) { y = section(p, y, "Monthly goal"); const msg = { achieved: "Goal achieved", on: "On track", out: "Out of reach this month", missed: "Goal not reached", none: "No tasks to measure" }[goal.status];
      p.text(`Target ${goal.target}%  -  ${msg}`, L, y, { size: 11, bold: true, color: goal.status === "achieved" ? C.ok : goal.status === "missed" || goal.status === "out" ? C.bad : C.brand });
      p.text(`${goal.done} of ${goal.needed} tasks needed completed; ${goal.left} still scheduled; ${goal.daysLeft} days remaining.`, L, y + 18, { size: 9, color: C.mute });
      p.rect(L, y + 36, CW, 8, C.line); p.rect(L, y + 36, CW * Math.min(1, goal.needed ? goal.done / goal.needed : 0), 8, C.brand); y += 62; }
    y = ensure(p, y, 170); y = section(p, y, "Daily completion");
    y = bars(p, y + 4, 110, days.map(o => ({ label: String(+o.d.slice(8)), pct: trk(o.d) && o.x.total ? o.x.pct : null })), days.length > 20 ? 3 : 1);
    const st = Stats.streaks(); y = ensure(p, y, 100); y = section(p, y, "Streaks (as of today)");
    y = cards(p, y, [[st.current, "Current streak (days)", C.brand], [st.best, "Longest streak (days)", C.brand], [st.perfect, "Perfect days (all time)", C.ok], [`${st.weekKept}/${st.weekDays}`, "Last 7 days kept"]]);
    const weeks = []; for (let d = Stats.weekStart(m0); d <= m1; d = Stats.add(d, 7)) { const a = d < m0 ? m0 : d, e = Stats.add(d, 6) > m1 ? m1 : Stats.add(d, 6), w = Stats.between(a, e); weeks.push([`${nice(a).replace(/ \d{4}$/, "")} - ${nice(e).replace(/ \d{4}$/, "")}`, `${w.done} / ${w.total}`, w.total ? pct(w.pct) : "-"]); }
    y = ensure(p, y, 120); y = section(p, y, "Week by week");
    y = table(p, y, [{ h: "WEEK", w: 250 }, { h: "DONE", w: 130, right: true }, { h: "COMPLETION", w: 135, right: true }], weeks);
    y = ensure(p, y, 90); y = section(p, y, "Completion by task");
    table(p, y, taskCols, taskRows(m0, m1), "No tracked days in this month yet.");
    return finish(p, `monthly-report-${ym}.pdf`);
  }

  function download(res) { const a = document.createElement("a"); a.href = URL.createObjectURL(res.blob); a.download = res.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  return { daily, weekly, monthly, download };
})();

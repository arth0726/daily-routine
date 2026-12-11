
/* UI layer: views (Today, Tasks, Settings), modals, theme. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const todayStr = () => Store.iso(new Date());
const addDays = (s, n) => { const d = Store.parseISO(s); d.setDate(d.getDate() + n); return Store.iso(d); };
const nice = s => Store.parseISO(s).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const chip = c => `<span class="chip" style="background:hsl(${hue(c)} 70% 50% / .15);color:hsl(${hue(c)} 60% 40%)">${esc(c)}</span>`;
const fmtTime = t => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

let view = "today", viewDate = todayStr();

function applyTheme() {
  const t = Store.get().settings.theme, dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}
function toast(msg) { const e = document.createElement("div"); e.className = "toast"; e.textContent = msg; document.body.appendChild(e); setTimeout(() => e.remove(), 2200); }
function modal(html, onMount) {
  const m = document.createElement("div"); m.className = "modal"; m.innerHTML = `<div role="dialog" aria-modal="true">${html}</div>`;
  const close = () => m.remove(); m.addEventListener("mousedown", e => { if (e.target === m) close(); });
  document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", k); } });
  $("#layer").appendChild(m); onMount && onMount(m, close); return close;
}
function confirmBox(title, text, okLabel, onOk) {
  modal(`<h2>${esc(title)}</h2><p class="sub" style="margin:0">${esc(text)}</p><div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>${esc(okLabel)}</button></div>`,
    (m, close) => { m.querySelector("[data-x]").onclick = close; m.querySelector("[data-ok]").onclick = () => { close(); onOk(); }; });
}

function ring(p) { const c = 2 * Math.PI * 48; return `<div class="ring"><svg viewBox="0 0 112 112" width="112" height="112"><circle cx="56" cy="56" r="48" fill="none" stroke="var(--line)" stroke-width="10"/><circle cx="56" cy="56" r="48" fill="none" stroke="var(--brand)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 56 56)"/></svg><b>${p}%</b></div>`; }

function renderToday() {
  const d = viewDate, tasks = Store.tasksFor(d), done = tasks.filter(t => Store.isDone(d, t.id)).length, p = tasks.length ? Math.round(100 * done / tasks.length) : 0;
  const t0 = todayStr(), future = d > t0, name = Store.get().settings.name;
  const hello = d === t0 ? `Hello${name ? ", " + esc(name) : ""} 👋` : (future ? "Upcoming day" : "Past day");
  const tk = Store.get().settings.tracking, s0 = Stats.start(), counted = !!s0 && d >= s0;
  const banner = !tk.setupDone ? `<div class="card banner"><h2>When should your tracking begin?</h2><p class="sub" style="margin:0 0 12px;font-size:13px">Your statistics only count days from your start date, so earlier days are never marked as missed. Until you choose, tracking begins with the first task you tick.</p><button class="btn pri" data-a="trkChange">Choose start date</button></div>`
    : !s0 ? `<div class="card banner"><p class="sub" style="margin:0">Tracking begins when you tick your first task. Nothing is counted until then.</p></div>`
    : d < s0 ? `<div class="card banner"><p class="sub" style="margin:0">This day is before your tracking start date (${nice(s0)}). You can still tick tasks, but it is not counted in your statistics.</p></div>` : "";
  $("#view").innerHTML = `<h1>${hello}</h1><p class="sub">${nice(d)}</p>${banner}
  <div class="datebar"><button class="btn sm" data-a="prev" aria-label="Previous day">‹</button><div class="t">${d === t0 ? "Today" : nice(d)}</div>
   <button class="btn sm" data-a="next" aria-label="Next day">›</button>${d !== t0 ? '<button class="btn sm" data-a="now">Today</button>' : ""}</div>
  <div class="card hero">${ring(p)}<div><h2 style="margin:0">${future ? "Locked until this day" : p === 100 && tasks.length ? "Perfect day! 🎉" : `${done} of ${tasks.length} done`}</h2>
   <p class="sub" style="margin:4px 0 12px">${tasks.length - done > 0 && !future ? (counted ? `${tasks.length - done} ${d < t0 ? "missed" : "pending"}` : `${tasks.length - done} not done (not counted)`) : "&nbsp;"}</p>
   ${future ? "" : `<button class="btn sm" data-a="undo" ${Store.canUndo() ? "" : "disabled"}>↶ Undo</button> <button class="btn sm bad" data-a="reset">Reset this day</button>`}</div></div>
  ${tasks.length ? tasks.map(t => { const dn = Store.isDone(d, t.id);
    return `<button class="task${dn ? " done" : ""}${future ? " lock" : ""}" data-id="${esc(t.id)}" ${future ? "disabled" : ""}><span class="box">${dn ? "✓" : future ? "🔒" : ""}</span><span><span class="nm">${esc(t.name)}</span>
     <span class="meta">${t.time ? "⏰ " + fmtTime(t.time) : ""} ${chip(t.category)}</span>${t.notes ? `<div class="note">${esc(t.notes)}</div>` : ""}</span></button>`; }).join("")
   : '<div class="card empty">No tasks scheduled for this day.<br><br><button class="btn pri" data-a="goTasks">Add tasks</button></div>'}`;
}

function trackingModal(changing) {
  const t0 = todayStr(), cur = Store.get().settings.tracking, lim = { min: "2020-01-01", max: addDays(t0, 365) };
  const opts = [["today", "Today"], ["tomorrow", "Tomorrow"], ["yesterday", "Yesterday"], ["custom", "Choose a custom date"], ["auto", "Start automatically from my first completed activity"]];
  const dateOf = k => ({ today: t0, tomorrow: addDays(t0, 1), yesterday: addDays(t0, -1) })[k];
  let pick = cur.mode === "auto" ? "auto" : cur.start ? (["today", "tomorrow", "yesterday"].find(k => dateOf(k) === cur.start) || "custom") : "today";
  modal(`<h2>${changing ? "Change tracking start date" : "When would you like your tracking to begin?"}</h2>
   <p class="sub" style="margin:0 0 12px;font-size:13px">Your statistics only count days from this date. Days before it are never counted as missed.</p>
   <div class="seg col" data-trk>${opts.map(([k, n]) => `<button type="button" data-p="${k}">${n}</button>`).join("")}</div>
   <div id="t-cwrap" hidden><label for="t-date">Start date</label><input id="t-date" type="date" min="${lim.min}" max="${lim.max}" value="${esc(cur.start || t0)}"></div>
   <p class="sub" id="t-note" style="margin:12px 0 0;font-size:13px"></p><div class="err" id="t-err"></div>
   <div class="acts"><button class="btn" data-x>${changing ? "Cancel" : "Decide later"}</button><button class="btn pri" data-ok>${changing ? "Continue" : "Start tracking"}</button></div>`,
  (m, close) => {
    const note = m.querySelector("#t-note"), cw = m.querySelector("#t-cwrap"), dt = m.querySelector("#t-date");
    const startNow = () => pick === "auto" ? null : pick === "custom" ? dt.value : dateOf(pick);
    const refresh = () => {
      m.querySelectorAll("[data-p]").forEach(b => b.classList.toggle("on", b.dataset.p === pick)); cw.hidden = pick !== "custom"; m.querySelector("#t-err").textContent = "";
      const s = startNow();
      note.textContent = pick === "auto" ? "Tracking begins on the date you first tick a task. Nothing is counted until then." : !s ? "" : `Statistics will count from ${nice(s)}.` + (s > t0 ? " That is in the future, so nothing is counted yet." : s < t0 ? " Scheduled tasks you do not tick from that date on count as missed." : "");
    };
    m.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { pick = b.dataset.p; refresh(); }); dt.onchange = refresh; refresh();
    m.querySelector("[data-x]").onclick = close;
    m.querySelector("[data-ok]").onclick = () => {
      const s = startNow(); if (pick !== "auto" && !s) { m.querySelector("#t-err").textContent = "Please choose a date."; return; }
      const apply = () => { try { Store.setTracking(pick === "auto" ? { mode: "auto" } : { mode: "date", start: s }); toast("Tracking start saved"); } catch (e) { toast(e.message); } };
      if (pick !== "auto" && (s < lim.min || s > lim.max)) { m.querySelector("#t-err").textContent = "Please choose a date between 2020 and one year from now."; return; }
      if (!changing) { close(); return apply(); }
      const ns = pick === "auto" ? Store.firstTick() : s, diff = Stats.countedDays(ns) - Stats.countedDays(cur.start);
      close(); confirmBox("Change start date?", `Your ticks and history are never deleted. Reports, percentages and streaks will be recalculated from ${ns ? nice(ns) : "your first ticked task"}.` + (cur.start && ns && diff !== 0 ? ` That counts about ${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} day${Math.abs(diff) === 1 ? "" : "s"} with scheduled tasks${diff > 0 ? ", and unticked ones will count as missed" : ""}.` : ""), "Change", apply);
    };
  });
}

function taskForm(id) {
  const t = id ? Store.allTasks().find(x => x.id === id) : { name: "", time: "", category: "General", days: [1,1,1,1,1,1,1], notes: "" }, days = t.days.slice();
  modal(`<h2>${id ? "Edit task" : "New task"}</h2>
   <label for="f-name">Name</label><input id="f-name" type="text" maxlength="80" value="${esc(t.name)}" placeholder="e.g. Morning run">
   <label for="f-time">Time (optional)</label><input id="f-time" type="time" value="${esc(t.time)}">
   <label class="ro" style="margin:12px 0 0;font-weight:500"><input type="checkbox" id="f-rem" ${t.remind ? "checked" : ""}> <span>Remind me at this time (needs a time, and reminders turned on in Settings)</span></label>
   <label for="f-cat">Category</label><select id="f-cat">${Store.categories().map(c => `<option value="${esc(c)}" ${c === (Store.canonCat(t.category) || t.category) ? "selected" : ""}>${esc(c)}</option>`).join("")}<option value="__new">＋ New category…</option></select><input id="f-newcat" type="text" maxlength="30" placeholder="New category name" style="margin-top:8px" hidden>
   <label>Repeat on</label>${id ? '<p class="sub" style="margin:0 0 6px;font-size:12px">Changing the days only affects today and later. Past days keep their old schedule.</p>' : (Store.hasTicks() ? '<p class="sub" style="margin:0 0 6px;font-size:12px">A new task counts from today onward; earlier days are not changed.</p>' : "")}<div class="days">${[1,2,3,4,5,6,0].map(g => `<button type="button" data-g="${g}" class="${days[g] ? "on" : ""}">${DAYS[g]}</button>`).join("")}</div>
   <label for="f-notes">Notes (optional)</label><textarea id="f-notes" rows="2" maxlength="300">${esc(t.notes)}</textarea>
   <div class="err" id="f-err"></div>
   <div class="acts">${id ? '<button class="btn bad" data-del style="margin-right:auto">Delete</button>' : ""}<button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>`,
  (m, close) => {
    m.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { const g = +b.dataset.g; days[g] = days[g] ? 0 : 1; b.classList.toggle("on", !!days[g]); });
    m.querySelector("[data-x]").onclick = close;
    const catSel = m.querySelector("#f-cat"), catNew = m.querySelector("#f-newcat");
    catSel.onchange = () => { catNew.hidden = catSel.value !== "__new"; if (!catNew.hidden) catNew.focus(); };
    m.querySelector("[data-ok]").onclick = () => { try { if (catSel.value === "__new" && !catNew.value.trim()) throw new Error("Type a name for the new category, or pick an existing one."); Store.saveTask({ id, name: m.querySelector("#f-name").value, time: m.querySelector("#f-time").value, category: catSel.value === "__new" ? catNew.value : catSel.value, remind: m.querySelector("#f-rem").checked, days, notes: m.querySelector("#f-notes").value }); close(); toast("Saved"); } catch (e) { m.querySelector("#f-err").textContent = e.message; } };
    const del = m.querySelector("[data-del]"); if (del) del.onclick = () => { close(); confirmBox("Delete task?", `"${t.name}" will stop appearing from today. Your past days and completion history are kept.`, "Delete", () => { Store.deleteTask(id); toast("Task removed. History kept."); }); };
    m.querySelector("#f-name").focus();
  });
}


const pc = v => Math.round(v * 100) + "%";
function barChart(items, opts = {}) {
  const W = 480, H = 150, pad = 20, n = items.length, bw = (W - 8) / n, step = opts.step || 1;
  const bars = items.map((it, i) => { const h = it.pct == null ? 0 : Math.max(2, it.pct * (H - pad - 6)), x = 4 + i * bw;
    return `<rect class="bar ${it.pct >= 0.8 ? "hi" : it.pct < 0.5 && it.pct != null ? "lo" : ""}" x="${x + bw * 0.15}" y="${H - pad - h}" width="${bw * 0.7}" height="${h}" rx="3"><title>${esc(it.tip)}</title></rect>${i % step === 0 ? `<text x="${x + bw / 2}" y="${H - 4}" text-anchor="middle">${esc(it.label)}</text>` : ""}`; }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || "Chart")}"><line class="base" x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}"/>${bars}</svg>`;
}
const stat = (v, l, hl) => `<div class="stat${hl ? " hl" : ""}"><b>${v}</b><span>${l}</span></div>`;

function reportsCard() {
  return `<div class="card"><h2>Reports (PDF)</h2><p class="sub" style="margin:0 0 12px;font-size:13px">Download a professional report with your real statistics.</p>
   <button class="btn" data-a="rep" data-r="daily">📄 Daily report</button> <button class="btn" data-a="rep" data-r="weekly">📅 Weekly report</button> <button class="btn" data-a="rep" data-r="monthly">🗓 Monthly report</button></div>`;
}
function reportModal(kind) {
  const t = todayStr(), cfg = { daily: ["Daily report", "date", t, "Choose a day"], weekly: ["Weekly report", "date", t, "Choose any day in the week"], monthly: ["Monthly report", "month", t.slice(0, 7), "Choose a month"] }[kind];
  modal(`<h2>${cfg[0]}</h2><label for="r-in">${cfg[3]}</label><input id="r-in" type="${cfg[1]}" value="${cfg[2]}"><div class="err" id="r-err"></div>
   <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Download PDF</button></div>`,
  (m, close) => { m.querySelector("[data-x]").onclick = close; m.querySelector("[data-ok]").onclick = () => {
    const v = m.querySelector("#r-in").value; if (!v) { m.querySelector("#r-err").textContent = "Please choose a " + (kind === "monthly" ? "month." : "date."); return; }
    try { Reports.download(Reports[kind](v)); close(); toast("Report downloaded"); } catch (e) { console.error(e); m.querySelector("#r-err").textContent = "Could not create the report: " + e.message; } }; });
}
function renderAnalytics() {
  const o = Stats.overview(), t = Stats.today();
  if (!o.hasData) { $("#view").innerHTML = `<h1>Analytics</h1><p class="sub">Your progress, calculated from your saved ticks.</p><div class="card empty">No data yet.<br>Tick a few tasks on the Today page and your statistics will appear here.<br><br><button class="btn pri" data-a="goToday">Go to Today</button></div>${reportsCard()}`; return; }
  const s0 = Stats.start(), pre = d => !s0 || d < s0;
  const last7 = Stats.range(Stats.add(t, -6), t).map(d => { const x = Stats.day(d); return { label: DAYS[Store.parseISO(d).getDay()], pct: pre(d) ? null : x.pct, tip: `${d}: ${pre(d) ? "before tracking start" : x.total ? x.done + "/" + x.total + " tasks" : "no tasks"}` }; });
  const [m0, m1] = Stats.monthBounds(t.slice(0, 7)), mon = Stats.range(m0, m1).map(d => { const x = Stats.day(d); return { label: String(+d.slice(8)), pct: d > t || pre(d) ? null : x.pct, tip: `${d}: ${d > t ? "upcoming" : pre(d) ? "before tracking start" : x.total ? x.done + "/" + x.total + " tasks" : "no tasks"}` }; });
  const wd = [1, 2, 3, 4, 5, 6, 0].map(g => ({ label: DAYS[g], pct: o.weekdays.avg[g], tip: `${DAYS[g]}: ${o.weekdays.avg[g] == null ? "no data" : pc(o.weekdays.avg[g]) + " average"}` }));
  const s = o.streak;
  $("#view").innerHTML = `<h1>Analytics</h1><p class="sub">Counted from your tracking start date, ${nice(Stats.start())}. <button class="btn sm" data-a="trkChange">Change</button></p>${reportsCard()}
  <div class="stats">${stat(pc(o.week.pct), "This week", 1)}${stat(pc(o.month.pct), "This month", 1)}${stat(pc(o.all.pct), "All time", 1)}${stat(pc(o.avg), "Average daily productivity")}
   ${stat(o.all.done, "Tasks completed")}${stat(o.all.pending, "Tasks pending / missed")}${stat(o.weekdays.best >= 0 ? DAYS[o.weekdays.best] : "–", "Best-performing day")}</div>
  <div class="card"><h2>Streaks</h2><div class="stats" style="margin:0">${stat(s.current + " 🔥", "Current streak (days)")}${stat(s.best, "Longest streak (days)")}${stat(s.perfect, "Perfect days (100%)")}${stat(`${s.weekKept} / ${s.weekDays}`, "Weekly consistency (last 7 days)")}</div>
   <p class="sub" style="margin:12px 0 0;font-size:13px">A day keeps your streak when you complete at least ${Store.get().settings.streakMin}% of its tasks. Days with no tasks are skipped. Today never breaks a streak until it is over. Change the threshold in Settings.</p></div>
  <div class="card"><h2>Last 7 days</h2>${barChart(last7, { label: "Daily completion, last 7 days" })}</div>
  <div class="card"><h2>This month</h2>${barChart(mon, { step: 5, label: "Daily completion this month" })}</div>
  <div class="card"><h2>Consistency by weekday</h2>${barChart(wd, { label: "Average completion by weekday" })}</div>`;
}

let calMonth = todayStr().slice(0, 7), calSel = null;
function dayClass(x, d, t, s) { if (d > t) return ""; if (!s || d < s) return "before"; if (!x.total) return "none"; if (x.pct === 1) return "perfect"; if (x.pct > 0) return "part"; return d < t ? "miss" : "none"; }
function renderCalendar() {
  const [y, m] = calMonth.split("-").map(Number), t = todayStr(), s = Stats.start(), ws = Store.get().settings.weekStart;
  const first = new Date(y, m - 1, 1), lead = (first.getDay() - ws + 7) % 7, dim = new Date(y, m, 0).getDate();
  let cells = "".padEnd(0); for (let i = 0; i < lead; i++) cells += '<div class="cd pad"></div>';
  for (let n = 1; n <= dim; n++) { const d = `${calMonth}-${String(n).padStart(2, "0")}`, x = Stats.day(d), cls = dayClass(x, d, t, s);
    cells += `<button class="cd ${cls} ${d === t ? "today" : ""} ${d === calSel ? "sel" : ""}" data-day="${d}" aria-label="${d}: ${x.total ? pc(x.pct) : "no tasks"}">${n}<small>${x.total && d <= t && (s && d >= s) ? pc(x.pct) : ""}</small></button>`; }
  const order = [0, 1, 2, 3, 4, 5, 6].map(i => (i + ws) % 7);
  let detail = "";
  if (calSel) { const ts = Store.tasksFor(calSel), x = Stats.day(calSel);
    detail = `<div class="card"><h2>${nice(calSel)}</h2>${ts.length ? `<p class="sub" style="margin:0 0 8px">${Stats.start() && calSel >= Stats.start() ? `${x.done} of ${x.total} done (${pc(x.pct)})` : "Not counted in statistics (before your tracking start date)."}</p>${ts.map(k => `<div class="ro"><span>${Store.isDone(calSel, k.id) ? "✅" : "⬜"}</span><div class="g"><div class="nm">${esc(k.name)}</div><div class="meta">${k.time ? "⏰ " + fmtTime(k.time) : ""} ${chip(k.category)}</div></div></div>`).join("")}` : '<div class="empty" style="padding:10px">No tasks scheduled.</div>'}
     <div class="acts"><button class="btn pri" data-a="openDay" data-d="${calSel}">${calSel > t ? "View day" : "Open in Today"}</button></div></div>`; }
  $("#view").innerHTML = `<h1>Calendar</h1><p class="sub">Tap a date to see that day's routine.</p>
  <div class="datebar"><button class="btn sm" data-a="mprev" aria-label="Previous month">‹</button><div class="t" style="text-align:center">${new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</div><button class="btn sm" data-a="mnext" aria-label="Next month">›</button>${calMonth !== t.slice(0, 7) ? '<button class="btn sm" data-a="mnow">This month</button>' : ""}</div>
  <div class="card"><div class="calh">${order.map(g => `<div>${DAYS[g]}</div>`).join("")}</div><div class="calg">${cells}</div>
   <div class="legend"><span><i style="background:var(--ok)"></i>Perfect</span><span><i style="background:var(--warn)"></i>Partial</span><span><i style="background:var(--bad)"></i>Missed</span><span><i style="background:var(--line)"></i>No tasks</span><span><i style="background:var(--line);opacity:.5"></i>Before start (not counted)</span></div></div>${detail}`;
}


let goalMonth = todayStr().slice(0, 7);
const monthName = ym => { const [y, m] = ym.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }); };
function renderGoals() {
  const g = Stats.goal(goalMonth), cur = goalMonth === todayStr().slice(0, 7);
  let body;
  if (!g) body = `<div class="card"><h2>Set a goal for ${monthName(goalMonth)}</h2><p class="sub" style="margin:0 0 12px">Pick the share of this month's scheduled tasks you want to complete.</p>
    <div class="seg" data-k="goalPick">${[60, 70, 80, 90, 100].map(v => `<button data-v="${v}">${v}%</button>`).join("")}</div>
    <label for="g-t">Or enter your own target (10-100)</label><input id="g-t" type="text" inputmode="numeric" maxlength="3" placeholder="e.g. 85"><div class="err" id="g-err"></div>
    <div class="acts"><button class="btn pri" data-a="goalSave">Set goal</button></div></div>`;
  else {
    const msg = { achieved: ["🎉", "Goal achieved!", `You completed ${pc(g.pct)} of this month's tasks, above your ${g.target}% target. Fantastic consistency!`], on: ["💪", "You're on track", `Complete ${g.more} more task${g.more === 1 ? "" : "s"} (about ${(g.more / Math.max(g.daysLeft, 1)).toFixed(1)} per day) to reach ${g.target}%.`],
      out: ["⚠️", "Out of reach this month", `You need ${g.more} more tasks but only ${g.left} are still scheduled. Aim for your best result and set a new goal next month.`], missed: ["📉", "Goal not reached", `You finished at ${pc(g.pct)} against a ${g.target}% target. A fresh month is a fresh start.`], none: ["ℹ️", "No tasks to measure", "There are no scheduled tasks in this period yet."] }[g.status];
    const w = g.needed ? Math.min(100, Math.round(100 * g.done / g.needed)) : 0;
    body = `<div class="card"><div class="hero"><div style="font-size:42px">${msg[0]}</div><div><h2 style="margin:0">${msg[1]}</h2><p class="sub" style="margin:4px 0 0">${msg[2]}</p></div></div>
      <label>Progress toward ${g.target}% (${g.done} of ${g.needed} tasks needed)</label><div class="pbar"><i style="width:${w}%"></i></div></div>
     <div class="stats">${stat(g.target + "%", "Target", 1)}${stat(pc(g.pct), "Completed so far")}${stat(g.more, "Tasks still needed")}${stat(g.left, "Tasks still scheduled")}${stat(cur ? g.daysLeft : 0, "Days remaining")}</div>
     <div class="acts" style="justify-content:flex-start"><button class="btn" data-a="goalEdit">Change target</button><button class="btn bad" data-a="goalClear">Remove goal</button></div>`;
  }
  $("#view").innerHTML = `<h1>Monthly goals</h1><p class="sub">Progress counts every task scheduled in the month, from the day you started tracking.</p>
  <div class="datebar"><button class="btn sm" data-a="gprev" aria-label="Previous month">‹</button><div class="t" style="text-align:center">${monthName(goalMonth)}</div><button class="btn sm" data-a="gnext" aria-label="Next month">›</button>${!cur ? '<button class="btn sm" data-a="gnow">This month</button>' : ""}</div>${body}`;
}
function templatesModal() {
  modal(`<h2>Routine templates</h2><p class="sub" style="margin:0 0 12px">Pick a template, choose the tasks you want, then apply it.</p>${TEMPLATES.map(t => `<button class="task" data-tpl="${t.id}"><span style="font-size:24px">${t.icon}</span><span><span class="nm">${esc(t.name)}</span><span class="meta">${esc(t.desc)}</span></span></button>`).join("")}<div class="acts"><button class="btn" data-x>Close</button></div>`,
    (m, close) => { m.querySelector("[data-x]").onclick = close; m.querySelectorAll("[data-tpl]").forEach(b => b.onclick = () => { close(); templatePreview(b.dataset.tpl); }); });
}
function templatePreview(id) {
  const t = TEMPLATES.find(x => x.id === id);
  modal(`<h2>${t.icon} ${esc(t.name)}</h2>${t.tasks.length ? `<p class="sub" style="margin:0 0 8px">Untick anything you don't want. You can edit every task afterwards.</p>${t.tasks.map((k, i) => `<label class="ro" style="margin:0;font-weight:500"><input type="checkbox" data-i="${i}" checked> <span class="g"><span class="nm">${esc(k.name)}</span><span class="meta">${k.time ? "⏰ " + fmtTime(k.time) : ""} ${chip(k.category || "General")}</span></span></label>`).join("")}
    <label>How should it be applied?</label><div class="seg" data-mode><button class="on" data-m="add">Add to my tasks</button><button data-m="replace">Replace my tasks</button></div>` : '<p class="sub">This starts you with an empty list so you can build your own routine from scratch.</p><div class="seg" data-mode hidden><button class="on" data-m="replace"></button></div>'}
   <div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>${t.tasks.length ? "Apply" : "Start empty"}</button></div>`,
  (m, close) => {
    let mode = t.tasks.length ? "add" : "replace";
    m.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; m.querySelectorAll("[data-m]").forEach(x => x.classList.toggle("on", x === b)); });
    m.querySelector("[data-x]").onclick = close;
    m.querySelector("[data-ok]").onclick = () => {
      const list = t.tasks.filter((_, i) => { const c = m.querySelector(`[data-i="${i}"]`); return c && c.checked; });
      if (t.tasks.length && !list.length) return toast("Select at least one task");
      const run = () => { const n = Store.applyTemplate(list, mode); close(); toast(n ? `${n} task${n === 1 ? "" : "s"} added` : "Nothing new to add"); go("tasks"); };
      mode === "replace" ? (close(), confirmBox("Replace all tasks?", "Your current tasks will stop appearing from today. Your past days and history are kept. Download a backup first if unsure.", "Replace", run)) : run();
    };
  });
}

function renderTasks() {
  const all = Store.allTasks();
  $("#view").innerHTML = `<h1>Tasks</h1><p class="sub">Your recurring activities. Tasks are shown by time on the Today page.</p>
  <div class="datebar"><div class="t">${all.length} task${all.length === 1 ? "" : "s"}</div><button class="btn" data-a="templates">Templates</button> <button class="btn pri" data-a="add">+ Add task</button></div>
  <div class="card">${all.length ? all.map((t, i) => `<div class="row"><div class="g"><div class="nm">${esc(t.name)}</div><div class="meta">${t.time ? "⏰ " + fmtTime(t.time) : "No time"} ${t.remind ? "🔔" : ""} ${chip(t.category)} · ${[1,2,3,4,5,6,0].filter(g => t.days[g]).map(g => DAYS[g]).join(" ")}</div>${t.notes ? `<div class="note">${esc(t.notes)}</div>` : ""}</div>
    <button class="btn sm" data-up="${esc(t.id)}" ${i === 0 ? "disabled" : ""} aria-label="Move up">↑</button><button class="btn sm" data-dn="${esc(t.id)}" ${i === all.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
    <button class="btn sm" data-edit="${esc(t.id)}">Edit</button></div>`).join("") : '<div class="empty">No tasks yet. Add your first one.</div>'}</div>`;
}

function renderSettings() {
  const s = Store.get().settings;
  $("#view").innerHTML = `<h1>Settings</h1><p class="sub">Everything is saved automatically in this browser.</p>
  <div class="card"><h2>Profile</h2><label for="s-name">Display name</label><input id="s-name" type="text" maxlength="30" value="${esc(s.name)}" placeholder="Your name"></div>
  <div class="card"><h2>Appearance</h2><div class="seg" data-k="theme">${["system", "light", "dark"].map(v => `<button data-v="${v}" class="${s.theme === v ? "on" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div>
   <label>Streak counts days with at least</label><div class="seg" data-k="streakMin">${[50, 80, 100].map(v => `<button data-v="${v}" class="${Number(s.streakMin) === v ? "on" : ""}">${v}%</button>`).join("")}</div>
   <label>Week starts on</label><div class="seg" data-k="weekStart">${[[1, "Monday"], [0, "Sunday"], [6, "Saturday"]].map(([v, n]) => `<button data-v="${v}" class="${Number(s.weekStart) === v ? "on" : ""}">${n}</button>`).join("")}</div></div>
  <div class="card"><h2>Reminders</h2><p class="sub" style="margin:0 0 12px;font-size:13px">Get a browser notification for tasks that have a reminder. Notifications only appear while this app is open in a browser tab. Set a reminder when you add or edit a task.</p>
   <p class="sub" style="margin:0 0 10px;font-size:13px">Status: <b>${!Reminders.supported() ? "not supported by this browser" : Reminders.perm() === "denied" ? "blocked in browser settings" : s.notify.enabled && Reminders.perm() === "granted" ? "on" : "off"}</b></p>
   ${s.notify.enabled && Reminders.perm() === "granted" ? '<button class="btn" data-a="remOff">Turn off reminders</button>' : '<button class="btn pri" data-a="remOn">Turn on reminders</button>'} <button class="btn" data-a="remTest">Send test notification</button>
   <label>Notify me</label><div class="seg" data-k="notifyLead">${[[0, "At the time"], [5, "5 min before"], [10, "10 min before"], [15, "15 min before"]].map(([v, n]) => `<button data-v="${v}" class="${s.notify.lead === v ? "on" : ""}">${n}</button>`).join("")}</div></div>
  ${(() => { const tk = s.tracking, st = Stats.start(); return `<div class="card"><h2>Tracking start date</h2><p class="sub" style="margin:0 0 10px;font-size:13px">Statistics, streaks and reports count only from this date. Earlier days are never marked as missed. Changing it never deletes your ticks.</p>
   <p class="sub" style="margin:0 0 10px;font-size:13px">Status: <b>${st ? `${nice(st)}${tk.mode === "auto" ? " (set by your first ticked task)" : ""}` : tk.setupDone ? "Waiting for your first ticked task" : "Not chosen yet. Begins with your first ticked task"}</b></p>
   <button class="btn ${tk.setupDone ? "" : "pri"}" data-a="trkChange">${tk.setupDone ? "Change start date" : "Choose start date"}</button></div>`; })()}
  <div class="card"><h2>Categories</h2><p class="sub" style="margin:0 0 8px;font-size:13px">Group your tasks. Standard categories are always available; you can add, rename and delete your own.</p>
   ${Store.categories().map(c => { const n = Store.categoryCount(c), own = !Store.isDefaultCat(c); return `<div class="row"><div class="g">${chip(c)} <span class="meta" style="display:inline">${n} task${n === 1 ? "" : "s"}${own ? "" : " · standard"}</span></div>${own ? `<button class="btn sm" data-a="catRen" data-cat="${esc(c)}">Rename</button><button class="btn sm bad" data-a="catDel" data-cat="${esc(c)}">Delete</button>` : ""}</div>`; }).join("")}
   <label for="s-cat">Add a category</label><div style="display:flex;gap:8px"><input id="s-cat" type="text" maxlength="30" placeholder="e.g. Reading"><button class="btn pri" data-a="catAdd">Add</button></div><div class="err" id="s-caterr"></div></div>
  <div class="card"><h2>Backup &amp; restore</h2><p class="sub" style="margin-bottom:12px">Download your data as a JSON file, or restore a previous backup.</p>
   <button class="btn" data-a="export">⬇ Download backup</button> <button class="btn" data-a="import">⬆ Restore from file</button><input type="file" id="s-file" accept="application/json,.json" hidden></div>
  <div class="card"><h2>Danger zone</h2><button class="btn bad" data-a="wipe">Reset all data</button> <a class="btn" href="classic.html" style="text-decoration:none;display:inline-block">Open classic version</a></div>
  ${Store.error() ? `<div class="card err">${esc(Store.error())}</div>` : ""}`;
}

function renderInner() {
  document.querySelectorAll(".nav").forEach(b => b.classList.toggle("on", b.dataset.v === view));
  ({ today: renderToday, analytics: renderAnalytics, calendar: renderCalendar, goals: renderGoals, tasks: renderTasks, settings: renderSettings })[view]();
}
function render() {
  try { renderInner(); }
  catch (e) { console.error(e); $("#view").innerHTML = `<div class="card"><h2>Something went wrong</h2><p class="sub">${esc(e.message)}</p><p class="sub">Your data is still saved. You can download a backup, or reset if the problem continues.</p><button class="btn" data-a="export">Download backup</button> <button class="btn bad" data-a="wipe">Reset all data</button></div>`; }
}
function go(v) { view = v; if (v === "today") viewDate = todayStr(); location.hash = v; render(); window.scrollTo(0, 0); $("#view").classList.add("anim"); setTimeout(() => $("#view").classList.remove("anim"), 500); }

document.addEventListener("click", e => {
  const nav = e.target.closest(".nav"); if (nav) return go(nav.dataset.v);
  const b = e.target.closest("button,a"); if (!b || !$("#view").contains(b)) return;
  const d = b.dataset;
  if (d.id) { if (viewDate <= todayStr()) Store.toggle(viewDate, d.id); return; }
  if (d.up) return Store.move(d.up, -1); if (d.dn) return Store.move(d.dn, 1); if (d.edit) return taskForm(d.edit);
  if (b.parentElement.dataset.k === "notifyLead") { Reminders.setLead(d.v); return; }
  if (b.parentElement.dataset.k && b.parentElement.dataset.k !== "goalPick") { Store.setSettings({ [b.parentElement.dataset.k]: b.parentElement.dataset.k === "theme" ? d.v : Number(d.v) }); applyTheme(); return; }
  if (b.parentElement.dataset.k === "goalPick") { $("#g-t").value = d.v; return; }
  if (d.day) { calSel = d.day; return render(); }
  switch (d.a) {
    case "goToday": return go("today");
    case "rep": return reportModal(d.r);
    case "remOn": return Reminders.enable().then(r => { toast(r.ok ? "Reminders turned on" : r.msg); render(); });
    case "remOff": Reminders.disable(); return toast("Reminders turned off");
    case "remTest": return Reminders.perm() === "granted" ? Reminders.test().then(ok => toast(ok ? "Test notification sent" : "Could not show the notification")) : toast("Turn on reminders first");
    case "undo": return toast(Store.undo() ? "Last action undone" : "Nothing to undo");
    case "catAdd": { try { Store.addCategory($("#s-cat").value); toast("Category added"); } catch (e) { $("#s-caterr").textContent = e.message; } return; }
    case "catRen": { const old = d.cat; return modal(`<h2>Rename category</h2><label for="c-name">New name</label><input id="c-name" type="text" maxlength="30" value="${esc(old)}"><div class="err" id="c-err"></div><div class="acts"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>`, (m, close) => { m.querySelector("[data-x]").onclick = close; m.querySelector("[data-ok]").onclick = () => { try { Store.renameCategory(old, m.querySelector("#c-name").value); close(); toast("Category renamed"); } catch (e) { m.querySelector("#c-err").textContent = e.message; } }; m.querySelector("#c-name").select(); }); }
    case "catDel": { const n = Store.categoryCount(d.cat), cat = d.cat; return confirmBox("Delete category?", n ? `"${cat}" will be removed and its ${n} task${n === 1 ? "" : "s"} moved to General. Task history is not affected.` : `"${cat}" will be removed.`, "Delete", () => { Store.deleteCategory(cat); toast("Category deleted"); }); }
    case "trkChange": return trackingModal(Store.get().settings.tracking.setupDone);
    case "templates": return templatesModal();
    case "gprev": case "gnext": { const [y, m] = goalMonth.split("-").map(Number); goalMonth = Store.iso(new Date(y, m - 1 + (d.a === "gnext" ? 1 : -1), 1)).slice(0, 7); return render(); }
    case "gnow": goalMonth = todayStr().slice(0, 7); return render();
    case "goalSave": { try { Store.setGoal(goalMonth, $("#g-t").value.trim()); toast("Goal saved"); } catch (e) { $("#g-err").textContent = e.message; } return; }
    case "goalEdit": return confirmBox("Change target?", "This clears the current target so you can pick a new one.", "Change", () => Store.clearGoal(goalMonth));
    case "goalClear": return confirmBox("Remove goal?", `The goal for ${monthName(goalMonth)} will be deleted.`, "Remove", () => { Store.clearGoal(goalMonth); toast("Goal removed"); });
    case "mprev": case "mnext": { const [y, m] = calMonth.split("-").map(Number), n = new Date(y, m - 1 + (d.a === "mnext" ? 1 : -1), 1); calMonth = Store.iso(n).slice(0, 7); calSel = null; return render(); }
    case "mnow": calMonth = todayStr().slice(0, 7); calSel = null; return render();
    case "openDay": viewDate = d.d; view = "today"; location.hash = "today"; return render();
    case "prev": viewDate = addDays(viewDate, -1); return render();
    case "next": viewDate = addDays(viewDate, 1); return render();
    case "now": viewDate = todayStr(); return render();
    case "goTasks": return go("tasks");
    case "add": return taskForm();
    case "reset": return confirmBox("Reset this day?", "All ticks for this day will be cleared.", "Reset", () => { Store.resetDay(viewDate); toast("Day reset"); });
    case "export": { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([Store.exportJSON()], { type: "application/json" })); a.download = `daily-routine-backup-${todayStr()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); return toast("Backup downloaded"); }
    case "import": return $("#s-file").click();
    case "wipe": return confirmBox("Reset all data?", "This deletes every task and all progress. Download a backup first if unsure.", "Delete everything", () => { Store.resetAll(); toast("All data reset"); });
  }
});
document.addEventListener("change", e => {
  if (e.target.id !== "s-file" || !e.target.files[0]) return;
  const r = new FileReader();
  r.onload = () => confirmBox("Restore backup?", "This replaces your current data with the file's data.", "Restore", () => { try { Store.importJSON(r.result); toast("Backup restored"); } catch (err) { toast(err.message); } });
  r.onerror = () => toast("Could not read that file."); r.readAsText(e.target.files[0]); e.target.value = "";
});
document.addEventListener("input", e => { if (e.target.id === "s-name") Store.setSettings({ name: e.target.value.trim().slice(0, 30) }); });

Store.onChange(() => { applyTheme(); if (view !== "settings" || !document.activeElement || document.activeElement.id !== "s-name") render(); if (Store.error()) toast(Store.error()); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
view = ["today", "analytics", "calendar", "goals", "tasks", "settings"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
applyTheme(); render(); Reminders.start();
if (!Store.get().settings.tracking.setupDone) setTimeout(() => trackingModal(false), 400);

/* UI layer: views (Today, Tasks, Settings), modals, theme. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], CATS = ["General", "Health", "Fitness", "Study", "Work", "Personal", "Mindfulness"];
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
  $("#view").innerHTML = `<h1>${hello}</h1><p class="sub">${nice(d)}</p>
  <div class="datebar"><button class="btn sm" data-a="prev" aria-label="Previous day">‹</button><div class="t">${d === t0 ? "Today" : nice(d)}</div>
   <button class="btn sm" data-a="next" aria-label="Next day">›</button>${d !== t0 ? '<button class="btn sm" data-a="now">Today</button>' : ""}</div>
  <div class="card hero">${ring(p)}<div><h2 style="margin:0">${future ? "Locked until this day" : p === 100 && tasks.length ? "Perfect day! 🎉" : `${done} of ${tasks.length} done`}</h2>
   <p class="sub" style="margin:4px 0 12px">${tasks.length - done > 0 && !future ? `${tasks.length - done} pending` : "&nbsp;"}</p>
   ${future ? "" : '<button class="btn sm bad" data-a="reset">Reset this day</button>'}</div></div>
  ${tasks.length ? tasks.map(t => { const dn = Store.isDone(d, t.id);
    return `<button class="task${dn ? " done" : ""}${future ? " lock" : ""}" data-id="${esc(t.id)}" ${future ? "disabled" : ""}><span class="box">${dn ? "✓" : future ? "🔒" : ""}</span><span><span class="nm">${esc(t.name)}</span>
     <span class="meta">${t.time ? "⏰ " + fmtTime(t.time) : ""} ${chip(t.category)}</span>${t.notes ? `<div class="note">${esc(t.notes)}</div>` : ""}</span></button>`; }).join("")
   : '<div class="card empty">No tasks scheduled for this day.<br><br><button class="btn pri" data-a="goTasks">Add tasks</button></div>'}`;
}

function taskForm(id) {
  const t = id ? Store.allTasks().find(x => x.id === id) : { name: "", time: "", category: "General", days: [1,1,1,1,1,1,1], notes: "" }, days = t.days.slice();
  modal(`<h2>${id ? "Edit task" : "New task"}</h2>
   <label for="f-name">Name</label><input id="f-name" type="text" maxlength="80" value="${esc(t.name)}" placeholder="e.g. Morning run">
   <label for="f-time">Time (optional)</label><input id="f-time" type="time" value="${esc(t.time)}">
   <label for="f-cat">Category</label><input id="f-cat" type="text" list="cats" maxlength="30" value="${esc(t.category)}"><datalist id="cats">${CATS.map(c => `<option value="${c}">`).join("")}</datalist>
   <label>Repeat on</label><div class="days">${[1,2,3,4,5,6,0].map(g => `<button type="button" data-g="${g}" class="${days[g] ? "on" : ""}">${DAYS[g]}</button>`).join("")}</div>
   <label for="f-notes">Notes (optional)</label><textarea id="f-notes" rows="2" maxlength="300">${esc(t.notes)}</textarea>
   <div class="err" id="f-err"></div>
   <div class="acts">${id ? '<button class="btn bad" data-del style="margin-right:auto">Delete</button>' : ""}<button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>`,
  (m, close) => {
    m.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { const g = +b.dataset.g; days[g] = days[g] ? 0 : 1; b.classList.toggle("on", !!days[g]); });
    m.querySelector("[data-x]").onclick = close;
    m.querySelector("[data-ok]").onclick = () => { try { Store.saveTask({ id, name: m.querySelector("#f-name").value, time: m.querySelector("#f-time").value, category: m.querySelector("#f-cat").value, days, notes: m.querySelector("#f-notes").value }); close(); toast("Saved"); } catch (e) { m.querySelector("#f-err").textContent = e.message; } };
    const del = m.querySelector("[data-del]"); if (del) del.onclick = () => { close(); confirmBox("Delete task?", `"${t.name}" and its history will be removed.`, "Delete", () => { Store.deleteTask(id); toast("Deleted"); }); };
    m.querySelector("#f-name").focus();
  });
}

function renderTasks() {
  const all = Store.allTasks();
  $("#view").innerHTML = `<h1>Tasks</h1><p class="sub">Your recurring activities. Tasks are shown by time on the Today page.</p>
  <div class="datebar"><div class="t">${all.length} task${all.length === 1 ? "" : "s"}</div><button class="btn pri" data-a="add">+ Add task</button></div>
  <div class="card">${all.length ? all.map((t, i) => `<div class="row"><div class="g"><div class="nm">${esc(t.name)}</div><div class="meta">${t.time ? "⏰ " + fmtTime(t.time) : "No time"} ${chip(t.category)} · ${[1,2,3,4,5,6,0].filter(g => t.days[g]).map(g => DAYS[g]).join(" ")}</div>${t.notes ? `<div class="note">${esc(t.notes)}</div>` : ""}</div>
    <button class="btn sm" data-up="${esc(t.id)}" ${i === 0 ? "disabled" : ""} aria-label="Move up">↑</button><button class="btn sm" data-dn="${esc(t.id)}" ${i === all.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
    <button class="btn sm" data-edit="${esc(t.id)}">Edit</button></div>`).join("") : '<div class="empty">No tasks yet. Add your first one.</div>'}</div>`;
}

function renderSettings() {
  const s = Store.get().settings;
  $("#view").innerHTML = `<h1>Settings</h1><p class="sub">Everything is saved automatically in this browser.</p>
  <div class="card"><h2>Profile</h2><label for="s-name">Display name</label><input id="s-name" type="text" maxlength="30" value="${esc(s.name)}" placeholder="Your name"></div>
  <div class="card"><h2>Appearance</h2><div class="seg" data-k="theme">${["system", "light", "dark"].map(v => `<button data-v="${v}" class="${s.theme === v ? "on" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div>
   <label>Week starts on</label><div class="seg" data-k="weekStart">${[[1, "Monday"], [0, "Sunday"], [6, "Saturday"]].map(([v, n]) => `<button data-v="${v}" class="${Number(s.weekStart) === v ? "on" : ""}">${n}</button>`).join("")}</div></div>
  <div class="card"><h2>Backup &amp; restore</h2><p class="sub" style="margin-bottom:12px">Download your data as a JSON file, or restore a previous backup.</p>
   <button class="btn" data-a="export">⬇ Download backup</button> <button class="btn" data-a="import">⬆ Restore from file</button><input type="file" id="s-file" accept="application/json,.json" hidden></div>
  <div class="card"><h2>Danger zone</h2><button class="btn bad" data-a="wipe">Reset all data</button> <a class="btn" href="classic.html" style="text-decoration:none;display:inline-block">Open classic version</a></div>
  ${Store.error() ? `<div class="card err">${esc(Store.error())}</div>` : ""}`;
}

function render() {
  document.querySelectorAll(".nav").forEach(b => b.classList.toggle("on", b.dataset.v === view));
  ({ today: renderToday, tasks: renderTasks, settings: renderSettings })[view]();
}
function go(v) { view = v; if (v === "today") viewDate = todayStr(); location.hash = v; render(); window.scrollTo(0, 0); $("#view").classList.add("anim"); setTimeout(() => $("#view").classList.remove("anim"), 500); }

document.addEventListener("click", e => {
  const nav = e.target.closest(".nav"); if (nav) return go(nav.dataset.v);
  const b = e.target.closest("button,a"); if (!b || !$("#view").contains(b)) return;
  const d = b.dataset;
  if (d.id) { if (viewDate <= todayStr()) Store.toggle(viewDate, d.id); return; }
  if (d.up) return Store.move(d.up, -1); if (d.dn) return Store.move(d.dn, 1); if (d.edit) return taskForm(d.edit);
  if (b.parentElement.dataset.k) { Store.setSettings({ [b.parentElement.dataset.k]: b.parentElement.dataset.k === "weekStart" ? Number(d.v) : d.v }); applyTheme(); return; }
  switch (d.a) {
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
view = ["today", "tasks", "settings"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
applyTheme(); render();

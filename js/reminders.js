/* Browser reminders. Nothing is ever shown without the user's permission.
   Limitation: a web page can only notify while it is open in a browser tab (background tabs are fine). */
const Reminders = (() => {
  const FK = "daily-routine-fired", GRACE = 60;
  const supported = () => typeof Notification !== "undefined";
  const perm = () => (supported() ? Notification.permission : "unsupported");
  const cfg = () => Store.get().settings.notify;
  const fired = () => { try { return JSON.parse(localStorage.getItem(FK) || "{}"); } catch { return {}; } };
  const mark = (date, id) => { const o = fired(); Object.keys(o).forEach(k => { if (k !== date) delete o[k]; }); (o[date] = o[date] || []).push(id); try { localStorage.setItem(FK, JSON.stringify(o)); } catch {} };
  const label = t => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

  function due(now = new Date()) {
    if (!cfg().enabled || perm() !== "granted") return [];
    const date = Store.iso(now), f = fired()[date] || [], mins = now.getHours() * 60 + now.getMinutes();
    return Store.tasksFor(date).filter(t => t.remind && t.time && !Store.isDone(date, t.id) && !f.includes(t.id)).filter(t => { const [h, m] = t.time.split(":").map(Number), at = h * 60 + m - cfg().lead; return mins >= at && mins < at + GRACE; });
  }
  async function show(title, body, tag) {
    if (perm() !== "granted") return false;
    try { new Notification(title, { body, tag }); return true; }
    catch { try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(title, { body, tag }); return true; } catch { return false; } }
  }
  function check(now) { const date = Store.iso(now || new Date()); due(now).forEach(t => { mark(date, t.id); show(`Time for: ${t.name}`, `Scheduled for ${label(t.time)}${t.notes ? " - " + t.notes : ""}`, `${date}-${t.id}`); }); }
  async function enable() {
    if (!supported()) return { ok: false, msg: "This browser does not support notifications." };
    let p = Notification.permission; if (p === "default") p = await Notification.requestPermission();
    if (p !== "granted") return { ok: false, msg: p === "denied" ? "Notifications are blocked for this site. Allow them in your browser's site settings, then try again." : "Permission was not granted." };
    Store.setSettings({ notify: Object.assign({}, cfg(), { enabled: true }) }); return { ok: true };
  }
  const disable = () => Store.setSettings({ notify: Object.assign({}, cfg(), { enabled: false }) });
  const setLead = m => Store.setSettings({ notify: Object.assign({}, cfg(), { lead: Number(m) }) });
  const test = () => show("Daily Routine Tracker", "Reminders are working.", "test");
  function start() {
    if ("serviceWorker" in navigator && /^https:|^http:\/\/localhost/.test(location.origin)) navigator.serviceWorker.register("sw.js").catch(() => {});
    setInterval(() => check(), 30000); check();
  }
  return { supported, perm, due, check, enable, disable, setLead, test, start, cfg };
})();

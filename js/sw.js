/* Tiny service worker: lets reminders work on phones, where "new Notification" is not allowed. No caching. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : self.clients.openWindow("./"))));
});

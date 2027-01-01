// Kefi service worker: notifications only. No caching until Phase 12.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // A push must always show something, or iOS can revoke the permission.
  }
  const notification = data.notification ?? {};
  event.waitUntil(
    self.registration.showNotification(notification.title || "Kefi", {
      body: notification.body || "Open Kefi to see your reminder.",
      icon: "/icons/icon-192.png",
      data: { url: notification.navigate },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let target = new URL("/", self.location.origin);
  try {
    const url = new URL(event.notification.data?.url ?? "/", self.location.origin);
    if (url.origin === self.location.origin) target = url;
  } catch {
    // keep the home page
  }
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((client) => "focus" in client);
      if (open) return open.focus();
      return self.clients.openWindow(target.href);
    }),
  );
});

// FurinkazApp · service worker: riceve le notifiche push e apre la pagina giusta al tocco.
// Non mette in cache le pagine: l'app resta sempre aggiornata.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titolo: "FurinkazApp", testo: e.data ? e.data.text() : "" }; }
  e.waitUntil(
    self.registration.showNotification(d.titolo || "FurinkazApp", {
      body: d.testo || "",
      icon: "/icona-192.png",
      badge: "/badge-96.png",
      tag: d.id || undefined,
      data: { url: typeof d.url === "string" && d.url.startsWith("/") ? d.url : "/notifiche" },
      lang: "it",
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "/notifiche", self.location.origin).href;
  e.waitUntil(
    (async () => {
      const finestre = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const f of finestre) {
        if (new URL(f.url).origin === self.location.origin && "focus" in f) {
          await f.focus();
          if ("navigate" in f) return f.navigate(url);
          return;
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});

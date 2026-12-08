/* Service worker SOLO para notificaciones push. No guarda archivos en cache ni intercepta peticiones (no hay "fetch"),
   asi que no cambia en nada como carga la pagina. Se registra unicamente cuando el visitante acepta recibir avisos. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let datos = {};
  try { datos = event.data ? event.data.json() : {}; } catch (_e) { datos = { title: "Mushuc Ticket", body: event.data ? event.data.text() : "" }; }
  const titulo = datos.title || "Mushuc Ticket";
  event.waitUntil(self.registration.showNotification(titulo, {
    body: datos.body || "",
    icon: "/mushuc-icono-192.png",
    badge: "/mushuc-icono-192.png",
    tag: datos.tag || undefined,
    data: { url: datos.url || "/" },
  }));
});

// Al tocar el aviso: si la pagina ya esta abierta se usa esa pestaña; si no, se abre una nueva
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let destino;
  try { destino = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href; } catch (_e) { destino = self.location.origin + "/"; }
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
    for (const v of ventanas) {
      if (v.url.startsWith(self.location.origin) && "focus" in v) { v.focus(); if ("navigate" in v) return v.navigate(destino); return undefined; }
    }
    return self.clients.openWindow(destino);
  }));
});

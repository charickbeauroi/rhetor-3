/* Rhetor · notifications du rappel quotidien (chargé par le service worker). */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Rhetor';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || 'Tes cartes du jour t’attendent.',
      icon: '/pwa-192.png',
      badge: '/pwa-192.png',
      tag: 'rhetor3-rappel',
      renotify: false,
      data: { url: data.url || '/' },
      lang: 'fr',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.navigate(url).catch(() => undefined);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});

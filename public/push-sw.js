/* Rhetor · notifications du rappel quotidien (chargé par le service worker). */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  // Sans contenu (rappel quotidien) : un message qui change chaque jour.
  const MESSAGES = [
    'L’exercice quotidien est souverain : 5 minutes de révision aujourd’hui ?',
    'Ton examen du jour t’attend : le même pour tout le monde, à toi de briller.',
    'Lire ne suffit pas : retourne quelques cartes, ta mémoire fera le reste.',
    'Un mot de plus chaque jour, c’est 365 mots dans un an. On y va ?',
    'Le classement du jour se joue maintenant. Prêt pour le concours ?',
    'Sans exercice, pas de progrès. Une petite série de cartes ?',
    'Les grands orateurs s’entraînent chaque jour. À ton tour !',
  ];
  const day = Math.floor(Date.now() / 86400000);
  if (!data.body) data.body = MESSAGES[day % MESSAGES.length];
  const title = data.title || 'Rhetor III';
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

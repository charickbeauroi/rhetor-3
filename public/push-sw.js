/* Rhetor · notifications du rappel quotidien (chargé par le service worker). */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  // Sans contenu : le serveur dit s'il y a une annonce de l'équipe à montrer ;
  // sinon, c'est le rappel quotidien, avec un message qui change chaque jour.
  const MESSAGES = [
    'L’exercice quotidien est souverain : 5 minutes de révision aujourd’hui ?',
    'Le concours général t’attend : le même examen pour tout le monde, à toi de briller.',
    'Lire ne suffit pas : retourne quelques cartes, ta mémoire fera le reste.',
    'Un mot de plus chaque jour, c’est 365 mots dans un an. On y va ?',
    'Le classement du jour se joue maintenant. Prêt pour le concours ?',
    'Sans exercice, pas de progrès. Une petite série de cartes ?',
    'Les grands orateurs s’entraînent chaque jour. À ton tour !',
  ];
  const API = 'https://rhetor-admin.pages.dev/api/contest';
  const announcement = async () => {
    if (data.body) return data;
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (!sub) return {};
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(`${API}/push/next?endpoint=${encodeURIComponent(sub.endpoint)}`, {
        signal: ctrl.signal,
        cache: 'no-store',
      });
      clearTimeout(t);
      return r.ok ? await r.json() : {};
    } catch {
      return {};
    }
  };
  const day = Math.floor(Date.now() / 86400000);
  event.waitUntil(
    announcement().then((ann) => {
      const news = !!(ann && ann.body);
      return self.registration.showNotification((news && ann.title) || data.title || 'Rhetor III', {
        body: news ? ann.body : MESSAGES[day % MESSAGES.length],
        icon: '/pwa-192.png',
        badge: '/pwa-192.png',
        tag: news ? 'rhetor3-annonce' : 'rhetor3-rappel',
        renotify: news,
        data: { url: (news && ann.url) || data.url || '/' },
        lang: 'fr',
      });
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

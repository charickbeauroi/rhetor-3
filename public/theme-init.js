// Applique le thème avant le premier affichage (évite un flash clair en mode sombre).
// Fichier séparé (et non script en ligne) pour respecter la politique de sécurité (CSP).
try {
  var s = JSON.parse(localStorage.getItem('rhetor3-theme') || '{}');
  var dark =
    s.mode === 'sombre' ||
    (s.mode !== 'clair' && matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.classList.add('dark');
  if (s.palette) document.documentElement.dataset.palette = s.palette;
} catch (e) {}

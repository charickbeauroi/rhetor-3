/** Vrai à la première ouverture de l’app dans cet onglet : le logo de l’en-tête se trace alors à l’encre. */
export const INTRO = (() => {
  try {
    const seen = sessionStorage.getItem('rhetor-intro');
    sessionStorage.setItem('rhetor-intro', '1');
    return !seen;
  } catch {
    return false;
  }
})();

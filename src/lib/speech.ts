/** Prononciation (synthèse vocale du système, hors ligne quand la voix est installée). */
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

function frenchVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === 'fr-FR' && v.localService) ??
    voices.find((v) => v.lang === 'fr-FR') ??
    voices.find((v) => v.lang.startsWith('fr'))
  );
}

export function speak(text: string) {
  if (!canSpeak || !text.trim()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'fr-FR';
  u.rate = 0.92;
  const v = frenchVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

let enabled = true;
let sounds = false;
export function configureFeedback(opts: { haptics: boolean; sounds: boolean }) {
  enabled = opts.haptics;
  sounds = opts.sounds;
}

export function haptic(pattern: number | number[] = 8) {
  if (!enabled) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* non pris en charge */
  }
}

let ctx: AudioContext | null = null;
/** Son très doux (sinus court), désactivable. */
export function tone(kind: 'ok' | 'ko' | 'tap') {
  if (!sounds) return;
  try {
    ctx ??= new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = kind === 'ok' ? 880 : kind === 'ko' ? 220 : 520;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.2);
  } catch {
    /* audio indisponible */
  }
}

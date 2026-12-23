import { useCallback, useEffect, useRef, useState } from 'react';

export type RecState = 'idle' | 'asking' | 'recording' | 'done' | 'denied' | 'unsupported';

/** Format d'enregistrement pris en charge par le navigateur (webm sur Android/PC, mp4 sur iPhone). */
function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) =>
    MediaRecorder.isTypeSupported(m),
  );
}

/**
 * Enregistrement au micro, plafonné à `maxSeconds` : arrêt par l'utilisateur ou automatique.
 * `elapsed` (secondes, décimal) sert au compte à rebours.
 */
export function useRecorder(maxSeconds: number) {
  const [state, setState] = useState<RecState>(() =>
    typeof navigator !== 'undefined' &&
    'mediaDevices' in navigator &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    pickMime() !== undefined
      ? 'idle'
      : 'unsupported',
  );
  const [elapsed, setElapsed] = useState(0);
  const [audio, setAudio] = useState<Blob | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const started = useRef(0);
  const raf = useRef(0);
  const chunks = useRef<Blob[]>([]);

  const cleanup = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const stop = useCallback(() => {
    if (rec.current?.state === 'recording') rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    setAudio(null);
    setElapsed(0);
    setState('asking');
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      stream.current = s;
      const mime = pickMime();
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      r.onstop = () => {
        const secs = Math.min(maxSeconds, (performance.now() - started.current) / 1000);
        setElapsed(secs);
        setAudio(new Blob(chunks.current, { type: r.mimeType || mime || 'audio/webm' }));
        setState('done');
        cleanup();
      };
      rec.current = r;
      r.start(1000);
      started.current = performance.now();
      setState('recording');
      const tick = () => {
        const secs = (performance.now() - started.current) / 1000;
        setElapsed(Math.min(maxSeconds, secs));
        if (secs >= maxSeconds) {
          stop();
          return;
        }
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } catch {
      cleanup();
      setState('denied');
    }
  }, [maxSeconds, stop, cleanup]);

  const reset = useCallback(() => {
    stop();
    cleanup();
    setAudio(null);
    setElapsed(0);
    setState((s) => (s === 'unsupported' ? s : 'idle'));
  }, [stop, cleanup]);

  useEffect(
    () => () => {
      if (rec.current?.state === 'recording') {
        rec.current.onstop = null;
        rec.current.stop();
      }
      cleanup();
    },
    [cleanup],
  );

  return { state, elapsed, audio, start, stop, reset };
}

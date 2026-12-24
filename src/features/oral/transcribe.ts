/**
 * Transcription d'un enregistrement (exercices oraux), avec les clés IA de l'utilisateur.
 * - Gemini : écoute l'audio directement (garde les hésitations).
 * - Groq / OpenAI (compatible OpenAI) : Whisper, via /audio/transcriptions.
 * Les autres IA ne savent pas écouter : elles sont sautées. On essaie dans l'ordre de priorité.
 */
import { db } from '@/db/db';
import type { Provider } from '@/db/types';
import { pausePatch, usableProviders } from '@/ai/router';
import { AIError } from '@/ai/types';
import { useSession } from '@/app/sessionStore';
import { decryptString } from '@/lib/crypto';
import { toAIError } from '@/ai/http';
import {
  geminiEndpoint,
  isServerProvider,
  patchServerProvider,
  serverGeminiProvider,
  serverKey,
} from '@/ai/serverAI';

export class NoAudioProvider extends Error {
  constructor() {
    super(
      'Aucune de tes clés IA ne sait écouter un audio. Ajoute une clé Google Gemini ou Groq (gratuites) dans Paramètres.',
    );
    this.name = 'NoAudioProvider';
  }
}

async function keyOf(p: Provider): Promise<string> {
  if (!p.apiKey.startsWith('enc:')) return p.apiKey;
  const key = useSession.getState().cryptoKey;
  if (!key) throw new Error('Clés verrouillées : déverrouille-les avec ton code.');
  return decryptString(key, p.apiKey);
}

/** Modèle Whisper selon le service compatible OpenAI (null : ce service ne transcrit pas). */
function whisperModel(baseUrl = ''): string | null {
  if (/groq\.com/i.test(baseUrl)) return 'whisper-large-v3-turbo';
  if (/api\.openai\.com/i.test(baseUrl)) return 'whisper-1';
  return null;
}

export const canTranscribe = (p: Provider) =>
  p.type === 'gemini' || (p.type === 'openai-compatible' && !!whisperModel(p.baseUrl));

/** Convertit l'enregistrement en WAV mono 16 kHz (format accepté partout, ~2 Mo par minute). */
export async function toWav(blob: Blob): Promise<Blob> {
  const buf = await blob.arrayBuffer();
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const decoded = await ctx.decodeAudioData(buf.slice(0));
  void ctx.close();
  const rate = 16000;
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o: number, s: string) =>
    [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  out.setUint32(4, 36 + pcm.length * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  w(36, 'data');
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const v = Math.max(-1, Math.min(1, pcm[i]));
    out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([out], { type: 'audio/wav' });
}

async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const ASK = `Transcris cet enregistrement en français, MOT POUR MOT, exactement comme il a été dit.
Garde les hésitations et les tics de langage (« euh », « hum », « du coup », « genre », « en fait », « voilà »), les répétitions et les phrases inachevées. Ne corrige rien, ne résume rien.
Marque une longue pause par « (pause) ».
Réponds uniquement par un objet JSON : {"transcript": "…"}. Si l'audio est vide ou inaudible : {"transcript": ""}.`;

async function viaGemini(p: Provider, key: string, wav: Blob, signal: AbortSignal) {
  const model = p.model || 'gemini-3.5-flash-lite';
  const ep = geminiEndpoint(p, key, model);
  const res = await fetch(ep.url, {
    method: 'POST',
    headers: ep.headers,
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { inline_data: { mime_type: 'audio/wav', data: await base64(wav) } },
            { text: ASK },
          ],
        },
      ],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 8192 },
    }),
    signal,
    cache: 'no-store',
  });
  if (!res.ok) throw await toAIError(res);
  const d = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  const text =
    d.candidates?.[0]?.content?.parts
      ?.filter((x) => !x.thought)
      .map((x) => x.text ?? '')
      .join('') ?? '';
  try {
    return String((JSON.parse(text) as { transcript?: string }).transcript ?? '');
  } catch {
    return text.trim();
  }
}

async function viaWhisper(p: Provider, key: string, wav: Blob, signal: AbortSignal) {
  const form = new FormData();
  form.append('file', wav, 'exercice.wav');
  form.append('model', whisperModel(p.baseUrl)!);
  form.append('language', 'fr');
  form.append('response_format', 'json');
  // Amorce : Whisper garde ainsi les hésitations au lieu de les effacer.
  form.append('prompt', 'Euh… du coup, genre, en fait, voilà. Hum, je, je pense que…');
  const base = (p.baseUrl ?? '').replace(/\/+$/, '');
  const res = await fetch(`${base}/audio/transcriptions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}` },
    body: form,
    signal,
    cache: 'no-store',
  });
  if (!res.ok) throw await toAIError(res);
  return String(((await res.json()) as { text?: string }).text ?? '').trim();
}

/** Transcrit l'audio avec la première IA capable qui répond. */
export async function transcribe(audio: Blob): Promise<string> {
  const own = usableProviders(await db.providers.toArray(), Date.now()).filter(canTranscribe);
  const server = serverGeminiProvider();
  const list = server && usableProviders([server], Date.now()).length ? [...own, server] : own;
  if (!list.length) throw new NoAudioProvider();
  const wav = await toWav(audio);
  const errors: string[] = [];
  for (const p of list) {
    try {
      const key = isServerProvider(p) ? await serverKey() : await keyOf(p);
      const signal = AbortSignal.timeout(90_000);
      const text =
        p.type === 'gemini'
          ? await viaGemini(p, key, wav, signal)
          : await viaWhisper(p, key, wav, signal);
      return text;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`${p.label} : ${msg}`);
      // Clé épuisée, invalide ou en panne : pause, puis la clé suivante prend le relais.
      const kind = e instanceof AIError ? e.kind : 'timeout';
      if (['quota', 'auth', 'server', 'timeout', 'network'].includes(kind)) {
        const patch = pausePatch(kind, Date.now(), 6, msg);
        if (isServerProvider(p)) patchServerProvider(p.id, patch);
        else await db.providers.update(p.id, patch);
      }
    }
  }
  throw new Error(`Transcription impossible pour le moment (${errors.join(' ; ')})`);
}

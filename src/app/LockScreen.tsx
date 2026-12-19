import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { useSettings } from './hooks';
import { useSession } from './sessionStore';
import { CHECK_PLAINTEXT, decryptString, deriveKey } from '@/lib/crypto';

/** Demande le code au lancement quand le chiffrement des clés est activé. */
export function LockScreen() {
  const settings = useSettings();
  const locked = useSession((s) => s.locked);
  const cryptoKey = useSession((s) => s.cryptoKey);
  const [dismissed, setDismissed] = useState(false);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!settings.encryption || cryptoKey || dismissed || !locked) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const key = await deriveKey(code, settings.encryption!.salt);
      const check = await decryptString(key, settings.encryption!.check);
      if (check !== CHECK_PLAINTEXT) throw new Error();
      useSession.getState().unlock(key);
    } catch {
      setErr('Code incorrect.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-bg/80 p-6 backdrop-blur-xl">
      <motion.form
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        onSubmit={submit}
        className="card-surface w-full max-w-sm p-7 text-center"
      >
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Lock size={24} />
        </div>
        <h1 className="text-[20px] font-semibold">Déverrouiller les clés IA</h1>
        <p className="mt-1 text-[14px] text-muted">Tes clés API sont chiffrées sur cet appareil.</p>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          className="input mt-5 text-center text-[18px] tracking-[0.3em]"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-label="Code"
        />
        {err && (
          <p className="mt-2 text-[13px] text-danger" role="alert">
            {err}
          </p>
        )}
        <button className="btn-primary mt-4 w-full" disabled={!code || busy}>
          Déverrouiller
        </button>
        <button
          type="button"
          className="btn-ghost mt-2 w-full text-[14px] text-muted"
          onClick={() => setDismissed(true)}
        >
          Continuer sans IA
        </button>
      </motion.form>
    </div>
  );
}

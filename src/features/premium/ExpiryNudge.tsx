import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, MessageCircle, X } from 'lucide-react';
import { useAuth } from '@/sync/authStore';
import { useAccess } from '@/sync/access';
import { WHATSAPP } from '@/sync/app';
import { PRICE, PRICE_PERIOD } from './premium';
import { payNow } from './billing';

const DAY = 86_400_000;
const KEY = 'rhetor-rappel-expiration';

/** Étape du rappel : 15 jours avant, puis 3 jours avant. */
function stageOf(left: number): 15 | 3 | null {
  if (left <= 0) return null;
  if (left <= 3 * DAY) return 3;
  if (left <= 15 * DAY) return 15;
  return null;
}

function seen(until: number, stage: number): boolean {
  try {
    return localStorage.getItem(KEY) === `${until}:${stage}`;
  } catch {
    return true;
  }
}

/** Rappel avant la fin de l'accès payé (ou de l'essai), avec un bouton pour renouveler. */
export function ExpiryNudge() {
  const status = useAccess((s) => s.status);
  const until = useAccess((s) => s.until);
  const trial = useAccess((s) => s.trial === true);
  const account = useAuth((s) => s.account);
  const [open, setOpen] = useState(false);

  const left = until ? until - Date.now() : Infinity;
  const stage = status === 'active' && until ? stageOf(left) : null;

  useEffect(() => {
    if (!stage || !until || seen(until, stage)) return;
    const t = setTimeout(() => {
      setOpen(true);
      try {
        localStorage.setItem(KEY, `${until}:${stage}`);
      } catch {
        /* stockage indisponible */
      }
    }, 8000);
    return () => clearTimeout(t);
  }, [stage, until]);

  if (!until) return null;
  const days = Math.max(1, Math.ceil(left / DAY));
  const end = new Date(until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const message = `Bonjour, je souhaite ${trial ? 'activer' : 'renouveler'} mon compte Rhetor (${PRICE} ${PRICE_PERIOD}). Mon compte : ${account?.email ?? ''}`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Fin de ton accès"
            className="relative w-full max-w-sm rounded-[28px] bg-surface p-6 text-center shadow-float"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-muted"
              onClick={() => setOpen(false)}
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <CalendarClock size={26} />
            </span>
            <h2 className="mt-4 text-[20px] font-semibold">
              {trial ? 'Ton essai' : 'Ton accès Rhetor'} se termine dans {days} jour
              {days > 1 ? 's' : ''}
            </h2>
            <p className="mt-2 text-[15px] text-muted">
              Le {end}, ton compte repassera en version gratuite. {trial ? 'Active' : 'Renouvelle'}{' '}
              ton accès pour garder tes cartes à toi, l’IA et le concours chaque jour :{' '}
              <b className="text-ink">
                {PRICE} {PRICE_PERIOD}
              </b>
              .
            </p>
            <div className="mt-5 space-y-2">
              <button
                className="btn-primary w-full"
                onClick={() => void payNow().then((ok) => ok && setOpen(false))}
              >
                {trial ? 'Activer' : 'Renouveler'} pour {PRICE}
              </button>
              {WHATSAPP && (
                <a
                  className="btn-soft w-full"
                  href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={18} /> Une question ? WhatsApp
                </a>
              )}
              <button
                className="btn-ghost w-full text-[14px] text-muted"
                onClick={() => setOpen(false)}
              >
                Plus tard
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

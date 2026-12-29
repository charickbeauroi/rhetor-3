import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpenCheck,
  Check,
  Crown,
  Trophy,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useReducedMotion } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { useAuth } from '@/sync/authStore';
import { useAccess } from '@/sync/access';
import { APP_ID, WHATSAPP } from '@/sync/app';
import { PRICE, PRICE_PERIOD, usePaywall, usePremium } from './premium';
import { payNow, useAccountAutomation } from './billing';
import { PromoField } from './PromoField';

const PERKS: { icon: typeof Sparkles; text: string }[] = [
  {
    icon: Wand2,
    text: 'Crée tes propres cartes : avec l’IA, à la main, depuis Excel ou une vidéo YouTube',
  },
  { icon: BookOpenCheck, text: 'Reçois les séries de cartes préparées par l’équipe Rhetor' },
  { icon: Trophy, text: 'Concours général tous les jours, au lieu d’une fois par semaine' },
  {
    icon: Sparkles,
    text:
      (APP_ID as string) === 'r3'
        ? 'Exercices oraux corrigés par l’IA et « Utilise-le » pour t’entraîner'
        : '« Utilise-le » : l’IA corrige tes phrases avec tes nouveaux mots',
  },
];

function useActivation() {
  const account = useAuth((s) => s.account);
  const { checking, check } = useAccess();
  const message = `Bonjour, je souhaite activer mon compte Rhetor (${PRICE} ${PRICE_PERIOD}). Mon compte : ${account?.email ?? account?.name ?? ''}`;
  const whatsapp = WHATSAPP
    ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`
    : null;
  const verify = async () => {
    await check();
    toast(
      useAccess.getState().status === 'active'
        ? 'Ton compte est activé. Bienvenue !'
        : 'Pas encore activé. L’équipe s’en occupe dès réception du paiement.',
      { tone: useAccess.getState().status === 'active' ? 'succes' : 'neutre' },
    );
  };
  return { whatsapp, checking, verify };
}

/** Bloc commun : prix, avantages, étapes et boutons. */
function Offer({ reason, onPaid }: { reason?: string; onPaid?: () => void }) {
  const { whatsapp, checking, verify } = useActivation();
  const [paying, setPaying] = useState(false);
  const [promo, setPromo] = useState(false);
  const pay = async () => {
    setPaying(true);
    const ok = await payNow();
    setPaying(false);
    if (ok) onPaid?.();
  };
  return (
    <>
      {reason && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-[14px] text-accent">
          <Lock size={16} className="shrink-0" /> {reason} : réservé aux comptes activés.
        </p>
      )}
      <ul className="space-y-3">
        {PERKS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-3 text-[15px] leading-snug">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Icon size={15} />
            </span>
            {text}
          </li>
        ))}
      </ul>
      <ol className="mt-5 space-y-1.5 rounded-2xl bg-ink/[0.03] p-4 text-[14px] text-muted">
        <li>
          <b className="text-ink">1.</b> Touche « Payer » et règle {PRICE} par Mobile Money.
        </li>
        <li>
          <b className="text-ink">2.</b> Ton compte s’active tout de suite, pour un an, sur les
          trois apps.
        </li>
        <li className="pt-1 text-[12.5px]">
          Version bêta : pour l’instant, l’activation est offerte.
        </li>
      </ol>
      <div className="mt-5 space-y-2.5">
        <button className="btn-primary w-full" disabled={paying} onClick={() => void pay()}>
          {paying ? <Loader2 size={18} className="animate-spin" /> : <Crown size={18} />} Payer{' '}
          {PRICE}
        </button>
        {whatsapp && (
          <a className="btn-soft w-full" href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={18} /> Une question ? WhatsApp
          </a>
        )}
        <button className="btn-soft w-full" disabled={checking} onClick={() => void verify()}>
          {checking ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} J’ai
          payé, vérifier mon compte
        </button>
        {promo ? (
          <PromoField onDone={onPaid} />
        ) : (
          <button
            className="btn-ghost w-full text-[14px] text-muted"
            onClick={() => setPromo(true)}
          >
            J’ai un code promo
          </button>
        )}
      </div>
    </>
  );
}

function PriceHeader() {
  const reduce = useReducedMotion();
  return (
    <div
      className="relative overflow-hidden px-6 pb-6 pt-7 text-white"
      style={{
        background:
          'radial-gradient(120% 140% at 100% 0%, rgb(var(--accent)) 0%, rgb(var(--accent) / 0.8) 40%, #1b1828 100%)',
      }}
    >
      <span className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
      <motion.span
        className="flex h-14 w-14 items-center justify-center rounded-2xl"
        style={{ background: 'linear-gradient(135deg, #f6d67a, #e9b730)', color: '#3a2a00' }}
        animate={reduce ? undefined : { rotate: [0, -6, 6, 0], scale: [1, 1.06, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.5 }}
      >
        <Crown size={28} fill="currentColor" />
      </motion.span>
      <p className="mt-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#f6d67a]">
        Compte Rhetor activé
      </p>
      <h2 className="mt-1 text-[26px] font-semibold leading-tight">Va plus loin, chaque jour</h2>
      <p className="mt-2 text-[15px] text-white/85">
        <span className="text-[30px] font-semibold text-white">{PRICE}</span> {PRICE_PERIOD} ·
        Rhetor I, II et III
      </p>
    </div>
  );
}

/** Fenêtre d'activation, ouverte par requirePremium() n'importe où dans l'app. */
export function PaywallSheet() {
  useAccountAutomation();
  const { open, reason, hide } = usePaywall();
  const premium = usePremium();
  const trial = useAccess((s) => s.trial === true);
  return (
    <AnimatePresence>
      {open && (!premium || trial) && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/45 p-3 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={hide}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Activer mon compte Rhetor"
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] bg-surface shadow-float"
            initial={{ y: 40, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
              onClick={hide}
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
            <PriceHeader />
            <div className="p-6">
              <Offer reason={reason} onPaid={hide} />
              <button className="btn-ghost mt-2 w-full text-[14px] text-muted" onClick={hide}>
                Plus tard
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Page réservée : le contenu pour un compte activé, sinon l'offre d'activation. */
export function PremiumRoute({ children, what }: { children: React.ReactNode; what: string }) {
  const premium = usePremium();
  if (premium) return <>{children}</>;
  return <LockedPage what={what} />;
}

function LockedPage({ what }: { what: string }) {
  return (
    <div className="mx-auto max-w-md">
      <div className="overflow-hidden rounded-[28px] bg-surface shadow-float">
        <PriceHeader />
        <div className="p-6">
          <Offer reason={what} />
          <Link to="/collection" className="btn-ghost mt-2 w-full text-[14px] text-muted">
            Continuer avec les cartes gratuites
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Petit cadenas à côté d'une option réservée (version gratuite seulement). */
export function LockMark({ className = '' }: { className?: string }) {
  const premium = usePremium();
  if (premium) return null;
  return <Lock size={13} className={`shrink-0 opacity-70 ${className}`} aria-label="Réservé" />;
}

/** Bandeau discret en haut de l'accueil pour la version gratuite. */
export function FreeBanner() {
  const premium = usePremium();
  const trial = useAccess((s) => s.trial === true);
  const until = useAccess((s) => s.until);
  const show = usePaywall((s) => s.show);
  const [hidden, setHidden] = useState(false);
  if ((premium && !trial) || hidden) return null;
  const days = trial && until ? Math.max(1, Math.ceil((until - Date.now()) / 86_400_000)) : 0;
  return (
    <div className="card-surface mb-5 flex items-center gap-3 p-4">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ background: 'linear-gradient(135deg, #f6d67a, #e9b730)', color: '#3a2a00' }}
      >
        <Crown size={20} />
      </span>
      <button className="min-w-0 flex-1 text-left" onClick={() => show()}>
        <span className="block text-[15px] font-semibold">
          {trial
            ? `Essai : ${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}`
            : 'Version gratuite'}
        </span>
        <span className="block text-[13px] text-muted">
          {trial
            ? `Tout Rhetor est ouvert. Garde-le ensuite : ${PRICE} ${PRICE_PERIOD}.`
            : `Active ton compte pour créer tes cartes : ${PRICE} ${PRICE_PERIOD}.`}
        </span>
      </button>
      <button className="btn-primary shrink-0 px-4 text-[14px]" onClick={() => show()}>
        <Check size={16} /> Activer
      </button>
      <button
        className="shrink-0 p-1 text-muted"
        onClick={() => setHidden(true)}
        aria-label="Masquer"
      >
        <X size={16} />
      </button>
    </div>
  );
}

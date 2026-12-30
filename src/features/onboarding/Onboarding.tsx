import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Camera, LifeBuoy, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { db } from '@/db/db';
import { getSettings, updateSettings } from '@/db/repo';
import { Logo, PURPOSE } from '@/components/Logo';
import { Avatar } from '@/components/Avatar';
import { toast } from '@/app/toastStore';
import { spring } from '@/app/hooks';
import { resizeToDataUrl } from '@/lib/image';
import { GoogleButton } from '@/components/GoogleButton';
import { googleSignInEnabled } from '@/sync/googleSignIn';
import { useAuth } from '@/sync/authStore';
import { syncNow } from '@/sync/engine';
import { router } from '@/app/router';
import { plural } from '@/lib/text';
import { installStarterPack, STARTER_COUNT } from '@/features/starter/starterPack';

type Step = 'bienvenue' | 'profil' | 'photo' | 'fin';
const STEPS: Step[] = ['bienvenue', 'profil', 'photo', 'fin'];
const STEP_KEY = 'rhetor3-onboarding-step';

function Shell({ step, children }: { step: Step; children: React.ReactNode }) {
  const i = STEPS.indexOf(step);
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <div className="header-glass pt-safe rounded-b-[28px] px-6 pb-8 text-white">
        {step === 'bienvenue' ? (
          <div className="mx-auto flex max-w-md flex-col items-center pt-8">
            <Logo variant="stacked" tone="white" tagline className="h-40" draw shine />
            <p className="mt-3 text-center text-[15px] font-medium text-white/90">{PURPOSE}</p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-md items-center pt-6">
            <Logo tone="white" className="h-11" shine />
          </div>
        )}
        <div className="mx-auto mt-6 flex max-w-md gap-1.5" aria-hidden>
          {STEPS.map((s, k) => (
            <span
              key={s}
              className={`h-1 flex-1 rounded-full transition-colors duration-500 ${k <= i ? 'bg-white' : 'bg-white/30'}`}
            />
          ))}
        </div>
      </div>
      <main className="pb-safe mx-auto w-full max-w-md flex-1 px-6 pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={spring}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

/** Premier lancement : compte Google, surnom et photo (l'IA de l'équipe Rhetor est incluse). */
export function Onboarding() {
  const account = useAuth((s) => s.account);
  const authReady = useAuth((s) => s.ready);
  const [step, setStepRaw] = useState<Step>(() => {
    const saved = localStorage.getItem(STEP_KEY) as Step | null;
    return saved && STEPS.includes(saved) ? saved : 'bienvenue';
  });
  const [nickname, setNickname] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  // Pack de départ proposé (coché) seulement si la collection est encore vide.
  const [starter, setStarter] = useState(true);
  useEffect(() => {
    if (step === 'fin') void db.cards.count().then((n) => setStarter(n === 0));
  }, [step]);
  const fileRef = useRef<HTMLInputElement>(null);
  const restored = useRef(false);

  const setStep = (s: Step) => {
    setStepRaw(s);
    try {
      localStorage.setItem(STEP_KEY, s);
    } catch {
      /* stockage indisponible */
    }
  };

  // Retour de Google : on récupère d'abord le compte (un autre appareil a peut-être déjà tout réglé).
  useEffect(() => {
    if (!authReady || restored.current) return;
    restored.current = true;
    (async () => {
      const s = await getSettings();
      setNickname(s.profile?.nickname ?? '');
      setPhoto(s.profile?.photo);
      if (account && step === 'bienvenue') {
        setBusy(true);
        await syncNow();
        const after = await getSettings();
        setBusy(false);
        if (after.onboardingDone && after.profile?.nickname) {
          localStorage.removeItem(STEP_KEY);
          toast(`Bon retour, ${after.profile.nickname} !`, { tone: 'succes' });
          return;
        }
        setNickname(
          after.profile?.nickname ?? account.givenName ?? account.name?.split(' ')[0] ?? '',
        );
        setPhoto(after.profile?.photo ?? account.avatar);
        setStep('profil');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, account]);

  const finish = async () => {
    if (starter) {
      const n = await installStarterPack().catch(() => 0);
      if (n)
        toast(`${plural(n, 'carte ajoutée', 'cartes ajoutées')} pour démarrer`, { tone: 'succes' });
    }
    await updateSettings({ onboardingDone: true, profile: { nickname: nickname.trim(), photo } });
    localStorage.removeItem(STEP_KEY);
  };

  const saveProfile = async (next: Step) => {
    await updateSettings({ profile: { nickname: nickname.trim(), photo } });
    setStep(next);
  };

  if (step === 'bienvenue')
    return (
      <Shell step={step}>
        <h1 className="section-title text-center">Bienvenue</h1>
        <p className="mt-3 text-center text-[16px] leading-relaxed text-muted">
          Rhetor III t’aide à retenir des citations et des formules pour bien commencer, enchaîner
          et conclure tes discours, avec des cartes simples et des jeux.
        </p>
        <div className="mt-8 space-y-3">
          {googleSignInEnabled ? (
            busy ? (
              <p className="rounded-2xl bg-ink/[0.03] p-4 text-center text-[14px] text-muted">
                Récupération de ton compte…
              </p>
            ) : (
              <GoogleButton />
            )
          ) : (
            <p className="rounded-2xl bg-ink/[0.03] p-4 text-center text-[14px] text-muted">
              Le compte en ligne n’est pas encore activé sur cette version : tes cartes restent sur
              cet appareil.
            </p>
          )}
        </div>
        {googleSignInEnabled && (
          <p className="mt-6 text-center text-[13px] leading-relaxed text-muted">
            Avec ton compte Google, tes cartes se synchronisent entre ton téléphone et ton
            ordinateur. Rhetor III ne voit que ton nom et ta photo.
          </p>
        )}
      </Shell>
    );

  if (step === 'profil')
    return (
      <Shell step={step}>
        <h1 className="section-title">Comment t’appelle-t-on ?</h1>
        <p className="mt-2 text-[15px] text-muted">Juste un prénom ou un surnom.</p>
        <form
          className="mt-8 space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nickname.trim()) return toast('Choisis un surnom.');
            saveProfile('photo');
          }}
        >
          <input
            className="input term-font h-14 text-[22px]"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={24}
            placeholder="ex. Léa"
            autoFocus
            aria-label="Surnom"
          />
          <button className="btn-primary w-full" disabled={!nickname.trim()}>
            Continuer <ArrowRight size={18} />
          </button>
        </form>
      </Shell>
    );

  if (step === 'photo')
    return (
      <Shell step={step}>
        <h1 className="section-title">Ta photo</h1>
        <p className="mt-2 text-[15px] text-muted">Facultatif. Elle n’apparaît que pour toi.</p>
        <div className="mt-8 flex flex-col items-center gap-5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative rounded-full"
            aria-label="Choisir une photo"
          >
            <Avatar
              photo={photo}
              name={nickname}
              size={128}
              className="shadow-float ring-4 ring-surface"
            />
            <span className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-ink shadow-soft transition group-active:scale-90">
              <Camera size={18} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                setPhoto(await resizeToDataUrl(f));
              } catch {
                toast('Image illisible, essaie-en une autre.', { tone: 'erreur' });
              }
            }}
          />
          <div className="term-font text-[22px]">{nickname}</div>
        </div>
        <div className="mt-8 space-y-2">
          <button className="btn-primary w-full" onClick={() => saveProfile('fin')}>
            {photo ? 'Continuer' : 'Plus tard'} <ArrowRight size={18} />
          </button>
          {photo && (
            <button
              className="btn-ghost w-full text-[14px] text-muted"
              onClick={() => setPhoto(undefined)}
            >
              Retirer la photo
            </button>
          )}
        </div>
      </Shell>
    );

  return (
    <Shell step="fin">
      <div className="flex flex-col items-center text-center">
        <Avatar
          photo={photo}
          name={nickname}
          size={96}
          className="shadow-float ring-4 ring-surface"
        />
        <h1 className="section-title mt-6">Tout est prêt, {nickname || 'toi'} !</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Chaque jour, 10 nouvelles cartes t’attendent sur l’accueil. Glisse pour passer, touche
          pour retourner, ✓ pour garder.
        </p>
      </div>
      <label className="mt-7 flex cursor-pointer items-start gap-3 rounded-2xl bg-ink/[0.04] p-4 text-left">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]"
          checked={starter}
          onChange={(e) => setStarter(e.target.checked)}
        />
        <span>
          <span className="block text-[15px] font-semibold">
            Ajouter {STARTER_COUNT} cartes pour démarrer
          </span>
          <span className="block text-[13px] leading-relaxed text-muted">
            Prêtes à réviser et à jouer, rangées dans 4 dossiers : Ouvrir et conclure, Enchaîner et
            nuancer, Hommages et émotion, Prendre la parole. Tu pourras les supprimer quand tu veux.
          </span>
        </span>
      </label>
      <div className="mt-5 space-y-2">
        <button className="btn-primary w-full" onClick={finish}>
          <Sparkles size={18} /> Commencer
        </button>
        <button
          className="btn-ghost w-full text-[14px] text-accent"
          onClick={async () => {
            await router.navigate('/guide');
            await finish();
          }}
        >
          <LifeBuoy size={16} /> Découvrir le guide
        </button>
      </div>
    </Shell>
  );
}

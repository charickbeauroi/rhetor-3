import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Camera, Check, KeyRound, LifeBuoy, Lock, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { db } from '@/db/db';
import { getSettings, updateSettings } from '@/db/repo';
import { Logo, PURPOSE } from '@/components/Logo';
import { Avatar } from '@/components/Avatar';
import { toast } from '@/app/toastStore';
import { spring } from '@/app/hooks';
import { uid } from '@/lib/id';
import { resizeToDataUrl } from '@/lib/image';
import { enableEncryption } from '@/lib/keyVault';
import { KeyHelp } from '@/features/settings/ProvidersSection';
import { CATALOG, nextLabel } from '@/ai/catalog';
import { GoogleButton } from '@/components/GoogleButton';
import { googleSignInEnabled } from '@/sync/googleSignIn';
import { useAuth } from '@/sync/authStore';
import { syncNow } from '@/sync/engine';
import { router } from '@/app/router';
import { plural } from '@/lib/text';
import { installStarterPack, STARTER_COUNT } from '@/features/starter/starterPack';

type Step = 'bienvenue' | 'profil' | 'photo' | 'cle' | 'code' | 'fin';
const STEPS: Step[] = ['bienvenue', 'profil', 'photo', 'cle', 'code', 'fin'];
const STEP_KEY = 'rhetor3-onboarding-step';

const QUICK = CATALOG.filter((c) => ['gemini', 'groq', 'mistral'].includes(c.id));

function Shell({ step, children }: { step: Step; children: React.ReactNode }) {
  const i = STEPS.indexOf(step);
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <div className="header-glass pt-safe rounded-b-[28px] px-6 pb-8 text-white">
        {step === 'bienvenue' ? (
          <div className="mx-auto flex max-w-md flex-col items-center pt-8">
            <Logo variant="stacked" tone="white" tagline className="h-40" />
            <p className="mt-3 text-center text-[15px] font-medium text-white/90">{PURPOSE}</p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-md items-center pt-6">
            <Logo tone="white" className="h-11" />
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

/** Premier lancement : compte Google (facultatif), surnom, photo, clé IA personnelle, code. */
export function Onboarding() {
  const account = useAuth((s) => s.account);
  const authReady = useAuth((s) => s.ready);
  const [step, setStepRaw] = useState<Step>(
    () => (localStorage.getItem(STEP_KEY) as Step) || 'bienvenue',
  );
  const [nickname, setNickname] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [quick, setQuick] = useState(0);
  const [key, setKey] = useState('');
  const [addedKey, setAddedKey] = useState(false);
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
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
      setAddedKey((await db.providers.count()) > 0);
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

  const addKey = async () => {
    const q = QUICK[quick];
    if (!key.trim()) return toast('Colle ta clé, ou passe cette étape.');
    await db.providers.put({
      id: uid(),
      label: nextLabel(q, await db.providers.toArray()),
      type: q.type,
      catalogId: q.id,
      baseUrl: q.baseUrl,
      model: q.models[0].id,
      apiKey: key.trim(),
      priority: await db.providers.count(),
      enabled: true,
    });
    setKey('');
    setAddedKey(true);
    toast(`Clé ${q.name} ajoutée`, { tone: 'succes' });
    setStep('code');
  };

  const saveCode = async () => {
    if (code.length < 4) return toast('Au moins 4 caractères.', { tone: 'erreur' });
    if (code !== code2) return toast('Les deux codes ne correspondent pas.', { tone: 'erreur' });
    setBusy(true);
    await enableEncryption(code);
    setBusy(false);
    setStep('fin');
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
          <button
            className="btn-ghost w-full text-[15px] text-muted"
            onClick={() => setStep('profil')}
          >
            Continuer sans compte
          </button>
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
          <button className="btn-primary w-full" onClick={() => saveProfile('cle')}>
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

  if (step === 'cle')
    return (
      <Shell step={step}>
        <h1 className="section-title">Ta clé IA</h1>
        <div className="mt-4 flex gap-3 rounded-2xl bg-accent-soft/60 p-4 text-[14px] leading-relaxed">
          <KeyRound size={18} className="mt-0.5 shrink-0 text-accent" />
          <p>
            <b>Rhetor III utilise tes propres clés IA.</b> Elles servent à créer tes cartes, tes
            cartes du jour et tes exercices. Personne d’autre ne les utilise : c’est ton quota,
            souvent gratuit, qui sert. Tu pourras en ajouter d’autres plus tard (2 ou 3, c’est
            l’idéal).
          </p>
        </div>
        <div className="mt-6">
          <span className="label">Fournisseur</span>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q, i) => (
              <button
                key={q.id}
                type="button"
                className="chip"
                aria-pressed={quick === i}
                onClick={() => setQuick(i)}
              >
                {q.name}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <KeyHelp entry={QUICK[quick]} />
          </div>
        </div>
        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            addKey();
          }}
        >
          <input
            className="input font-mono text-[13px]"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Colle ta clé ici"
            aria-label="Clé API"
          />
          <button className="btn-primary w-full" disabled={!key.trim()}>
            <Check size={18} /> Ajouter la clé
          </button>
        </form>
        <button
          className="btn-ghost mt-2 w-full text-[14px] text-muted"
          onClick={() => setStep(addedKey ? 'code' : 'fin')}
        >
          {addedKey ? 'Continuer' : 'Plus tard'}
        </button>
      </Shell>
    );

  if (step === 'code')
    return (
      <Shell step={step}>
        <h1 className="section-title">Ton code</h1>
        <div className="mt-4 flex gap-3 rounded-2xl bg-ink/[0.03] p-4 text-[14px] leading-relaxed">
          <Lock size={18} className="mt-0.5 shrink-0 text-accent" />
          <p>
            Il chiffre tes clés IA. Sur un autre appareil, tu le taperas pour les retrouver
            {account ? '' : ' (avec un compte)'}. Personne, pas même le serveur, ne peut lire tes
            clés sans lui. <b>Ne l’oublie pas</b> : sans lui, il faudra ressaisir tes clés.
          </p>
        </div>
        <form
          className="mt-6 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            saveCode();
          }}
        >
          <input
            className="input text-center text-[18px] tracking-[0.3em]"
            type="password"
            autoComplete="new-password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code"
            aria-label="Code"
          />
          <input
            className="input text-center text-[18px] tracking-[0.3em]"
            type="password"
            autoComplete="new-password"
            value={code2}
            onChange={(e) => setCode2(e.target.value)}
            placeholder="Confirmer"
            aria-label="Confirmer le code"
          />
          <button className="btn-primary w-full" disabled={busy || !code || !code2}>
            <Lock size={17} /> Chiffrer mes clés
          </button>
        </form>
        <button
          className="btn-ghost mt-2 w-full text-[14px] text-muted"
          onClick={() => setStep('fin')}
        >
          Plus tard{account ? ' (tes clés resteront sur cet appareil)' : ''}
        </button>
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
            Prêtes à réviser et à jouer, rangées dans 3 dossiers : Ouvrir et conclure, Enchaîner et
            nuancer, Hommages et émotion. Tu pourras les supprimer quand tu veux.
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

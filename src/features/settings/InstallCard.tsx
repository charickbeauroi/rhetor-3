import { CheckCircle2, Download, MoreVertical, Plus, Share } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from '@/app/sessionStore';
import { toast } from '@/app/toastStore';
import { Sheet } from '@/components/Sheet';
import { isIOS, isStandalone } from '@/pwa/network';

type Platform = 'ios' | 'mac-safari' | 'firefox-desktop' | 'android' | 'desktop';

function platform(): Platform {
  const ua = navigator.userAgent;
  if (isIOS()) return 'ios';
  const android = /android/i.test(ua);
  if (/firefox|fxios/i.test(ua)) return android ? 'android' : 'firefox-desktop';
  if (/macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg\//i.test(ua))
    return 'mac-safari';
  return android ? 'android' : 'desktop';
}

/** Icône de l'app, comme sur l'écran d'accueil. */
function AppIcon({ size = 58 }: { size?: number }) {
  return (
    <img
      src="/apple-touch-icon.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-[26%] shadow-[0_6px_14px_rgb(0_0_0/0.2)]"
    />
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <span className="mx-0.5 inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-ink/[0.06] px-2 py-0.5 font-semibold">
      {children}
    </span>
  );
}

function steps(p: Platform): { title: string; items: ReactNode[]; note?: string } {
  switch (p) {
    case 'ios':
      return {
        title: 'Ajouter Rhetor III à l’écran d’accueil',
        items: [
          <>
            Touche{' '}
            <Key>
              <Share size={14} /> Partager
            </Key>{' '}
            (en bas dans Safari, en haut à droite dans Chrome)
          </>,
          <>
            Choisis{' '}
            <Key>
              <Plus size={14} /> Sur l’écran d’accueil
            </Key>{' '}
            (fais défiler la liste si besoin)
          </>,
          <>
            Touche <Key>Ajouter</Key> : l’icône Rhetor III apparaît sur ton écran d’accueil
          </>,
        ],
      };
    case 'mac-safari':
      return {
        title: 'Ajouter Rhetor III au Dock',
        items: [
          <>
            Dans la barre de menus, ouvre <Key>Fichier</Key>
          </>,
          <>
            Choisis <Key>Ajouter au Dock…</Key>
          </>,
          <>
            Clique sur <Key>Ajouter</Key> : Rhetor III s’ouvre depuis le Dock et le Launchpad
          </>,
        ],
      };
    case 'firefox-desktop':
      return {
        title: 'Installer Rhetor III',
        items: [
          <>Firefox sur ordinateur ne sait pas installer les apps web.</>,
          <>
            Ouvre <b>rhetor-1.pages.dev</b> dans <Key>Chrome</Key> ou <Key>Edge</Key>
          </>,
          <>
            Reviens ici et touche <Key>Installer l’app</Key> : un seul clic suffit
          </>,
        ],
      };
    case 'android':
      return {
        title: 'Installer Rhetor III',
        items: [
          <>
            Ouvre le menu du navigateur{' '}
            <Key>
              <MoreVertical size={14} />
            </Key>{' '}
            en haut à droite
          </>,
          <>
            Choisis <Key>Installer l’application</Key> ou <Key>Ajouter à l’écran d’accueil</Key>
          </>,
          <>Confirme : l’icône Rhetor III apparaît avec tes autres applications</>,
        ],
      };
    default:
      return {
        title: 'Installer Rhetor III',
        items: [
          <>
            Dans la barre d’adresse, clique sur l’icône{' '}
            <Key>
              <Download size={14} />
            </Key>{' '}
            à droite, ou ouvre le menu <Key>⋮</Key> (Chrome) ou <Key>…</Key> (Edge)
          </>,
          <>
            Choisis <Key>Installer Rhetor III</Key> (dans Edge : Applications › Installer ce site en
            tant qu’application)
          </>,
          <>
            Confirme : Rhetor III s’ouvre dans sa propre fenêtre, avec son icône sur le bureau et
            dans la barre des tâches
          </>,
        ],
        note: 'Si l’option n’apparaît pas, Rhetor III est peut-être déjà installée sur cet ordinateur.',
      };
  }
}

/** Tout en haut des Paramètres : installer Rhetor comme une app (icône sur l'écran d'accueil). */
export function InstallCard() {
  const ev = useSession((s) => s.installEvent);
  const [standalone, setStandalone] = useState(isStandalone);
  const [justInstalled, setJustInstalled] = useState(false);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    const m = matchMedia('(display-mode: standalone)');
    const h = () => setStandalone(isStandalone());
    const done = () => setJustInstalled(true);
    m.addEventListener('change', h);
    window.addEventListener('appinstalled', done);
    return () => {
      m.removeEventListener('change', h);
      window.removeEventListener('appinstalled', done);
    };
  }, []);

  if (standalone || justInstalled)
    return (
      <div className="card-surface flex items-center gap-4 p-4">
        <AppIcon size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold">
            <CheckCircle2 size={16} className="text-success" /> Rhetor III est installée
          </div>
          <div className="text-[13px] text-muted">
            {standalone
              ? 'Tu l’ouvres directement depuis ton écran d’accueil.'
              : 'Ouvre-la depuis ton écran d’accueil ou ton bureau.'}
          </div>
        </div>
      </div>
    );

  const p = platform();
  const s = steps(p);
  const install = async () => {
    if (!ev) return setGuide(true);
    await ev.prompt();
    const choice = await ev.userChoice.catch(() => null);
    useSession.getState().setInstallEvent(null);
    if (choice?.outcome === 'accepted') {
      setJustInstalled(true);
      toast('Rhetor III est installée');
    }
  };

  return (
    <>
      <section
        className="relative overflow-hidden rounded-[28px] p-5 text-white sm:p-6"
        style={{
          background:
            'radial-gradient(120% 140% at 0% 0%, rgb(255 255 255 / 0.12) 0%, transparent 55%), linear-gradient(135deg, rgb(var(--deep-a)) 0%, rgb(var(--deep-b)) 100%)',
          boxShadow: '0 18px 40px -18px rgb(var(--deep-b) / 0.55)',
        }}
        aria-labelledby="install-title"
      >
        <div className="flex items-center gap-4">
          <AppIcon />
          <div className="min-w-0 flex-1">
            <h2 id="install-title" className="text-[17px] font-semibold">
              Installe Rhetor III
            </h2>
            <p className="mt-0.5 text-[13.5px] leading-snug text-white/85">
              Ouvre-la d’un toucher depuis ton écran d’accueil ou ton bureau, sans navigateur, même
              hors ligne.
            </p>
          </div>
        </div>
        <button
          className="btn mt-4 min-h-[44px] bg-white px-5 text-[14.5px] font-semibold text-[rgb(var(--deep-b))] hover:bg-white/90"
          onClick={install}
        >
          <Download size={17} /> Installer l’app
        </button>
      </section>
      <Sheet open={guide} onClose={() => setGuide(false)} title={s.title}>
        <ol className="space-y-4">
          {s.items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 text-[15px] leading-relaxed">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-bold text-accent">
                {i + 1}
              </span>
              <span>{it}</span>
            </li>
          ))}
        </ol>
        {s.note && <p className="mt-4 text-[13px] text-muted">{s.note}</p>}
        <button className="btn-primary mt-6 w-full" onClick={() => setGuide(false)}>
          J’ai compris
        </button>
      </Sheet>
    </>
  );
}

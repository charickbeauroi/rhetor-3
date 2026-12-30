import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, X } from 'lucide-react';
import { contestApi, type Announcement } from '@/features/contest/contest';
import { STORAGE_PREFIX } from '@/sync/app';

const HIDDEN_KEY = `${STORAGE_PREFIX}-annonces-vues`;

function hiddenIds(): number[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

/** Annonce de l'équipe Rhetor (envoyée depuis l'espace admin), fermable. */
export function AnnouncementBanner() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [hidden, setHidden] = useState(hiddenIds);

  useEffect(() => {
    if (!navigator.onLine) return;
    contestApi
      .announcements()
      .then((r) => setItems(r.items))
      .catch(() => undefined);
  }, []);

  const item = items.find((a) => !hidden.includes(a.id));
  if (!item) return null;

  const close = () => {
    const next = [...hidden, item.id].slice(-50);
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      /* stockage plein : l'annonce reviendra à la prochaine visite */
    }
  };

  return (
    <aside
      className="card-surface relative flex gap-3.5 p-4 pr-12"
      aria-label="Annonce de l’équipe Rhetor"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Megaphone size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[15.5px] font-semibold leading-snug">{item.title}</h2>
        <p className="mt-0.5 whitespace-pre-line text-[14px] leading-relaxed text-muted">
          {item.body}
        </p>
        {item.url && (
          <Link
            to={item.url}
            onClick={close}
            className="mt-2 inline-block text-[14px] font-semibold text-accent"
          >
            Voir
          </Link>
        )}
      </div>
      <button
        className="btn-icon absolute right-2 top-2"
        onClick={close}
        aria-label="Fermer l’annonce"
      >
        <X size={18} />
      </button>
    </aside>
  );
}

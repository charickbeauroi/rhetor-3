import { Download, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { toast } from '@/app/toastStore';
import { FORMAT_LABEL, type ImageFormat } from './images';

/** Télécharge un fichier image. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

const canShareFiles = () => {
  try {
    const f = new File([new Blob()], 'x.png', { type: 'image/png' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [f] });
  } catch {
    return false;
  }
};

/**
 * Bouton « Partager » qui ouvre une feuille : aperçu, choix du format (carré ou story),
 * partage vers les applications (si l'appareil le permet) et enregistrement de l'image.
 */
export function ShareButtons({
  label = 'Partager',
  make,
  fileName,
  className = 'btn-soft',
  title = 'Partager en image',
}: {
  label?: string;
  make: (format: ImageFormat) => Promise<Blob>;
  fileName: string;
  className?: string;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Share2 size={17} /> {label}
      </button>
      <ShareSheet
        open={open}
        onClose={() => setOpen(false)}
        make={make}
        fileName={fileName}
        title={title}
      />
    </>
  );
}

export function ShareSheet({
  open,
  onClose,
  make,
  fileName,
  title = 'Partager en image',
}: {
  open: boolean;
  onClose: () => void;
  make: (format: ImageFormat) => Promise<Blob>;
  fileName: string;
  title?: string;
}) {
  const [format, setFormat] = useState<ImageFormat>('carre');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const share = canShareFiles();

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setBusy(true);
    make(format)
      .then((b) => {
        if (!alive) return;
        setBlob(b);
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(b);
        });
      })
      .catch(() => alive && toast('Image impossible à préparer.', { tone: 'erreur' }))
      .finally(() => alive && setBusy(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, format]);

  const name = `${fileName}-${format}.png`;
  const doShare = async () => {
    if (!blob) return;
    try {
      await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        saveBlob(blob, name);
        toast('Partage indisponible : image enregistrée.');
      }
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-3">
          <button
            className="btn-soft flex-1"
            disabled={!blob}
            onClick={() =>
              blob && (saveBlob(blob, name), toast('Image enregistrée', { tone: 'succes' }))
            }
          >
            <Download size={17} /> Enregistrer l’image
          </button>
          {share && (
            <button className="btn-primary flex-1" disabled={!blob} onClick={doShare}>
              <Share2 size={17} /> Partager
            </button>
          )}
        </div>
      }
    >
      <div className="mb-4 flex justify-center">
        <div className="inline-flex rounded-full bg-ink/[0.05] p-1" role="tablist">
          {(Object.keys(FORMAT_LABEL) as ImageFormat[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={format === f}
              onClick={() => setFormat(f)}
              className={`min-h-[36px] rounded-full px-4 text-[14px] font-medium transition ${format === f ? 'bg-surface text-ink shadow-soft' : 'text-muted'}`}
            >
              {FORMAT_LABEL[f]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-center">
        {url ? (
          <img
            src={url}
            alt="Aperçu de l’image"
            className={`rounded-2xl shadow-float transition-opacity ${busy ? 'opacity-50' : ''} ${format === 'story' ? 'max-h-[52vh]' : 'max-h-[46vh]'} w-auto`}
          />
        ) : (
          <div className="skeleton aspect-square w-60 rounded-2xl" />
        )}
      </div>
    </Sheet>
  );
}

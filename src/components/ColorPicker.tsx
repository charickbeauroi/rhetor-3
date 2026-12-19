import { Check, Copy, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Sheet } from './Sheet';
import { contrast, hexToHsv, hsvToHex, normalizeHex, SUGGESTED, type Hsv } from '@/lib/color';
import { toast } from '@/app/toastStore';

interface Props {
  open: boolean;
  title: string;
  /** Couleur actuelle (#RRGGBB). */
  value: string;
  /** Couleur de la palette (valeur par défaut). */
  paletteValue: string;
  surface: string;
  dark: boolean;
  /** Texte d'aperçu, dans le style du rôle. */
  sample: React.ReactNode;
  minContrast: number;
  onChange: (hex: string) => void;
  onReset: () => void;
  onClose: () => void;
}

/** Fiche de couleur : nuancier, teinte, code hexadécimal #RRGGBB, teintes conseillées, lisibilité. */
export function ColorPicker({
  open,
  title,
  value,
  paletteValue,
  surface,
  dark,
  sample,
  minContrast,
  onChange,
  onReset,
  onClose,
}: Props) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [text, setText] = useState(value.toUpperCase());
  const hex = hsvToHex(hsv);
  const area = useRef<HTMLDivElement>(null);
  const hue = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setHsv(hexToHsv(value));
      setText(value.toUpperCase());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const commit = (next: Hsv) => {
    setHsv(next);
    const h = hsvToHex(next);
    setText(h);
    onChange(h);
  };
  const setHex = (h: string) => {
    setHsv(hexToHsv(h));
    setText(h);
    onChange(h);
  };

  const dragArea = (e: PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    const s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    commit({ ...hsv, s, v });
  };
  const dragHue = (e: PointerEvent) => {
    const r = hue.current!.getBoundingClientRect();
    commit({ ...hsv, h: Math.min(359.9, Math.max(0, ((e.clientX - r.left) / r.width) * 360)) });
  };
  const capture = (fn: (e: PointerEvent) => void) => ({
    onPointerDown: (e: PointerEvent) => {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      fn(e);
    },
    onPointerMove: (e: PointerEvent) => {
      if (e.buttons) fn(e);
    },
  });
  const keyArea = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const map: Record<string, Partial<Hsv>> = {
      ArrowLeft: { s: Math.max(0, hsv.s - step) },
      ArrowRight: { s: Math.min(1, hsv.s + step) },
      ArrowUp: { v: Math.min(1, hsv.v + step) },
      ArrowDown: { v: Math.max(0, hsv.v - step) },
    };
    if (map[e.key]) {
      e.preventDefault();
      commit({ ...hsv, ...map[e.key] });
    }
  };

  const ratio = contrast(hex, surface);
  const readable = ratio >= minContrast;
  const hueHex = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            className="btn-ghost flex-1 bg-ink/5"
            onClick={() => {
              setHsv(hexToHsv(paletteValue));
              setText(paletteValue.toUpperCase());
              onReset();
            }}
          >
            <RotateCcw size={16} /> Palette
          </button>
          <button type="button" className="btn-primary flex-1" onClick={onClose}>
            <Check size={18} /> Terminé
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Aperçu */}
        <div
          className="flex items-center gap-4 rounded-2xl p-4 shadow-soft ring-1 ring-line"
          style={{ background: surface }}
        >
          <div className="min-w-0 flex-1" style={{ color: hex }}>
            {sample}
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium ${readable ? 'bg-success/15 text-success' : 'bg-amber-400/20 text-amber-600 dark:text-amber-300'}`}
            title="Contraste avec le fond de la carte"
          >
            {readable ? 'Lisible' : 'Peu lisible'} · {ratio.toFixed(1)}:1
          </span>
        </div>

        {/* Nuancier */}
        <div
          ref={area}
          role="slider"
          tabIndex={0}
          aria-label="Saturation et luminosité"
          aria-valuetext={hex}
          onKeyDown={keyArea}
          {...capture(dragArea)}
          className="relative h-44 w-full cursor-crosshair touch-none rounded-2xl"
          style={{
            background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueHex})`,
          }}
        >
          <span
            className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_2px_8px_rgba(0,0,0,0.3)]"
            style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }}
          />
        </div>

        {/* Teinte */}
        <div
          ref={hue}
          role="slider"
          tabIndex={0}
          aria-label="Teinte"
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv.h)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              commit({ ...hsv, h: (hsv.h + (e.key === 'ArrowRight' ? 5 : -5) + 360) % 360 });
            }
          }}
          {...capture(dragHue)}
          className="relative h-4 w-full cursor-pointer touch-none rounded-full"
          style={{ background: 'linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)' }}
        >
          <span
            className="pointer-events-none absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_2px_8px_rgba(0,0,0,0.3)]"
            style={{ left: `${(hsv.h / 360) * 100}%`, background: hueHex }}
          />
        </div>

        {/* Code hexadécimal */}
        <div className="flex items-center gap-3">
          <span
            className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-line"
            style={{ background: hex }}
          />
          <label className="relative flex-1">
            <span className="sr-only">Code couleur hexadécimal</span>
            <input
              className="input font-mono text-[16px] uppercase tracking-[0.08em]"
              value={text}
              maxLength={7}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                const v = e.target.value.toUpperCase();
                setText(v.startsWith('#') ? v : `#${v}`);
                const ok = normalizeHex(v);
                if (ok && ok.length === 7 && v.replace('#', '').length === 6) {
                  setHsv(hexToHsv(ok));
                  onChange(ok);
                }
              }}
              onBlur={() => setText(hex)}
              aria-invalid={!normalizeHex(text)}
            />
          </label>
          <button
            type="button"
            className="btn-icon shrink-0"
            aria-label="Copier le code"
            onClick={() => {
              navigator.clipboard
                ?.writeText(hex)
                .then(() => toast(`${hex} copié`))
                .catch(() => undefined);
            }}
          >
            <Copy size={18} />
          </button>
        </div>

        {/* Teintes conseillées */}
        <div>
          <div className="label">Teintes conseillées</div>
          <div className="flex flex-wrap gap-2.5">
            {[paletteValue, ...SUGGESTED[dark ? 'dark' : 'light']].map((c, i) => (
              <button
                key={c + i}
                type="button"
                onClick={() => setHex(c.toUpperCase())}
                aria-label={i === 0 ? `Couleur de la palette ${c}` : c}
                title={i === 0 ? 'Couleur de la palette' : c}
                className={`relative h-9 w-9 rounded-full ring-1 ring-inset ring-black/10 transition active:scale-90 ${
                  c.toUpperCase() === hex ? 'ring-2 ring-offset-2 ring-offset-elevated' : ''
                }`}
                style={{
                  background: c,
                  ['--tw-ring-color' as string]: c.toUpperCase() === hex ? c : undefined,
                }}
              >
                {i === 0 && (
                  <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-elevated bg-accent" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

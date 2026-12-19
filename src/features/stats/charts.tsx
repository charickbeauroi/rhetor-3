/**
 * Petits graphiques en SVG, une seule série à la couleur d'accent : traits fins,
 * grille discrète, info-bulle au survol ou au toucher.
 */
import { useId, useMemo, useState } from 'react';

export interface Point {
  label: string;
  /** Libellé détaillé pour l'info-bulle. */
  title: string;
  value: number | null;
}

const W = 640;

function niceMax(v: number) {
  if (v <= 0) return 10;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / p) * p;
}

function Tip({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-ink px-2.5 py-1.5 text-[12px] font-medium text-bg shadow-float"
      style={{ left: `${x}%`, top: y - 8 }}
    >
      {children}
    </div>
  );
}

/** Courbe avec aire légère. `max` fixe l'axe (ex. 100 pour des %). */
export function LineChart({
  data,
  height = 200,
  max,
  unit = '',
  emptyText = 'Pas encore de données.',
}: {
  data: Point[];
  height?: number;
  max?: number;
  unit?: string;
  emptyText?: string;
}) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 52, r: 26, t: 14, b: 30 };
  const H = height;
  const vals = data.map((d) => d.value).filter((v): v is number => v !== null);
  const top = max ?? niceMax(Math.max(0, ...vals));
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, data.length - 1);
  const y = (v: number) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  const pts = data.map((d, i) => (d.value === null ? null : ([x(i), y(d.value)] as const)));
  const path = useMemo(() => {
    let d = '';
    let pen = false;
    for (const p of pts) {
      if (!p) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
      pen = true;
    }
    return d;
  }, [pts]);
  const firstIdx = pts.findIndex(Boolean);
  const lastIdx = pts.length - 1 - [...pts].reverse().findIndex(Boolean);
  if (!vals.length)
    return (
      <div className="flex items-center justify-center text-[14px] text-muted" style={{ height }}>
        {emptyText}
      </div>
    );
  const area =
    vals.length > 1 && pts.every(Boolean)
      ? `${path}L${x(lastIdx)},${y(0)}L${x(firstIdx)},${y(0)}Z`
      : '';
  const ticks = [0, top / 2, top];
  const step = Math.max(1, Math.ceil(data.length / 6));
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label="Graphique"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity="0.18" />
            <stop offset="1" stopColor="rgb(var(--accent))" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="stroke-ink/[0.07]" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[14px]">
              {Math.round(t)}
              {unit}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          (i % step === 0 && data.length - 1 - i >= step / 2) || i === data.length - 1 ? (
            <text
              key={i}
              x={x(i)}
              y={H - 6}
              textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
              className="fill-muted text-[14px]"
            >
              {d.label}
            </text>
          ) : null,
        )}
        {area && <path d={area} fill={`url(#a${id})`} />}
        <path
          d={path}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {pts.map((p, i) =>
          p && (vals.length < 12 || i === hover) ? (
            <circle
              key={i}
              cx={p[0]}
              cy={p[1]}
              r={i === hover ? 5 : 3.5}
              fill="rgb(var(--accent))"
              stroke="rgb(var(--surface))"
              strokeWidth="2"
            />
          ) : null,
        )}
        {hover !== null && (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={pad.t}
            y2={H - pad.b}
            className="stroke-ink/20"
            strokeDasharray="3 3"
          />
        )}
      </svg>
      {h && hover !== null && (
        <Tip x={(x(hover) / W) * 100} y={14}>
          {h.title} · {h.value === null ? '—' : `${h.value}${unit}`}
        </Tip>
      )}
    </div>
  );
}

/** Barres verticales (ex. cartes ajoutées par semaine). */
export function BarChart({ data, height = 190 }: { data: Point[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 40, r: 8, t: 14, b: 30 };
  const H = height;
  const top = niceMax(Math.max(0, ...data.map((d) => d.value ?? 0)));
  const slot = (W - pad.l - pad.r) / data.length;
  const bw = Math.min(28, slot * 0.6);
  const y = (v: number) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Graphique en barres">
        {[0, top / 2, top].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="stroke-ink/[0.07]" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="fill-muted text-[14px]">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.l + slot * (i + 0.5);
          const v = d.value ?? 0;
          const h = Math.max(v ? 3 : 0, y(0) - y(v));
          return (
            <g
              key={i}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onClick={() => setHover(i)}
            >
              <rect
                x={cx - slot / 2}
                y={pad.t}
                width={slot}
                height={H - pad.t - pad.b}
                fill="transparent"
              />
              <path
                d={`M${cx - bw / 2},${y(0)} V${y(0) - h + 4} Q${cx - bw / 2},${y(0) - h} ${cx - bw / 2 + 4},${y(0) - h} H${cx + bw / 2 - 4} Q${cx + bw / 2},${y(0) - h} ${cx + bw / 2},${y(0) - h + 4} V${y(0)} Z`}
                fill="rgb(var(--accent))"
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
              {i % Math.max(1, Math.ceil(data.length / 6)) === 0 && (
                <text x={cx} y={H - 6} textAnchor="middle" className="fill-muted text-[14px]">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tip x={((pad.l + slot * (hover + 0.5)) / W) * 100} y={10}>
          {data[hover].title} · {data[hover].value ?? 0}
        </Tip>
      )}
    </div>
  );
}

/** Calendrier de régularité : une case par jour, plus foncée selon l'activité. */
export function Heatmap({
  days,
}: {
  /** Du plus ancien au plus récent ; commence un lundi. */
  days: { date: string; value: number; title: string }[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.value));
  const weeks = Math.ceil(days.length / 7);
  const cell = 16;
  const gap = 4;
  const w = weeks * (cell + gap);
  const h = 7 * (cell + gap);
  const level = (v: number) =>
    v === 0 ? 0 : v < max * 0.25 ? 1 : v < max * 0.5 ? 2 : v < max * 0.75 ? 3 : 4;
  const op = [0, 0.28, 0.5, 0.74, 1];
  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${w + 26} ${h}`}
        className="w-full max-w-[560px]"
        role="img"
        aria-label="Calendrier de régularité"
      >
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) =>
          i % 2 === 0 ? (
            <text key={i} x={0} y={i * (cell + gap) + cell - 3} className="fill-muted text-[10px]">
              {d}
            </text>
          ) : null,
        )}
        {days.map((d, i) => {
          const l = level(d.value);
          return (
            <rect
              key={d.date}
              x={26 + Math.floor(i / 7) * (cell + gap)}
              y={(i % 7) * (cell + gap)}
              width={cell}
              height={cell}
              rx={4}
              fill={l ? 'rgb(var(--accent))' : 'rgb(var(--ink) / 0.07)'}
              fillOpacity={l ? op[l] : 1}
              stroke={hover === i ? 'rgb(var(--ink))' : 'none'}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onClick={() => setHover(i)}
            />
          );
        })}
      </svg>
      {hover !== null && (
        <div className="mt-2 text-[12.5px] text-muted">
          {days[hover].title} : <b className="text-ink">{days[hover].value}</b>{' '}
          {days[hover].value > 1 ? 'cartes révisées' : 'carte révisée'}
        </div>
      )}
    </div>
  );
}

/** Barres horizontales de répartition, étiquettes et valeurs en texte. */
export function Breakdown({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li
          key={r.label}
          className="grid grid-cols-[110px_1fr_40px] items-center gap-3 text-[14px]"
        >
          <span className="truncate text-muted">{r.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-ink/[0.06]">
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

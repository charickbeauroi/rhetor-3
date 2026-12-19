import { useId } from 'react';

/** Icône de dossier en verre dépoli, teintée (couleur pastel). */
export function FolderIcon({
  color,
  size = 56,
  muted,
}: {
  color: string;
  size?: number;
  muted?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={(size * 52) / 64}
      viewBox="0 0 64 52"
      aria-hidden
      className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.12)]"
    >
      <defs>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity={muted ? 0.35 : 0.78} />
          <stop offset="1" stopColor={color} stopOpacity={muted ? 0.2 : 0.5} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.9" />
          <stop offset="1" stopColor="white" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <path
        d="M5 9a6 6 0 0 1 6-6h12.6a6 6 0 0 1 4.5 2.1L31.4 9H53a6 6 0 0 1 6 6v5H5z"
        fill={color}
        fillOpacity={muted ? 0.3 : 0.55}
      />
      <rect
        x="2"
        y="14"
        width="60"
        height="36"
        rx="8"
        fill={`url(#f${id})`}
        stroke={`url(#s${id})`}
        strokeWidth="1.2"
      />
      <rect x="7" y="18" width="50" height="7" rx="3.5" fill="white" fillOpacity="0.32" />
      {muted && (
        <rect
          x="2.6"
          y="14.6"
          width="58.8"
          height="34.8"
          rx="7.4"
          fill="none"
          stroke={color}
          strokeOpacity="0.5"
          strokeDasharray="3 3"
        />
      )}
    </svg>
  );
}

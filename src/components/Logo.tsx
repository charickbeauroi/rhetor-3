import { useId, type CSSProperties } from 'react';

/*
 * Logo Rhetor III : la plume et le mot « Rhetor » suivi de « III » en exposant, tracés repris du fichier Illustrator (Logos Rhetor.svg).
 * Versions : « mark » (plume seule), « horizontal » (plume + mot), « stacked » (plume au-dessus).
 * Le slogan utilise la police Kalam (licence OFL, auto-hébergée : public/fonts/Kalam.woff2).
 */

export const NIB =
  'M99.87,112.69l-15.49,23.94h-5.81v-40.3c2.13-.54,3.7-2.47,3.7-4.77,0-2.72-2.21-4.93-4.93-4.93s-4.93,2.21-4.93,4.93c0,2.3,1.57,4.22,3.7,4.77v40.3h-5.81l-15.49-23.94c-2.82-16.9,5.63-38.02,22.53-59.15,16.9,21.12,25.35,42.25,22.53,59.15Z';
export const NIB_SHINE =
  'M54.8,112.69c-2.82-16.9,5.63-38.02,22.53-59.15-9.86,22.53-14.08,40.84-12.67,59.15h-9.86Z';
export const WORD = [
  'M117.03,83.15c.85.04,1.96.08,3.33.12,1.37.04,2.73.06,4.06.06,1.9,0,3.72-.02,5.46-.06,1.74-.04,2.97-.06,3.7-.06,3.27,0,5.99.46,8.15,1.39,2.16.93,3.78,2.19,4.85,3.79,1.07,1.6,1.61,3.38,1.61,5.36,0,1.21-.24,2.51-.73,3.88-.48,1.37-1.32,2.67-2.52,3.88-1.19,1.21-2.82,2.21-4.88,3-2.06.79-4.67,1.18-7.82,1.18h-5.82v-1.21h5.21c2.87,0,5.06-.45,6.58-1.36s2.55-2.12,3.09-3.64c.55-1.52.82-3.2.82-5.06,0-3.19-.76-5.67-2.27-7.42-1.52-1.76-4.11-2.64-7.79-2.64-1.86,0-3.07.34-3.64,1.03-.57.69-.85,2.08-.85,4.18v30.06c0,1.46.12,2.55.36,3.27.24.73.72,1.21,1.42,1.45.71.24,1.75.4,3.12.49v1.21c-.93-.08-2.09-.13-3.48-.15s-2.8-.03-4.21-.03c-1.58,0-3.05,0-4.42.03-1.37.02-2.49.07-3.33.15v-1.21c1.37-.08,2.41-.24,3.12-.49.71-.24,1.18-.73,1.42-1.45.24-.73.36-1.82.36-3.27v-30.06c0-1.49-.12-2.6-.36-3.3-.24-.71-.72-1.19-1.42-1.46-.71-.26-1.75-.41-3.12-.46v-1.21ZM126.66,104.66c2.18.08,3.9.17,5.15.27,1.25.1,2.27.19,3.06.27.79.08,1.55.18,2.27.3,2.71.44,4.66,1.26,5.85,2.45,1.19,1.19,2.07,3.04,2.64,5.55l1.52,6.18c.4,1.78.82,3.06,1.24,3.85s1.08,1.16,1.97,1.12c.69-.04,1.26-.26,1.73-.67.46-.4.96-.95,1.48-1.64l.91.67c-.85,1.25-1.73,2.21-2.64,2.88s-2.19,1-3.85,1c-1.5,0-2.81-.45-3.94-1.33-1.13-.89-1.98-2.63-2.55-5.21l-1.33-6.06c-.36-1.74-.78-3.24-1.24-4.52-.46-1.27-1.11-2.27-1.94-3-.83-.73-2.05-1.09-3.67-1.09h-6.55l-.12-1.03Z',
  'M165.03,78.6v22.67c1.05-2.75,2.52-4.65,4.39-5.7s3.85-1.58,5.91-1.58c1.54,0,2.82.2,3.85.61,1.03.4,1.89.97,2.58,1.7.77.81,1.31,1.82,1.64,3.03.32,1.21.48,2.85.48,4.91v16.18c0,1.7.35,2.85,1.06,3.46.71.61,1.89.91,3.55.91v1.27c-.69-.04-1.74-.09-3.15-.15-1.42-.06-2.79-.09-4.12-.09s-2.64.03-3.91.09c-1.27.06-2.23.11-2.88.15v-1.27c1.45,0,2.49-.3,3.09-.91.61-.61.91-1.76.91-3.46v-17.52c0-1.25-.1-2.4-.3-3.46-.2-1.05-.66-1.9-1.36-2.55-.71-.65-1.79-.97-3.24-.97-1.66,0-3.12.46-4.39,1.39-1.27.93-2.27,2.22-3,3.88-.73,1.66-1.09,3.56-1.09,5.7v13.52c0,1.7.3,2.85.91,3.46.61.61,1.64.91,3.09.91v1.27c-.65-.04-1.61-.09-2.88-.15s-2.58-.09-3.91-.09-2.71.03-4.12.09c-1.42.06-2.47.11-3.15.15v-1.27c1.66,0,2.84-.3,3.55-.91.71-.61,1.06-1.76,1.06-3.46v-34.55c0-1.82-.32-3.16-.97-4.03-.65-.87-1.86-1.3-3.64-1.3v-1.27c1.29.12,2.55.18,3.76.18s2.29-.07,3.36-.21c1.07-.14,2.05-.35,2.94-.64Z',
  'M205.88,93.99c3.56,0,6.33,1.08,8.33,3.24,2,2.16,3,5.53,3,10.09h-21.4l-.06-1.15h15.64c.08-1.98-.08-3.81-.48-5.49-.4-1.68-1.04-3.02-1.91-4.03-.87-1.01-1.99-1.52-3.36-1.52-1.86,0-3.51.93-4.94,2.79-1.44,1.86-2.29,4.81-2.58,8.85l.18.24c-.08.61-.14,1.27-.18,2-.04.73-.06,1.46-.06,2.18,0,2.75.44,5.11,1.33,7.09.89,1.98,2.05,3.48,3.48,4.51,1.43,1.03,2.92,1.55,4.46,1.55,1.21,0,2.36-.19,3.46-.58,1.09-.38,2.1-1.02,3.03-1.91.93-.89,1.74-2.08,2.42-3.58l1.21.48c-.44,1.33-1.17,2.63-2.18,3.88-1.01,1.25-2.28,2.27-3.82,3.06-1.54.79-3.31,1.18-5.33,1.18-2.91,0-5.41-.67-7.49-2-2.08-1.33-3.68-3.18-4.79-5.55-1.11-2.36-1.67-5.08-1.67-8.15,0-3.56.57-6.62,1.7-9.18,1.13-2.57,2.73-4.55,4.79-5.94,2.06-1.39,4.46-2.09,7.21-2.09Z',
  'M231.58,84.78v10.12h8.97v1.21h-8.97v23.46c0,1.9.34,3.23,1.03,4,.69.77,1.64,1.15,2.85,1.15s2.26-.5,3.15-1.49c.89-.99,1.66-2.66,2.3-5l1.21.3c-.4,2.34-1.2,4.32-2.39,5.94-1.19,1.62-3.02,2.42-5.49,2.42-1.37,0-2.51-.17-3.39-.52-.89-.34-1.68-.84-2.36-1.48-.89-.93-1.51-2.04-1.85-3.33-.34-1.29-.52-3.01-.52-5.15v-20.3h-5.82v-1.21h5.82v-9.27c1.01-.04,1.98-.12,2.91-.24.93-.12,1.78-.32,2.55-.61Z',
  'M258.13,93.99c2.59,0,4.91.57,6.97,1.7,2.06,1.13,3.71,2.91,4.94,5.33,1.23,2.42,1.85,5.58,1.85,9.46s-.62,7.02-1.85,9.42c-1.23,2.41-2.88,4.17-4.94,5.3-2.06,1.13-4.39,1.7-6.97,1.7s-4.86-.57-6.94-1.7c-2.08-1.13-3.74-2.9-4.97-5.3-1.23-2.4-1.85-5.55-1.85-9.42s.62-7.03,1.85-9.46c1.23-2.42,2.89-4.2,4.97-5.33,2.08-1.13,4.39-1.7,6.94-1.7ZM258.13,95.21c-2.3,0-4.19,1.19-5.67,3.58-1.48,2.38-2.21,6.28-2.21,11.7s.74,9.3,2.21,11.67c1.47,2.36,3.36,3.55,5.67,3.55s4.19-1.18,5.67-3.55c1.47-2.36,2.21-6.25,2.21-11.67s-.74-9.31-2.21-11.7c-1.48-2.38-3.36-3.58-5.67-3.58Z',
  'M295.34,93.99c1.09,0,2.05.22,2.88.67.83.44,1.47,1.02,1.94,1.73.46.71.7,1.51.7,2.39,0,1.01-.31,1.9-.94,2.67-.63.77-1.46,1.15-2.52,1.15-.85,0-1.6-.27-2.24-.82-.65-.54-.97-1.32-.97-2.33,0-.77.21-1.42.64-1.97.42-.55.9-.98,1.42-1.3-.28-.4-.71-.61-1.27-.61-1.25,0-2.4.37-3.45,1.12-1.05.75-1.94,1.71-2.67,2.88-.73,1.17-1.29,2.42-1.7,3.73-.4,1.31-.61,2.54-.61,3.67v12.85c0,1.98.58,3.3,1.73,3.97,1.15.67,2.72,1,4.7,1v1.27c-.93-.04-2.24-.09-3.94-.15-1.7-.06-3.5-.09-5.39-.09-1.37,0-2.74.03-4.09.09-1.35.06-2.37.11-3.06.15v-1.27c1.66,0,2.84-.3,3.55-.91.71-.61,1.06-1.76,1.06-3.46v-18.97c0-1.82-.32-3.16-.97-4.03-.65-.87-1.86-1.3-3.64-1.3v-1.27c1.29.12,2.55.18,3.76.18s2.29-.07,3.36-.21c1.07-.14,2.05-.35,2.94-.64v7.58c.44-1.17,1.08-2.35,1.91-3.54.83-1.19,1.83-2.19,3-3,1.17-.81,2.46-1.21,3.88-1.21Z',
];

export const TAGLINE = 'L’art du discours';

/** Place de cette app dans la suite Rhetor. */
export const APP_ID = 'III' as const;

/** À quoi sert l’app, en une phrase (affichée en plus du slogan). */
export const PURPOSE = 'Bien commencer, enchaîner et conclure';

/** Couleur fixe de la marque (rose poudré) : ne suit pas la palette choisie. */
export const BRAND_ROSE = '#ad4569';

type Tone = 'color' | 'white';

interface Anim {
  /** L’encre trace le logo (contour, remplissage, puis le mot lettre après lettre). */
  draw?: boolean;
  /** Reflet de métal poli qui glisse sur la plume toutes les 7 s. */
  shine?: boolean;
}

function Nib({
  tone,
  x = 0,
  y = 0,
  draw = false,
  shine = false,
}: { tone: Tone; x?: number; y?: number } & Anim) {
  const id = useId().replace(/:/g, '');
  const fill = tone === 'color' ? `url(#n${id})` : '#fff';
  return (
    <g transform={`translate(${x} ${y})`}>
      {tone === 'color' && (
        <defs>
          <linearGradient
            id={`n${id}`}
            x1="38.64"
            y1="137.3"
            x2="110.66"
            y2="65.28"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#e6a3ba" />
            <stop offset="1" stopColor="#ad4569" />
          </linearGradient>
        </defs>
      )}
      <path
        d={NIB}
        fill={fill}
        {...(draw ? { pathLength: 1, className: 'lg-draw', stroke: fill } : {})}
      />
      <path
        d={NIB_SHINE}
        fill={tone === 'color' ? '#fff' : '#ad4569'}
        {...(draw ? { pathLength: 1, className: 'lg-draw' } : {})}
        opacity={tone === 'color' ? 0.14 : 0.12}
      />
      {shine && (
        <>
          <defs>
            <clipPath id={`c${id}`}>
              <path d={NIB} />
            </clipPath>
            <linearGradient id={`s${id}`} x1="0" x2="1">
              <stop offset="0" stopColor={tone === 'color' ? '#fff' : '#ad4569'} stopOpacity="0" />
              <stop
                offset="0.5"
                stopColor={tone === 'color' ? '#fff' : '#ad4569'}
                stopOpacity={tone === 'color' ? 0.75 : 0.4}
              />
              <stop offset="1" stopColor={tone === 'color' ? '#fff' : '#ad4569'} stopOpacity="0" />
            </linearGradient>
          </defs>
          <g clipPath={`url(#c${id})`}>
            <g transform="skewX(-20)">
              <rect
                className="lg-shine"
                x="55"
                y="40"
                width="16"
                height="110"
                fill={`url(#s${id})`}
              />
            </g>
          </g>
        </>
      )}
    </g>
  );
}

function Word({
  x = 0,
  y = 0,
  tone = 'color',
  draw = false,
}: {
  x?: number;
  y?: number;
  tone?: Tone;
  draw?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y})`} fill="currentColor">
      {WORD.map((d, i) => (
        <path
          key={i}
          d={d}
          {...(draw
            ? {
                pathLength: 1,
                className: 'lg-draw',
                stroke: 'currentColor',
                style: { '--d': `${0.25 + i * 0.13}s` } as CSSProperties,
              }
            : {})}
        />
      ))}
      {/* « I » en exposant, comme une puissance, en lavande (blanc sur fond coloré). */}
      <text
        className={draw ? 'lg-sup' : undefined}
        x="304.5"
        y="96"
        fontFamily="Fraunces, 'Playfair Display', Georgia, serif"
        fontSize="22"
        fontWeight="600"
        fill={tone === 'white' ? '#fff' : BRAND_ROSE}
      >
        III
      </text>
    </g>
  );
}

const TAG_FONT = "Kalam, 'Segoe Print', 'Comic Sans MS', cursive";

interface Props {
  variant?: 'mark' | 'horizontal' | 'stacked';
  /** « white » : sur fond violet. Le mot prend la couleur du texte (currentColor) en « color ». */
  tone?: Tone;
  tagline?: boolean;
  className?: string;
  title?: string;
  draw?: boolean;
  shine?: boolean;
}

export function Logo({
  variant = 'horizontal',
  tone = 'color',
  tagline = false,
  className = 'h-8',
  draw = false,
  shine = false,
  title = 'Rhetor III',
}: Props) {
  const wordColor = tone === 'white' ? 'text-white' : 'text-[#201b33] dark:text-[#efeaff]';
  const tagColor = tone === 'white' ? 'rgba(255,255,255,0.82)' : '#8b85a0';
  if (variant === 'mark')
    return (
      <svg viewBox="52 52 51 86" className={className} role="img" aria-label={title}>
        <Nib tone={tone} draw={draw} shine={shine} />
      </svg>
    );
  if (variant === 'stacked') {
    // Plume centrée au-dessus du mot et de son exposant ; slogan centré sous le seul mot « Rhetor » (x ≈ 208.9) (centre : x ≈ 213.9).
    const h = tagline ? 188 : 158;
    return (
      <svg
        viewBox={`112 ${53 - 2} 221 ${h}`}
        className={`${className} ${wordColor}`}
        role="img"
        aria-label={title}
      >
        <Nib tone={tone} draw={draw} shine={shine} x={145.1} y={0} />
        <Word y={63} tone={tone} draw={draw} />
        {tagline && (
          <text
            x="208.9"
            y="226"
            textAnchor="middle"
            fontFamily={TAG_FONT}
            fontSize="21"
            fill={tagColor}
          >
            {TAGLINE}
          </text>
        )}
      </svg>
    );
  }
  return (
    <svg
      viewBox={`52 51 281 ${tagline ? 116 : 88}`}
      className={`${className} ${wordColor}`}
      role="img"
      aria-label={title}
    >
      <Nib tone={tone} draw={draw} shine={shine} />
      <Word tone={tone} draw={draw} />
      {tagline && (
        <text
          x="209"
          y="155.5"
          textAnchor="middle"
          fontFamily={TAG_FONT}
          fontSize="20"
          fill={tagColor}
        >
          {TAGLINE}
        </text>
      )}
    </svg>
  );
}

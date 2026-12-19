import type { ColorRole } from '@/db/types';

export const COLOR_ROLES: { role: ColorRole; label: string; hint: string }[] = [
  { role: 'term', label: 'Mots principaux', hint: 'Le terme, en titre des cartes' },
  { role: 'definition', label: 'Définition', hint: 'Le texte principal du verso' },
  { role: 'example', label: 'Exemples', hint: 'Phrases, synonymes, origine' },
  { role: 'highlight', label: 'Mot dans les exemples', hint: 'Le terme mis en évidence' },
  {
    role: 'meta',
    label: 'Informations secondaires',
    hint: 'Classe grammaticale, niveau, libellés',
  },
];

export function hexToTriplet(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function tripletToHex(t: string): string {
  const parts = t
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (parts.length < 3 || parts.some((x) => Number.isNaN(x))) return '#000000';
  return (
    '#' +
    parts
      .slice(0, 3)
      .map((x) => Math.round(x).toString(16).padStart(2, '0'))
      .join('')
  );
}

function luminance(hex: string): number {
  const t = hexToTriplet(hex);
  if (!t) return 0;
  const [r, g, b] = t.split(' ').map((x) => {
    const c = Number(x) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG entre deux couleurs hexadécimales. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Couleur effective (palette ou surcharge) d'une variable CSS, lue sur la racine. */
export function readVar(name: string): string {
  return tripletToHex(getComputedStyle(document.documentElement).getPropertyValue(name));
}

/** Normalise une saisie hexadécimale (#abc, abc, #AABBCC…) en « #RRGGBB », ou null si invalide. */
export function normalizeHex(input: string): string | null {
  let h = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h))
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  return /^[0-9a-f]{6}$/i.test(h) ? `#${h.toUpperCase()}` : null;
}

export interface Hsv {
  h: number; // 0–360
  s: number; // 0–1
  v: number; // 0–1
}

export function hexToHsv(hex: string): Hsv {
  const n = parseInt((normalizeHex(hex) ?? '#000000').slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  const to = (u: number) =>
    Math.round((u + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

/** Teintes conseillées, lisibles sur le fond du mode. */
export const SUGGESTED = {
  light: [
    '#1C1B20',
    '#3F3D56',
    '#6352C4',
    '#2F6AA6',
    '#26735A',
    '#52703F',
    '#7D620C',
    '#A84F2B',
    '#AD4569',
    '#5A5578',
  ],
  dark: [
    '#F2F1F5',
    '#C9C6D6',
    '#B7A9F0',
    '#9CC6EE',
    '#8FD8BD',
    '#B2CCA3',
    '#E6D28A',
    '#F2AE8C',
    '#EEAAC1',
    '#BCB7D6',
  ],
};

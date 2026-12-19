export interface PaletteInfo {
  id: string;
  name: string;
  light: { soft: string; accent: string };
  dark: { soft: string; accent: string };
  swatch: string;
}

export const PALETTES: PaletteInfo[] = [
  {
    id: 'lavande',
    name: 'Lavande',
    light: { soft: '#ece8fb', accent: '#6352c4' },
    dark: { soft: '#2a2540', accent: '#b7a9f0' },
    swatch: '#8f7fd9',
  },
  {
    id: 'menthe',
    name: 'Menthe',
    light: { soft: '#e2f5ee', accent: '#26735a' },
    dark: { soft: '#1d302a', accent: '#8fd8bd' },
    swatch: '#5cae8f',
  },
  {
    id: 'peche',
    name: 'Pêche',
    light: { soft: '#fdece3', accent: '#a84f2b' },
    dark: { soft: '#3a2821', accent: '#f2ae8c' },
    swatch: '#d98a66',
  },
  {
    id: 'ciel',
    name: 'Ciel',
    light: { soft: '#e4f0fb', accent: '#2f6aa6' },
    dark: { soft: '#1e2a38', accent: '#9cc6ee' },
    swatch: '#6a9fd3',
  },
  {
    id: 'rose',
    name: 'Rose poudré',
    light: { soft: '#fbe8ee', accent: '#ad4569' },
    dark: { soft: '#3a2129', accent: '#eeaac1' },
    swatch: '#d27a99',
  },
  {
    id: 'sauge',
    name: 'Sauge',
    light: { soft: '#e9efe4', accent: '#52703f' },
    dark: { soft: '#252d21', accent: '#b2cca3' },
    swatch: '#86a675',
  },
  {
    id: 'beurre',
    name: 'Beurre',
    light: { soft: '#fbf3d9', accent: '#7d620c' },
    dark: { soft: '#35301d', accent: '#e6d28a' },
    swatch: '#c4a845',
  },
  {
    id: 'lilas',
    name: 'Lilas gris',
    light: { soft: '#ecebf2', accent: '#5a5578' },
    dark: { soft: '#29283a', accent: '#bcb7d6' },
    swatch: '#8c87ab',
  },
];

/** Couleur de la barre d'état : celle de l'en-tête coloré. */
export const THEME_COLOR: Record<string, { light: string; dark: string }> = {
  lavande: { light: '#806fd2', dark: '#3e356e' },
  menthe: { light: '#49997c', dark: '#20473b' },
  peche: { light: '#c87551', dark: '#603624' },
  ciel: { light: '#558cc3', dark: '#24405e' },
  rose: { light: '#c56788', dark: '#622e3f' },
  sauge: { light: '#749362', dark: '#35442c' },
  beurre: { light: '#ab9031', dark: '#4e4217' },
  lilas: { light: '#7a7699', dark: '#3a3850' },
};

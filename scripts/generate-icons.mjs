// Génère les icônes de l'app (npm run icons) : la plume blanche du logo sur fond violet.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const NIB = "M99.87,112.69l-15.49,23.94h-5.81v-40.3c2.13-.54,3.7-2.47,3.7-4.77,0-2.72-2.21-4.93-4.93-4.93s-4.93,2.21-4.93,4.93c0,2.3,1.57,4.22,3.7,4.77v40.3h-5.81l-15.49-23.94c-2.82-16.9,5.63-38.02,22.53-59.15,16.9,21.12,25.35,42.25,22.53,59.15Z";
const SHINE = "M54.8,112.69c-2.82-16.9,5.63-38.02,22.53-59.15-9.86,22.53-14.08,40.84-12.67,59.15h-9.86Z";
// Centre de la plume dans les coordonnées d'origine.
const CX = 77.34;
const CY = 95.09;

/** scale : taille de la plume ; rounded : coins arrondis (favicon) ou carré plein (icônes système). */
const svg = (scale, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e6a3ba"/><stop offset="1" stop-color="#ad4569"/>
    </linearGradient>
    <radialGradient id="glow" cx="30%" cy="18%" r="75%">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#glow)"/>
  <g transform="translate(256 262) scale(${scale}) translate(${-CX} ${-CY})">
    <path d="${NIB}" fill="#fff"/>
    <path d="${SHINE}" fill="#ad4569" opacity=".12"/>
  </g>
</svg>`;

writeFileSync('public/favicon.svg', svg(3.7, true));
const targets = [
  ['public/pwa-192.png', 192, 3.7, true],
  ['public/pwa-512.png', 512, 3.7, true],
  ['public/apple-touch-icon.png', 180, 3.4, false],
  // Icône « maskable » : Android la découpe en rond, la plume doit rester dans la zone sûre (80 %).
  ['public/maskable-512.png', 512, 2.9, false],
];
for (const [file, size, scale, rounded] of targets) {
  await sharp(Buffer.from(svg(scale, rounded))).resize(size, size).png().toFile(file);
}
console.log('Icônes générées.');

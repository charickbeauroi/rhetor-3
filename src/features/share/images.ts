/**
 * Images à partager ou à enregistrer, dessinées sur un canvas (hors ligne) :
 * résultat d'examen, badge, niveau, carte. Deux formats : carré (publication) et vertical (story).
 */
import { db } from '@/db/db';
import type { BadgeId, Card } from '@/db/types';
import { NIB, NIB_SHINE, WORD } from '@/components/Logo';
import { PALETTES } from '@/styles/palettes';
import { badgeById, badgeImage, RANK_LABEL } from '@/features/progress/badges';
import { LEVELS } from '@/features/progress/levels';

export type ImageFormat = 'carre' | 'story';
export const FORMAT_LABEL: Record<ImageFormat, string> = { carre: 'Carré', story: 'Story' };

const SERIF = "'Fraunces Variable', Fraunces, Georgia, serif";
const SLOGAN = "Kalam, 'Fraunces Variable', Georgia, serif";
const SANS = "'Inter Variable', Inter, -apple-system, 'Segoe UI', system-ui, sans-serif";
const INK = '#201b33';
const MUTED = '#7d7790';

interface Theme {
  accent: string;
  soft: string;
  name: string;
}

async function theme(): Promise<Theme> {
  const s = await db.settings.get('main');
  const p = PALETTES.find((x) => x.id === s?.palette) ?? PALETTES[0];
  return { accent: p.light.accent, soft: p.light.soft, name: s?.profile?.nickname?.trim() || '' };
}

function size(f: ImageFormat) {
  return f === 'carre' ? { W: 1080, H: 1080 } : { W: 1080, H: 1920 };
}

function canvas(f: ImageFormat) {
  const { W, H } = size(f);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return { c, ctx: c.getContext('2d')!, W, H };
}

/** Assombrit une couleur #rrggbb. */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

function background(ctx: CanvasRenderingContext2D, W: number, H: number, t: Theme) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, t.accent);
  g.addColorStop(1, shade(t.accent, 0.62));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Halo doux et fin treillis en losanges, très discrets.
  const r = ctx.createRadialGradient(W * 0.5, H * 0.32, 0, W * 0.5, H * 0.32, W * 0.8);
  r.addColorStop(0, 'rgba(255,255,255,0.22)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1.5;
  for (let x = -H; x < W + H; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Logo blanc (plume + « Rhetor III ») centré horizontalement en (cx, y), hauteur h. */
/** Largeur du logo (plume + mot + exposant), en unités du dessin. */
const LOGO_W = 281;

function logo(ctx: CanvasRenderingContext2D, cx: number, y: number, h: number, color = '#fff') {
  const k = h / 88;
  const w = LOGO_W * k;
  ctx.save();
  ctx.translate(cx - w / 2 - 52 * k, y - 51 * k);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(NIB));
  for (const d of WORD) ctx.fill(new Path2D(d));
  // « I » en exposant.
  ctx.font = `600 22px Fraunces, Georgia, serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('III', 304.5, 96);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = color === '#fff' ? '#000' : '#fff';
  ctx.fill(new Path2D(NIB_SHINE));
  ctx.restore();
}

function nib(ctx: CanvasRenderingContext2D, cx: number, cy: number, h: number, color: string) {
  const k = h / 86;
  ctx.save();
  ctx.translate(cx - (51 * k) / 2 - 52 * k, cy - h / 2 - 52 * k);
  ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(NIB));
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Carte blanche flottante avec ombre douce. */
function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.shadowColor = 'rgba(20, 12, 60, 0.28)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, x, y, w, h, 56);
  ctx.fill();
  ctx.restore();
}

/** Décor F1 : filet intérieur fin et petits losanges sur les bords. */
function f1Frame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  roundRect(ctx, x + 22, y + 22, w - 44, h - 44, 40);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = accent;
  for (const [dx, dy] of [
    [16, 90],
    [w - 16, 90],
    [16, h - 90],
    [w - 16, h - 90],
  ])
    diamond(ctx, x + dx, y + dy, 7);
  ctx.restore();
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fill();
}

function ornament(ctx: CanvasRenderingContext2D, cx: number, y: number, accent: string) {
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(cx - 80, y - 1, 60, 2);
  ctx.fillRect(cx + 20, y - 1, 60, 2);
  ctx.globalAlpha = 0.8;
  diamond(ctx, cx, y, 7);
  ctx.restore();
}

function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'center',
) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

/** Coupe un texte en lignes d'une largeur maximale ; renvoie la hauteur utilisée. */
function wrapText(
  ctx: CanvasRenderingContext2D,
  s: string,
  cx: number,
  y: number,
  maxW: number,
  lineH: number,
  font: string,
  color: string,
  maxLines = 6,
) {
  ctx.font = font;
  const words = s.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, ' …');
  }
  lines.forEach((l, i) => text(ctx, l, cx, y + i * lineH, font, color));
  return lines.length * lineH;
}

/** Taille de police qui fait tenir un texte sur une ligne. */
function fit(
  ctx: CanvasRenderingContext2D,
  s: string,
  maxW: number,
  max: number,
  min: number,
  family: string,
  weight = 500,
) {
  for (let px = max; px > min; px -= 4) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(s).width <= maxW) return px;
  }
  return min;
}

function footer(ctx: CanvasRenderingContext2D, W: number, H: number, f: ImageFormat) {
  const y = H - (f === 'story' ? 150 : 96);
  const h = f === 'story' ? 62 : 52;
  logo(ctx, W / 2, y - 30, h);
  // Slogan centré sous le seul mot « Rhetor » (centre du mot : x = 209 dans le dessin du logo).
  const wordX = W / 2 + (209 - 52 - LOGO_W / 2) * (h / 88);
  text(ctx, 'L’art du discours', wordX, y + 62, `400 34px ${SLOGAN}`, 'rgba(255,255,255,0.8)');
}

function frDate(ts = Date.now()) {
  return new Date(ts).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

async function ready() {
  try {
    await Promise.all([
      document.fonts.load(`500 40px ${SERIF}`),
      document.fonts.load(`600 40px ${SANS}`),
      document.fonts.load(`italic 400 40px ${SERIF}`),
      document.fonts.load(`400 34px ${SLOGAN}`),
    ]);
  } catch {
    /* polices système en secours */
  }
}

function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error('Image'))), 'image/png'),
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

/* ───────────── Résultat d'examen ───────────── */

export async function renderResultImage(
  r: { rate: number; good: number; total: number; points: number; streak: number },
  f: ImageFormat,
): Promise<Blob> {
  await ready();
  const t = await theme();
  const { c, ctx, W, H } = canvas(f);
  background(ctx, W, H, t);
  const story = f === 'story';
  const pw = 860;
  const ph = story ? 900 : 700;
  const px = (W - pw) / 2;
  const py = story ? 470 : 110;
  panel(ctx, px, py, pw, ph);
  f1Frame(ctx, px, py, pw, ph, t.accent);
  const cx = W / 2;
  let y = py + (story ? 150 : 110);
  text(ctx, 'EXAMEN DU JOUR', cx, y, `700 26px ${SANS}`, t.accent);
  y += 44;
  text(ctx, frDate(), cx, y, `400 28px ${SANS}`, MUTED);
  y += story ? 250 : 190;
  text(ctx, `${r.rate} %`, cx, y, `500 ${story ? 210 : 170}px ${SERIF}`, t.accent);
  y += story ? 80 : 64;
  ornament(ctx, cx, y, t.accent);
  y += story ? 90 : 70;
  const head =
    r.rate === 100 ? 'Sans faute !' : r.rate >= 80 ? 'Examen réussi' : 'Un pas de plus chaque jour';
  text(ctx, head, cx, y, `500 46px ${SERIF}`, INK);
  y += story ? 150 : 110;
  const cols = [
    [`${r.good}/${r.total}`, 'bonnes réponses'],
    [`${r.streak}`, 'meilleure série'],
    [`+${r.points}`, 'points'],
  ];
  cols.forEach(([v, l], i) => {
    const x = px + pw * ((i + 0.5) / 3);
    text(ctx, v, x, y, `600 52px ${SANS}`, INK);
    text(ctx, l, x, y + 44, `400 24px ${SANS}`, MUTED);
  });
  if (t.name)
    text(
      ctx,
      t.name,
      cx,
      py + ph + (story ? 110 : 0) - (story ? 0 : -70),
      `500 34px ${SANS}`,
      'rgba(255,255,255,0.92)',
    );
  if (story) text(ctx, 'Mon examen de vocabulaire', cx, 330, `500 58px ${SERIF}`, '#fff');
  footer(ctx, W, H, f);
  return toBlob(c);
}

/* ───────────── Badge ───────────── */

export async function renderBadgeImage(
  id: BadgeId,
  earnedAt: number,
  f: ImageFormat,
): Promise<Blob> {
  await ready();
  const t = await theme();
  const b = badgeById(id);
  const { c, ctx, W, H } = canvas(f);
  const story = f === 'story';
  const trophy = id === 'b9';
  if (trophy) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a2450');
    g.addColorStop(1, '#15122a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const r = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.7);
    r.addColorStop(0, 'rgba(241,207,115,0.35)');
    r.addColorStop(1, 'rgba(241,207,115,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, W, H);
  } else background(ctx, W, H, t);
  const cx = W / 2;
  const img = await loadImage(badgeImage(id));
  const bh = story ? 720 : 520;
  const bw = (bh * 160) / 180;
  const by = story ? 330 : 70;
  // halo
  const halo = ctx.createRadialGradient(cx, by + bh / 2, 0, cx, by + bh / 2, bh * 0.62);
  halo.addColorStop(0, 'rgba(255,255,255,0.35)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, by - 100, W, bh + 200);
  ctx.drawImage(img, cx - bw / 2, by, bw, bh);
  let y = by + bh + (story ? 120 : 70);
  text(
    ctx,
    `BADGE ${RANK_LABEL[b.rank].toUpperCase()}`,
    cx,
    y,
    `700 26px ${SANS}`,
    trophy ? '#f3dc9a' : 'rgba(255,255,255,0.8)',
  );
  y += story ? 110 : 82;
  text(ctx, b.name, cx, y, `500 ${story ? 96 : 78}px ${SERIF}`, trophy ? '#f7e6b5' : '#fff');
  y += story ? 80 : 58;
  y += wrapText(ctx, b.criterion, cx, y, 820, 42, `400 32px ${SANS}`, 'rgba(255,255,255,0.88)', 3);
  y += 18;
  text(
    ctx,
    `${t.name ? `${t.name} · ` : ''}obtenu le ${frDate(earnedAt)}`,
    cx,
    y,
    `500 28px ${SANS}`,
    trophy ? '#c9b98d' : 'rgba(255,255,255,0.72)',
  );
  if (story) text(ctx, 'Nouveau badge !', cx, 210, `500 58px ${SERIF}`, '#fff');
  footer(ctx, W, H, f);
  return toBlob(c);
}

/* ───────────── Niveau ───────────── */

export async function renderLevelImage(
  index: number,
  points: number,
  f: ImageFormat,
): Promise<Blob> {
  await ready();
  const t = await theme();
  const { c, ctx, W, H } = canvas(f);
  background(ctx, W, H, t);
  const story = f === 'story';
  const cx = W / 2;
  const cy = story ? 760 : 400;
  const R = story ? 270 : 220;
  // Anneau des niveaux : un segment par niveau, ceux atteints en blanc.
  const n = LEVELS.length;
  ctx.lineCap = 'round';
  ctx.lineWidth = 22;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n + 0.09;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / n - 0.09;
    ctx.strokeStyle = i <= index ? '#ffffff' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, a1);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, R - 46, 0, Math.PI * 2);
  ctx.fill();
  nib(ctx, cx, cy - 20, story ? 250 : 200, '#ffffff');
  text(ctx, `${index + 1} / ${n}`, cx, cy + R - 70, `600 30px ${SANS}`, 'rgba(255,255,255,0.85)');
  let y = cy + R + (story ? 150 : 110);
  text(ctx, 'MON NIVEAU', cx, y, `700 26px ${SANS}`, 'rgba(255,255,255,0.8)');
  y += story ? 120 : 92;
  text(ctx, LEVELS[index].name, cx, y, `500 ${story ? 120 : 96}px ${SERIF}`, '#fff');
  y += story ? 80 : 62;
  text(
    ctx,
    `${t.name ? `${t.name} · ` : ''}${points.toLocaleString('fr-FR')} points`,
    cx,
    y,
    `500 30px ${SANS}`,
    'rgba(255,255,255,0.8)',
  );
  if (story) text(ctx, 'Je progresse en vocabulaire', cx, 220, `500 54px ${SERIF}`, '#fff');
  footer(ctx, W, H, f);
  return toBlob(c);
}

/* ───────────── Carte ───────────── */

export async function renderCardImage(
  card: Pick<Card, 'term' | 'kind' | 'pos' | 'definition' | 'examples'>,
  f: ImageFormat,
): Promise<Blob> {
  await ready();
  const t = await theme();
  const { c, ctx, W, H } = canvas(f);
  background(ctx, W, H, t);
  const story = f === 'story';
  const pw = story ? 900 : 820;
  const ph = story ? 1000 : 820;
  const px = (W - pw) / 2;
  const py = story ? 430 : 60;
  panel(ctx, px, py, pw, ph);
  f1Frame(ctx, px, py, pw, ph, t.accent);
  const cx = W / 2;
  let y = py + (story ? 170 : 120);
  // pastille du type
  const kind = card.kind === 'citation' ? 'EXPRESSION' : 'MOT';
  ctx.font = `700 22px ${SANS}`;
  const kw = ctx.measureText(kind).width + 44;
  ctx.fillStyle = t.soft;
  roundRect(ctx, cx - kw / 2, y - 34, kw, 48, 24);
  ctx.fill();
  text(ctx, kind, cx, y - 2, `700 22px ${SANS}`, t.accent);
  y += story ? 160 : 115;
  const px1 = fit(ctx, card.term, pw - 160, story ? 112 : 88, 44, SERIF);
  if (px1 <= 48) {
    y += wrapText(ctx, card.term, cx, y, pw - 160, 60, `500 52px ${SERIF}`, t.accent, 3) - 60;
  } else text(ctx, card.term, cx, y, `500 ${px1}px ${SERIF}`, t.accent);
  if (card.pos) {
    y += 54;
    text(ctx, card.pos, cx, y, `italic 400 30px ${SERIF}`, MUTED);
  }
  y += 56;
  ornament(ctx, cx, y, t.accent);
  y += story ? 100 : 80;
  y += wrapText(
    ctx,
    card.definition,
    cx,
    y,
    pw - 180,
    story ? 62 : 50,
    `400 ${story ? 44 : 36}px ${SANS}`,
    INK,
    story ? 5 : 4,
  );
  const ex = card.examples?.[0];
  if (ex) {
    y += story ? 50 : 30;
    wrapText(
      ctx,
      `« ${ex} »`,
      cx,
      y,
      pw - 200,
      story ? 54 : 42,
      `italic 400 ${story ? 38 : 30}px ${SERIF}`,
      MUTED,
      story ? 3 : 2,
    );
  }
  if (story)
    text(
      ctx,
      card.kind === 'citation' ? 'Une expression à retenir' : 'Un mot à retenir',
      cx,
      300,
      `500 60px ${SERIF}`,
      '#fff',
    );
  footer(ctx, W, H, f);
  return toBlob(c);
}

/* ───────────── Concours mondial ───────────── */

const MEDALS = ['#e9b730', '#aeb7c4', '#c98a55'];

export async function renderContestImage(
  r: { score: number; correct: number; total: number; rank: number | null; participants: number },
  f: ImageFormat,
): Promise<Blob> {
  await ready();
  const t = await theme();
  const { c, ctx, W, H } = canvas(f);
  background(ctx, W, H, t);
  const story = f === 'story';
  const pw = 860;
  const ph = story ? 900 : 700;
  const px = (W - pw) / 2;
  const py = story ? 470 : 110;
  panel(ctx, px, py, pw, ph);
  f1Frame(ctx, px, py, pw, ph, t.accent);
  const cx = W / 2;
  let y = py + (story ? 150 : 110);
  text(ctx, 'CONCOURS MONDIAL', cx, y, `700 26px ${SANS}`, t.accent);
  y += 44;
  text(ctx, frDate(), cx, y, `400 28px ${SANS}`, MUTED);
  y += story ? 250 : 190;
  const podium = r.rank !== null && r.rank <= 3;
  const big = r.rank !== null ? (r.rank === 1 ? '1re' : `${r.rank}e`) : `${r.score}`;
  text(
    ctx,
    big,
    cx,
    y,
    `500 ${story ? 210 : 170}px ${SERIF}`,
    podium ? MEDALS[(r.rank ?? 1) - 1] : t.accent,
  );
  y += story ? 80 : 64;
  ornament(ctx, cx, y, t.accent);
  y += story ? 90 : 70;
  const head =
    r.rank === null
      ? 'points au concours du jour'
      : r.rank === 1
        ? 'Première place du jour !'
        : podium
          ? 'Sur le podium du jour !'
          : `place sur ${r.participants} participants`;
  text(ctx, head, cx, y, `500 46px ${SERIF}`, INK);
  y += story ? 150 : 110;
  const cols = [
    [`${r.correct}/${r.total}`, 'bonnes réponses'],
    [`${r.score}`, 'points'],
    [`${r.participants || '—'}`, 'participants'],
  ];
  cols.forEach(([v, l], i) => {
    const x = px + pw * ((i + 0.5) / 3);
    text(ctx, v, x, y, `600 52px ${SANS}`, INK);
    text(ctx, l, x, y + 44, `400 24px ${SANS}`, MUTED);
  });
  if (t.name)
    text(
      ctx,
      t.name,
      cx,
      py + ph + (story ? 110 : 0) - (story ? 0 : -70),
      `500 34px ${SANS}`,
      'rgba(255,255,255,0.92)',
    );
  if (story) text(ctx, 'Même examen pour tout le monde', cx, 330, `500 54px ${SERIF}`, '#fff');
  footer(ctx, W, H, f);
  return toBlob(c);
}

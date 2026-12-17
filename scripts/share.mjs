/**
 * Build the share images: 1200x630 PNG for every case, the veil, the three
 * themes and the act landing. Static files in public/share, no runtime cost.
 * Run: node scripts/share.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import sharp from 'sharp';

await build({
  entryPoints: ['src/data/act3/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  outfile: '/tmp/act3.mjs',
  logLevel: 'silent',
});
const { CASES, ACT3_META } = await import('/tmp/act3.mjs?' + Date.now());

await build({
  entryPoints: ['src/data/acts.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  outfile: '/tmp/acts.mjs',
  logLevel: 'silent',
});
const { SCENES } = await import('/tmp/acts.mjs?' + Date.now());

GlobalFonts.registerFromPath('scripts/fonts/serif.ttf', 'Serif');
GlobalFonts.registerFromPath('scripts/fonts/sans.ttf', 'Sans');

const W = 1200;
const H = 630;
const VOID = '#05070c';
const GOLD = '#d4af37';
const PALE = '#f5e6b8';

const wrap = (ctx, text, max) => {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
};

async function draw({ kicker, title, file }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = VOID;
  ctx.fillRect(0, 0, W, H);

  // a faint band of blue light, low and wide: the same film ground
  const glow = ctx.createRadialGradient(W * 0.28, H * 0.92, 0, W * 0.28, H * 0.92, W * 0.62);
  glow.addColorStop(0, 'rgba(11, 26, 43, 0.85)');
  glow.addColorStop(1, 'rgba(5, 7, 12, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // hairline rules
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(96, 96);
  ctx.lineTo(1104, 96);
  ctx.stroke();

  // kicker
  ctx.fillStyle = 'rgba(212, 175, 55, 0.85)';
  ctx.font = '400 20px Sans';
  ctx.letterSpacing = '6px';
  ctx.fillText(kicker.toUpperCase(), 96, 152);

  // title, sized to fit
  let size = 76;
  let lines = [];
  for (; size >= 40; size -= 4) {
    ctx.font = `300 ${size}px Serif`;
    lines = wrap(ctx, title, 940);
    if (lines.length <= 3) break;
  }
  ctx.fillStyle = PALE;
  ctx.font = `300 ${size}px Serif`;
  const lh = size * 1.14;
  const top = 152 + 96;
  lines.forEach((line, i) => ctx.fillText(line, 96, top + i * lh));

  // foot
  ctx.strokeStyle = 'rgba(245, 230, 184, 0.12)';
  ctx.beginPath();
  ctx.moveTo(96, H - 132);
  ctx.lineTo(1104, H - 132);
  ctx.stroke();

  ctx.letterSpacing = '4px';
  ctx.fillStyle = 'rgba(245, 230, 184, 0.62)';
  ctx.font = '400 20px Sans';
  ctx.fillText('CONSPIRACY THEORY LABS', 96, H - 84);

  ctx.letterSpacing = '1px';
  ctx.fillStyle = 'rgba(212, 175, 55, 0.8)';
  ctx.font = 'italic 300 26px Serif';
  ctx.fillText('Truth first. Then the story.', 96, H - 44);

  // a small palette keeps every image near 16 KB: the ground is nearly flat
  const png = await sharp(canvas.toBuffer('image/png'))
    .png({ palette: true, colours: 16, dither: 0, compressionLevel: 9 })
    .toBuffer();
  writeFileSync(`public/share/${file}.png`, png);
  return png.length;
}

mkdirSync('public/share', { recursive: true });

let total = 0;
const jobs = [
  ...SCENES.map((scene, i) => ({
    file: `scene-${scene.slug}`,
    kicker: `${scene.act} · scene ${i + 1} of ${SCENES.length}`,
    title: scene.title,
  })),
  { file: 'act-three', kicker: 'Act 3', title: ACT3_META.title },
  { file: 'the-veil', kicker: 'Act 3 · The Veil', title: 'The veil' },
  { file: 'sources', kicker: 'Across the thirty cases', title: 'Sources' },
  { file: 'timeline', kicker: 'From Adam to Muhammad', title: 'The timeline' },
  ...ACT3_META.themes.map((t) => ({ file: t.id, kicker: 'Act 3 · The Veil', title: t.title })),
  ...CASES.map((c) => ({
    file: `case-${c.slug}`,
    kicker: ACT3_META.themes.find((t) => t.id === c.theme)?.title ?? 'Act 3',
    title: c.title,
  })),
];

for (const job of jobs) total += await draw(job);

console.log('images', jobs.length, 'total', Math.round((total / 1024 / 1024) * 100) / 100, 'MB');
console.log('serif sample', readFileSync('scripts/fonts/serif.ttf').length > 0);

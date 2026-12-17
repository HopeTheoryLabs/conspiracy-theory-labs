/**
 * Inline the built stylesheet into index.html, so the first paint waits for one
 * file, not two. Run after vite build.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

/** The routes that draw the 3D stage: film scenes (with ayat) and veil rooms (text only). */
function stageRoutes() {
  const scenes = [];
  for (const file of ['src/data/act1.ts', 'src/data/act2.ts']) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/slug: '([^']+)'/g)) scenes.push(m[1]);
  }
  const meta = readFileSync('src/data/act3/meta.ts', 'utf8');
  const themeBlock = meta.match(/themes:\s*\[([\s\S]*?)\]\s*as ThemeMeta/)?.[1] ?? '';
  const themes = [...themeBlock.matchAll(/id: '([^']+)'/g)].map((m) => m[1]);
  return { scenes: [...new Set(scenes)], rooms: [...new Set(['the-veil', 'act-three', ...themes])] };
}

const htmlPath = 'dist/index.html';
let html = readFileSync(htmlPath, 'utf8');

const file = readdirSync('dist/assets').find((f) => f.startsWith('style-') && f.endsWith('.css'));
if (!file) {
  console.log('inline-css: no stylesheet found, skipped');
  process.exit(0);
}

const css = readFileSync(`dist/assets/${file}`, 'utf8');
const link = new RegExp(`<link[^>]+href="/assets/${file}"[^>]*>`);
if (!link.test(html)) {
  console.log('inline-css: link not found, skipped');
  process.exit(0);
}

html = html.replace(link, `<style>${css}</style>`);

/* Preload the app at once, then only what the route needs before it paints:
   the Arabic font on film scenes and, on the veil rooms, the 3D chunk. On a
   scene the 3D chunk waits: the ayah text paints first, then the stage loads.
   Text routes preload the reading room. The hash picks the files, so no page
   asks for the ones it does not use. */
const three = readdirSync('dist/assets').find((f) => f.startsWith('three-') && f.endsWith('.js'));
const room = readdirSync('dist/assets').find((f) => f.startsWith('room-') && f.endsWith('.js'));
const main = readdirSync('dist/assets').find((f) => f.startsWith('index-') && f.endsWith('.js'));
if (three && room && main && !html.includes(`/assets/${three}`)) {
  const { scenes, rooms } = stageRoutes();
  const sceneList = JSON.stringify(scenes).replace(/</g, '\\u003c');
  const roomList = JSON.stringify(rooms).replace(/</g, '\\u003c');
  const script = `<script>(function(){var r=location.hash.replace(/^#\\/?/,'').split(/[?&]/)[0];var sc=!r||${sceneList}.indexOf(r)>=0||/^scene-\\d+$/.test(r);var rm=${roomList}.indexOf(r)>=0;var add=function(rel,href,as,type){var l=document.createElement('link');l.rel=rel;l.crossOrigin='';l.href=href;if(as){l.as=as;if(type)l.type=type}document.head.appendChild(l)};add('modulepreload','/assets/${main}');if(rm)add('modulepreload','/assets/${three}');else if(!sc)add('modulepreload','/assets/${room}');if(sc)add('preload','/fonts/amiri-quran-arabic.woff2','font','font/woff2')})()</script>`;
  html = html.replace('</head>', `  ${script}\n  </head>`);
  console.log('inline-css: preload', main, '(app),', three, '(veil rooms),', room, '(text routes), Arabic font (film scenes)');
}

writeFileSync(htmlPath, html);
console.log('inline-css: inlined', file, Math.round(css.length / 1024) + 'KB');

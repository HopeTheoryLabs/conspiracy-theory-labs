/**
 * Inline the built stylesheet into index.html, so the first paint waits for one
 * file, not two. Run after vite build.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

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

/* three.js is the heavy file. Ask for it while the still frame paints, so its
   download overlaps the first paint instead of waiting for it. */
const three = readdirSync('dist/assets').find((f) => f.startsWith('three-') && f.endsWith('.js'));
if (three && !html.includes(`/assets/${three}`)) {
  html = html.replace('</head>', `<link rel="modulepreload" crossorigin href="/assets/${three}" />\n  </head>`);
  console.log('inline-css: preload', three);
}

writeFileSync(htmlPath, html);
console.log('inline-css: inlined', file, Math.round(css.length / 1024) + 'KB');

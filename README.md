# Conspiracy Theory Labs

An interactive site about world history and conspiracy theories.

**Truth first. Then the story.**

Live: https://conspiracy-theory-labs-9wfzu7.freebuff.site

## What it is

The site takes a claim from history, shows what was revealed, what was recorded and what was only claimed, then shows the gap between them. At every point the reader can ask what would change their mind.

The Quran is the one and only definite source of truth. Adam, Musa, Nuh, Isa and Muhammad form the timeline spine, as the Quran describes them.

## How it is built to be used

- **Three acts.** Act 1 is the beginning. Act 2 follows the prophets. Act 3 is thirty cases in three themes: the hidden past, the hidden hand, the hidden now.
- **Arabic recitation only.** There is no narrator and no voice-over. The Arabic ayah is recited, and the English meaning is shown on screen as text.
- **Every case has the same shape.** The claim, what was first said, what the record holds, the gap, what would change a mind, and the sources.
- **A map and a search.** Places named in the cases are on the map. Search accepts plain words and small spelling mistakes.

## Stack

- Plain TypeScript and DOM, no UI framework. One bundle, no runtime library.
- three.js 0.170 for the 3D scenes, loaded only on the pages that draw them.
- Vite 5.4.21 for the dev server and the build.
- TypeScript 5.9.3, in strict mode.
- Sharp 0.35 for the share images, and Playwright 1.66 with axe-core 4.14 for the checks. Both are dev tools only.
- Fonts are self-hosted as WOFF2. The site asks no other origin for a font.
- The site is static. `deploy/worker.js` is a small Cloudflare Worker that serves the files and adds one route, `/recite`, because the audio CDN sends no CORS header.
- Built and tested with Node 24.

## How to run it

Install the packages from the lockfile:

```
npm ci
```

Start the dev server on port 5173:

```
npm run dev
```

Build for production. This runs the type check, makes the share images, bundles with Vite and inlines the CSS:

```
npm run build
```

The build writes to `dist/`. To look at the built site:

```
npm run preview
```

## Folder structure

- `index.html` — the one page. The routes live in the hash, so the server needs no rewrite rules.
- `src/` — the app: `main.ts` (routing and the reading panel), `style.css`, `quran.ts` (the Quran API), `audio.ts`, `engine/` (the three.js stage), `act3/`, and `data/` (the scenes and the cases).
- `public/` — the files served as they are: fonts, share images, the opening stills, icons, `_headers`, `robots.txt` and `sitemap.xml`.
- `scripts/` — the build helpers and the font subset script.
- `deploy/` — the Cloudflare Worker entry, and `site.manifest.json` at the root tells the host how to run it.

## Sources

- Quran text (Uthmani) and English meaning: https://api.alquran.cloud, using the `quran-uthmani` text and the `en.sahih` translation.
- Recitation: Abdul Basit, murattal. Per-ayah fallback: Mishary Alafasy.

No claim in the site replaces the Quran. Where a case quotes a theory, it is shown as a claim, not as a fact.

## Accessibility and speed

The site targets WCAG 2.2 AA: keyboard use on every page, visible focus, reduced motion respected, and no horizontal scroll at 320 pixels wide. The page loads without a layout jump.

## Repository

This is the official repository, owned by Hope Theory Labs.

- Author: Fahad Ibrahim (Hope), Hope Theory Labs, Dhaka, Bangladesh
- Contact: hopetheorybd@gmail.com
- Personal mirror: https://github.com/FahadIbrahim93/conspiracy-theory-labs

## Licence

All rights reserved. The Quran text and the recitation are not owned by this project and are used under their own terms from the source named above.

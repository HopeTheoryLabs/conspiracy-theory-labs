import { ACT3_META, bySlug, byTheme, CASES, shapeLabel, themeOf } from '../data/act3';
import type { CaseFile } from '../data/act3';
import { PLACES, placesOf } from '../data/act3/places';
import { SOURCE_LINKS } from '../data/act3/sourceLinks';
import type { Place } from '../data/act3/places';
import { LAND_PATH } from '../data/act3/land';
import { ACTS, SCENES } from '../data/acts';
import { fetchAyah } from '../quran';

/**
 * The reading room: the veil, the three themes, and one case at a time.
 * Text only. It never touches the scene engine; it borrows the stage.
 */

type Opts = { go: (hash: string) => void; mark: (key: string | null) => void };

const THEMES = ACT3_META.themes;

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

/** A real link: the route sits in the address, so it can be copied or opened in a new tab. */
const link = (label: string, hash: string) => {
  const a = node('a', 'link', label);
  a.href = hash;
  return a;
};

const SITE = 'https://conspiracy-theory-labs-9wfzu7.freebuff.site';
const HOME_TITLE = 'Conspiracy Theory Labs — Truth first. Then the story.';
const HOME_DESC =
  'A slow timeline of the Quran, scene by scene, then the record and the claims behind thirty conspiracy theories. No verdicts, just what the record shows.';
const SHARE_DEFAULT = '/share/act-three.png';

declare const __BUILD_DATE__: string;

type Head = { title: string; desc: string; image?: string; alt?: string; route?: string; type?: 'article' | 'website' };

/** One route block on the page: BreadcrumbList and, for a case, Article. Never more than one. */
function routeLd(nodes: unknown[] | null): void {
  let el = document.getElementById('ld-route') as HTMLScriptElement | null;
  if (!nodes || !nodes.length) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = 'ld-route';
    document.head.append(el);
  }
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes });
}

const crumbs = (items: [string, string][]): unknown => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, hash], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: `${SITE}/${hash}`,
  })),
});

/** Cut on a word boundary, so a long line ends cleanly. */
const cut = (s: string, max: number): string => {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

/** A short name plus the site name, kept under 60 characters. */
const titled = (name: string): string => `${cut(name, 36)} — Conspiracy Theory Labs`;

const meta = (sel: string): HTMLMetaElement | null =>
  document.querySelector<HTMLMetaElement>(sel);

/**
 * One head per route: title, description, share card and its image.
 * The canonical always points at the bare site root: a hash is not a page.
 */
function setHead(h: Head): void {
  const url = `${SITE}/${h.route ? `#/${h.route}` : ''}`;
  const image = `${SITE}${h.image ?? SHARE_DEFAULT}`;
  const alt = h.alt ?? 'The title card of the site on a dark ground.';

  document.title = h.title;
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${SITE}/`);

  for (const el of [meta('meta[name="description"]'), meta('meta[property="og:description"]'), meta('meta[name="twitter:description"]')]) {
    el?.setAttribute('content', h.desc);
  }
  for (const el of [meta('meta[property="og:title"]'), meta('meta[name="twitter:title"]')]) {
    el?.setAttribute('content', h.title);
  }
  for (const el of [meta('meta[property="og:image"]'), meta('meta[name="twitter:image"]')]) {
    el?.setAttribute('content', image);
  }
  for (const el of [meta('meta[property="og:image:alt"]'), meta('meta[name="twitter:image:alt"]')]) {
    el?.setAttribute('content', alt);
  }
  meta('meta[property="og:url"]')?.setAttribute('content', url);
  meta('meta[property="og:type"]')?.setAttribute('content', h.type ?? 'website');
}

const SVG = 'http://www.w3.org/2000/svg';
const svgNode = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}) => {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

const TINT: Record<string, string> = {
  'hidden-past': '#d4af37',
  'hidden-hand': '#f5e6b8',
  'hidden-now': '#5d7fa6',
};

/* the sources index: every source named in the cases, A to Z, word for word */
const SOURCES: { name: string; cases: CaseFile[] }[] = (() => {
  const map = new Map<string, CaseFile[]>();
  for (const c of CASES) {
    for (const name of c.sources) {
      const list = map.get(name);
      if (list) {
        if (!list.includes(c)) list.push(c);
      } else map.set(name, [c]);
    }
  }
  return [...map.entries()]
    .map(([name, cases]) => ({ name, cases }))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    );
})();

/* the pages that are not a case, a scene or a theme, for the search */
const PAGES: { key: string; href: string; title: string; label: string; text: string }[] = [
  {
    key: 'page:timeline',
    href: '#/timeline',
    title: 'The timeline',
    label: 'Page',
    text: `All ${SCENES.length} scenes in order, grouped by act and prophet, with each ayah reference.`,
  },
  {
    key: 'page:how-it-works',
    href: '#/how-it-works',
    title: 'How this works',
    label: 'Page',
    text: 'Who made this site, how it decides what is true, and what it does not do.',
  },
  {
    key: 'page:sources',
    href: '#/sources',
    title: 'Sources',
    label: 'Page',
    text: 'Every source named in the thirty cases, A to Z, with the cases that cite it.',
  },
];

/* search index: built once, from data already in the chunk */
type Entry = {
  key: string;
  kind: 'case' | 'scene' | 'theme' | 'source' | 'page';
  href: string;
  title: string;
  label: string;
  field: string;
  text: string;
};
let INDEX: Entry[] | null = null;

/** The English meaning of each scene's first ayah, fetched once and kept for the search. */
const SCENE_TEXT: (string | null)[] = SCENES.map(() => null);
let sceneLoading = false;
const sceneWaiters = new Set<() => void>();

function loadSceneTexts(done: () => void): boolean {
  const todo = SCENES.map((scene, i) => ({ i, ref: scene.refs[0] })).filter(({ i }) => !SCENE_TEXT[i]);
  if (!todo.length) return false;
  sceneWaiters.add(done);
  if (sceneLoading) return true;
  sceneLoading = true;
  let at = 0;
  let pending = 0;
  const notify = () => {
    for (const w of sceneWaiters) w();
  };
  const next = () => {
    if (at >= todo.length) {
      if (pending === 0) {
        sceneLoading = false;
        sceneWaiters.clear();
      }
      return;
    }
    const { i, ref } = todo[at++];
    pending += 1;
    fetchAyah(ref)
      .then((a) => {
        SCENE_TEXT[i] = a.english;
        INDEX = null;
        notify();
      })
      .catch(() => {
        /* offline or blocked: the scene still shows its title and note */
      })
      .finally(() => {
        pending -= 1;
        if (at >= todo.length && pending === 0) {
          sceneLoading = false;
          sceneWaiters.clear();
        }
        next();
      });
  };
  for (let k = 0; k < 4; k++) next();
  return true;
}

function index(): Entry[] {
  if (INDEX) return INDEX;
  const rows: Entry[] = [];
  for (const c of [...byTheme('hidden-past'), ...byTheme('hidden-hand'), ...byTheme('hidden-now')]) {
    const theme = THEMES.find((t) => t.id === c.theme);
    const base = {
      key: `case:${c.slug}`,
      kind: 'case' as const,
      href: `#/case-${c.slug}`,
      title: c.title,
      label: theme?.title ?? '',
    };
    rows.push({ ...base, field: 'title', text: c.title });
    /* the route name too, so "jfk" and "wtc7" find their case */
    rows.push({ ...base, field: 'title', text: c.slug.replace(/-/g, ' ') });
    rows.push({ ...base, field: 'claim', text: c.claim });
    rows.push({ ...base, field: 'first', text: c.first });
    c.record.forEach((r) => rows.push({ ...base, field: 'record', text: r }));
    rows.push({ ...base, field: 'gap', text: c.gap });
    rows.push({ ...base, field: 'change', text: c.changeMind });
    c.sources.forEach((s) => rows.push({ ...base, field: 'source', text: s }));
    if (theme) {
      rows.push({ ...base, field: 'theme', text: theme.title });
      rows.push({ ...base, field: 'theme', text: theme.note });
    }
    for (const p of placesOf(c.slug)) {
      rows.push({ ...base, field: 'place', text: `${p.label}, ${p.where}` });
      rows.push({ ...base, field: 'place', text: p.why });
    }
  }
  for (const t of THEMES) {
    const base = { key: `theme:${t.id}`, kind: 'theme' as const, href: `#/${t.id}`, title: t.title, label: 'Theme' };
    rows.push({ ...base, field: 'title', text: t.title });
    rows.push({ ...base, field: 'note', text: t.note });
  }
  SCENES.forEach((scene, i) => {
    const base = {
      key: `scene:${i}`,
      kind: 'scene' as const,
      href: `#/scene-${i + 1}`,
      title: scene.title,
      label: `${scene.act} · Scene ${i + 1}`,
    };
    rows.push({ ...base, field: 'title', text: scene.title });
    rows.push({ ...base, field: 'ref', text: scene.refs[0] });
    rows.push({ ...base, field: 'note', text: scene.note });
    const en = SCENE_TEXT[i];
    if (en) rows.push({ ...base, field: 'meaning', text: en });
  });
  for (const s of SOURCES) {
    rows.push({
      key: `source:${s.name}`,
      kind: 'source',
      href: `#/sources?source=${encodeURIComponent(s.name)}`,
      title: s.name,
      label: 'Source',
      field: 'title',
      text: s.name,
    });
  }
  for (const p of PAGES) {
    rows.push({ ...p, kind: 'page', field: 'title', text: p.title });
    rows.push({ ...p, kind: 'page', field: 'note', text: p.text });
  }
  INDEX = rows;
  return rows;
}

/** Words, for a forgiving match. */
const words = (s: string): string[] => s.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);

/** Edit distance, stopped once it passes max. */
const near = (a: string, b: string, max: number): number => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev: number[] = [];
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
};

/** 0 for an exact phrase, 2 and up for a close or partial word, -1 for no match. */
const scoreOf = (text: string, q: string, qw: string[]): number => {
  const low = text.toLowerCase();
  const at = low.indexOf(q);
  if (at >= 0) return at === 0 ? 0 : 1;
  const tw = words(low);
  let total = 0;
  for (const w of qw) {
    const tol = w.length <= 4 ? 1 : 2;
    let best = tol + 1;
    for (const t of tw) {
      if (t.startsWith(w)) {
        best = 0;
        break;
      }
      const d = near(w, t, tol);
      if (d < best) best = d;
    }
    if (best > tol) return -1;
    total += best;
  }
  return 2 + total;
};

/** A short window of a long line, kept around the match. */
function clip(text: string, q: string, max = 130): string {
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (text.length <= max && at <= 60) return text;
  let start = at > 70 ? at - 55 : 0;
  if (start > 0) {
    const sp = text.indexOf(' ', start);
    if (sp >= 0 && sp < start + 20) start = sp + 1;
  }
  let end = Math.min(text.length, start + max);
  if (end < text.length) {
    const sp = text.lastIndexOf(' ', end);
    if (sp > start + 40) end = sp;
  }
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

/** The line under a result: the English meaning for a scene, the matched text for a case. */
function lineOf(e: Entry, q: string): string {
  if (e.kind === 'scene') {
    const i = Number(e.key.slice(6));
    const en = SCENE_TEXT[i];
    if (en) return clip(en, q);
    return SCENES[i].note;
  }
  /* a title hit would only repeat the title: show the case claim or theme note instead */
  if (e.field === 'title') {
    if (e.kind === 'case') {
      const c = bySlug(e.key.slice(5));
      if (c) return clip(c.claim, q);
    }
    if (e.kind === 'theme') {
      const t = THEMES.find((x) => x.id === e.key.slice(6));
      if (t) return clip(t.note, q);
    }
    if (e.kind === 'source') {
      const s = SOURCES.find((x) => x.name === e.title);
      if (s) return `Cited in ${s.cases.map((c) => c.title).join(' · ')}`;
    }
    if (e.kind === 'page') {
      const p = PAGES.find((x) => x.href === e.href);
      if (p) return clip(p.text, q);
    }
  }
  return clip(e.text, q);
}

/** The few titles closest to what was typed: cases, themes and scenes together. */
function nearestEntries(qw: string[]): Entry[] {
  const pool: Entry[] = [];
  const seen = new Set<string>();
  for (const e of index()) {
    if (e.field !== 'title') continue;
    if (seen.has(e.key)) continue;
    seen.add(e.key);
    pool.push(e);
  }
  const dist = (e: Entry): number => {
    let best = 99;
    for (const w of qw) for (const t of words(e.title)) best = Math.min(best, near(w, t, 4));
    return best;
  };
  return pool
    .map((e) => ({ e, d: dist(e) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 5)
    .map((x) => x.e);
}

export class Room {
  private root: HTMLElement;
  private opts: Opts | null = null;
  private raw = '';
  private shown = 0;
  private timer = 0;
  private cleanup: (() => void) | null = null;
  private focusSearch = false;
  private reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** True when the room is scrolled to its end: the bottom fade then steps aside. */
  private markEnd = (): void => {
    const r = this.root;
    if (r.hidden) return;
    r.classList.toggle('at-end', r.scrollHeight - r.scrollTop - r.clientHeight < 8);
  };

  constructor(root: HTMLElement) {
    this.root = root;
    root.addEventListener('scroll', this.markEnd, { passive: true });
    window.addEventListener('resize', this.markEnd);
    /* "/" from anywhere on a room page jumps to the search box. */
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.root.hidden) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      e.preventDefault();
      if (this.raw === 'search') {
        const box = this.root.querySelector<HTMLInputElement>('.search-input');
        if (box) {
          box.focus();
          return;
        }
      }
      this.focusSearch = true;
      this.go('#/search');
    });
    new MutationObserver(() => window.requestAnimationFrame(this.markEnd)).observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  show(raw: string, opts: Opts): void {
    const qAt = raw.indexOf('?');
    const base = qAt < 0 ? raw : raw.slice(0, qAt);
    const query = qAt < 0 ? '' : raw.slice(qAt + 1);
    this.opts = opts;
    this.raw = base;
    window.clearTimeout(this.timer);
    this.cleanup?.();
    this.cleanup = null;
    this.root.hidden = false;
    this.root.scrollTop = 0;

    this.headFor(base);
    this.ldFor(base);
    window.requestAnimationFrame(this.markEnd);
    if (base === 'how-it-works') this.howItWorks();
    else if (base === 'the-veil') this.veil();
    else if (base === 'act-three') this.landing();
    else if (base === 'sources') this.sources(query);
    else if (base === 'timeline') this.timeline();
    else if (base === 'map') this.map(query);
    else if (base === 'search') this.search(query);
    else if (THEMES.some((t) => t.id === base)) this.theme(base);
    else {
      const found = bySlug(base.replace(/^case-/, ''));
      if (found) this.caseView(found);
      else this.notFound();
    }
  }

  /* -------------------------------------------------------------- not here */

  private notFound(): void {
    const { body, foot } = this.frame();
    this.head('', 'This page is not here', 'The link may be old, or the address may have a typo.');
    this.opts?.mark(null);
    const row = node('div', 'not-found');
    row.append(link('the opening scene ›', '#/throne-over-water'));
    row.append(link('the cases ›', '#/act-three'));
    row.append(link('the map ›', '#/map'));
    row.append(link('how this works ›', '#/how-it-works'));
    body.append(row);
    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.cleanup?.();
    this.cleanup = null;
    this.root.hidden = true;
    this.root.replaceChildren();
    routeLd(null);
    setHead({ title: HOME_TITLE, desc: HOME_DESC });
  }

  /** Structured data for this route, from facts the page shows. */
  private ldFor(raw: string): void {
    const t = THEMES.find((x) => x.id === raw);
    if (t) {
      routeLd([crumbs([['Conspiracy Theory Labs', ''], [t.title, `#/${t.id}`]])]);
      return;
    }
    const c = raw.startsWith('case-') ? bySlug(raw.slice(5)) : undefined;
    if (c) {
      const theme = THEMES.find((x) => x.id === c.theme);
      const url = `${SITE}/#/case-${c.slug}`;
      routeLd([
        crumbs([
          ['Conspiracy Theory Labs', ''],
          [theme?.title ?? 'Act 3 · The Veil', `#/${c.theme}`],
          [c.title, `#/case-${c.slug}`],
        ]),
        {
          '@type': 'Article',
          headline: c.title,
          description: c.claim,
          image: `${SITE}/share/case-${c.slug}.png`,
          datePublished: __BUILD_DATE__,
          dateModified: __BUILD_DATE__,
          inLanguage: 'en',
          url,
          mainEntityOfPage: { '@type': 'WebPage', '@id': url },
          isPartOf: { '@id': `${SITE}/#website` },
          publisher: { '@type': 'Organization', name: 'Conspiracy Theory Labs', url: `${SITE}/` },
        },
      ]);
      return;
    }
    routeLd(null);
  }

  private headFor(raw: string): void {
    if (raw === 'how-it-works') {
      return setHead({
        title: 'How this works — Conspiracy Theory Labs',
        desc: 'What Conspiracy Theory Labs is: the three marks a case can carry, the five parts of a case, where the words come from, what the site does not do, and who made it.',
        route: raw,
      });
    }
    if (raw === 'timeline') {
      return setHead({
        title: titled('The timeline'),
        desc: `All ${SCENES.length} scenes in order, grouped by act and prophet, with each ayah reference.`,
        image: '/share/timeline.png',
        alt: 'The title card of the timeline, on a dark ground.',
        route: raw,
      });
    }
    if (raw === 'sources') {
      return setHead({
        title: titled('Sources'),
        desc: 'Every source named in the thirty cases, A to Z, with the cases that cite it.',
        image: '/share/sources.png',
        alt: 'The title card of the sources index, on a dark ground.',
        route: raw,
      });
    }
    if (raw === 'the-veil') {
      return setHead({
        title: titled('The Veil'),
        desc: ACT3_META.subtitle,
        image: '/share/the-veil.png',
        alt: 'The title card of The Veil, on a dark ground.',
        route: raw,
      });
    }
    if (raw === 'act-three') {
      return setHead({
        title: titled('The cases'),
        desc: cut(ACT3_META.note, 150),
        alt: 'The title card of Act 3, The Veil, on a dark ground.',
        route: raw,
      });
    }
    if (raw === 'map') {
      return setHead({
        title: titled('The map'),
        desc: 'The dots are where the record sits, not where a claim is true.',
        route: raw,
      });
    }
    if (raw === 'search') {
      return setHead({
        title: titled('Search'),
        desc: 'The scenes, the cases, the record and the places.',
        route: raw,
      });
    }
    const t = THEMES.find((x) => x.id === raw);
    if (t) {
      return setHead({
        title: titled(t.title),
        desc: cut(t.note, 150),
        image: `/share/${t.id}.png`,
        alt: `The title card of ${t.title}, on a dark ground.`,
        route: raw,
      });
    }
    const c = raw.startsWith('case-') ? bySlug(raw.slice(5)) : undefined;
    if (c) {
      return setHead({
        title: titled(c.title),
        desc: cut(c.claim, 150),
        image: `/share/case-${c.slug}.png`,
        alt: `The title card of ${c.title}, on a dark ground.`,
        route: raw,
        type: 'article',
      });
    }
    return setHead({
      title: titled('This page is not here'),
      desc: 'The link may be old, or the address may have a typo.',
    });
  }

  /** Left and right move inside the act. Returns true when the key was used. */
  key(e: KeyboardEvent): boolean {
    if (e.key === 'Escape') {
      if (this.raw.startsWith('case-')) {
        const c = bySlug(this.raw.replace(/^case-/, ''));
        if (c) this.go(`#/${c.theme}`);
        return true;
      }
      if (this.raw !== 'the-veil') {
        this.go('#/the-veil');
        return true;
      }
      return false;
    }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return false;
    const d = e.key === 'ArrowRight' ? 1 : -1;
    if (this.raw.startsWith('case-')) {
      const c = bySlug(this.raw.replace(/^case-/, ''));
      if (!c) return false;
      const list = byTheme(c.theme);
      const i = (list.findIndex((x) => x.slug === c.slug) + d + list.length) % list.length;
      this.go(`#/case-${list[i].slug}`);
      return true;
    }
    if (THEMES.some((t) => t.id === this.raw)) {
      const i = THEMES.findIndex((t) => t.id === this.raw) + d;
      if (i >= 0 && i < THEMES.length) this.go(`#/${THEMES[i].id}`);
      return true;
    }
    return false;
  }

  private go(hash: string): void {
    this.opts?.go(hash);
  }

  private frame(): { body: HTMLElement; foot: HTMLElement } {
    this.root.replaceChildren();
    const head = node('header', 'room-head');
    head.id = 'room-head';
    this.root.append(head, node('div', 'room-body'), node('footer', 'room-foot'));
    return {
      body: this.root.querySelector('.room-body') as HTMLElement,
      foot: this.root.querySelector('.room-foot') as HTMLElement,
    };
  }

  private head(kicker: string, title: string, note?: string): void {
    const head = this.root.querySelector('.room-head') as HTMLElement;
    head.replaceChildren();
    if (kicker) head.append(node('p', 'room-kicker', kicker));
    head.append(node('h1', 'room-title', title));
    if (note) head.append(node('p', 'room-note', note));
  }

  /* ---------------------------------------------------------------- method */

  private howItWorks(): void {
    const { body, foot } = this.frame();
    this.head(
      'The method',
      'How this works',
      'Who made this site, how it decides what is true, and what it does not do.',
    );
    this.opts?.mark(null);

    const section = (label: string, blocks: string[]): HTMLElement => {
      const sec = node('section', 'sec method-sec');
      sec.append(node('p', 'sec-label', label));
      for (const text of blocks) sec.append(node('p', 'sec-text', text));
      body.append(sec);
      return sec;
    };

    const row = (label: string, text: string): HTMLElement => {
      const wrap = node('div', 'rung shown');
      wrap.append(node('p', 'rung-label', label), node('p', 'rung-text', text));
      return wrap;
    };

    section('What this site is', [
      'Conspiracy Theory Labs is an interactive reading of the stories people argue about, from Adam to Muhammad.',
      'The Quran is the only definite source of truth here. Every other line is placed beside it and named.',
    ]);

    const ladder = section('The ladder', ['The site keeps three kinds of statement apart: revealed, recorded and claimed.']);
    for (const r of ACT3_META.ladder) ladder.append(row(r.label, r.text));

    const shape = section('The shape of a case', ['A case has five parts, always in this order. Its sources come last.']);
    for (const f of ACT3_META.caseShape) {
      if (f.id === 'sources') continue;
      shape.append(row(f.label, f.text ?? 'What is said, in one line.'));
    }

    const words = section('Where the words come from', [
      'The Arabic text and the English meaning come from the Quran.',
      'When a line about the Quran is quoted, a person reviews it before it goes live.',
      'Every case names its sources. The sources are documents, papers and archives a reader can open.',
    ]);
    const allSources = node('p', 'method-more');
    allSources.append(link('every source named in the cases, A to Z ›', '#/sources'));
    const allScenes = node('p', 'method-more');
    allScenes.append(link('the timeline, Adam to Muhammad ›', '#/timeline'));
    words.append(allSources, allScenes);

    const not = section('What this site does not do', []);
    const ul = node('ul', 'src method-list');
    for (const line of [
      'It does not tell you what to believe.',
      'It does not use a narrator.',
      'It does not add a voice over the recitation.',
      'It does not claim the Quran says more than it says.',
    ]) {
      ul.append(node('li', undefined, line));
    }
    not.append(ul);

    const who = section('Who made it', ['Hope Theory Labs.']);
    who.append(node('p', 'tagline', 'Truth first. Then the story.'));

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the cases ›', '#/act-three'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));
  }

  /* --------------------------------------------------------------- sources */

  private sources(query = ''): void {
    const { body, foot } = this.frame();
    this.head(
      'Across the thirty cases',
      'Sources',
      'Every source named in the thirty cases, A to Z, with the cases that cite it.',
    );
    this.opts?.mark(null);

    const list = node('ul', 'source-list');
    const items: HTMLElement[] = [];
    for (const s of SOURCES) {
      const item = node('li', 'source-item');
      item.dataset.source = s.name;
      items.push(item);
      const name = node('p', 'source-name', s.name);
      const url = SOURCE_LINKS[s.name];
      if (url) {
        const read = node('a', 'source-read', 'Read it');
        read.href = url;
        read.target = '_blank';
        read.rel = 'noopener';
        read.setAttribute('aria-label', `Read it: ${s.name} (opens in a new tab)`);
        name.append(read);
      }
      item.append(name);
      const cite = node('p', 'source-cite');
      cite.append(node('span', 'source-cite-label', 'Cited in'));
      s.cases.forEach((c, k) => {
        if (k) cite.append(node('span', 'source-sep', ' · '));
        const a = node('a', 'source-case', c.title);
        a.href = `#/case-${c.slug}`;
        cite.append(a);
      });
      item.append(cite);
      list.append(item);
    }
    body.append(list);

    /* A link from a case asks for one source: scroll to it and light it briefly. */
    const wanted = new URLSearchParams(query).get('source');
    if (wanted) {
      const target = items.find((it) => it.dataset.source === wanted);
      if (target) {
        window.requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'center', behavior: this.reduce.matches ? 'auto' : 'smooth' });
          target.classList.add('found');
          this.timer = window.setTimeout(() => target.classList.remove('found'), 2800);
        });
      }
    }

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the cases ›', '#/act-three'));
    foot.append(link('the map', '#/map'));
    foot.append(link('search', '#/search'));
  }

  /* --------------------------------------------------------------- timeline */

  private timeline(): void {
    const { body, foot } = this.frame();
    this.head(
      'From Adam to Muhammad',
      'The timeline',
      `All ${SCENES.length} scenes in order, grouped by act and prophet, with each ayah reference.`,
    );
    this.opts?.mark(null);

    let n = 0;
    const ol = node('ol', 'timeline');
    for (const act of ACTS) {
      const group = node('li', 'tl-group');
      group.append(node('p', 'tl-group-label', act.label));
      const scenes = node('ol', 'tl-scenes');
      for (const scene of act.scenes) {
        n += 1;
        const item = node('li', 'tl-item');
        const a = node('a', 'tl-title', scene.title);
        a.href = `#/scene-${n}`;
        const refs = node('p', 'tl-refs');
        scene.refs.forEach((ref, k) => {
          if (k) refs.append(node('span', 'tl-sep', '·'));
          refs.append(node('span', 'tl-ref', ref));
        });
        item.append(a, refs);
        scenes.append(item);
      }
      group.append(scenes);
      ol.append(group);
    }
    body.append(ol);

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the cases ›', '#/act-three'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the map', '#/map'));

    const share = node('button', 'link share', 'share the timeline');
    share.type = 'button';
    const said = node('span', 'share-note');
    share.addEventListener('click', () => {
      const url = `${location.origin}${location.pathname}#/timeline`;
      void this.shareCard(url, 'The timeline', `The timeline — ${url}`, '/share/timeline.png', 'conspiracy-theory-labs-timeline.png', said);
    });
    foot.append(share, said);
  }

  /* ------------------------------------------------------------------ veil */

  private veil(): void {
    const meta = ACT3_META;
    const { body, foot } = this.frame();
    this.head('Act 3 · The Veil', meta.title, meta.subtitle);
    this.opts?.mark('the-veil');

    const rungs = meta.ladder.map((rung) => {
      const wrap = node('div', 'rung');
      wrap.append(node('p', 'rung-label', rung.label), node('p', 'rung-text', rung.text));
      body.append(wrap);
      return wrap;
    });

    body.append(node('p', 'veil-note', 'Three ways to read a statement. Then thirty cases, in three themes.'));
    const tlMore = node('p', 'veil-more');
    tlMore.append(link('the timeline, Adam to Muhammad ›', '#/timeline'));
    body.append(tlMore);

    const open = node('a', 'link reveal', 'open the cases ›');
    open.href = '#/act-three';
    foot.append(open);
    foot.append(link('search the cases', '#/search'));
    foot.append(link('how this works', '#/how-it-works'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));

    const showAll = () => {
      window.clearTimeout(this.timer);
      rungs.forEach((r) => r.classList.add('shown'));
      open.classList.add('shown');
      this.shown = rungs.length;
    };

    const next = () => {
      if (this.shown >= rungs.length) return;
      rungs[this.shown].classList.add('shown');
      this.shown += 1;
      if (this.shown === rungs.length) open.classList.add('shown');
      else this.timer = window.setTimeout(next, 2800);
    };

    this.shown = 0;
    if (this.reduce.matches) showAll();
    else this.timer = window.setTimeout(next, 600);

    body.addEventListener('click', () => {
      if (this.reduce.matches || this.shown >= rungs.length) return;
      showAll();
    });
  }

  /* --------------------------------------------------------------- landing */

  private landing(): void {
    const meta = ACT3_META;
    const { body, foot } = this.frame();
    this.head('Act 3 · The Veil', meta.title, meta.note);
    this.opts?.mark(null);

    const list = node('div', 'theme-list');
    for (const t of THEMES) {
      const row = node('a', 'theme-row');
      row.href = `#/${t.id}`;
      row.append(node('span', 'theme-title', t.title), node('span', 'theme-note', t.note));
      list.append(row);
    }
    body.append(list);

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the map', '#/map'));
    foot.append(link('search', '#/search'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));
  }

  /* ----------------------------------------------------------------- theme */

  private theme(id: string): void {
    const t = THEMES.find((x) => x.id === id);
    if (!t) return this.landing();
    const cases = byTheme(id);
    const { body, foot } = this.frame();
    this.head('Act 3 · The Veil', t.title, t.note);
    this.opts?.mark(id);

    const list = node('ul', 'case-list');
    for (const c of cases) {
      const item = node('li');
      const b = node('a', 'case-row', c.title);
      b.href = `#/case-${c.slug}`;
      item.append(b);
      list.append(item);
    }
    body.append(list);

    foot.append(link('‹ the veil', '#/the-veil'));
    const themeAt = THEMES.findIndex((x) => x.id === id);
    const prevTheme = THEMES[(themeAt - 1 + THEMES.length) % THEMES.length];
    const nextTheme = THEMES[(themeAt + 1) % THEMES.length];
    foot.append(link(`‹ ${prevTheme.title}`, `#/${prevTheme.id}`));
    foot.append(link(`${nextTheme.title} ›`, `#/${nextTheme.id}`));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));

    const share = node('button', 'link share', 'share this theme');
    share.type = 'button';
    const said = node('span', 'share-note');
    share.addEventListener('click', () => {
      const url = `${location.origin}${location.pathname}#/${t.id}`;
      void this.shareCard(url, t.title, `${t.title} — ${url}`, `/share/${t.id}.png`, `conspiracy-theory-labs-${t.id}.png`, said);
    });
    foot.append(share, said);
  }

  /* ------------------------------------------------------------------- map */

  private map(query = ''): void {
    const { body, foot } = this.frame();
    this.head(
      'Act 3 · The Veil',
      'The map',
      'The dots are where the record sits, not where a claim is true.',
    );
    this.opts?.mark('map');

    const view = node('div', 'map-view');
    const svg = svgNode('svg', {
      viewBox: '0 0 360 180',
      class: 'map-svg',
      role: 'group',
      'aria-label': 'World map of the places where the record sits',
    });

    const grid = svgNode('g', { class: 'map-grid' });
    for (let lon = -150; lon <= 150; lon += 30) {
      grid.append(svgNode('line', { x1: String(180 + lon), y1: '0', x2: String(180 + lon), y2: '180' }));
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      grid.append(svgNode('line', { x1: '0', y1: String(90 - lat), x2: '360', y2: String(90 - lat) }));
    }
    svg.append(grid);

    svg.append(svgNode('path', { d: LAND_PATH, class: 'map-land', transform: 'translate(180 90)' }));

    const detail = node('div', 'map-detail');
    detail.setAttribute('aria-live', 'polite');
    const hint = node('p', 'map-hint', 'Tap a dot to read the place, then open its case.');

    const markers = svgNode('g', { class: 'map-marks' });
    svg.append(markers);

    const owner = new Map<Element, Place[]>();
    const groupOf = new Map<Place, Place[]>();
    let selected: Place | null = null;
    let picking: Place[] | null = null;

    const paint = () => {
      owner.forEach((places, el) => {
        el.classList.toggle('sel', selected !== null && places.includes(selected));
      });
    };

    const show = (p: Place) => {
      selected = p;
      picking = null;
      detail.replaceChildren();
      detail.append(
        node('p', 'map-label', p.label),
        node('p', 'map-where', p.where),
        node('p', 'map-why', p.why),
      );
      const c = bySlug(p.slug);
      if (c) detail.append(link(`open the case: ${c.title} ›`, `#/case-${c.slug}`));
      const group = groupOf.get(p);
      let back: HTMLButtonElement | null = null;
      if (group && group.length > 1) {
        back = node('button', 'map-back', `‹ all ${group.length} places here`);
        back.type = 'button';
        back.addEventListener('click', () => choose(group, true));
        detail.append(back);
      }
      detail.classList.add('on');
      paint();
      if (back) back.focus({ preventScroll: true });
    };

    const choose = (group: Place[], focusFirst = true) => {
      selected = null;
      picking = group;
      detail.replaceChildren();
      const list = node('div', 'map-picks');
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', `${group.length} places close together: choose one`);
      list.append(
        node('p', 'map-picks-title', `${group.length} places sit close together here. Choose one:`),
      );
      const ordered = [...group].sort(
        (a, b) => a.label.localeCompare(b.label) || a.slug.localeCompare(b.slug) || a.why.localeCompare(b.why),
      );
      for (const p of ordered) {
        const b = node('button', 'map-pick');
        b.type = 'button';
        b.dataset.slug = p.slug;
        b.dataset.label = p.label;
        b.append(node('span', 'map-pick-label', p.label), node('span', 'map-pick-where', p.where));
        const c = bySlug(p.slug);
        if (c) b.append(node('span', 'map-pick-case', c.title));
        b.addEventListener('click', () => show(p));
        list.append(b);
      }
      detail.append(list);
      detail.classList.add('on');
      paint();
      if (focusFirst) {
        const first = list.querySelector<HTMLButtonElement>('.map-pick');
        first?.focus({ preventScroll: true });
      }
    };

    /* Dots closer than a thumb can separate are one numbered marker. The reader
       taps it and picks the place from a small list. Distances are in screen
       pixels at the current width, so a wider map separates more dots. */
    const SEP_PX = 20;
    const groupsFor = (): Place[][] => {
      const width = svg.getBoundingClientRect().width || 360;
      const scale = Math.max(0.1, width / 360);
      const groups: Place[][] = [];
      const used = new Set<number>();
      PLACES.forEach((p, i) => {
        if (used.has(i)) return;
        used.add(i);
        const g = [p];
        PLACES.forEach((q, j) => {
          if (used.has(j)) return;
          if (Math.hypot((q.lon - p.lon) * scale, (q.lat - p.lat) * scale) < SEP_PX) {
            used.add(j);
            g.push(q);
          }
        });
        groups.push(g);
      });
      return groups;
    };

    const render = () => {
      owner.clear();
      groupOf.clear();
      markers.replaceChildren();
      const groups = groupsFor();
      for (const g of groups) {
        for (const p of g) groupOf.set(p, g);
        if (g.length === 1) {
          const p = g[0];
          const dot = svgNode('circle', {
            cx: String(180 + p.lon),
            cy: String(90 - p.lat),
            r: '1.9',
            fill: TINT[themeOf(p.slug)] ?? '#d4af37',
            class: 'map-dot',
            tabindex: '0',
            role: 'button',
            'aria-label': `Map dot: ${p.label}, ${p.where}`,
          });
          dot.dataset.slug = p.slug;
          dot.dataset.label = p.label;
          dot.addEventListener('click', () => show(p));
          dot.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              show(p);
            }
          });
          owner.set(dot, g);
          markers.append(dot);
        } else {
          const x = 180 + g[0].lon;
          const y = 90 - g[0].lat;
          const r = g.length > 9 ? 8.4 : 7.2;
          const c = svgNode('g', {
            class: 'map-cluster',
            tabindex: '0',
            role: 'button',
            'aria-label': `Map group marker: ${g.length} places sit close together: ${g.map((p) => `${p.label}, ${p.where}`).join('; ')}. Choose one.`,
          });
          c.dataset.slug = g[0].slug;
          c.dataset.label = g[0].label;
          c.append(svgNode('circle', { cx: String(x), cy: String(y), r: String(r + 6), class: 'map-cluster-hit' }));
          c.append(svgNode('circle', { cx: String(x), cy: String(y), r: String(r), class: 'map-cluster-dot', fill: '#f5e6b8' }));
          const count = svgNode('text', {
            x: String(x),
            y: String(y),
            class: 'map-cluster-count',
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
          });
          count.textContent = String(g.length);
          c.append(count);
          c.addEventListener('click', () => choose(g));
          c.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              choose(g);
            }
          });
          owner.set(c, g);
          markers.append(c);
        }
      }
      hint.textContent = groups.some((g) => g.length > 1)
        ? 'Tap a dot to read the place. A numbered marker holds places that sit close together.'
        : 'Tap a dot to read the place, then open its case.';
      paint();
    };

    render();

    let lastW = svg.getBoundingClientRect().width;
    let raf = 0;
    const onResize = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => {
        const w = svg.getBoundingClientRect().width;
        if (Math.abs(w - lastW) < 1) return;
        lastW = w;
        if (picking) {
          const again = picking.map((p) => groupOf.get(p)).find(Boolean);
          render();
          if (again && again.length > 1) choose(again, false);
        } else {
          render();
        }
      });
    };
    window.addEventListener('resize', onResize);
    this.cleanup = () => {
      window.removeEventListener('resize', onResize);
      window.cancelAnimationFrame(raf);
    };

    const legend = node('div', 'map-legend');
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', 'Map legend: dot colour shows the theme');
    for (const t of THEMES) {
      const item = node('span', 'legend-item');
      const mark = node('span', 'legend-mark');
      mark.setAttribute('aria-hidden', 'true');
      mark.style.background = TINT[t.id] ?? '#d4af37';
      item.append(mark, node('span', 'legend-text', t.title));
      legend.append(item);
    }

    view.append(svg, legend, hint, detail);
    body.append(view);

    /* A link from a case can open the map at one place: #/map?place=...&case=... */
    const params = new URLSearchParams(query);
    const placeLabel = params.get('place');
    if (placeLabel) {
      const caseSlug = params.get('case');
      const p = PLACES.find((x) => x.label === placeLabel && (!caseSlug || x.slug === caseSlug));
      if (p) {
        show(p);
        detail.scrollIntoView({ block: 'nearest' });
      }
    }

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('search ›', '#/search'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));
  }

  /* ---------------------------------------------------------------- search */

  private search(query = ''): void {
    const { body, foot } = this.frame();
    this.head('Act 3 · The Veil', 'Search', 'Scenes, cases, themes, places, sources and pages.');
    this.opts?.mark('search');

    const wrap = node('div', 'search-view');
    const field = node('div', 'search-field');
    const input = node('input', 'search-input');
    const initial = new URLSearchParams(query).get('q') ?? '';
    if (initial) input.value = initial;
    input.type = 'search';
    input.placeholder = 'a word, a place, a name';
    input.setAttribute('aria-label', 'Search the site');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('aria-keyshortcuts', '/');
    input.autocomplete = 'off';
    input.spellcheck = false;
    const keyHint = node('kbd', 'search-key', '/');
    keyHint.setAttribute('aria-hidden', 'true');
    field.append(input, keyHint);

    const note = node('p', 'search-note');
    note.setAttribute('role', 'status');
    const count = node('span', 'sr-only');
    count.setAttribute('role', 'status');
    const hits = node('div', 'hits');
    hits.id = 'search-hits';
    hits.setAttribute('role', 'listbox');
    hits.setAttribute('aria-label', 'Search results');
    input.setAttribute('aria-controls', 'search-hits');
    wrap.append(field, note, count, hits);
    body.append(wrap);

    let rows: HTMLAnchorElement[] = [];
    let active = -1;

    const addMarked = (line: HTMLElement, text: string, q: string) => {
      const at = q ? text.toLowerCase().indexOf(q) : -1;
      if (at < 0) {
        line.append(document.createTextNode(text));
        return;
      }
      if (at > 0) line.append(document.createTextNode(text.slice(0, at)));
      line.append(node('mark', undefined, text.slice(at, at + q.length)));
      if (at + q.length < text.length) line.append(document.createTextNode(text.slice(at + q.length)));
    };

    const highlight = (n: number, scroll = true) => {
      if (!rows.length) {
        active = -1;
        input.removeAttribute('aria-activedescendant');
        return;
      }
      active = Math.max(0, Math.min(rows.length - 1, n));
      rows.forEach((r, i) => {
        r.classList.toggle('active', i === active);
        r.setAttribute('aria-selected', i === active ? 'true' : 'false');
      });
      input.setAttribute('aria-activedescendant', rows[active].id);
      if (scroll) rows[active].scrollIntoView({ block: 'nearest' });
    };

    const addRow = (e: Entry, text: string, q: string) => {
      const row = node('a', 'hit');
      row.href = e.href;
      row.id = `hit-${rows.length}`;
      row.dataset.kind = e.kind;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.tabIndex = -1;
      const head = node('span', 'hit-head');
      head.append(node('span', 'hit-title', e.title), node('span', 'hit-theme', e.label));
      const line = node('span', 'hit-line');
      addMarked(line, text, q);
      row.append(head, line);
      row.addEventListener('mouseenter', () => {
        const i = rows.indexOf(row);
        if (i >= 0) highlight(i, false);
      });
      hits.append(row);
      rows.push(row);
    };

    const render = () => {
      const raw = input.value.trim();
      const q = raw.toLowerCase();
      const qw = words(q);
      hits.replaceChildren();
      rows = [];
      active = -1;
      input.removeAttribute('aria-activedescendant');
      note.textContent = '';
      count.textContent = '';
      /* keep the query in the address, without adding a history step: Back returns here with the same results */
      const nextHash = raw ? `#/search?q=${encodeURIComponent(raw)}` : '#/search';
      if (location.hash !== nextHash) history.replaceState(null, '', nextHash);
      if (q.length < 2) {
        note.textContent = q.length === 1 ? 'one more letter' : '';
        return;
      }
      const seen = new Set<string>();
      const scored: { e: Entry; score: number }[] = [];
      for (const e of index()) {
        const score = scoreOf(e.text, q, qw);
        if (score < 0) continue;
        scored.push({ e, score: e.field === 'title' ? score : score + 1 });
      }
      const kindRank: Record<Entry['kind'], number> = { theme: 0, scene: 1, case: 2, page: 3, source: 4 };
      scored.sort((a, b) => a.score - b.score || kindRank[a.e.kind] - kindRank[b.e.kind]);
      for (const { e } of scored) {
        if (seen.has(e.key)) continue;
        seen.add(e.key);
        addRow(e, lineOf(e, q), q);
        if (seen.size >= 14) break;
      }
      if (!seen.size) {
        note.textContent = `No result matches “${raw}”. Closest titles:`;
        for (const e of nearestEntries(qw)) addRow(e, lineOf(e, ''), q);
      } else {
        count.textContent = seen.size >= 14 ? `Top 14 results for “${raw}”` : `${seen.size} ${seen.size === 1 ? 'result' : 'results'} for “${raw}”`;
      }
      input.setAttribute('aria-expanded', rows.length ? 'true' : 'false');
    };

    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        highlight(active < 0 ? 0 : active + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        highlight(active < 0 ? rows.length - 1 : active - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const row = active >= 0 ? rows[active] : rows[0];
        if (row) this.go(row.getAttribute('href') ?? '');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (input.value) {
          input.value = '';
          render();
        } else this.go('#/act-three');
      }
    });

    if (initial) render();

    /* the English meanings of the 19 scenes come from the same API as the reading pane */
    const onScenes = () => {
      if (input.isConnected) render();
    };
    if (loadSceneTexts(onScenes)) note.textContent = 'loading the scene text';

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the map ›', '#/map'));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));

    if (this.focusSearch) {
      this.focusSearch = false;
      input.focus({ preventScroll: true });
    }
    window.setTimeout(() => input.focus({ preventScroll: true }), 60);
  }

  /* ------------------------------------------------------------------ case */

  private caseView(c: CaseFile): void {
    const theme = THEMES.find((t) => t.id === c.theme);
    const { body, foot } = this.frame();
    this.head(theme?.title ?? 'Act 3 · The Veil', c.title);
    this.opts?.mark(c.theme);

    const section = (label: string, blocks: string[], cls?: string) => {
      const sec = node('section', 'sec');
      sec.append(node('h2', 'sec-label', label));
      for (const text of blocks) sec.append(node('p', cls ?? 'sec-text', text));
      body.append(sec);
    };

    section(shapeLabel('claim'), [c.claim]);
    section(shapeLabel('first'), [c.first]);
    section(shapeLabel('record'), c.record, 'sec-text rec');
    section(shapeLabel('gap'), [c.gap]);
    section(shapeLabel('changeMind'), [c.changeMind]);

    const srcSec = node('section', 'sec sec-src');
    srcSec.append(node('h2', 'sec-label', shapeLabel('sources')));
    const ul = node('ul', 'src');
    for (const s of c.sources) {
      const li = node('li');
      const a = node('a', 'src-link', s);
      a.href = `#/sources?source=${encodeURIComponent(s)}`;
      li.append(a);
      ul.append(li);
    }
    srcSec.append(ul);
    body.append(srcSec);

    /* where the record sits, if this case names places on the map */
    const places = placesOf(c.slug);
    if (places.length) {
      const line = node('p', 'case-places');
      line.append(node('span', 'case-places-label', 'Places in this case: '));
      places.forEach((p, k) => {
        if (k) line.append(node('span', 'case-sep', ' · '));
        const a = link(p.label, `#/map?place=${encodeURIComponent(p.label)}&case=${encodeURIComponent(p.slug)}`);
        a.setAttribute('aria-label', `open the map at ${p.label}, ${p.where}`);
        line.append(a);
      });
      body.append(line);
    }

    const list = byTheme(c.theme);
    const i = list.findIndex((x) => x.slug === c.slug);
    const prev = list.length ? list[(i - 1 + list.length) % list.length] : null;
    const next = i < list.length - 1 ? list[i + 1] : null;

    foot.append(link(`‹ ${theme?.title ?? 'the theme'}`, `#/${c.theme}`));
    foot.append(link('the sources', '#/sources'));
    foot.append(link('the timeline', '#/timeline'));

    const share = node('button', 'link share', 'share this case');
    share.type = 'button';
    const said = node('span', 'share-note');
    share.addEventListener('click', () => {
      const url = `${location.origin}${location.pathname}#/case-${c.slug}`;
      void this.shareCard(url, c.title, url, `/share/case-${c.slug}.png`, `conspiracy-theory-labs-${c.slug}.png`, said);
    });
    foot.append(share, said);

    /* the way on at the end of the case: the next case, and the whole theme */
    const more = node('nav', 'case-more');
    more.setAttribute('aria-label', 'Keep reading');
    if (prev) more.append(link(`‹ previous case: ${prev.title}`, `#/case-${prev.slug}`));
    if (next) more.append(link(`next case: ${next.title} ›`, `#/case-${next.slug}`));
    else if (list.length) more.append(link(`first case in ${theme?.title ?? 'this theme'}: ${list[0].title} ›`, `#/case-${list[0].slug}`));
    more.append(link(`all ${theme?.title ?? 'theme'} cases ›`, `#/${c.theme}`));
    body.append(more);
  }

  /** Share a card image and link. Nothing is uploaded: the file is local. */
  private async shareCard(
    url: string,
    title: string,
    text: string,
    image: string,
    filename: string,
    said: HTMLElement,
  ): Promise<void> {
    said.textContent = '';
    try {
      const res = await fetch(image);
      if (res.ok) {
        const blob = await res.blob();
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
          return;
        }
      }
    } catch (err) {
      /* the reader closed the sheet: nothing to say. Anything else: copy the link */
      if ((err as Error)?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(url);
      said.textContent = 'link copied';
    } catch {
      said.textContent = 'copy the link from the address bar';
    }
  }
}

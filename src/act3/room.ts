import { ACT3_META, bySlug, byTheme, shapeLabel, themeOf } from '../data/act3';
import type { CaseFile } from '../data/act3';
import { PLACES, placesOf } from '../data/act3/places';
import type { Place } from '../data/act3/places';
import { LAND_PATH } from '../data/act3/land';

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

type Head = { title: string; desc: string; image?: string; alt?: string; route?: string };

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

/* search index: built once, from data already in the chunk */
type Entry = { slug: string; title: string; theme: string; field: string; text: string };
let INDEX: Entry[] | null = null;

function index(): Entry[] {
  if (INDEX) return INDEX;
  const rows: Entry[] = [];
  for (const c of [...byTheme('hidden-past'), ...byTheme('hidden-hand'), ...byTheme('hidden-now')]) {
    const theme = THEMES.find((t) => t.id === c.theme);
    const base = { slug: c.slug, title: c.title, theme: theme?.title ?? '' };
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

/** The three case names closest to what was typed. */
function nearest(qw: string[]): CaseFile[] {
  const all = [...byTheme('hidden-past'), ...byTheme('hidden-hand'), ...byTheme('hidden-now')];
  const dist = (c: CaseFile): number => {
    let best = 99;
    for (const w of qw) for (const t of words(c.title)) best = Math.min(best, near(w, t, 4));
    return best;
  };
  return all
    .map((c) => ({ c, d: dist(c) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((x) => x.c);
}

export class Room {
  private root: HTMLElement;
  private opts: Opts | null = null;
  private raw = '';
  private shown = 0;
  private timer = 0;
  private reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(root: HTMLElement) {
    this.root = root;
  }

  show(raw: string, opts: Opts): void {
    this.opts = opts;
    this.raw = raw;
    window.clearTimeout(this.timer);
    this.root.hidden = false;
    this.root.scrollTop = 0;

    this.headFor(raw);
    if (raw === 'how-it-works') return this.howItWorks();
    if (raw === 'the-veil') return this.veil();
    if (raw === 'act-three') return this.landing();
    if (raw === 'map') return this.map();
    if (raw === 'search') return this.search();
    if (THEMES.some((t) => t.id === raw)) return this.theme(raw);
    const found = bySlug(raw.replace(/^case-/, ''));
    if (found) return this.caseView(found);
    return this.notFound();
  }

  /* -------------------------------------------------------------- not here */

  private notFound(): void {
    const { body, foot } = this.frame();
    this.head('', 'This page is not here', 'The link may be old, or the address may have a typo.');
    this.opts?.mark(null);
    const row = node('div', 'not-found');
    row.append(link('the start of the film ›', '#/throne-over-water'));
    row.append(link('the map ›', '#/map'));
    row.append(link('how this works ›', '#/how-it-works'));
    body.append(row);
    foot.append(link('‹ the veil', '#/the-veil'));
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.root.hidden = true;
    this.root.replaceChildren();
    setHead({ title: HOME_TITLE, desc: HOME_DESC });
  }

  private headFor(raw: string): void {
    if (raw === 'how-it-works') {
      return setHead({
        title: 'How this works — Conspiracy Theory Labs',
        desc: 'What Conspiracy Theory Labs is: the three marks a case can carry, the five parts of a case, where the words come from, what the site does not do, and who made it.',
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
        desc: 'The cases, the record and the places.',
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
      });
    }
    setHead({ title: HOME_TITLE, desc: HOME_DESC });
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
      const i = list.findIndex((x) => x.slug === c.slug) + d;
      if (i < 0 || i >= list.length) return true;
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

    const ladder = section('The ladder', ['Every case is marked one of three ways.']);
    for (const r of ACT3_META.ladder) ladder.append(row(r.label, r.text));

    const shape = section('The shape of a case', ['A case has five parts, always in this order.']);
    for (const f of ACT3_META.caseShape) {
      if (f.id === 'sources') continue;
      shape.append(row(f.label, f.text ?? 'What is said, in one line.'));
    }

    section('Where the words come from', [
      'The Arabic text and the English meaning come from the Quran.',
      'When a line about the Quran is quoted, a person reviews it before it goes live.',
      'Every case names its sources. The sources are documents, papers and archives a reader can open.',
    ]);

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

    body.append(node('p', 'veil-note', 'Three marks, then thirty cases. Begin with the cases.'));

    const open = node('a', 'link reveal', 'open the cases ›');
    open.href = '#/act-three';
    foot.append(open);
    foot.append(link('search the cases', '#/search'));
    foot.append(link('how this works', '#/how-it-works'));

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
    const others = THEMES.filter((x) => x.id !== id);
    const nextTheme = others[(THEMES.findIndex((x) => x.id === id) + 1) % THEMES.length];
    foot.append(link(`${nextTheme.title} ›`, `#/${nextTheme.id}`));
  }

  /* ------------------------------------------------------------------- map */

  private map(): void {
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
    const show = (p: Place) => {
      detail.replaceChildren();
      detail.append(
        node('p', 'map-label', p.label),
        node('p', 'map-where', p.where),
        node('p', 'map-why', p.why),
      );
      const c = bySlug(p.slug);
      if (c) detail.append(link(`open the case: ${c.title} ›`, `#/case-${c.slug}`));
      detail.classList.add('on');
      for (const d of dots) d.classList.toggle('sel', d.dataset.slug === p.slug && d.dataset.label === p.label);
    };

    const dots: SVGCircleElement[] = [];
    for (const p of PLACES) {
      const dot = svgNode('circle', {
        cx: String(180 + p.lon),
        cy: String(90 - p.lat),
        r: '1.9',
        fill: TINT[themeOf(p.slug)] ?? '#d4af37',
        class: 'map-dot',
        tabindex: '0',
        role: 'button',
        'aria-label': `${p.label}, ${p.where}`,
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
      dots.push(dot);
      svg.append(dot);
    }

    const legend = node('div', 'map-legend');
    for (const t of THEMES) {
      const item = node('span', 'legend-item');
      const mark = node('span', 'legend-mark');
      mark.style.background = TINT[t.id] ?? '#d4af37';
      item.append(mark, node('span', 'legend-text', t.title));
      legend.append(item);
    }

    view.append(svg, legend, node('p', 'map-hint', 'Tap a dot to read the place, then open its case.'), detail);
    body.append(view);

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('search ›', '#/search'));
  }

  /* ---------------------------------------------------------------- search */

  private search(): void {
    const { body, foot } = this.frame();
    this.head('Act 3 · The Veil', 'Search', 'The cases, the record and the places.');
    this.opts?.mark('search');

    const wrap = node('div', 'search-view');
    const input = node('input', 'search-input');
    input.type = 'search';
    input.placeholder = 'a word, a place, a name';
    input.setAttribute('aria-label', 'Search the cases');
    input.autocomplete = 'off';
    input.spellcheck = false;

    const hits = node('div', 'hits');
    const note = node('p', 'search-note');
    wrap.append(input, note, hits);
    body.append(wrap);

    let first: string | null = null;

    const render = () => {
      const raw = input.value.trim();
      const q = raw.toLowerCase();
      const qw = words(q);
      hits.replaceChildren();
      note.textContent = '';
      first = null;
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
      scored.sort((a, b) => a.score - b.score);
      for (const { e } of scored) {
        if (seen.has(e.slug)) continue;
        seen.add(e.slug);
        if (!first) first = e.slug;
        const row = node('a', 'hit');
        row.href = `#/case-${e.slug}`;
        const head = node('span', 'hit-head');
        head.append(node('span', 'hit-title', e.title), node('span', 'hit-theme', e.theme));
        const line = node('span', 'hit-line');
        const at = e.text.toLowerCase().indexOf(q);
        if (at < 0) {
          line.append(document.createTextNode(e.text));
        } else {
          line.append(document.createTextNode(e.text.slice(0, at)));
          line.append(node('mark', undefined, e.text.slice(at, at + q.length)));
          line.append(document.createTextNode(e.text.slice(at + q.length)));
        }
        row.append(head, line);
        hits.append(row);
        if (seen.size >= 12) break;
      }
      if (!seen.size) {
        note.textContent = `No case matches “${raw}”. Did you mean:`;
        for (const c of nearest(qw)) {
          const row = node('a', 'hit');
          row.href = `#/case-${c.slug}`;
          const head = node('span', 'hit-head');
          head.append(
            node('span', 'hit-title', c.title),
            node('span', 'hit-theme', THEMES.find((t) => t.id === c.theme)?.title ?? ''),
          );
          row.append(head);
          hits.append(row);
        }
      }
    };

    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (first) this.go(`#/case-${first}`);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (input.value) {
          input.value = '';
          render();
        } else this.go('#/act-three');
      }
    });

    foot.append(link('‹ the veil', '#/the-veil'));
    foot.append(link('the map ›', '#/map'));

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
      sec.append(node('p', 'sec-label', label));
      for (const text of blocks) sec.append(node('p', cls ?? 'sec-text', text));
      body.append(sec);
    };

    section(shapeLabel('claim'), [c.claim]);
    section(shapeLabel('first'), [c.first]);
    section(shapeLabel('record'), c.record, 'sec-text rec');
    section(shapeLabel('gap'), [c.gap]);
    section(shapeLabel('changeMind'), [c.changeMind]);

    const srcSec = node('section', 'sec sec-src');
    srcSec.append(node('p', 'sec-label', shapeLabel('sources')));
    const ul = node('ul', 'src');
    for (const s of c.sources) ul.append(node('li', undefined, s));
    srcSec.append(ul);
    body.append(srcSec);

    const list = byTheme(c.theme);
    const i = list.findIndex((x) => x.slug === c.slug);
    const prev = i > 0 ? list[i - 1] : null;
    const next = i < list.length - 1 ? list[i + 1] : null;

    foot.append(link(`‹ ${theme?.title ?? 'the theme'}`, `#/${c.theme}`));

    const share = node('button', 'link share', 'share this case');
    share.type = 'button';
    const said = node('span', 'share-note');
    share.addEventListener('click', () => void this.share(c, said));
    foot.append(share, said);

    const steps = node('div', 'case-steps');
    const prevBtn = node('button', 'case-step', '‹ previous');
    const nextBtn = node('button', 'case-step', 'next ›');
    prevBtn.type = 'button';
    nextBtn.type = 'button';
    if (prev) prevBtn.title = prev.title;
    if (next) nextBtn.title = next.title;
    prevBtn.disabled = !prev;
    nextBtn.disabled = !next;
    if (prev) prevBtn.addEventListener('click', () => this.go(`#/case-${prev.slug}`));
    if (next) nextBtn.addEventListener('click', () => this.go(`#/case-${next.slug}`));
    steps.append(prevBtn, nextBtn);
    foot.append(steps);
  }

  /** Share the case image and link. Nothing is uploaded: the file is local. */
  private async share(c: CaseFile, said: HTMLElement): Promise<void> {
    const url = `${location.origin}${location.pathname}#/case-${c.slug}`;
    said.textContent = '';
    try {
      const res = await fetch(`/share/case-${c.slug}.png`);
      const blob = await res.blob();
      const file = new File([blob], `conspiracy-theory-labs-${c.slug}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: c.title, text: url });
        return;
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

import './style.css';
import { ACTS, SCENES } from './data/acts';
import { ACT3_META } from './data/act3/meta';
import { VEIL } from './data/veil';
import { fetchAyah, type Ayah } from './quran';
import { Sound } from './audio';
import type { Stage } from './engine/stage';
import type { Room } from './act3/room';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const el = {
  canvas: $<HTMLCanvasElement>('stage'),
  act: $<HTMLParagraphElement>('act'),
  title: $<HTMLHeadingElement>('title'),
  note: $<HTMLParagraphElement>('note'),
  basmala: $<HTMLParagraphElement>('basmala'),
  arabic: $<HTMLParagraphElement>('arabic'),
  meaning: $<HTMLParagraphElement>('meaning'),
  ref: $<HTMLParagraphElement>('ref'),
  ayat: $<HTMLDivElement>('ayat'),
  scripture: $<HTMLDivElement>('scripture'),
  ayahLive: $<HTMLDivElement>('ayahLive'),
  turn: $<HTMLParagraphElement>('turn'),
  progress: $<HTMLDivElement>('progress'),
  prev: $<HTMLButtonElement>('prev'),
  next: $<HTMLButtonElement>('next'),
  sound: $<HTMLButtonElement>('sound'),
  recite: $<HTMLButtonElement>('recite'),
  reciteNote: $<HTMLElement>('reciteNote'),
  reciteRetry: $<HTMLButtonElement>('reciteRetry'),
  share: $<HTMLButtonElement>('share'),
  shareNote: $<HTMLElement>('shareNote'),
  stageNote: $<HTMLElement>('stageNote'),
  room: $<HTMLElement>('room'),
  main: $<HTMLElement>('main'),
};

const count = SCENES.length;
const THEMES = ACT3_META.themes;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Act 3 keeps the same stage. Its views are text, in the reading room. */
/** The ticks of the act row: one per room view. */
const ROOM_TICKS = [
  { key: 'the-veil', label: 'The veil' },
  ...THEMES.map((t) => ({ key: t.id, label: t.title })),
  { key: 'map', label: 'The map' },
  { key: 'search', label: 'Search' },
];
/** The order the act row and the arrows walk through Act 3. */
const ROOM_STEPS = ['the-veil', 'act-three', ...THEMES.map((t) => t.id), 'map', 'search', 'sources', 'timeline'];

let index = 0;
let ayahIndex = 0;
let token = 0;
let routeToken = 0;
let stage: Stage | null = null;
let room: Room | null = null;
let inRoom = false;
const sound = new Sound();
let soundOn = false;

/* ------------------------------------------------------------------ routing */

const hashKey = (): string => location.hash.replace(/^#\/?/, '').trim();

type ReciteState = 'idle' | 'playing' | 'paused';

/** The recitation control says what it does: play, pause, or go on from where it stopped. */
function setRecite(state: ReciteState): void {
  const label =
    state === 'playing'
      ? 'recitation: playing. Pause the recitation of this ayah'
      : state === 'paused'
        ? 'recitation: paused. Resume the recitation of this ayah'
        : 'recite: play the recitation of this ayah';
  el.recite.textContent = state === 'playing' ? 'pause' : state === 'paused' ? 'resume' : 'recite';
  el.recite.dataset.state = state;
  el.recite.setAttribute('aria-pressed', state === 'playing' ? 'true' : 'false');
  el.recite.setAttribute('aria-label', label);
}

/**
 * The scene a hash names. Every scene has a numbered address (`#/scene-2`),
 * and the old slug addresses (`#/the-pen`) still open the same scene.
 */
const sceneIndexFromKey = (raw: string): number => {
  const m = /^scene-(\d+)$/.exec(raw);
  if (m) {
    const i = Number(m[1]) - 1;
    return i >= 0 && i < SCENES.length ? i : -1;
  }
  return SCENES.findIndex((s) => s.slug === raw);
};
const isSceneKey = (raw: string): boolean => sceneIndexFromKey(raw) >= 0;
const sceneHash = (i: number): string => `#/scene-${i + 1}`;

/** The room views that draw the 3D veil behind the text. */
const STAGE_ROOM = new Set(['the-veil', 'act-three', ...THEMES.map((t) => t.id)]);
/** True when this hash shows the stage: the film scenes and the veil rooms. */
const needsStage = (raw: string): boolean => !raw || raw === 'main' || isSceneKey(raw) || STAGE_ROOM.has(raw);

const indexFromHash = (): number => {
  const i = sceneIndexFromKey(hashKey());
  return i < 0 ? 0 : i;
};

function writeHash(): void {
  const next = sceneHash(index);
  if (location.hash !== next) history.replaceState(null, '', next);
}

/* --------------------------------------------------------------------- view */

el.progress.innerHTML = '';
const ticks: HTMLButtonElement[] = [];
const roomTicks: HTMLButtonElement[] = [];
const roomKeys = ROOM_TICKS.map((t) => t.key);
let flat = 0;
for (const act of ACTS) {
  const group = document.createElement('div');
  group.className = 'group';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', act.label);
  for (const scene of act.scenes) {
    const i = flat++;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tick';
    b.setAttribute('aria-label', `${act.label}, ${scene.title}`);
    b.addEventListener('click', () => go(i));
    group.append(b);
    ticks.push(b);
  }
  el.progress.append(group);
}

const act3Group = document.createElement('div');
act3Group.className = 'group';
act3Group.setAttribute('role', 'group');
act3Group.setAttribute('aria-label', 'Act 3 · The Veil');
ROOM_TICKS.forEach(({ key, label }) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tick';
  b.setAttribute('aria-label', `Act 3 · The Veil, ${label}`);
  b.addEventListener('click', () => {
    location.hash = `#/${key}`;
  });
  act3Group.append(b);
  roomTicks.push(b);
});
el.progress.append(act3Group);

/** On a phone the act row scrolls: keep the current tick in view. */
function centerTick(t: HTMLElement | undefined): void {
  if (!t) return;
  const box = el.progress;
  if (box.scrollWidth <= box.clientWidth) return;
  const target = t.offsetLeft - box.clientWidth / 2 + t.offsetWidth / 2;
  box.scrollTo({ left: Math.max(0, target), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

const SITE = 'https://conspiracy-theory-labs-9wfzu7.freebuff.site';
const metaTag = (sel: string): HTMLMetaElement | null => document.querySelector<HTMLMetaElement>(sel);

/** The page head for one scene: its own title, description, link and card. */
function setSceneHead(): void {
  const scene = SCENES[index];
  const url = `${SITE}/${sceneHash(index)}`;
  const title = `${scene.title} — Conspiracy Theory Labs`;
  const desc = `${scene.act} · ${scene.note}`;
  const image = `${SITE}/share/scene-${scene.slug}.png`;
  const alt = `The title card of the scene “${scene.title}”, on a dark ground.`;
  document.title = title;
  for (const el of [metaTag('meta[name="description"]'), metaTag('meta[property="og:description"]'), metaTag('meta[name="twitter:description"]')]) {
    el?.setAttribute('content', desc);
  }
  for (const el of [metaTag('meta[property="og:title"]'), metaTag('meta[name="twitter:title"]')]) {
    el?.setAttribute('content', title);
  }
  for (const el of [metaTag('meta[property="og:image"]'), metaTag('meta[name="twitter:image"]')]) {
    el?.setAttribute('content', image);
  }
  for (const el of [metaTag('meta[property="og:image:alt"]'), metaTag('meta[name="twitter:image:alt"]')]) {
    el?.setAttribute('content', alt);
  }
  metaTag('meta[property="og:url"]')?.setAttribute('content', url);
  metaTag('meta[property="og:type"]')?.setAttribute('content', 'website');
  document.getElementById('ld-route')?.remove();
}

function setMeta(): void {
  const scene = SCENES[index];
  el.act.textContent = scene.act;
  el.title.textContent = scene.title;
  el.note.textContent = scene.note;
  document.body.dataset.mood = scene.mood;
  setSceneHead();
  window.clearTimeout(shareTimer);
  el.shareNote.textContent = '';
  el.share.setAttribute('aria-label', `share this scene: ${scene.title}`);
  ticks.forEach((t, i) => {
    t.classList.toggle('on', i < index);
    t.classList.toggle('here', i === index);
    if (i === index) t.setAttribute('aria-current', 'true');
    else t.removeAttribute('aria-current');
  });
  roomTicks.forEach((t) => {
    t.classList.remove('on', 'here');
    t.removeAttribute('aria-current');
  });
  setSteps();
  centerTick(ticks[index]);
}

function showLoading(ref: string): void {
  // An ayah that opens a surah will carry the basmala. Hold its line now, so the
  // Arabic below it does not move when the text lands.
  const opensSurah = /:1$/.test(ref) && !ref.startsWith('1:');
  el.scripture.querySelector('.ayah-error-retry')?.remove();
  el.ayahLive.classList.remove('is-error');
  el.basmala.hidden = !opensSurah;
  el.basmala.textContent = '';
  el.basmala.dataset.hold = opensSurah ? 'true' : '';
  el.arabic.textContent = '';
  el.arabic.dataset.len = 'short';
  el.meaning.dataset.state = 'loading';
  el.meaning.textContent = 'reading the ayah';
  el.ref.textContent = '';
  // The recite row keeps its place while the ayah loads, so nothing below the
  // text moves when the answer lands.
  el.recite.hidden = false;
  el.recite.classList.add('held');
  hideReciteNote();
  el.turn.hidden = true;
  el.ayat.hidden = true;
}

function showError(ref: string): void {
  currentAyah = null;
  hideReciteNote();
  el.basmala.hidden = true;
  el.basmala.dataset.hold = '';
  el.arabic.textContent = '';
  el.meaning.dataset.state = 'error';
  el.meaning.textContent = `The ayah ${ref} did not load from api.alquran.cloud. `;
  el.ayahLive.classList.add('is-error');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'retry ayah-error-retry';
  retry.textContent = 'try again';
  retry.addEventListener('click', () => loadAyah(index, ayahIndex));
  el.ayahLive.after(retry);
  el.ref.textContent = '';
  el.recite.hidden = true;
  el.recite.classList.remove('held');
  el.ayat.hidden = true;
}

let currentAyah: Ayah | null = null;
let reciteRun = 0;
let shareTimer = 0;

/** One short line near the button and a retry; the button goes back to "recite". */
function showReciteNote(): void {
  el.reciteNote.textContent = 'The recitation did not load.';
  el.reciteNote.hidden = false;
  el.reciteRetry.hidden = false;
}

function hideReciteNote(): void {
  el.reciteNote.hidden = true;
  el.reciteNote.textContent = '';
  el.reciteRetry.hidden = true;
}

function showAyah(a: Ayah): void {
  currentAyah = a;
  hideReciteNote();
  el.scripture.querySelector('.ayah-error-retry')?.remove();
  el.ayahLive.classList.remove('is-error');
  el.basmala.hidden = !a.basmala;
  el.basmala.dataset.hold = '';
  el.basmala.textContent = a.basmala ?? '';
  el.arabic.textContent = a.arabic;
  el.arabic.dataset.len = a.arabic.length > 380 ? 'long' : a.arabic.length > 240 ? 'mid' : 'short';
  el.meaning.dataset.state = 'ready';
  el.meaning.textContent = a.english;
  el.ref.textContent = `${a.surahName} · ${a.ref}`;
  el.recite.hidden = false;
  el.recite.classList.remove('held');
  setRecite('idle');
  el.scripture.scrollTop = 0;

  const scene = SCENES[index];
  const closing = Boolean(scene.turn) && ayahIndex === scene.refs.length - 1;
  el.turn.hidden = !closing;
  el.turn.textContent = closing ? (scene.turn ?? '') : '';

  if (soundOn) playRecitation(a);
}

function renderAyatNav(): void {
  const refs = SCENES[index].refs;
  el.ayat.innerHTML = '';
  if (refs.length < 2) {
    el.ayat.hidden = true;
    return;
  }
  el.ayat.hidden = false;
  refs.forEach((ref, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dot';
    b.setAttribute('aria-label', `Read ayah ${ref}`);
    if (i === ayahIndex) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => {
      if (ayahIndex === i) return;
      ayahIndex = i;
      loadAyah(index, ayahIndex);
    });
    el.ayat.append(b);
  });
}

/* -------------------------------------------------------------------- ayat */

async function loadAyah(sceneIndex: number, aIndex: number): Promise<void> {
  const scene = SCENES[sceneIndex];
  const ref = scene.refs[aIndex] ?? scene.refs[0];
  const my = ++token;
  showLoading(ref);
  renderAyatNav();
  reciteRun += 1;
  currentAyah = null;
  sound.stop();
  hideReciteNote();
  setRecite('idle');

  const mood = scene.moods?.[aIndex];
  if (mood) stage?.setMood(mood);

  try {
    const a = await fetchAyah(ref);
    if (my !== token) return;
    showAyah(a);
    prefetchAround(sceneIndex, aIndex);
  } catch {
    if (my !== token) return;
    showError(ref);
  }
}

function prefetchAround(sceneIndex: number, aIndex: number): void {
  const queue = (ref: string | undefined) => {
    if (!ref) return;
    const idle = (cb: () => void) => {
      if ('requestIdleCallback' in window) requestIdleCallback(cb, { timeout: 3000 });
      else setTimeout(cb, 400);
    };
    idle(() => {
      fetchAyah(ref).catch(() => {});
    });
  };
  const scene = SCENES[sceneIndex];
  queue(scene.refs[aIndex + 1]);
  queue(SCENES[sceneIndex + 1]?.refs[0]);
  queue(SCENES[sceneIndex - 1]?.refs[0]);
}

/* ------------------------------------------------------------------ reciter */

async function playRecitation(a: Ayah): Promise<void> {
  const my = ++reciteRun;
  currentAyah = a;
  hideReciteNote();
  setRecite('playing');
  const ok = await sound.recite(a.recite);
  if (my !== reciteRun) return;
  if (!ok) {
    setRecite('idle');
    showReciteNote();
  }
}

/** Sound on, the way a click on recite or the sound switch does it. */
async function enableSound(): Promise<void> {
  if (sound.enabled) return;
  soundOn = true;
  el.sound.setAttribute('aria-pressed', 'true');
  el.sound.setAttribute('aria-label', 'Sound');
  el.sound.setAttribute('title', 'Sound on');
  el.sound.classList.add('is-on');
  await sound.start();
  sound.setEnabled(true);
  sound.setBed(SCENES[index].sound);
}

sound.onEnded = () => setRecite('idle');

/* ----------------------------------------------------------------- staging */

let stageAsked = false;
let stageFirst = false;
let stageFailed = false;
let stageNoteTimer = 0;

function clearStageNote(): void {
  window.clearTimeout(stageNoteTimer);
  el.stageNote.hidden = true;
  el.stageNote.textContent = '';
}

/** One quiet line, shown as soon as the 3D view is asked for and taken off at the first frame. */
function noteStagePending(): void {
  if (stageFirst || stageFailed) return;
  window.clearTimeout(stageNoteTimer);
  if (!needsStage(hashKey())) return;
  el.stageNote.textContent = 'The 3D view is loading';
  el.stageNote.hidden = false;
}

function showStageFailure(): void {
  window.clearTimeout(stageNoteTimer);
  if (!needsStage(hashKey())) return;
  el.stageNote.textContent = 'The 3D view could not load. The still frame stays.';
  el.stageNote.hidden = false;
}

function stageFail(): void {
  stageFailed = true;
  stage = null;
  showStageFailure();
}
/* First-frame timings, in ms on the page clock. Dev only: stripped from the build. */
const timing: Record<string, number> = {};
if (import.meta.env.DEV) {
  (window as unknown as { __ctlTiming: Record<string, number> }).__ctlTiming = timing;
}

/** Bring the stage back when the reader returns to a page that draws it. */
function stageShow(): void {
  if (!stage) return;
  if (stageFirst) document.body.classList.add('ready');
  else noteStagePending();
  stage.start();
}

/** Pages without a 3D scene never load three.js: no stage, only the still frame. */
function stageRelease(): void {
  if (!stage) return;
  stage.stop();
  document.body.classList.remove('ready');
}

function stageLoad(): void {
  if (stage) {
    stageShow();
    return;
  }
  if (stageAsked) return;
  if (!needsStage(hashKey())) return;
  stageAsked = true;
  noteStagePending();
  if (import.meta.env.DEV) timing.kick = performance.now();
  /* Make the WebGL context now, while three.js is still downloading. */
  let stageCtx: WebGL2RenderingContext | null = null;
  try {
    stageCtx = el.canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
    }) as WebGL2RenderingContext | null;
  } catch {
    stageCtx = null;
  }

  import('./engine/stage').then(({ Stage: StageClass }) => {
    if (import.meta.env.DEV) timing.module = performance.now();
    stage = new StageClass(el.canvas, stageCtx ?? undefined);
    if (import.meta.env.DEV) timing.ctor = performance.now();
    stage.setMotion(!reduceMotion.matches);
    if (import.meta.env.DEV) {
      Object.assign(timing, stage.marks);
      (window as unknown as { __ctlMarks: Record<string, number> }).__ctlMarks = stage.marks;
    }
    stage.onFirstFrame = () => {
      if (import.meta.env.DEV) timing.first = performance.now();
      stageFirst = true;
      clearStageNote();
      if (needsStage(hashKey())) document.body.classList.add('ready');
    };
    stage.setScene(inRoom ? VEIL : SCENES[index]);
    if (import.meta.env.DEV) timing.build = performance.now();
    if (needsStage(hashKey())) {
      stage.precompile().catch(() => {});
      stage.start();
    }
    if (import.meta.env.DEV) timing.startAt = performance.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stage?.stop();
      else if (needsStage(hashKey())) stage?.start();
    });
  }).catch(() => stageFail());
}

function applyScene(i: number): void {
  stage?.setScene(SCENES[i]);
  sound.setBed(SCENES[i].sound);
}

/* ------------------------------------------------------------------- act 3 */

function setSteps(): void {
  if (!inRoom) {
    el.prev.disabled = index === 0;
    /* the last scene of Act 2 steps through the veil into Act 3 */
    el.next.disabled = false;
    el.prev.setAttribute('aria-label', 'Previous scene');
    el.next.setAttribute('aria-label', 'Next scene');
    document.querySelector('.nav')?.setAttribute('aria-label', 'Scenes');
    return;
  }
  const raw = hashKey();
  el.prev.disabled = false;
  el.next.disabled = raw === 'timeline';
  const caseView = raw.startsWith('case-');
  el.prev.setAttribute('aria-label', caseView ? 'Previous case' : 'Previous page');
  el.next.setAttribute('aria-label', caseView ? 'Next case' : 'Next page');
  document.querySelector('.nav')?.setAttribute('aria-label', 'Pages');
}

function markRoom(key: string | null): void {
  ticks.forEach((t) => {
    t.classList.add('on');
    t.classList.remove('here');
    t.removeAttribute('aria-current');
  });
  const at = key ? roomKeys.indexOf(key) : -1;
  roomTicks.forEach((t, k) => {
    const here = k === at;
    t.classList.toggle('here', here);
    t.classList.toggle('on', !here && at > k);
    if (here) t.setAttribute('aria-current', 'true');
    else t.removeAttribute('aria-current');
  });
  setSteps();
  centerTick(at >= 0 ? roomTicks[at] : undefined);
}

function enterRoom(): void {
  if (inRoom) return;
  inRoom = true;
  document.body.classList.add('in-room');
  sound.stop();
  setRecite('idle');
  stage?.setScene(VEIL);
}

function leaveRoom(): void {
  if (!inRoom) return;
  inRoom = false;
  document.body.classList.remove('in-room');
  room?.hide();
  stage?.setScene(SCENES[index]);
}

async function route(): Promise<void> {
  const raw = hashKey();
  if (!raw || isSceneKey(raw)) {
    if (raw === 'main') return;
    routeToken += 1;
    leaveRoom();
    stageLoad();
    if (stageFailed) showStageFailure();
    const i = indexFromHash();
    if (i !== index) go(i, { silent: true });
    else {
      setMeta();
      writeHash();
    }
    return;
  }
  /* a room route, or a hash that leads nowhere: the room says so in plain words */
  const my = ++routeToken;
  /* switch the layout before the room module arrives, so the nav does not move */
  enterRoom();
  if (needsStage(raw)) {
    stageLoad();
    if (stageFailed) showStageFailure();
  } else {
    stageRelease();
    clearStageNote();
  }
  if (!room) {
    const mod = await import('./act3/room');
    if (my !== routeToken) return;
    room = new mod.Room(el.room);
  }
  room.show(raw, {
    go: (h) => {
      location.hash = h;
    },
    mark: markRoom,
  });
}

function roomStep(d: number): void {
  const raw = hashKey().split('?')[0];
  if (raw.startsWith('case-')) {
    room?.key(new KeyboardEvent('keydown', { key: d > 0 ? 'ArrowRight' : 'ArrowLeft' }));
    return;
  }
  const i = ROOM_STEPS.indexOf(raw);
  if (i < 0) return;
  const n = i + d;
  if (n < 0) {
    go(count - 1);
    return;
  }
  if (n >= ROOM_STEPS.length) return;
  location.hash = `#/${ROOM_STEPS[n]}`;
}

/* -------------------------------------------------------------------- moves */

let moving = false;

function go(next: number, opts: { silent?: boolean } = {}): void {
  const target = Math.max(0, Math.min(count - 1, next));
  const same = target === index;
  if (same && !opts.silent && !inRoom) return;
  if (moving) return;
  if (inRoom) leaveRoom();
  moving = true;
  ayahIndex = 0;
  sound.stop();
  setRecite('idle');

  const swap = () => {
    index = target;
    setMeta();
    applyScene(index);
    writeHash();
    stageLoad();
    if (!same) loadAyah(index, 0);
  };

  if (reduceMotion.matches) {
    swap();
    moving = false;
    return;
  }

  document.body.classList.add('fading');
  window.setTimeout(() => {
    swap();
    window.setTimeout(() => {
      document.body.classList.remove('fading');
      moving = false;
    }, 120);
  }, 520);
}

function advance(d: number): void {
  if (inRoom) {
    roomStep(d);
    return;
  }
  if (d > 0 && index === count - 1) {
    location.hash = '#/the-veil';
    return;
  }
  go(index + d);
}

el.prev.addEventListener('click', () => advance(-1));
el.next.addEventListener('click', () => advance(1));

window.addEventListener('keydown', (e) => {
  if (inRoom) {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === 'Escape') {
      if (room?.key(e)) e.preventDefault();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      roomStep(1);
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      roomStep(-1);
      return;
    }
    return;
  }
  if (e.key === ' ') {
    const t = e.target as HTMLElement | null;
    if (t && t.closest('button, a, input, textarea, select')) return;
    e.preventDefault();
    advance(1);
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    advance(1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    advance(-1);
  } else if (e.key === 'Home') {
    go(0);
  } else if (e.key === 'End') {
    go(count - 1);
  }
});

document.querySelector('.skip')?.addEventListener('click', (e) => {
  e.preventDefault();
  el.main.focus();
});

const shell = document.querySelector('.shell') as HTMLElement;
let touchX = 0;
let touchY = 0;
shell.addEventListener(
  'touchstart',
  (e) => {
    touchX = e.touches[0].clientX;
    touchY = e.touches[0].clientY;
  },
  { passive: true },
);
shell.addEventListener(
  'touchend',
  (e) => {
    if (inRoom) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchX;
    const dy = t.clientY - touchY;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      go(index + (dx < 0 ? 1 : -1));
    }
  },
  { passive: true },
);

window.addEventListener('hashchange', () => {
  void route();
});

/* -------------------------------------------------------------------- sound */

el.sound.addEventListener('click', async () => {
  soundOn = !soundOn;
  el.sound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  el.sound.setAttribute('aria-label', 'Sound');
  el.sound.classList.toggle('is-on', soundOn);
  el.sound.setAttribute('title', soundOn ? 'Sound on' : 'Sound off');
  if (soundOn) {
    await sound.start();
    sound.setEnabled(true);
    sound.setBed(SCENES[index].sound);
    const ref = SCENES[index].refs[ayahIndex] ?? SCENES[index].refs[0];
    try {
      playRecitation(await fetchAyah(ref));
    } catch {
      /* the text error state already covers this */
    }
  } else {
    sound.setEnabled(false);
    setRecite('idle');
  }
});

el.recite.addEventListener('click', async () => {
  const state = el.recite.dataset.state ?? 'idle';
  if (state === 'playing') {
    /* while the file is still loading there is nothing to pause yet: stop it */
    if (sound.pause()) setRecite('paused');
    else {
      reciteRun += 1;
      sound.stop();
      hideReciteNote();
      setRecite('idle');
    }
    return;
  }
  if (state === 'paused') {
    if (sound.resume()) setRecite('playing');
    else setRecite('idle');
    return;
  }
  const ref = SCENES[index].refs[ayahIndex] ?? SCENES[index].refs[0];
  try {
    const a = await fetchAyah(ref);
    await enableSound();
    await playRecitation(a);
  } catch {
    setRecite('idle');
    showReciteNote();
  }
});

el.reciteRetry.addEventListener('click', async () => {
  if (!currentAyah) return;
  try {
    await enableSound();
    await playRecitation(currentAyah);
  } catch {
    setRecite('idle');
    showReciteNote();
  }
});

/* ------------------------------------------------------- share one scene */

/** Share the scene card and its own link; copy the link when sharing is not there. */
async function shareScene(): Promise<void> {
  const scene = SCENES[index];
  const url = `${location.origin}${location.pathname}${sceneHash(index)}`;
  const title = `${scene.title} — Conspiracy Theory Labs`;
  const text = `${scene.act} · Scene ${index + 1} of ${count}: ${scene.title}`;
  window.clearTimeout(shareTimer);
  el.shareNote.textContent = '';
  try {
    const res = await fetch(`/share/scene-${scene.slug}.png`);
    if (res.ok) {
      const blob = await res.blob();
      const file = new File([blob], `conspiracy-theory-labs-scene-${scene.slug}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file], title, text, url })) {
        await navigator.share({ files: [file], title, text, url });
        return;
      }
    }
  } catch (err) {
    /* the reader closed the sheet: nothing to say. Anything else: copy the link */
    if ((err as Error)?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    el.shareNote.textContent = 'link copied';
  } catch {
    el.shareNote.textContent = 'copy the link from the address bar';
  }
  shareTimer = window.setTimeout(() => {
    el.shareNote.textContent = '';
  }, 5000);
}

el.share.addEventListener('click', () => void shareScene());

if (reduceMotion.addEventListener) {
  reduceMotion.addEventListener('change', (e) => stage?.setMotion(!e.matches));
}

/* --------------------------------------------------------------------- boot */

index = indexFromHash();
ayahIndex = 0;
setMeta();
const bootKey = hashKey();
const bootStage = needsStage(bootKey);
let bootAyah: Promise<void> | null = null;
if (bootKey && !isSceneKey(bootKey)) {
  void route();
} else {
  applyScene(index);
  bootAyah = loadAyah(index, 0);
  writeHash();
}
/*
 * three.js starts after the first screen has painted: the still frame, the
 * dust, the scene head and its ayah are on screen by then. The stage then
 * builds in the background, so the first tap only has to fade it in. Pages
 * that never draw a 3D scene (a case, search, how it works, the map, the
 * sources) do not start it.
 */
const kickStage = (): void => {
  if (needsStage(hashKey())) stageLoad();
};
const whenPainted = (cb: () => void): void => {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(cb, 1)));
};
const queueStage = (): void => {
  const afterLoad = new Promise<void>((resolve) => {
    if (document.readyState === 'complete') resolve();
    else window.addEventListener('load', () => resolve(), { once: true });
  });
  /* Wait for the opening ayah to land, so its text paints before the stage
     takes the main thread. A slow API only holds the stage for 2.5 s. */
  const firstText = bootAyah
    ? Promise.race([bootAyah, new Promise<void>((resolve) => setTimeout(resolve, 2500))])
    : Promise.resolve();
  void Promise.all([afterLoad, firstText]).then(() => whenPainted(kickStage));
};
if (bootStage) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queueStage, { once: true });
  else queueStage();
}
for (const ev of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll']) {
  window.addEventListener(ev, kickStage, { passive: true });
}

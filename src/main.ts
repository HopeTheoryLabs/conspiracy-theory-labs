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
  turn: $<HTMLParagraphElement>('turn'),
  progress: $<HTMLDivElement>('progress'),
  prev: $<HTMLButtonElement>('prev'),
  next: $<HTMLButtonElement>('next'),
  sound: $<HTMLButtonElement>('sound'),
  recite: $<HTMLButtonElement>('recite'),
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
const ROOM_STEPS = ['the-veil', 'act-three', ...THEMES.map((t) => t.id), 'map', 'search'];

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

/** The recitation control says what it does, and says when it will stop. */
function setRecite(on: boolean): void {
  el.recite.textContent = on ? 'stop' : 'recite';
  el.recite.setAttribute('aria-pressed', on ? 'true' : 'false');
  el.recite.setAttribute(
    'aria-label',
    on ? 'stop the recitation of this ayah' : 'recite: play the recitation of this ayah',
  );
}

const isSceneKey = (raw: string): boolean => SCENES.some((s) => s.slug === raw);

const indexFromHash = (): number => {
  const i = SCENES.findIndex((s) => s.slug === hashKey());
  return i < 0 ? 0 : i;
};

function writeHash(slug: string): void {
  const next = `#/${slug}`;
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

function setMeta(): void {
  const scene = SCENES[index];
  el.act.textContent = scene.act;
  el.title.textContent = scene.title;
  el.note.textContent = scene.note;
  document.body.dataset.mood = scene.mood;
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
  el.turn.hidden = true;
  el.ayat.hidden = true;
}

function showError(ref: string): void {
  el.basmala.hidden = true;
  el.basmala.dataset.hold = '';
  el.arabic.textContent = '';
  el.meaning.dataset.state = 'error';
  el.meaning.textContent = `The ayah ${ref} did not load from api.alquran.cloud. `;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'retry';
  retry.textContent = 'try again';
  retry.addEventListener('click', () => loadAyah(index, ayahIndex));
  el.meaning.append(retry);
  el.ref.textContent = '';
  el.recite.hidden = true;
  el.recite.classList.remove('held');
  el.ayat.hidden = true;
}

function showAyah(a: Ayah): void {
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
  setRecite(false);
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
    b.setAttribute('aria-label', `Read ${ref}`);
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
  sound.stop();
  setRecite(false);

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
  setRecite(true);
  const ok = await sound.recite(a.recite);
  if (!ok) setRecite(false);
}

sound.onEnded = () => setRecite(false);

/* ----------------------------------------------------------------- staging */

let stageAsked = false;
/* First-frame timings, in ms on the page clock. Dev only: stripped from the build. */
const timing: Record<string, number> = {};
if (import.meta.env.DEV) {
  (window as unknown as { __ctlTiming: Record<string, number> }).__ctlTiming = timing;
}

function stageLoad(): void {
  if (stage || stageAsked) return;
  stageAsked = true;
  if (import.meta.env.DEV) timing.kick = performance.now();
  import('./engine/stage').then(({ Stage: StageClass }) => {
    if (import.meta.env.DEV) timing.module = performance.now();
    stage = new StageClass(el.canvas);
    if (import.meta.env.DEV) timing.ctor = performance.now();
    stage.setMotion(!reduceMotion.matches);
    if (import.meta.env.DEV) {
      Object.assign(timing, stage.marks);
      (window as unknown as { __ctlMarks: Record<string, number> }).__ctlMarks = stage.marks;
    }
    stage.onFirstFrame = () => {
      if (import.meta.env.DEV) timing.first = performance.now();
      document.body.classList.add('ready');
    };
    stage.setScene(inRoom ? VEIL : SCENES[index]);
    if (import.meta.env.DEV) timing.build = performance.now();
    stage.precompile().catch(() => {});
    stage.start();
    if (import.meta.env.DEV) timing.startAt = performance.now();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stage?.stop();
      else stage?.start();
    });
  });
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
    return;
  }
  const raw = hashKey();
  el.prev.disabled = false;
  el.next.disabled = raw === 'search';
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
  setRecite(false);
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
    const i = indexFromHash();
    if (i !== index) go(i, { silent: true });
    else {
      setMeta();
      writeHash(SCENES[index].slug);
    }
    return;
  }
  /* a room route, or a hash that leads nowhere: the room says so in plain words */
  const my = ++routeToken;
  /* switch the layout before the room module arrives, so the nav does not move */
  enterRoom();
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
  const raw = hashKey();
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
  if (same && !opts.silent) return;
  if (moving) return;
  if (inRoom) leaveRoom();
  moving = true;
  ayahIndex = 0;
  sound.stop();
  setRecite(false);

  const swap = () => {
    index = target;
    setMeta();
    applyScene(index);
    writeHash(SCENES[index].slug);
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
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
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
  el.sound.setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off');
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
    setRecite(false);
  }
});

el.recite.addEventListener('click', async () => {
  if (el.recite.getAttribute('aria-pressed') === 'true') {
    sound.stop();
    setRecite(false);
    return;
  }
  const ref = SCENES[index].refs[ayahIndex] ?? SCENES[index].refs[0];
  try {
    const a = await fetchAyah(ref);
    if (!sound.enabled) {
      soundOn = true;
      el.sound.setAttribute('aria-pressed', 'true');
      el.sound.setAttribute('aria-label', 'Sound on');
      el.sound.classList.add('is-on');
      await sound.start();
      sound.setEnabled(true);
      sound.setBed(SCENES[index].sound);
    }
    await playRecitation(a);
  } catch {
    setRecite(false);
  }
});

if (reduceMotion.addEventListener) {
  reduceMotion.addEventListener('change', (e) => stage?.setMotion(!e.matches));
}

/* --------------------------------------------------------------------- boot */

index = indexFromHash();
ayahIndex = 0;
setMeta();
const bootKey = hashKey();
if (bootKey && !isSceneKey(bootKey)) {
  void route();
} else {
  applyScene(index);
  loadAyah(index, 0);
  writeHash(SCENES[index].slug);
}
/*
 * three.js starts after the first paint, not after the load event: the still
 * frame, the dust and the text are on screen by then. The stage then builds in
 * the background, so the first tap only has to fade it in.
 */
const kickStage = (): void => stageLoad();
const queueStage = (): void => {
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(kickStage, 1)));
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queueStage, { once: true });
else queueStage();
for (const ev of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll']) {
  window.addEventListener(ev, kickStage, { once: true, passive: true });
}

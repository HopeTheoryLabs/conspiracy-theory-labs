/**
 * Quran text: fetched, never typed.
 * One request per ayah returns both text editions (Uthmani Arabic + Sahih International)
 * and both audio editions (Abdul Basit murattal, with Alafasy kept only as a fallback).
 */

const API = 'https://api.alquran.cloud/v1';
const EDITIONS = 'quran-uthmani,en.sahih,en.arberry,bn.bengali,ar.abdulbasitmurattal,ar.alafasy';
const RECITER = 'ar.abdulbasitmurattal';
const FALLBACK_RECITER = 'ar.alafasy';

export type Ayah = {
  ref: string;
  surahName: string;
  surahNumber: number;
  numberInSurah: number;
  arabic: string;
  english: string;
  /** A second, more literary English rendering (Arberry). */
  poetic: string;
  /** Bengali rendering (Muhiuddin Khan). */
  bengali: string;
  basmala: string | null;
  /** Global ayah number, used to ask our own worker for the recitation. */
  number: number;
  /** Same-origin recitation paths. The first is the chosen reciter. */
  recite: { primary: string; fallback: string; direct: string };
};

type ApiEdition = {
  text: string;
  number: number;
  numberInSurah: number;
  audio?: string;
  edition?: { identifier: string };
  surah: { number: number; englishName: string };
};

type ApiAyahResponse = { code: number; status: string; data: ApiEdition[] };

const memory = new Map<string, Ayah>();
const STORE_KEY = 'ctl.ayat.v3';
let store: Record<string, Ayah> | null = null;
let basmala: string | null = null;
let basmalaPromise: Promise<string> | null = null;

function readStore(): Record<string, Ayah> {
  if (store) return store;
  try {
    store = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '{}') as Record<string, Ayah>;
  } catch {
    store = {};
  }
  return store;
}

function writeStore(ref: string, ayah: Ayah): void {
  try {
    const s = readStore();
    s[ref] = ayah;
    sessionStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: the memory cache still works */
  }
}

/** Whitespace-insensitive compare, so the basmala splits off cleanly. */
const flat = (s: string) => s.replace(/[\u200b-\u200f\u00a0\s]+/g, ' ').trim();

/** The opening (basmala) is taken from the API itself, never from our code. */
function loadBasmala(): Promise<string> {
  if (basmala) return Promise.resolve(basmala);
  if (basmalaPromise) return basmalaPromise;
  basmalaPromise = fetch(`${API}/ayah/1:1/quran-uthmani`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: { data: { text: string } }) => {
      basmala = flat(j.data.text);
      return basmala;
    })
    .catch(() => '');
  return basmalaPromise;
}

export async function fetchAyah(ref: string): Promise<Ayah> {
  const cached = memory.get(ref) ?? readStore()[ref];
  if (cached) {
    memory.set(ref, cached);
    return cached;
  }

  const res = await fetch(`${API}/ayah/${ref}/editions/${EDITIONS}`);
  if (!res.ok) throw new Error(`Quran API ${res.status}`);
  const json = (await res.json()) as ApiAyahResponse;
  if (json.code !== 200 || !Array.isArray(json.data) || json.data.length < 2) {
    throw new Error('Quran API: unexpected response');
  }

  // the API returns editions in the order requested; resolve by identifier so a
  // missing or reordered edition never lands in the wrong field.
  const ar = json.data.find((e) => e.edition?.identifier === 'quran-uthmani') ?? json.data[0];
  const en = json.data.find((e) => e.edition?.identifier === 'en.sahih') ?? json.data[1];
  const poeticEdition = json.data.find((e) => e.edition?.identifier === 'en.arberry');
  const bengaliEdition = json.data.find((e) => e.edition?.identifier === 'bn.bengali');
  const chosen = json.data.find((e) => e.edition?.identifier === RECITER);
  const spare = json.data.find((e) => e.edition?.identifier === FALLBACK_RECITER);

  const firstOfSurah = ar.numberInSurah === 1 && ar.surah.number !== 1;
  let arabic = flat(ar.text);
  let opening: string | null = null;

  if (firstOfSurah) {
    const b = await loadBasmala();
    if (b && arabic.startsWith(b)) {
      arabic = arabic.slice(b.length).trim();
      opening = b;
    }
  }

  const number = ar.number;
  // If the chosen reciter has no file for this ayah, the fallback is used quietly.
  const hasChosen = Boolean(chosen?.audio);
  const primaryEdition = hasChosen ? RECITER : FALLBACK_RECITER;

  const ayah: Ayah = {
    ref,
    surahName: ar.surah.englishName,
    surahNumber: ar.surah.number,
    numberInSurah: ar.numberInSurah,
    arabic,
    english: en.text.trim(),
    poetic: (poeticEdition?.text ?? en.text).trim(),
    bengali: (bengaliEdition?.text ?? '').trim(),
    basmala: opening,
    number,
    recite: {
      // v is the audio version: bump it if the bitrate in the worker changes,
      // so a cached file is not served for a new one.
      primary: `/recite?n=${number}&e=${primaryEdition}&v=64`,
      fallback: `/recite?n=${number}&e=${hasChosen ? FALLBACK_RECITER : primaryEdition}&v=64`,
      direct: (chosen?.audio ?? spare?.audio ?? '').trim(),
    },
  };

  memory.set(ref, ayah);
  writeStore(ref, ayah);
  return ayah;
}

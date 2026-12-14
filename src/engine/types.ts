export type Mood = 'ominous' | 'divine' | 'peaceful';

export type Vec3 = [number, number, number];

/** One point on a slow camera path. p = position, t = look-at target. */
export type CamKey = { p: Vec3; t: Vec3 };

/**
 * A visual layer is pure data: a kind plus numeric parameters.
 * The engine knows how to build every kind once, so a new scene is data only.
 */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export type LayerSpec = { kind: string; [param: string]: any };

export type SoundBed = {
  air: number;
  water: number;
  stone: number;
  metal: number;
};

export type Scene = {
  slug: string;
  title: string;
  note: string;
  mood: Mood;
  /** Optional mood per ayah, same order as refs. Only the light changes. */
  moods?: Mood[];
  /** Quran references, e.g. "11:7". Their text is fetched at runtime. */
  refs: string[];
  /** A closing line for the last scene of an act. Not Quran text. */
  turn?: string;
  /** Seconds for one full traverse of cam. The path is ping-ponged. */
  period: number;
  cam: CamKey[];
  layers: LayerSpec[];
  sound: SoundBed;
};

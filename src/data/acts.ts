import type { Scene } from '../engine/types';
import { ACT1 } from './act1';
import { ACT2 } from './act2';

export type Act = { id: string; label: string; scenes: Scene[] };

export const ACTS: Act[] = [
  { id: 'before-us', label: 'Act 1 · Before Us', scenes: ACT1 },
  { id: 'the-messengers', label: 'Act 2 · The Messengers', scenes: ACT2 },
];

export type PlacedScene = Scene & { act: string; actId: string };

/** One timeline: the last scene of Act 1 leads into the first scene of Act 2. */
export const SCENES: PlacedScene[] = ACTS.flatMap((act) =>
  act.scenes.map((scene) => ({ ...scene, act: act.label, actId: act.id })),
);

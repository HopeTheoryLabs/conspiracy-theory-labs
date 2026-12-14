import type { Scene } from '../engine/types';

/**
 * The veil: the short stop between the line of the prophets and the record.
 * Its text is the act's own ladder, rendered by the reading room.
 * No ayat, no recitation. The camera barely moves: a reading room, not a scene.
 */
export const VEIL: Scene = {
  slug: 'the-veil',
  title: 'The veil',
  note: 'The records and the claims, after the prophets.',
  mood: 'ominous',
  refs: [],
  period: 280,
  cam: [
    { p: [-1.2, 2.2, 24], t: [0.4, 2.6, -30] },
    { p: [-0.4, 2.5, 21], t: [0.2, 2.7, -32] },
    { p: [-1.8, 2.1, 23], t: [0.6, 2.5, -30] },
  ],
  layers: [
    { kind: 'ridge', z: -34, height: 0.5, tone: 1 },
    { kind: 'glow', x: 6, y: 3.2, z: -40, size: 22, intensity: 0.2 },
    { kind: 'motes', count: 520, spread: 30, size: 0.7, rise: 0.18 },
    { kind: 'smoke', count: 8, spread: 34, size: 34, lift: 0.03, dim: 0.3 },
  ],
  sound: { air: 0.55, water: 0, stone: 0.4, metal: 0.06 },
};

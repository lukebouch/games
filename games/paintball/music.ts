// The music, on both sides. It is recorded (recordings.ts), so there are no notes, only the key for sounds to be in tune with.
import { register, type Style } from '../../shared/music.ts';

declare module '../../shared/music.ts' { interface Modes { skirmish: true; skirmishEnd: true } }

/** Each map's song, in the order of MAP_NAMES. The seed of a cue is the map. `loop` is exactly as long as music/paintball made it. */
export const SONGS = [
  { name: 'warpath', bpm: 126, root: 50, loop: 2688000 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'iron-gate', bpm: 96, root: 50, loop: 2646000 / 44100, scale: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'covert', bpm: 118, root: 52, loop: 2511458 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  // Castle Creek marches to the fort's.
  { name: 'iron-gate', bpm: 96, root: 50, loop: 2646000 / 44100, scale: [0, 2, 3, 5, 7, 9, 10] },
  // Midtown.
  { name: 'crosstown', bpm: 128, root: 53, loop: 2646000 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  // Lakeside Camp creeps through the woods to Mill Creek's.
  { name: 'covert', bpm: 118, root: 52, loop: 2511458 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  // Alpine Pass, in D Lydian.
  { name: 'above-the-clouds', bpm: 96, root: 50, loop: 3528000 / 44100, scale: [0, 2, 4, 6, 7, 9, 11] },
  // Harbour Town sails to Old Town's.
  { name: 'warpath', bpm: 126, root: 50, loop: 2688000 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  // Grand Hotel sneaks down its halls to Mill Creek's.
  { name: 'covert', bpm: 118, root: 52, loop: 2511458 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
] as const;
export const songOf = (seed: number) => SONGS[seed] ?? SONGS[0];

// Load in the order the parts become audible. The synth scores carry the hook in their numbered parts.
const pulse = [
  { part: 1, label: 'Atmosphere', from: -1, to: -1 },
  { part: 2, label: 'Pulse', from: 0, to: 0.31 },
];
const hook = { part: 'hook', label: 'Hook', from: 0.08, to: 0.36 };
const finish = [
  { part: 3, label: 'Melody', from: 0.22, to: 0.58 },
  { part: 4, label: 'Finale', from: 0.7, to: 0.95 },
];
export const layersFor = (name: string) => name === 'crosstown' || name === 'above-the-clouds' ? [...pulse, ...finish] : [...pulse, hook, ...finish];

const style: Style = { bpm: seed => songOf(seed).bpm, key: seed => ({ root: songOf(seed).root, scale: [...songOf(seed).scale] }), notes: () => [] };
register({ skirmish: style, skirmishEnd: style });

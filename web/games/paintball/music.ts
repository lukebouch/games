// The music, on both sides. It is recorded (recordings.ts), so there are no notes, only the key for sounds to be in
// tune with.
import { register, type Style } from '../../shared/music.ts';

declare module '../../shared/music.ts' {
  interface Modes {
    skirmish: true;
    skirmishEnd: true;
  }
}

const aboveTheClouds = {
  name: 'above-the-clouds',
  bpm: 96,
  root: 50,
  loop: 3528000 / 44100,
  scale: [0, 2, 4, 6, 7, 9, 11],
} as const;
const warpath = { name: 'warpath', bpm: 126, root: 50, loop: 2688000 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] } as const;

const ironGate = {
  name: 'iron-gate',
  bpm: 96,
  root: 50,
  loop: 2646000 / 44100,
  scale: [0, 2, 3, 5, 7, 9, 10],
} as const;
const covert = { name: 'covert', bpm: 118, root: 52, loop: 2511458 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] } as const;
const firstBoatIn = {
  name: 'first-boat-in',
  bpm: 100,
  root: 43,
  loop: 5080320 / 44100,
  scale: [0, 2, 4, 5, 7, 9, 11],
} as const;
const lastBell = {
  name: 'last-bell',
  bpm: 112,
  root: 50,
  loop: 4536000 / 44100,
  scale: [0, 2, 4, 5, 7, 9, 11],
} as const;

// A circus galop in C for Adventure Island and Gumball Grove.
const bigTop = { name: 'big-top', bpm: 152, root: 48, loop: 2228211 / 44100, scale: [0, 2, 4, 5, 7, 9, 11] } as const;

/**
 * Each map's song, in the order of MAP_NAMES. The seed of a cue is the map. `loop` is exactly as long as
 * music/paintball made it.
 */
export const SONGS = [
  warpath,
  ironGate,
  covert,
  // Castle Creek marches to the fort's.
  ironGate,
  // Lakeside Camp creeps through the woods to Mill Creek's.
  covert,
  // Alpine Pass, in D Lydian.
  aboveTheClouds,
  // Harbour Town, First Boat In: a ferry's call, D up to G, over a 3+3+2 lilt in G major.
  firstBoatIn,
  // Pirate Cove, a shanty in 12/8.
  { name: 'salt-and-rum', bpm: 110, root: 50, loop: 3078982 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  bigTop,
  // Lantern Express, an A–D–E departure call over D major.
  lastBell,
  // Gold Rush Gulch, a spaghetti western in A minor.
  { name: 'fistful-of-paint', bpm: 126, root: 45, loop: 3360000 / 44100, scale: [0, 2, 3, 5, 7, 8, 10] },
  warpath,
  // The beach landing shares Alpine Pass’s theme.
  aboveTheClouds,
  // Blast Off, Deep Freeze and Soundcheck.
  ironGate,
  firstBoatIn,
  lastBell,
  // Skyline Gardens shares the high meadows of Alpine Pass.
  aboveTheClouds,
  bigTop,
] as const;
export const songOf = (seed: number) => SONGS[seed] ?? SONGS[0];

// Atmosphere, pulse, melody, finale. Keep the last layer above the early match cap.
export const layersFor = (name: string) =>
  name === 'above-the-clouds' || name === 'last-bell' || name === 'first-boat-in'
    ? ([
        [-1, -1],
        [0, 0.31],
        [0.22, 0.58],
        [0.7, 0.95],
      ] as const)
    : ([
        [-1, -1],
        [0.15, 0.4],
        [0.4, 0.65],
        [0.7, 0.95],
      ] as const);

const style: Style = {
  bpm: seed => songOf(seed).bpm,
  key: seed => ({ root: songOf(seed).root, scale: [...songOf(seed).scale] }),
  notes: () => [],
};
register({ skirmish: style, skirmishEnd: style });

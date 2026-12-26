// The island's own music, on both sides: what its cues are called, and each match's key and pace. The notes are chosen
// in the browser, by where each player is (score.ts), so all the server says is when a match's music begins and the
// number that varies it.
import { random, register, type Style } from '../../../shared/music.ts';

declare module '../../../shared/music.ts' {
  interface Modes {
    island: true;
    islandEnd: true;
  }
}

/**
 * What a match's music goes by: `root` is the keynote, as a MIDI note, and `bpm` its beats a minute, four to a bar.
 * Everywhere on the island shares them, so that one place's music can turn into the next one's at any bar line.
 */
export type Tuning = { root: number; bpm: number };
export const MAJOR = [0, 2, 4, 5, 7, 9, 11] as const;
export const BEATS = 4;
const made = new Map<number, Tuning>();
export function tuningOf(seed: number): Tuning {
  let t = made.get(seed);
  if (!t) {
    const r = random(seed ^ 0x5b1a5);
    if (made.size > 24) made.clear();
    made.set(seed, (t = { root: 48 + Math.floor(r() * 8), bpm: 88 + 2 * Math.floor(r() * 7) }));
  }
  return t;
}
/** The keynote of the match being heard, as a MIDI note, for whatever else is to be in tune with its music. */
let key = 48;
export const keynote = () => key;
export const setKey = (seed: number) => {
  key = tuningOf(seed).root;
};
export const barSeconds = (seed: number) => (BEATS * 60) / tuningOf(seed).bpm;

/**
 * What is playing in this browser says which chord it is on, in steps of the scale, so that the game's own sounds stay
 * in tune with it.
 */
let saying: ((seed: number, bar: number, beat: number) => number) | null = null;
export function sayChords(say: typeof saying) {
  saying = say;
}
const style: Style = {
  bpm: seed => tuningOf(seed).bpm,
  key: seed => ({ root: tuningOf(seed).root, scale: [...MAJOR] }),
  notes: () => [],
  chord: (seed, step) => saying?.(seed, Math.floor(step / 16), (step % 16) / 4) ?? 0,
};
register({ island: style, islandEnd: style });

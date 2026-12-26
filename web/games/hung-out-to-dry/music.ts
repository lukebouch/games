// The music, on both sides. It is recorded (sound/recordings.ts, and how in /music/hung-out-to-dry), so there are no
// notes, only the key and the chords for sounds to be in tune with.
import { BAR, register, type Style } from '../../shared/music.ts';
import { HURRY } from './rules.ts';

declare module '../../shared/music.ts' {
  interface Modes {
    taxi: true;
    breeze: true;
    gale: true;
    homeward: true;
    becalmed: true;
  }
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/**
 * A chord to a bar, as the degree of the scale whose triad is nearest it. `loop` is exactly as long as the files are,
 * in seconds, and `turn` the chord that turns the last lap home, in its last bar but one.
 */
const song = (name: string, root: number, turn: number, ...parts: string[]) => ({
  name,
  root,
  turn,
  loop: 80,
  chords: [...parts.join('')].map(Number),
});
export const SONGS = [
  // A waltz in G: the tune, the wide water, the tune with company, and weather.
  song('westerly', 43, 5, '0021440000360210', '3300221435021544', '0021440000360210', '5665156656213544'),
  // A back-yard swing band in F: a call over the fence, the roofs, the call in thirds, and on tiptoe.
  song('shirt-tails', 41, 5, '0051025400360250', '3300140036025544', '0051025400360250', '5566555511055144'),
  // A skipping dance in D: a tumble and a scoop, between the islands, the tumble with company, and open sea. Its E
  // major is given as B minor, which has nothing that rubs.
  song('windfall', 38, 1, '0504054405031240', '5432154654301344', '0504054405031240', '3425301434251544'),
];
export const songOf = (seed: number) => SONGS[seed % SONGS.length];
/**
 * Every bar of the loops, and of the last lap, which is quicker and a step up. It is as long as the last stretch of a
 * match.
 */
export const BEAT = 1.25;
export const LAP = HURRY / 18;
export const UP = 2;

/** `bar` is how long a bar is. The clock counts it in BAR steps, however many beats it has. */
const style = (bar: number, chords: (seed: number) => number[], up = 0): Style => ({
  bpm: () => (BAR * 15) / bar,
  key: seed => ({ root: songOf(seed).root, scale: MAJOR }),
  notes: () => [],
  up,
  chord: (seed, step) => {
    const c = chords(seed);
    return c[Math.floor(step / BAR) % c.length];
  },
});
register({
  // A chord a second while everyone lines up.
  taxi: style(1, () => [0, 1, 4, 0]),
  breeze: style(BEAT, seed => songOf(seed).chords),
  gale: style(
    LAP,
    seed => {
      const { chords, turn } = songOf(seed);
      return [4, 4, ...chords.slice(0, 14), turn, 4];
    },
    UP,
  ),
  homeward: style(1, () => [0], UP),
  becalmed: style(1, () => [0], UP),
});

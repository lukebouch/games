// Ways for a game's music.ts to say how its modes sound, on both sides. `register` them as usual.
import type { Key, Note, Style } from '../../shared/music.ts';

type Song = { bpm: number; root: number; scale: readonly number[] };

/**
 * A song that is recorded (stems.ts), so it has no notes: only how fast it goes and its key, for sounds to be in tune
 * with.
 */
export const recorded = (of: (seed: number) => Song): Style => ({
  bpm: seed => of(seed).bpm,
  key: seed => ({ root: of(seed).root, scale: [...of(seed).scale] }),
  notes: () => [],
});

/**
 * Something short in the key of the seed's song at a speed of its own, as a line-up or a fanfare is. `notes` is given
 * the key and the step.
 */
export const inKey = (bpm: number, key: (seed: number) => Key, notes: (s: Key, k: number) => Note[]): Style => ({
  bpm: () => bpm,
  key,
  notes: (c, k) => notes(key(c.seed), k),
});

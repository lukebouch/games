// What the toys' sounds are made with: the scale they keep to, and ways to shape, delay and string together a sound.
import type { Sound } from '../../../../engine/sounds.ts';
import { keynote } from '../../sound/music.ts';

export type Kit = Parameters<Sound>[0];

export const between = (low: number, high: number) => low + Math.random() * (high - low);

/**
 * The five notes of a pentatonic scale on the song's keynote, counted up from the one near middle C. No two of them
 * clash.
 */
const STEPS = [0, 2, 4, 7, 9];

export const note = (i: number) =>
  440 * 2 ** ((keynote() + 12 + STEPS[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5) - 69) / 12);

/**
 * The same sounds through a gain of its own, that goes from silence to each of these by its second from the start, and
 * through a filter if there is one.
 */
export function shaped(
  k: Kit,
  gains: readonly (readonly [at: number, gain: number])[],
  filter?: readonly [type: BiquadFilterType, hz: number, q?: number, to?: number],
): Kit {
  const c = k.out.context;
  const out = c.createGain();
  const end = k.t + gains[gains.length - 1][0];
  out.gain.setValueAtTime(0, k.t);
  for (const [at, gain] of gains) out.gain.linearRampToValueAtTime(gain, k.t + at);
  if (filter) {
    const f = c.createBiquadFilter();
    f.type = filter[0];
    f.frequency.setValueAtTime(filter[1], k.t);
    f.Q.value = filter[2] ?? 0.7;
    if (filter[3]) f.frequency.exponentialRampToValueAtTime(filter[3], end);
    out.connect(f).connect(k.out);
  } else {
    out.connect(k.out);
  }
  return { ...k, out };
}

/** Up and down between two gains, `n` times over, for a rasp or a trill. */
export const shake = (
  n: number,
  at: number,
  each: number,
  low: number,
  high: number,
  end: number,
): [number, number][] => [
  ...Array.from({ length: n }, (_, i): [number, number] => [at + i * each, i % 2 ? low : high]),
  [end, 0],
];

/** The same a moment later. */
export const late = (k: Kit, by: number): Kit => ({ ...k, t: k.t + by });

/** One sound after another: each starts at its second. */
export const after =
  (...all: readonly (readonly [at: number, s: Sound])[]): Sound =>
  k => {
    for (const [at, s] of all) s(late(k, at));
  };

// Chance as robots use it. Everything a robot leaves to chance goes through its match's `rnd`, so that the same seed
// plays the same match again.
import { ticks } from '../numbers.ts';

export class Dice {
  readonly rnd: () => number;
  constructor(rnd: () => number) {
    this.rnd = rnd;
  }
  between(from: number, to: number) {
    return from + this.rnd() * (to - from);
  }
  /** Between `from` and `to` seconds, in ticks, `times` as long. */
  ticks(from: number, to: number, times = 1) {
    return ticks(this.between(from, to) * times);
  }
  /** True with a probability of `p`. */
  chance(p: number) {
    return this.rnd() < p;
  }
}

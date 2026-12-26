// The sounds of a match beginning and ending.
import type { Ears } from './ears.ts';
import { go, over, tick } from './gun-sounds.ts';

/** Seconds from which the last of the countdown beeps. */
const FROM = 9;

export class Countdown {
  private readonly ears: Ears;
  private beeped = FROM;
  constructor(ears: Ears) {
    this.ears = ears;
  }
  /** There is another countdown to come. */
  again() {
    this.beeped = FROM;
  }
  heard(was: { phase: string } | null, v: { phase: string; left: number }) {
    const { ears } = this;
    if (v.phase === 'ready' && Math.ceil(v.left) < this.beeped) {
      this.beeped = Math.ceil(v.left);
      ears.tell(tick);
    }
    if (was?.phase === 'ready' && v.phase === 'play') ears.tell(go);
    if (was?.phase === 'play' && v.phase === 'over') ears.tell(over);
  }
}

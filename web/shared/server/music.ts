import * as M from '../music.ts';

/**
 * To the millisecond: far finer than anyone hears, and a view's `clock` then moves by a few characters a time instead
 * of being sent whole.
 */
const ms = (t: number) => Math.round(t * 1000) / 1000;
/**
 * Each thread counts from its own start. One given `sharedClock` of another tells the same time, so a browser that goes
 * from a room on one thread to a room on another, or waits in between, hears nothing jump.
 */
let ahead = 0;
const uptime = () => Number(process.hrtime.bigint()) / 1e6;
export const sharedClock = () => uptime() - performance.now() - ahead;
export const setClock = (shared: number) => {
  ahead = uptime() - performance.now() - shared;
};
export const clock = () => ms((performance.now() + ahead) / 1000);

export class Music {
  cues: M.Cue[] = [];
  dirty = true;
  /**
   * The room's clock in seconds, to the millisecond, whatever clock it was given: cues, bar lines and every view agree
   * on it.
   */
  readonly now: () => number;
  constructor(now: () => number = clock) {
    this.now = () => ms(now());
  }
  playing() {
    return M.cueAt(this.cues, this.now());
  }
  /** Announces a song slightly early so every client can start it together. */
  cue(mode: M.Mode, start = this.now() + M.LEAD, seed = Math.floor(Math.random() * 2 ** 31), from = 0): M.Cue {
    const c = { mode, seed, start, from };
    const kept = this.cues.filter(q => q.start < start);
    const playing = M.cueAt(kept, this.now());
    this.cues = [...kept.filter(q => q === playing || q.start > this.now()), c];
    this.dirty = true;
    return c;
  }
}

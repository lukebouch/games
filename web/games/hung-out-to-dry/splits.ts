// The best lap flown here, by the player. The times are cumulative milliseconds at each gate.
import { preference } from '../../kit/input/store.ts';
import { GATES, lapTime } from './rally.ts';
import type { Rally } from './rules.ts';

export function bestLap(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw) || raw.length !== GATES.length) return;
  if (raw.every((t, i) => Number.isSafeInteger(t) && t > (raw[i - 1] ?? 0) && t <= 300_000)) return raw;
}
const local = preference<number[] | undefined>('hd:fjord:best:1', undefined, bestLap);
type Book = { get(): number[] | undefined; set(splits: number[]): void };

export class LapBook {
  private saved: Book;
  private best?: number[];
  private seen = -1;
  private start = 0;
  private splits: number[] = [];
  private message = '';
  private until = 0;
  private assisted = false;

  constructor(saved: Book = local) {
    this.saved = saved;
    this.best = saved.get();
  }
  get bestMs() {
    return this.best?.at(-1);
  }
  /** True exactly when this update replaces the best lap. */
  read(score: number, { since, last }: Rally, helped = 0) {
    const through = score % GATES.length;
    const finished = Math.floor(score / GATES.length);
    this.assisted = helped > finished;
    if (score === this.seen) return false;
    let improved = false;
    const next = score === this.seen + 1;
    this.seen = score;
    this.message = '';
    // The last gate starts the next lap. Never use that new start time to judge the old lap.
    const i = (score - 1) % GATES.length;
    if (next && i === this.splits.length && helped < Math.ceil(score / GATES.length)) {
      const ms = Math.round((last - this.start) * 1000);
      this.splits.push(ms);
      const before = this.best?.[i];
      if (before !== undefined) {
        const gap = Math.round(ms / 10) - Math.round(before / 10);
        this.message = gap
          ? (Math.abs(gap) / 100).toFixed(2) + 's ' + (gap < 0 ? 'ahead' : 'behind')
          : 'Level with best';
      }
      if (!through && bestLap(this.splits)) {
        // Another tab may have improved the time since the race started.
        this.best = this.saved.get();
        if (!this.best || ms < this.best[i]) {
          this.best = this.splits;
          this.saved.set(this.best);
          improved = true;
          this.message = 'New best ' + lapTime(ms / 1000);
        }
      }
      this.until = last + 2.25;
    }
    if (!through) {
      this.start = since;
      this.splits = [];
    }
    return improved;
  }
  line(time: number) {
    if (this.assisted) return 'Assisted lap';
    if (this.message && time < this.until) return this.message;
    return this.best ? 'Best ' + lapTime(this.best.at(-1)! / 1000) : '';
  }
}

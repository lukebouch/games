// A match's journal (Match.journal): everything that happened, one JSON object a line, to work out afterwards how it
// went.
// Each line has `t`, seconds since the match began, and `k`, what kind of line it is. The first line is `match`, and
// carries
// `legend`: what each kind means, so that whoever reads the file needs nothing else.
import { TICK } from '../../shared/protocol.ts';
import { clamp } from '../math.ts';

/** Lines kept at most, so that a long match can't take up the server's memory. The rest are counted. */
const MOST = 200_000;
const PAGE = 100;

const r2 = (n: number) => Math.round(n * 100) / 100;

export class Journal {
  private lines: string[] = [];
  private dropped = 0;
  private done = false;
  private ticks: () => number;
  private most: number;

  /**
   * `legend` says what each kind of line means; `stopped`, `full` and `end` are added. `ticks` is the match's clock.
   */
  constructor(legend: Record<string, string>, ticks: () => number, match: object = {}, most = MOST) {
    this.ticks = ticks;
    this.most = most;
    this.write('match', {
      legend: {
        ...legend,
        end: legend.end ?? "The result, and everyone's totals.",
        stopped: 'The match stopped before it finished.',
        full: 'The journal grew too long, and this many lines were left out.',
      },
      started: new Date().toISOString(),
      ...match,
    });
  }

  get ended() {
    return this.done;
  }

  /** One line, unless the match is over or the journal is full. */
  write(k: string, o: object = {}) {
    if (this.done) return;
    if (this.lines.length >= this.most) {
      this.dropped++;
      return;
    }
    this.line(k, o);
  }

  /** The last line, kept even when the journal is full. Nothing is written after it. */
  end(o: object) {
    if (this.done) return;
    this.line('end', o);
    this.done = true;
  }

  private line(k: string, o: object) {
    this.lines.push(JSON.stringify({ t: r2(this.ticks() * TICK), k, ...o }));
  }

  /** Only lines already written. The file's `stopped` and `full` lines don't take up a place here. */
  page(from = this.lines.length - PAGE) {
    const total = this.lines.length;
    const start = clamp(Math.floor(from) || 0, 0, total);
    return { from: start, lines: this.lines.slice(start, start + PAGE), total, dropped: this.dropped };
  }

  /** All of it, as a file. A match ended early ends with `stopped`. */
  text() {
    const tail = [
      ...(this.done ? [] : [JSON.stringify({ t: r2(this.ticks() * TICK), k: 'stopped' })]),
      ...(this.dropped ? [JSON.stringify({ k: 'full', dropped: this.dropped })] : []),
    ];
    return [...this.lines, ...tail].join('\n') + '\n';
  }
}

/** Rounded for a journal: metres to a tenth, other numbers to a hundredth. */
export const r1 = (n: number) => Math.round(n * 10) / 10;
export { r2 };

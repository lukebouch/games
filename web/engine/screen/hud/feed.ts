// Who has done what to whom lately, a line each, for a few seconds.
import type { Who } from './who.ts';

/** Seconds a line stays, and how many there are at once. */
const STAYS = 6;
const MOST = 5;

export type Line<Kind> = {
  key: number;
  /** It is about the player looking. */
  me: boolean;
  by: Who;
  /** Null if it was themselves. */
  on: Who | null;
  kind: Kind;
  until: number;
};

/** `Kind` says how it happened. */
export class Feed<Kind> {
  private draw: (lines: Line<Kind>[]) => void;
  private lines: Line<Kind>[] = [];
  private changed = true;
  private made = 0;
  constructor(draw: (lines: Line<Kind>[]) => void) {
    this.draw = draw;
  }
  add(line: Omit<Line<Kind>, 'key' | 'until'>, now: number) {
    this.lines.push({ ...line, key: this.made++, until: now + STAYS });
    if (this.lines.length > MOST) this.lines.shift();
    this.changed = true;
  }
  clear() {
    this.lines = [];
    this.changed = true;
  }
  update(now: number) {
    while (this.lines.length && this.lines[0].until < now) {
      this.lines.shift();
      this.changed = true;
    }
    if (!this.changed) return;
    this.changed = false;
    this.draw(this.lines);
  }
}

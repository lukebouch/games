// Which color every piece of laundry is, so that a red shirt is the same red shirt on the washing line, on yours, and
// in the air when it is cut off you. The server only knows what kind a piece is. Loads without three.js.
import type { Loose, Plane, Vec } from '../rules.ts';
import { falling } from './line.ts';
import * as land from '../land.ts';

/** Any number does: what is drawn picks a color by it. */
const any = (i: number, kind: number, id: number) => Math.imul(i * 5 + kind + id + 1, 2654435761) >>> 24;
const off = (p: Vec, x: number, y: number, z: number) => (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2;
/** What is kept about one seat goes on under another's number, for whoever takes over its plane. */
export function handOver<T>(all: Map<number, T>, from: number, to: number) {
  const a = all.get(from);
  if (a) {
    all.set(to, a);
    all.delete(from);
  }
}
export class Colors {
  private lines = new Map<number, number[]>();
  private fallen = new Map<number, number>();
  private loose: readonly Loose[] = [];
  private pegs = land.pegs();
  /** Piece `i` of someone's line. */
  worn(id: number, i: number, kind: number) {
    return this.lines.get(id)?.[i] ?? any(i, kind, id);
  }
  /** One that is falling. */
  dropped(l: Loose) {
    return this.fallen.get(l.id) ?? l.id;
  }
  private line(id: number) {
    let a = this.lines.get(id);
    if (!a) this.lines.set(id, (a = []));
    return a;
  }
  /** A line that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.lines, from, to);
  }
  /** Taken from a place, off a washing line, or `air` if it was falling. */
  took(id: number, p: Vec, air: boolean, time: number) {
    let best = 0;
    let d = Infinity;
    if (air) {
      for (const l of this.loose) {
        const a = falling(l, time);
        const q = off(p, a.x, a.y, a.z);
        if (q < d) {
          d = q;
          best = this.dropped(l);
        }
      }
    } else {
      for (const [i, g] of this.pegs.entries()) {
        const q = off(p, g.x, g.y, g.z);
        if (q < d) {
          d = q;
          best = i;
        }
      }
    }
    this.line(id).push(best);
  }
  /**
   * The last `n` of someone's line came off, but for `held` behind them, and are among what is falling `now`, in the
   * same order.
   */
  lost(id: number, n: number, now: readonly Loose[], held = 0) {
    const a = this.line(id);
    const end = Math.max(0, a.length - held);
    const at = Math.max(0, end - n);
    const gone = a.splice(at, end - at);
    for (const l of now) {
      if (!gone.length) return;
      if (!this.fallen.has(l.id) && !this.loose.some(o => o.id === l.id)) this.fallen.set(l.id, gone.shift()!);
    }
  }
  /** After everything that happened: whoever just came to look, or missed something, makes do with any color. */
  settle(players: readonly Plane[], loose: readonly Loose[]) {
    for (const p of players) {
      const a = this.line(p.id);
      const n = p.kinds.length;
      if (a.length > n) a.length = n;
      for (let i = a.length; i < n; i++) a.push(any(i, +p.kinds[i], p.id));
    }
    if (loose === this.loose) return;
    this.loose = loose;
    for (const id of this.fallen.keys()) {
      if (!loose.some(l => l.id === id)) this.fallen.delete(id);
    }
  }
}

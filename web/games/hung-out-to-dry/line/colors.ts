// Which color every piece of laundry is, so that a red shirt is the same red shirt on the washing line, on yours, and
// in the air when it is cut off you. The server only knows what kind a piece is. Loads without three.js.
import type { Loose, Plane, Vec } from '../rules.ts';
import { falling } from './line.ts';
import * as land from '../land.ts';

/** Any number does: what is drawn picks a color by it. */
const any = (i: number, kind: number, id: number) => Math.imul(i * 5 + kind + id + 1, 2654435761) >>> 24;
/** Which of some places is nearest to one, or 0 if there are none. */
function nearest([x, y, z]: Vec, all: readonly { x: number; y: number; z: number }[]) {
  let best = 0;
  let least = Infinity;
  for (const [i, at] of all.entries()) {
    const far = (x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2;
    if (far < least) {
      least = far;
      best = i;
    }
  }
  return best;
}
/** What is kept about one seat goes on under another's number, for whoever takes over its plane. */
export function handOver<T>(all: Map<number, T>, from: number, to: number) {
  const kept = all.get(from);
  if (!kept) return;
  all.set(to, kept);
  all.delete(from);
}
export class Colors {
  /** By whose line it is, and by the id of what is falling. */
  private lines = new Map<number, number[]>();
  private fallen = new Map<number, number>();
  /** What was falling when all of it was last settled. */
  private loose: readonly Loose[] = [];
  private pegs = land.pegs();
  /** Piece `i` of someone's line. */
  worn(id: number, i: number, kind: number) {
    return this.lines.get(id)?.[i] ?? any(i, kind, id);
  }
  /** One that is falling. */
  dropped({ id }: Loose) {
    return this.fallen.get(id) ?? id;
  }
  private line(id: number) {
    let line = this.lines.get(id);
    if (!line) this.lines.set(id, (line = []));
    return line;
  }
  /** A line that is somebody else's from now on. */
  renamed(from: number, to: number) {
    handOver(this.lines, from, to);
  }
  /** Taken from a place, off a washing line, or `air` if it was falling. */
  took(id: number, from: Vec, air: boolean, time: number) {
    this.line(id).push(air ? this.caught(from, time) : nearest(from, this.pegs));
  }
  private caught(from: Vec, time: number) {
    const places = this.loose.map(piece => falling(piece, time));
    const piece = this.loose[nearest(from, places)];
    return piece ? this.dropped(piece) : 0;
  }
  /**
   * The last `n` of someone's line came off, but for `held` behind them, and are among what is falling `now`, in the
   * same order.
   */
  lost(id: number, n: number, now: readonly Loose[], held = 0) {
    const line = this.line(id);
    const end = Math.max(0, line.length - held);
    const from = Math.max(0, end - n);
    const gone = line.splice(from, end - from);
    for (const piece of now) {
      if (!gone.length) return;
      const known = this.fallen.has(piece.id) || this.loose.some(was => was.id === piece.id);
      if (!known) this.fallen.set(piece.id, gone.shift()!);
    }
  }
  /** After everything that happened: whoever just came to look, or missed something, makes do with any color. */
  settle(players: readonly Plane[], loose: readonly Loose[]) {
    for (const { id, kinds } of players) {
      const line = this.line(id);
      if (line.length > kinds.length) line.length = kinds.length;
      for (let i = line.length; i < kinds.length; i++) line.push(any(i, +kinds[i], id));
    }
    if (loose === this.loose) return;
    this.loose = loose;
    for (const id of this.fallen.keys()) {
      if (!loose.some(piece => piece.id === id)) this.fallen.delete(id);
    }
  }
}

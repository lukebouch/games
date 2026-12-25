// What the journal of any match with robots has in common: how places are written down, what everyone is told that is
// worth a line, and what robots are about.
import { Latest } from '../../kit/match/diary.ts';
import { r1, r2 } from '../../kit/match/journal.ts';
import type { Vec } from '../control.ts';

export const at = (b: { x: number; y: number; z: number }) => [r1(b.x), r1(b.y), r1(b.z)];
export const vec = (v: Vec) => [r1(v[0]), r1(v[1]), r1(v[2])];
/** How far apart two are, in metres. */
export const apart = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  r1(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));

const short = (v: unknown) => (typeof v === 'number' ? r2(v) : v);
/** Everything in it, with the numbers rounded. */
export const rounded = (o: object): object =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map(short) : short(v)]));

type Robot = { temper: object; skill: object; facts(): { mind: object; feel: object } };
/** What each robot was last written down as about. */
export class Minds {
  private readonly latest = new Latest();
  private readonly known = new Set<number>();
  /** What to write of one that has changed what it is about, and the first time what sort it is, or null. */
  changed(id: number, robot: Robot): object | null {
    const { mind, feel } = robot.facts();
    if (!this.latest.changed(id, JSON.stringify(mind))) return null;
    const isFirst = !this.known.has(id);
    this.known.add(id);
    return { id, ...mind, feel, ...(isFirst && { temper: rounded(robot.temper), skill: rounded(robot.skill) }) };
  }
}
/** How many shots each has fired since that was last written down. */
export class Shots {
  private readonly fired = new Map<number, number>();
  add(id: number) {
    this.fired.set(id, this.of(id) + 1);
  }
  of(id: number) {
    return this.fired.get(id) ?? 0;
  }
  clear() {
    this.fired.clear();
  }
}

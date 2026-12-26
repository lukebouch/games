// The server's list of who is at which instrument, and who sits where.
import { ticks } from '../../../engine/numbers.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host } from '../parts.ts';
import type { One } from './company.ts';
import { KINDS } from './kinds.ts';
import { sat } from './perch.ts';
import type { Left, Sit } from './places.ts';

/** Seconds a robot stays, at the least and the most. */
const STAYS = [22, 60] as const;
export type Playing = {
  /** The tick they began, and when a robot has had enough. */ since: number;
  till: number;
  /** How high they play, and the tick they were last said to have played a tune. */ high: number;
  tuned: number;
};
export type Sitting = { s: Sit; yaw: number; since: number; till: number };
export const isSit = (q: Left | Sit): q is Sit => 'pose' in q;
/** Some number of ticks between so many seconds and so many. */
export const between = (h: Host, [least, most]: readonly [number, number]) => ticks(least + h.rnd() * (most - least));

export class Perches {
  readonly left: readonly Left[];
  readonly playing = new Map<number, Playing>();
  readonly seated = new Map<number, Sitting>();
  private readonly host: Host;
  constructor(host: Host, left: readonly Left[]) {
    this.host = host;
    this.left = left;
  }
  /** Whether somebody is there already, or, for somewhere to sit, all but in the same place. */
  taken(q: Left | Sit): boolean {
    if (!isSit(q)) {
      const i = this.left.indexOf(q);
      return this.host.players.some(p => p.alive && jumper(p).perch?.i === i);
    }
    return [...this.seated.values()].some(
      ({ s }) => s === q || ((s.x - q.x) ** 2 + (s.z - q.z) ** 2 < 0.36 && Math.abs(s.y - q.y) < 1),
    );
  }
  put(p: Player, q: Left | Sit) {
    const b = jumper(p);
    const now = this.host.ticks;
    delete b.line;
    delete b.jet;
    if (isSit(q)) {
      b.perch = sat(-1, q.fx, q.fy, q.fz, q.y - q.fy < 0.3);
      this.seated.set(p.id, { s: q, yaw: q.yaw ?? p.yaw, since: now, till: now + between(this.host, STAYS) });
      this.playing.delete(p.id);
    } else {
      b.perch = sat(this.left.indexOf(q), q.x, q.y, q.z, q.look < 0);
      this.playing.set(p.id, { since: now, till: now + between(this.host, STAYS), high: 0, tuned: now });
      this.seated.delete(p.id);
    }
    b.x = b.perch.x;
    b.y = b.perch.y;
    b.z = b.perch.z;
    b.vx = b.vy = b.vz = 0;
  }
  up(p: Player) {
    delete jumper(p).perch;
    this.playing.delete(p.id);
    this.seated.delete(p.id);
  }
  /** Everyone who plays, and what and where. */
  ones(): One[] {
    return [...this.playing].flatMap(([id, { since }]) => {
      const p = this.host.find(id);
      const q = p && this.left[jumper(p).perch?.i ?? -1];
      return q ? [{ id, kind: KINDS.indexOf(q.kind), x: q.x, z: q.z, since }] : [];
    });
  }
}

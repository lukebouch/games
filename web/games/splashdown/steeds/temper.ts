// What a steed won't have: the frights it takes, and whom it won't carry.
import { angle } from '../../../kit/math.ts';
import type { Player } from '../fight/players.ts';
import type { Host } from '../parts.ts';
import { beside } from '../wildlife/haunts.ts';
import { walks } from '../wildlife/land.ts';
import { SPEC } from './kinds.ts';
import { GRAZES, SLEEPS, type Steed } from './move.ts';
import { cowers } from './moves.ts';
import { NEEDS, STRAYS, seconds, type Mount, type Stable } from './stable.ts';

/** Seconds it bears a grudge against whoever painted it, and that it won't be ridden by anyone after a fright. */
const GRUDGE = 12;
const SULKS = 1.5;
/** Which ways it might run, off the straight one, in radians, and how far it looks along them, in metres. */
const FAN = [0, 0.5, -0.5, 1, -1, 1.6, -1.6];
const LOOKS = 24;

export class Temper {
  private readonly host: Host;
  private readonly stable: Stable;

  constructor(host: Host, stable: Stable) {
    this.host = host;
    this.stable = stable;
  }
  /** Away from there, whichever way it could run furthest. */
  private away(q: Steed, x: number, z: number): number {
    const from = Math.atan2(x - q.x, z - q.z);
    if (q.kind === 'dolphin') return from;
    const { land } = this.stable;
    let best = from;
    let most = -1;
    for (const a of FAN) {
      const toX = q.x - Math.sin(from + a) * LOOKS;
      const toZ = q.z - Math.cos(from + a) * LOOKS;
      const good = walks(land, NEEDS[q.kind], q.x, q.z, toX, toZ) * (1.3 + Math.cos(a));
      if (good > most) {
        most = good;
        best = from + a;
      }
    }
    return best;
  }
  /**
   * A fright, from something there: it bolts, charges, sits down or draws its head in, by kind, for a `share` of as long
   * as that lasts. Never while it has one already.
   */
  scare(m: Mount, x: number, z: number, share = 1): boolean {
    const { ticks } = this.host;
    const { fright, scared } = SPEC[m.at.kind];
    if (m.at.wild > 0 || ticks < m.sulks - seconds(SULKS)) return false;
    // A bison goes for what is in front of it, and so does whoever is on it.
    const flee = fright === 'charge' && m.rider ? m.at.yaw : this.away(m.at, x, z);
    const on = m.at.on & ~(GRAZES | SLEEPS);
    this.stable.put(m, { ...m.at, wild: seconds(scared * share), flee: angle(flee), on });
    m.way = [];
    m.hitched = false;
    m.sulks = ticks + seconds(scared * share + SULKS);
    m.until = m.sulks + seconds(this.stable.span(1, 4));
    if (!m.rider && !cowers(fright)) m.home = [m.at.x - Math.sin(flee) * 14, m.at.z - Math.cos(flee) * 14, STRAYS];
    return true;
  }
  /** Has it bear them a grudge. */
  hate(m: Mount, p: Player) {
    m.hates = p.id;
    m.grudge = this.host.ticks + seconds(GRUDGE);
  }
  refuses(p: Player, m: Mount): boolean {
    const { ticks } = this.host;
    return m.at.wild > 0 || ticks < m.sulks || (p.id === m.hates && ticks < m.grudge);
  }
  /** It shows them what it thinks of that: a step away, a shake of the head, or it is gone into its shell. */
  refuse(p: Player, m: Mount) {
    const { ticks, rnd } = this.host;
    if (ticks < m.balks) return;
    const { kind } = m.at;
    const { fright } = SPEC[kind];
    m.balks = ticks + seconds(1);
    this.stable.wake(m);
    if (m.at.wild > 0) return;
    if (cowers(fright) || fright === 'dive') {
      this.scare(m, p.body.x, p.body.z, 0.6);
      return;
    }
    if (fright === 'charge') return;
    const to = beside(this.stable.land, NEEDS[kind], m.at, 6, rnd, 3);
    if (to && Math.hypot(to.x - p.body.x, to.z - p.body.z) > 3) {
      m.way = [to.x, to.z];
      m.till = ticks + seconds(4);
    }
  }
}

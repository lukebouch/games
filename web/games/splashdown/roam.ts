// Where robots go about the island with nothing more pressing to do: from one place with something to find to another,
// as people do, inside the circle the ring closes to next, and not all to the same one.
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import type { Player } from './fight/players.ts';
import { aheadOf, circleOf, type Ring } from './fight/ring.ts';
import type { Spots } from './chart.ts';

type Spot = { x: number; y: number; z: number };
type Bound = {
  to: Spot;
  /** The tick they give up on getting there, or once there, move on. */ till: number;
  there: boolean;
};
/** How near is there, in metres, and for how many seconds they look about, or keep trying to get there. */
const THERE = 4;
const LOOK_ABOUT = [2, 9] as const;
const TRY = 75;
/**
 * How far apart they like to keep, in metres, and what each of the other side's, and of their own, that near is worth
 * going further for.
 */
const APART = 65;
const FOE = 90;
const MATE = 35;
/** What something still lying there is worth, in metres further to go, and how many places they weigh up. */
const FULL = 50;
const WEIGHED = 14;

/** How things stand in the match. */
type Now = {
  players: readonly Player[];
  ring: Ring;
  /** Seconds of it left. */ left: number;
  ticks: number;
  rnd: () => number;
  spots: Spots;
  /** Whether anything still lies at one of LOOT. */ full(i: number): boolean;
};
export class Roam {
  private bound = new Map<number, Bound>();

  /**
   * Somewhere for a robot to head now. Null once the ring leaves too little to choose from.
   */
  next(p: Player, { players, ring, left, ticks, rnd, spots, full }: Now): Spot | null {
    const { x, z } = p.body;
    const c = aheadOf(ring, left) ?? circleOf(ring, left);
    const inside = (s: { x: number; z: number }) => Math.hypot(s.x - c.x, s.z - c.z) < c.r * 0.85;
    const b = this.bound.get(p.id);
    if (b && inside(b.to)) {
      if (!b.there && Math.hypot(b.to.x - x, b.to.z - z) < THERE) {
        b.there = true;
        b.till = ticks + (LOOK_ABOUT[0] + rnd() * (LOOK_ABOUT[1] - LOOK_ABOUT[0])) / TICK;
      }
      if (ticks < b.till) return b.to;
    }
    const others = players
      .filter(o => o !== p && o.alive && isRobot(o.id))
      .map(o => ({ at: this.bound.get(o.id)?.to ?? o.body, k: p.team >= 0 && o.team === p.team ? MATE : FOE }));
    let best: Spot | null = null;
    let most = -Infinity;
    for (let i = 0; i < WEIGHED * 4 && (i < WEIGHED || !best); i++) {
      const n = Math.floor(rnd() * spots.length);
      const [lx, y, lz] = spots[n];
      const at = { x: lx, y, z: lz };
      if (!inside(at)) continue;
      const crowd = others.reduce((a, o) => a + (Math.hypot(o.at.x - lx, o.at.z - lz) < APART ? o.k : 0), 0);
      const score = (full(n) ? FULL : 0) - Math.hypot(lx - x, lz - z) - crowd;
      if (score > most) {
        most = score;
        best = at;
      }
    }
    if (best) this.bound.set(p.id, { to: best, till: ticks + TRY / TICK, there: false });
    else this.bound.delete(p.id);
    return best;
  }
}

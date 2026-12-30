// What each robot is after: the nearest thing it wants, if the ring leaves it time and it needn't dive, and otherwise
// somewhere to go and look.
import { TICK } from '../../../shared/protocol.ts';
import { AFLOAT, sunk } from '../../../engine/world.ts';
import { bagOf } from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { inRing } from '../fight/ring.ts';
import type { Finds } from '../finds.ts';
import { KINDS, inAll, type Kind } from '../gear.ts';
import type { Splashdown } from '../match.ts';
import type { Spot } from '../parts.ts';
import { Roam } from '../roam.ts';
import { SQUARE } from './squares.ts';

/** How far off robots notice finds, in metres, and how far with no water left. */
const NOTICE = 80;
const DRY = 160;
/** Ticks for which a robot thinks no more of something it could not get to. */
const FORGET = 90 / TICK;
type Place = readonly [x: number, y: number, z: number];
/** A number for where something lies, never 0. */
const markOf = ([x, , z]: Place) => 1 + Math.round((x + 500) * 10) * 10000 + Math.round((z + 500) * 10);
/**
 * What a robot is set on picking up, by markOf, and which of LOOT that is or -1, until when it tries, and what it has
 * given up on, with when it may think of it again.
 */
type Mind = { at: number; which: number; till: number; not: Map<number, number> };

export class Quests {
  private readonly m: Splashdown;
  private readonly finds: Finds;
  private readonly roams = new Roam();
  private readonly minds = new Map<number, Mind>();
  constructor(m: Splashdown, finds: Finds) {
    this.m = m;
    this.finds = finds;
  }
  next(p: Player): Spot | null {
    const { m, finds } = this;
    const mind = this.mindOf(p);
    const left = m.phase.left * TICK;
    const look = new Look(m, finds, p, mind, left);
    look.round();
    // Once set on something they stay with it, or the way round to one thing takes them nearer another and they go to
    // and fro between the two.
    if (look.at !== mind.at) {
      mind.at = look.at;
      mind.which = look.which;
      mind.till = m.ticks + (8 + look.near / 3) / TICK;
    }
    if (look.best) return look.best;
    for (const q of m.having('quest')) {
      const to = q.quest(p);
      if (to) return to;
    }
    return this.roams.next(p, {
      players: m.players,
      ring: m.ring,
      left,
      ticks: m.ticks,
      rnd: m.rnd,
      spots: finds.spots,
      full: i => !!finds.loot[i],
    });
  }
  /** What they have not got to by now they leave be for a while: it may be on a roof, or behind a wall. */
  private mindOf(p: Player) {
    const now = this.m.ticks;
    let mind = this.minds.get(p.id);
    if (!mind) this.minds.set(p.id, (mind = { at: 0, which: -1, till: 0, not: new Map() }));
    if (mind.at && now > mind.till) {
      mind.not.set(mind.at, now + FORGET);
      mind.at = 0;
      mind.which = -1;
    }
    return mind;
  }
}

/** One look round by a robot. */
class Look {
  /** The best so far, by markOf and which of LOOT it is, and how far off that is. */
  best: Spot | null = null;
  at = 0;
  which = -1;
  near: number;
  private readonly m: Splashdown;
  private readonly finds: Finds;
  private readonly p: Player;
  private readonly mind: Mind;
  /** Seconds of the match left. */
  private readonly left: number;
  constructor(m: Splashdown, finds: Finds, p: Player, mind: Mind, left: number) {
    this.m = m;
    this.finds = finds;
    this.p = p;
    this.mind = mind;
    this.left = left;
    this.near = bagOf(p.weapon).some(inAll) ? NOTICE : DRY;
  }
  /** At everything there is, until they find what they are set on. */
  round() {
    const { mind } = this;
    if (mind.at && mind.which >= 0 && this.loot(mind.which)) return;
    if (this.dealt() || this.dropped()) return;
    this.others();
  }
  private dealt() {
    if (!this.mind.at) {
      this.outward();
      return false;
    }
    for (let i = 0; i < this.finds.loot.length; i++) {
      if (this.loot(i)) return true;
    }
    return false;
  }
  /** From the square they are in out, ring by ring, until nothing further out can be nearer. */
  private outward() {
    const { x, z } = this.p.body;
    const { columnOf, rowOf, inSquare } = this.finds.squares;
    const cx = columnOf(x);
    const cz = rowOf(z);
    const most = Math.ceil(this.near / SQUARE) + 1;
    for (let r = 0; r <= most; r++) {
      if (r > 1 && (r - 1) * SQUARE >= this.near) break;
      for (let row = cz - r; row <= cz + r; row++) {
        // Every square of its first and last rows, and only the ends of those between.
        const step = r === 0 || row === cz - r || row === cz + r ? 1 : 2 * r;
        for (let column = cx - r; column <= cx + r; column += step) {
          for (const i of inSquare(column, row)) this.loot(i);
        }
      }
    }
  }
  private dropped() {
    for (const f of this.finds.dropped) {
      if (this.consider(f.kind, f.n ?? this.finds.loaded(f.kind), f.p, -1)) return true;
    }
    return false;
  }
  private others() {
    const { x, y, z } = this.p.body;
    for (const q of this.m.having('lies')) {
      for (const f of this.mind.at ? q.lies() : q.lies(x, y, z, this.near)) {
        if (this.consider(f.kind, this.finds.loaded(f.kind), f.p, -1, f.far)) return;
      }
    }
  }
  private loot(i: number) {
    const code = this.finds.loot[i];
    if (!code) return false;
    const kind = KINDS[code - 1];
    return this.consider(kind, this.finds.loaded(kind), this.finds.spots[i], i);
  }
  /** Takes it for the best if it is. True if it is what they are set on, and still worth having. */
  private consider(kind: Kind, n: number, at: Place, which: number, far?: true): boolean {
    const { mind, near } = this;
    const { x, y, z } = this.p.body;
    const dx = at[0] - x;
    const dz = at[2] - z;
    const dy = Math.abs(at[1] - y);
    // Most are too far off along one axis alone, and need no more working out.
    if (!mind.at && (Math.abs(dx) >= near || Math.abs(dz) >= near || 3 * dy >= near)) return false;
    const d = Math.hypot(dx, dz) + 3 * dy;
    if (d >= near && !mind.at) return false;
    const mark = markOf(at);
    const set = mark === mind.at;
    if (!set && (d >= near || (mind.not.get(mark) ?? 0) >= this.m.ticks)) return false;
    if (!this.finds.wants(this.p, { kind, n, far }) || !this.reachable(at)) return false;
    this.near = d;
    this.best = { x: at[0], y: at[1], z: at[2] };
    this.at = mark;
    this.which = which;
    return set;
  }
  private reachable(at: Place) {
    const { ring, world } = this.m;
    return (
      !this.m.beyond(at) && inRing(ring, this.left - 20, at[0], at[2]) && !sunk(world, at[0], at[1] + AFLOAT, at[2])
    );
  }
}

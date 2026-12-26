// Every robot in a match, and what they share: the island's ways, and who hears what.
import * as G from '../fight/numbers.ts';
import { fits, eyeOf } from '../../../engine/body.ts';
import { type Body } from '../fight/guns.ts';
import {
  columnAt,
  guideOf,
  nodeAt,
  pathSteps,
  scratch,
  type Guide,
  type Scratch,
  type Way,
} from '../../../engine/nav.ts';
import { AFLOAT, HIDDEN, cast, isLarge, lieAt, sees, sunk } from '../../../engine/world.ts';
import { crowded, placeFor } from '../fight/thrown.ts';
import { Traffic } from '../../../engine/traffic.ts';
import { SKILLS, STYLES, type Skill, type Style } from './temper.ts';
import { circleOf, type Circle } from '../fight/ring.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import type { Splashdown } from '../match.ts';
import type { Step } from '../../../engine/inbox.ts';
import { clamp } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { Robot, SOON } from './robot.ts';
import type { Spot } from './sight.ts';

/**
 * How far a gun is heard, how near paint has to land to be felt, how near their head it has to pass, how far a
 * teammate's shout carries, and how far a teammate's splat is heard about.
 */
const EARSHOT = 40;
const NEAR = 3;
const PASS = 1.5;
const SHOUT = 45;
const WARN = 70;
/**
 * Milliseconds of a tick that may go on learning a map, during the countdown and after, and on finding ways, and the
 * most places one search looks through before giving up.
 */
const LEARN = 4;
const READY = 10;
const SEEK = 1;
const MOST = 60000;
/** Every robot in a match, and what they share. */
export class Crew {
  readonly m: Splashdown;
  readonly rnd: () => number;
  /** The match's skill, before each robot's temper. */
  readonly skill: Skill;
  guide: Guide | null = null;
  /** Where each side has lately noticed the other. */
  traffic: Traffic | null = null;
  /** The gun a robot would have in hand, of those it carries. */
  readonly gunFor: (p: Player) => G.Gun;
  /** Somewhere a robot with nothing pressing would do well to go. */
  readonly quest: (p: Player) => Spot | null;
  /**
   * How far off they notice anyone, as a share of how far they could: less while there is something better to do than
   * fight.
   */
  readonly keen: () => number;
  private robots = new Map<number, Robot>();
  private search: { it: Generator<void, Way[] | null>; r: Robot; node: number; life: number } | null = null;
  private space: Scratch | null = null;
  private turn = 0;
  /** Shouts on their way to teammates: who hears, when, and where the foe was. */
  private calls: { to: number; at: number; s: Spot }[] = [];
  constructor(m: Splashdown, rnd: () => number, wants: Pick<Crew, 'gunFor' | 'quest' | 'keen'>) {
    this.m = m;
    this.rnd = rnd;
    ({ gunFor: this.gunFor, quest: this.quest, keen: this.keen } = wants);
    this.skill = SKILLS[m.settings.skill] ?? SKILLS[1];
  }
  /** The robot playing in a seat, made the first time it is asked for. */
  robot(p: Player) {
    let r = this.robots.get(p.id);
    if (!r) this.robots.set(p.id, (r = new Robot(this, p.id, p.team)));
    return r;
  }
  /** Each side's robots' knack so far. */
  private knacks = [0, 0];
  /**
   * A robot's knack, turned about if it would put its side further ahead of the other in knack, so neither side's
   * robots are much better than the other's.
   */
  even(team: number, k: number): number {
    if (!this.m.teams || team < 0 || team > 1) return k;
    if ((this.knacks[team] - this.knacks[1 - team]) * k > 0) k = -k;
    this.knacks[team] += k;
    return k;
  }
  steps(p: Player): Step[] {
    const r = this.robot(p);
    const k = r.tick(p);
    return [{ seq: ++r.seq, k }];
  }
  /** Robots on `p`'s side within a shout hear a moment later where `o` is. */
  call(p: Player, o: Player) {
    for (const q of this.mates(p)) {
      if (isRobot(q.id) && Math.hypot(q.body.x - p.body.x, q.body.z - p.body.z) < SHOUT)
        this.calls.push({
          to: q.id,
          at: this.m.ticks + G.ticks(0.4 + this.rnd() * 0.8),
          s: { x: o.body.x, y: o.body.y, z: o.body.z },
        });
    }
  }
  /** Robots on `p`'s side within earshot of their splat hear a moment later where it came from. */
  warn(p: Player, o: Player) {
    for (const q of this.mates(p)) {
      if (isRobot(q.id) && Math.hypot(q.body.x - p.body.x, q.body.z - p.body.z) < WARN)
        this.calls.push({
          to: q.id,
          at: this.m.ticks + G.ticks(0.4 + this.rnd() * 0.8),
          s: { x: o.body.x, y: o.body.y, z: o.body.z },
        });
    }
  }
  /** Styles for robots yet to come, dealt like cards so that a match has a mix of them rather than four of a kind. */
  private deck: Style[] = [];
  deal(): Style {
    if (!this.deck.length) {
      this.deck = [...STYLES];
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rnd() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
    }
    return this.deck.pop()!;
  }
  /** The sort of player a robot is, once it has played. */
  style(p: Player) {
    return this.robots.get(p.id)?.temper.style;
  }
  /** What a robot that has played is like and about, for the match's journal. */
  about(p: Player) {
    return this.robots.get(p.id);
  }
  hear(o: Player, far = EARSHOT) {
    if (sunk(this.m.world, o.body.x, eyeOf(o.body), o.body.z) > HIDDEN) return;
    for (const p of this.m.players) {
      if (
        isRobot(p.id) &&
        p !== o &&
        p.alive &&
        !(this.m.teams && p.team === o.team) &&
        Math.hypot(p.body.x - o.body.x, p.body.y - o.body.y, p.body.z - o.body.z) < far
      )
        this.robot(p).hear(p, o.body);
    }
  }
  /**
   * Paint from the other side landing within a couple of metres, or stopped by a shield or a base, fired from `from`.
   * Whoever already felt it go past, in `felt`, doesn't feel it again.
   */
  paint(
    at: [number, number, number],
    by: Player | undefined,
    from: Spot & { sentry?: boolean },
    felt: readonly number[] = [],
  ) {
    if (!by) return;
    for (const p of this.m.players) {
      if (
        isRobot(p.id) &&
        p.alive &&
        p !== by &&
        !felt.includes(p.id) &&
        !(this.m.teams && by.team === p.team) &&
        Math.hypot(p.body.x - at[0], p.body.y + 1 - at[1], p.body.z - at[2]) < NEAR
      )
        this.robot(p).hit(p, by, from);
    }
  }
  /**
   * Paint from the other side going past their head this tick, from `a` to `e`, fired from `from`: a near miss is felt
   * as one that lands close. Each feels a ball once, and `felt` keeps who has.
   */
  pass(a: Spot, e: Spot, by: Player | undefined, from: Spot & { sentry?: boolean }, felt: number[]) {
    if (!by) return;
    const dx = e.x - a.x;
    const dy = e.y - a.y;
    const dz = e.z - a.z;
    const l = dx * dx + dy * dy + dz * dz || 1;
    for (const p of this.m.players) {
      if (!isRobot(p.id) || !p.alive || p === by || felt.includes(p.id) || (this.m.teams && by.team === p.team))
        continue;
      const b = p.body;
      const y = eyeOf(b);
      const f = clamp(((b.x - a.x) * dx + (y - a.y) * dy + (b.z - a.z) * dz) / l, 0, 1);
      if (Math.hypot(a.x + dx * f - b.x, a.y + dy * f - y, a.z + dz * f - b.z) < PASS) {
        felt.push(p.id);
        this.robot(p).hit(p, by, from);
      }
    }
  }
  /**
   * Whether a sentry put down now facing `yaw` would be allowed: room and floor, and not too near another of their
   * side's.
   */
  room(p: Player, yaw: number) {
    const s = placeFor(this.m.world, p.body, yaw);
    return !!s && !this.crowded(p, s.x, s.z);
  }
  crowded(p: Player, x: number, z: number) {
    return crowded(
      x,
      z,
      this.m.sentries.filter(o => o.by === p.id || (this.m.teams && this.m.find(o.by)?.team === p.team)),
    );
  }
  /** Teammates still in. */
  mates(p: Player) {
    return this.m.teams ? this.m.players.filter(o => o !== p && o.alive && o.team === p.team) : [];
  }
  at(i: number): Spot {
    const n = this.guide!.nav;
    return { x: n.x[i], y: n.y[i], z: n.z[i] };
  }
  node(s: Spot): number {
    const n = this.guide!.nav;
    const w = n.world;
    const x = clamp(s.x, 1 - w.w / 2, w.w / 2 - 1);
    const z = clamp(s.z, 1 - w.d / 2, w.d / 2 - 1);
    let i = nodeAt(n, x, s.y, z);
    // Somewhere only roughly known is on the ground, however high that is.
    if (i < 0) i = nodeAt(n, x, lieAt(w, x, z), z);
    // Up in the air, it is whatever is below.
    if (i < 0) {
      const floor = cast(w, x, s.y, z, 0, -1, 0, 40);
      if (floor) i = nodeAt(n, x, floor.y, z);
    }
    return i >= 0 && this.guide!.good[i] ? i : this.any();
  }
  private any() {
    const g = this.guide!;
    const u = this.rnd();
    const l = u < 0.22 && g.under.length ? g.under : u < 0.5 && g.up.length ? g.up : g.ground;
    return l[Math.floor(this.rnd() * l.length)];
  }
  /**
   * Somewhere to stand about where `b` would be brought in towards the middle of a circle, `k` of the way out from
   * there.
   */
  within(b: Spot, c: Circle, k: number): number {
    const g = this.guide!;
    const n = g.nav;
    const d = Math.hypot(b.x - c.x, b.z - c.z) || 1;
    const r = Math.min(d, c.r * k);
    for (let t = 0; t < 48; t++) {
      const s = t * 0.5;
      const a = this.rnd() * 6.283;
      const x = c.x + ((b.x - c.x) / d) * r + Math.cos(a) * s;
      const z = c.z + ((b.z - c.z) / d) * r + Math.sin(a) * s;
      const [s0, s1] = columnAt(n, x, z);
      for (let i = s0; i < s1; i++) {
        if (g.good[i] && !n.off[i] && !n.low[i] && !n.wet[i] && Math.hypot(n.x[i] - c.x, n.z[i] - c.z) < c.r) return i;
      }
    }
    return this.node({ x: c.x, y: lieAt(this.m.world, c.x, c.z), z: c.z });
  }
  /** Somewhere to wander to, not too near. */
  somewhere(b: Body): number {
    const g = this.guide!;
    const n = g.nav;
    let best = this.any();
    for (let i = 0; i < 6 && Math.hypot(n.x[best] - b.x, n.z[best] - b.z) < 12; i++) best = this.any();
    return best;
  }
  /** Somewhere close that can't be seen from an eye at `from`, or -1. */
  cover(p: Player, from: Spot): number {
    const g = this.guide!;
    const b = p.body;
    for (let i = 0; i < 8; i++) {
      const a = this.rnd() * 6.283;
      const d = 2 + this.rnd() * 5;
      const n = nodeAt(g.nav, b.x + Math.cos(a) * d, b.y, b.z + Math.sin(a) * d, 0.8);
      if (
        n >= 0 &&
        g.good[n] &&
        Math.abs(g.nav.y[n] - b.y) < 1.5 &&
        !sees(this.m.world, from.x, from.y, from.z, g.nav.x[n], g.nav.y[n] + 1, g.nav.z[n])
      )
        return n;
    }
    return -1;
  }
  /** Whether there is room and floor a step that way. */
  floor(b: Body, x: number, z: number) {
    const l = Math.hypot(x, z);
    if (l < 0.05) return true;
    const px = b.x + (x / l) * 0.7;
    const pz = b.z + (z / l) * 0.7;
    return (
      fits(this.m.world, px, b.y + 0.56, pz, G.LOW) &&
      !fits(this.m.world, px, b.y - 0.7, pz, 0.6) &&
      sunk(this.m.world, px, b.y - 0.5, pz) < AFLOAT
    );
  }
  tick() {
    const m = this.m;
    if (this.calls.length)
      this.calls = this.calls.filter(c => {
        if (c.at > m.ticks) return true;
        const q = m.find(c.to);
        if (q?.alive && isRobot(q.id) && m.phase.is('play')) this.robot(q).told(q, c.s);
        return false;
      });
    // Not learnt before the countdown, the map is learnt in bigger pieces during it.
    if (!this.guide) {
      this.guide = guideOf(m.world, m.phase.is('ready') ? READY : LEARN);
      return;
    }
    this.traffic ??= new Traffic(m.world.w, m.world.d);
    if (m.ticks % G.ticks(0.5) === 0) this.traffic.fade();
    const end = performance.now() + SEEK;
    let left = isLarge(m.world) ? 60 : 12;
    do {
      if (!this.search) {
        const list = m.seats.robots.filter(p => p.alive);
        let who: Player | undefined, r: Robot | undefined;
        for (let i = 0; i < list.length; i++) {
          const p = list[++this.turn % list.length];
          const q = this.robot(p);
          if (q.feet && q.feet.wanted >= 0) {
            who = p;
            r = q;
            break;
          }
        }
        if (!who || !r) return;
        const b = who.body;
        const node = r.feet!.wanted;
        const g = this.guide;
        const n = g.nav;
        this.space ??= scratch(n);
        // Nowhere to stand, as halfway up a ladder, they look from somewhere a little further off they can be sent.
        // Somewhere that can't be got to and back from isn't looked for.
        let from = nodeAt(n, b.x, b.y, b.z);
        if (from < 0) from = nodeAt(n, b.x, b.y, b.z, 2.5, g.good);
        if (from < 0 || !g.good[node]) {
          r.feet!.found(b, node, null);
          continue;
        }
        // Ways keep inside where the ring will soon be where they can.
        const keep = circleOf(m.ring, m.phase.left * TICK - SOON);
        this.search = { it: pathSteps(n, from, node, this.space, who.body.side, MOST, keep), r, node, life: who.life };
      }
      const s = this.search;
      const q = s.it.next();
      if (!q.done) continue;
      const p = m.find(s.r.id);
      if (p && p.life === s.life) s.r.feet!.found(p.body, s.node, q.value);
      this.search = null;
    } while (--left > 0 && performance.now() < end);
  }
}

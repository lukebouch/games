// Every robot in a match, and what they share: the map's ways, each side's raid, and who hears what.
import { Orders } from './orders.ts';
import * as G from './rules.ts';
import { fits, eyeOf } from '../../engine/body.ts';
import { type Body } from './physics.ts';
import {
  columnAt,
  guideOf,
  nodeAt,
  outwardSteps,
  pathSteps,
  scratch,
  type Guide,
  type Scratch,
  type Way,
} from '../../engine/nav.ts';
import { AFLOAT, HIDDEN, cast, isLarge, lieAt, sees, sunk } from '../../engine/world.ts';
import { crowded, placeFor } from './gear.ts';
import { Traffic } from '../../engine/traffic.ts';
import { SKILLS, STYLES, type Skill, type Style } from './temper.ts';
import { radiusOf } from './ring.ts';
import { TICK } from '../../shared/protocol.ts';
import type { PaintballMatch, Player } from './match.ts';
import type { Step } from '../../engine/inbox.ts';
import { clamp } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { Robot, type Role, SOON } from './robot.ts';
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
/** Captures behind at which a side sends nearly everyone on its raid. */
const BEHIND = 2;
/**
 * Milliseconds of a tick that may go on learning a map, during the countdown and after, and on finding ways, and the
 * most places one search looks through before giving up.
 */
const LEARN = 4;
const READY = 10;
const SEEK = 1;
const MOST = 60000;
/** The share of a side's robots that keep with each person on it, at least one and at most three. */
const PALS = 0.25;
/**
 * A side's raid: who leads it, who goes with them, who stays to guard, which robots keep with which person (robot,
 * person), and when that was dealt.
 */
type Squad = { lead: number; escorts: number[]; guards: number[]; pals: [number, number][]; at: number };

/** Every robot in a match, and what they share. */
export class Crew {
  readonly orders = new Orders();
  readonly m: PaintballMatch;
  readonly rnd: () => number;
  /** The match's skill, before each robot's temper. */
  readonly skill: Skill;
  guide: Guide | null = null;
  /** Where each side has lately noticed the other. */
  traffic: Traffic | null = null;
  /** The gun each robot takes, whatever its temper, for sim.ts to compare guns fairly. Real matches leave it unset. */
  arms: ((p: Player) => G.Gun) | null = null;
  private robots = new Map<number, Robot>();
  private search: { it: Generator<void, Way[] | null>; r: Robot; node: number; life: number } | null = null;
  /**
   * In Elimination, how far out the way in to the ring's middle goes from each node, worked out a bit at a time once
   * the map is learnt.
   */
  private ways: { it: Generator<void, Float32Array> | null; out: Float32Array | null } = { it: null, out: null };
  private space: Scratch | null = null;
  private turn = 0;
  /** Shouts on their way to teammates: who hears, when, and where the foe was. */
  private calls: { hunt?: boolean; to: number; at: number; s: Spot }[] = [];
  constructor(m: PaintballMatch, rnd: () => number) {
    this.m = m;
    this.rnd = rnd;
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
  call(p: Player, o: Player, alone = false) {
    const nearby = this.mates(p).filter(
      q => isRobot(q.id) && Math.hypot(q.body.x - p.body.x, q.body.z - p.body.z) < SHOUT,
    );
    // One helper closes on the reported position. Only use what the caller noticed.
    const distance = (q: Player) => Math.hypot(q.body.x - o.body.x, q.body.z - o.body.z);
    const hunter =
      alone && !this.m.onHill && !this.m.flags
        ? nearby.filter(q => q.weapon.gun !== G.SNIPER).sort((a, b) => distance(a) - distance(b))[0]
        : null;
    for (const q of nearby)
      this.calls.push({
        hunt: q === hunter,
        to: q.id,
        at: this.m.ticks + G.ticks(0.4 + this.rnd() * 0.8),
        s: { x: o.body.x, y: o.body.y, z: o.body.z },
      });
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
   * side's or a base they are kept out of.
   */
  room(p: Player, yaw: number) {
    const s = placeFor(this.m.world, p.body, yaw);
    return !!s && !this.crowded(p, s.x, s.z);
  }
  crowded(p: Player, x: number, z: number) {
    return !!crowded(
      this.m.world,
      p.team,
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
  /** Each side's raid in Capture the Flag, dealt again every second or so. */
  private squads: (Squad | null)[] = [null, null];
  /** A robot's part in its side's raid, or null if it may do as it likes. */
  role(p: Player): Role | null {
    const m = this.m;
    if (!m.flags || !m.teams || p.team < 0 || p.team > 1) return null;
    const carrier = m.flags.list[1 - p.team].by;
    let s = this.squads[p.team];
    if (!s || m.ticks - s.at >= G.ticks(1) || !m.find(s.lead)?.alive || (carrier && carrier !== s.lead))
      s = this.squads[p.team] = this.squad(p.team as 0 | 1, s);
    const pal = s.pals.find(([r]) => r === p.id);
    return p.id === s.lead
      ? { kind: 'lead', with: 0 }
      : s.escorts.includes(p.id)
        ? { kind: 'escort', with: s.lead }
        : pal
          ? { kind: 'escort', with: pal[1] }
          : s.guards.includes(p.id)
            ? { kind: 'guard', with: 0 }
            : null;
  }
  /**
   * Who does what. Whoever has the other side's flag, person or robot, is the one the rest go with, and nearly all of
   * them do. Otherwise a robot goes for it: one of those that went with the last if any are left, else the one nearest
   * the flag with teammates about it,
   * and a few go with it, most of the side once it is two captures behind. A few more keep with each person on the
   * side, so a person is never left to take on the other side alone.
   * One nearest home stays to guard it on a big side, none on a small one or once behind. Those already at something
   * keep at it, so nobody is sent this way and that.
   */
  private squad(team: 0 | 1, was: Squad | null): Squad {
    const m = this.m;
    const fl = m.flags!;
    const theirs = fl.list[1 - team];
    const stand = fl.stands[team];
    const bots = m.players.filter(o => o.alive && o.team === team && isRobot(o.id) && !this.orders.current(this, o));
    const far = (o: Player, s: Spot) => Math.hypot(o.body.x - s.x, o.body.z - s.z);
    const keep = (l: number[] | undefined, by: (o: Player) => number, n: number, not: number[]) => {
      const free = bots.filter(o => !not.includes(o.id));
      const kept = free.filter(o => l?.includes(o.id)).slice(0, n);
      const rest = free.filter(o => !kept.includes(o)).sort((p, q) => by(p) - by(q));
      return [...kept, ...rest.slice(0, n - kept.length)].map(o => o.id);
    };
    const held = theirs.state === 'carried' ? m.find(theirs.by) : undefined;
    let lead = held?.alive && held.team === team ? held : undefined;
    if (!lead) {
      const old = was && m.find(was.lead);
      lead = old && bots.includes(old) ? old : undefined;
    }
    // The one leading it out, whoever was going with them nearest the flag takes over, so the raid goes on from where
    // it got to.
    if (!lead && was)
      lead = bots.filter(o => was.escorts.includes(o.id)).sort((p, q) => far(p, theirs) - far(q, theirs))[0];
    if (!lead && bots.length) {
      const score = (o: Player) => bots.filter(q => q !== o && far(q, o.body) < 15).length * 10 - far(o, theirs);
      lead = bots.reduce((a, o) => (score(o) > score(a) ? o : a));
    }
    if (!lead) return { lead: 0, escorts: [], guards: [], pals: [], at: m.ticks };
    // How many guard goes by the whole side, people too and whoever is out just now, so that a splat doesn't send
    // everyone this way and that, but only robots are sent.
    // Whoever was going with the last one goes on with the next.
    const n = bots.length;
    const all = m.players.filter(o => o.team === team);
    const size = all.length;
    const many = all.filter(o => isRobot(o.id)).length;
    // Two captures behind, guarding what they have lost already counts for less than getting one back, so most go.
    const behind = m.tally[1 - team] - m.tally[team] >= BEHIND;
    const guards = keep(was?.guards, o => far(o, stand), size >= 6 && !behind ? Math.max(1, Math.floor(size / 8)) : 0, [
      lead.id,
    ]);
    // With the flag on its way home everyone goes with whoever has it; otherwise a few keep with each person not
    // leading.
    const pals: [number, number][] = [];
    if (!held) {
      for (const h of m.players.filter(o => o.alive && o.team === team && !isRobot(o.id) && o !== lead)) {
        const old = was?.pals.filter(([, q]) => q === h.id).map(([r]) => r);
        for (const r of keep(old, o => far(o, h.body), clamp(Math.round(many * PALS), 1, 3), [
          lead.id,
          ...guards,
          ...pals.map(([r]) => r),
        ]))
          pals.push([r, h.id]);
      }
    }
    const escorts = keep(
      was?.escorts,
      o => far(o, lead.body),
      held ? n : clamp(Math.round(many * (behind ? 0.7 : 0.45)), 1, behind ? 8 : 5),
      [lead.id, ...guards, ...pals.map(([r]) => r)],
    );
    return { lead: lead.id, escorts, guards, pals, at: m.ticks };
  }
  /** A place on the hill. */
  hill(): number {
    const g = this.guide!;
    const z = this.m.world.zone;
    const i = nodeAt(g.nav, z.x + (this.rnd() - 0.5) * (z.w - 1), z.y, z.z + (this.rnd() - 0.5) * (z.d - 1));
    return i >= 0 && g.good[i] ? i : this.node(z);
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
   * In Elimination, the furthest from the ring's middle a way in to it goes from a node or a place: as the crow flies
   * until that is worked out, or for somewhere with no node.
   */
  outward(s: number | Spot): number {
    const q = this.m.ring!;
    const n = this.guide!.nav;
    const i = typeof s === 'number' ? s : nodeAt(n, s.x, s.y, s.z);
    const out = this.ways.out;
    const far = i >= 0 ? Math.hypot(n.x[i] - q.x, n.z[i] - q.z) : Math.hypot((s as Spot).x - q.x, (s as Spot).z - q.z);
    return out && i >= 0 ? Math.max(far, out[i]) : far;
  }
  /**
   * In Elimination, somewhere within `r` of the ring's middle with the way in from it within `r` too: about where `b`
   * would be brought in straight towards the middle, or nearer the middle failing that.
   */
  inward(b: Spot, r: number): number {
    const q = this.m.ring!;
    const g = this.guide!;
    const n = g.nav;
    const d = Math.max(1, Math.hypot(b.x - q.x, b.z - q.z));
    const k = Math.min(1, r / d);
    const x = q.x + (b.x - q.x) * k;
    const z = q.z + (b.z - q.z) * k;
    for (let t = 0; t < 48; t++) {
      const u = t / 48;
      const a = this.rnd() * 6.283;
      const s = t ? (2 + r * 0.4) * this.rnd() * (1 - u) : 0;
      const px = x + (q.x - x) * u + Math.cos(a) * s;
      const pz = z + (q.z - z) * u + Math.sin(a) * s;
      const [s0, s1] = columnAt(n, px, pz);
      let best = -1;
      for (let i = s0; i < s1; i++) {
        if (
          g.good[i] &&
          !n.off[i] &&
          !n.low[i] &&
          !n.wet[i] &&
          this.outward(i) < r &&
          (best < 0 || Math.abs(n.y[i] - b.y) < Math.abs(n.y[best] - b.y))
        )
          best = i;
      }
      if (best >= 0) return best;
    }
    return this.node({ x: q.x, y: lieAt(this.m.world, q.x, q.z), z: q.z });
  }
  /** Somewhere to wander to, not too near, or a place on the hill. */
  somewhere(b: Body): number {
    const g = this.guide!;
    const n = g.nav;
    const z = this.m.world.zone;
    if (this.m.onHill && this.rnd() < 0.8) {
      const i = nodeAt(n, z.x + (this.rnd() - 0.5) * (z.w - 1), z.y, z.z + (this.rnd() - 0.5) * (z.d - 1));
      if (i >= 0 && g.good[i]) return i;
    }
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
        if (q?.alive && isRobot(q.id) && m.phase.is('play')) this.robot(q).told(q, c.s, c.hunt);
        return false;
      });
    // Not learnt before the countdown, the map is learnt in bigger pieces during it.
    if (!this.guide) {
      this.guide = guideOf(m.world, m.phase.is('ready') ? READY : LEARN);
      return;
    }
    this.traffic ??= new Traffic(m.world.w, m.world.d);
    if (m.ticks % G.ticks(0.5) === 0) this.traffic.fade();
    if (m.ring && !this.ways.out) {
      this.ways.it ??= outwardSteps(this.guide.nav, m.ring.x, m.ring.z);
      const end = performance.now() + LEARN;
      for (let i = 0; i < 40 && performance.now() < end; i++) {
        const r = this.ways.it.next();
        if (r.done) {
          this.ways = { it: null, out: r.value };
          break;
        }
      }
    }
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
        // In Elimination, ways keep inside where the ring will soon be where they can.
        const q = m.ring;
        const keep = q ? { x: q.x, z: q.z, r: radiusOf(q, m.phase.left * TICK - SOON) } : null;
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

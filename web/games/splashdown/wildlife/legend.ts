// The server's side of whichever legend is about this match (legends.ts). It goes about its own business until somebody
// bothers it, then goes for them, always for all to see before it does,
// and once it has had enough it gives up and goes home, leaving something worth a fight. Browsers are told what it is
// doing, as for every animal (way.ts), and work out the rest.
import { clamp, pick } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import { cast, sees } from '../../../engine/world.ts';
import { isClear, layout } from '../drops/supply.ts';
import type { Kind as Find } from '../gear.ts';
import type { Host, Spot } from '../parts.ts';
import { CLEARINGS } from '../places.ts';
import { fieldOf } from '../toys/toy.ts';
import { beside, cells, summit, type Place } from './haunts.ts';
import { REACT, type Herds } from './herds.ts';
import type { Home } from './kinds.ts';
import {
  BESIDE,
  BLOWS,
  GOES,
  JET,
  LEGENDS,
  LETS,
  PRIZE,
  RING,
  RINGS,
  SPLAT,
  STRUCK,
  THICK,
  THROWN,
  WIND,
  YIELDS,
  type Legend,
  type Move,
} from './legends.ts';
import { can, cellAt, depthAt, floorAt, route, tenths, walks, type Land, type Needs } from './land.ts';
import { through } from './meets.ts';
import {
  BOLT,
  CALM,
  CHARGE,
  GO,
  HIDE,
  HURL,
  LOOK,
  SOAR,
  SPOUT,
  STAMP,
  WARN,
  YIELD,
  lasts,
  newAt,
  where,
  type Act,
} from './way.ts';

export type Told = {
  /** Which of LEGENDS it is. */ kind: number;
  /** What it is doing, as way.ts has it, and nothing once it has gone home. */ act: Act;
  /** The paint on it, as herds.ts packs it. */ coat: number[];
  /** How near it is to having had enough, out of 100, and whether it is cross. */ hurt: number;
  cross: 0 | 1;
  /** The way it came, each corner of it: where its footprints are to start with. */ trail: number[];
  /** Where something is about to come down: x, z and y in tenths of a metre and the tick, for each. */ marks: number[];
  /** Where what it left lands, in tenths of a metre, and the tick it does. */ prize: number[];
};
/** It thinks once in this many ticks. */
const THINK = 6;
/** Seconds somebody can stand too near before it minds, and how long it stays cross after the last splat. */
const PATIENCE = 1.3;
const CROSS = 13;
/** Splats kept on it. */
const COAT = 46;
/** How far robots come from to see what it left, in metres, and for how many ticks. */
const DRAWN = 130;
const WORTH = 1500;
/** What somebody on foot needs, for the way its footprints lead. */
const AFOOT: Needs = { wide: 0, tall: 22, step: 0.56, wade: 0.4 };
/** How far the thunderbird keeps over whatever is under it, in metres. */
const CLEAR = 9;

const ticks = (s: number) => Math.round(s / TICK);
const yawTo = (dx: number, dz: number) => Math.round(Math.atan2(-dx, -dz) * 100);
const spot = newAt();
const away = (l: Land, c: number): Place => ({ x: (c % l.w) + 0.5 - l.w / 2, z: Math.floor(c / l.w) + 0.5 - l.d / 2 });

export class Fable {
  readonly k: Legend;
  readonly kind: number;
  readonly at = newAt();
  act: Act;
  coat: number[] = [];
  /** Splats it has taken. */ hurt = 0;
  marks: number[] = [];
  prize: number[] = [];
  readonly trail: number[] = [];
  /** Whom it is after, and until when it is cross. */
  foe: Player | null = null;
  private cross = 0;
  /** It has had enough, or has gone. */
  over = false;
  gone = false;
  private host: Host;
  private herds: Herds;
  land: Land;
  private home: Home;
  /** When it has had enough of what it is doing, and how long somebody has been too near it, in ticks. */
  private until = 0;
  private crowded = 0;
  /** Whom this act of its has got already. */
  private got = new Set<number>();
  private laid: number[] = [];

  /** `only` is for trying one out: the number of it. */
  constructor(host: Host, herds: Herds, only?: number) {
    this.host = host;
    this.herds = herds;
    this.land = herds.land;
    const { rnd } = host;
    const first = host.ring.stages?.[1];
    // Only one whose home is inside the first circle the ring closes to, so that there is time to go and find it.
    const all = LEGENDS.map((k, i) => ({
      k,
      i,
      homes: k.homes.filter(h => !first || Math.hypot(h[0] - first.x, h[1] - first.z) < first.r),
    })).filter(q => (only === undefined ? q.homes.length : q.i === only));
    const one = all.length ? pick(all, rnd) : { k: LEGENDS[0], i: 0, homes: LEGENDS[0].homes };
    this.k = one.k;
    this.kind = one.i;
    this.home = pick(one.homes.length ? one.homes : one.k.homes, rnd);
    this.act = this.settle();
    this.until = ticks(3 + rnd() * 5);
    this.place(0);
    this.come();
  }
  private get flies() {
    return this.k.leaves === 'flies';
  }

  // ---- Settling in
  private settle(): Act {
    const { k, land: l, home } = this;
    if (this.flies) {
      const y = tenths(Math.max(summit(l, home) + 9, this.tallest(home[0], home[1]) + 7));
      return [SOAR, 0, tenths(home[0]), tenths(home[1]), y, tenths(home[0]), tenths(home[1]), y, 180];
    }
    const p = this.roam() ?? { x: home[0], z: home[1] };
    return [k.shy ? LOOK : CALM, 0, tenths(p.x), tenths(p.z), ...(k.shy ? [0] : [])];
  }
  /** Somewhere at home it can stand, out under the sky. */
  private roam(): Place | null {
    const {
      k,
      land: l,
      home,
      host: { rnd },
    } = this;
    for (let i = 0; i < 60; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * home[2];
      const x = home[0] + Math.cos(a) * d;
      const z = home[1] + Math.sin(a) * d;
      const c = cellAt(l, x, z);
      if (can(l, k.needs, c) && l.head[c] > 60 && !l.thick[c] && (!k.on.length || k.on.includes(l.of[c])))
        return { x, z };
    }
    for (const c of cells(l, home)) {
      if (can(l, k.needs, c)) return away(l, c);
    }
    return null;
  }
  /** Where it came from: some way off, and here on foot. */
  private come() {
    const {
      land: l,
      host: { rnd },
      trail,
    } = this;
    const end = this.dry();
    if (!end) return;
    for (let i = 0; i < 24; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 46 - i * 1.2;
      const x = end.x + Math.cos(a) * d;
      const z = end.z + Math.sin(a) * d;
      const needs = { ...AFOOT, tall: 30 };
      const c = cellAt(l, x, z);
      if (!can(l, needs, c) || l.head[c] < 60) continue;
      const way = route(l, needs, x, z, end.x, end.z);
      if (way) {
        trail.push(tenths(x), tenths(z), ...way.map(tenths));
        return;
      }
    }
  }
  /** The nearest dry ground to it. */
  private dry(): Place | null {
    const { land: l, at } = this;
    let best: Place | null = null;
    let near = Infinity;
    for (const c of cells(l, [at.x, at.z, 44])) {
      const p = away(l, c);
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < near && !depthAt(l, c) && can(l, AFOOT, c)) {
        near = d;
        best = p;
      }
    }
    return best;
  }

  // ---- Doing things
  private place(tick: number) {
    if (this.act.length) where(this.land, this.k.needs, this.k.pace, this.act, 0, tick, this.at);
  }
  /** Where it will be when it begins on whatever is next, and the tick that is. */
  private from(): number {
    const t = this.host.ticks + REACT;
    where(this.land, this.k.needs, this.k.pace, this.act, 0, t, spot);
    spot.x = tenths(spot.x) / 10;
    spot.z = tenths(spot.z) / 10;
    return t;
  }
  private set(act: number, more: readonly number[], stays: number) {
    const t = this.from();
    this.act = [act, t, tenths(spot.x), tenths(spot.z), ...more];
    this.until = t + ticks(lasts(this.k.pace, this.act) + stays);
    this.got.clear();
  }
  private face(act: number, to: Place, stays: number, ...more: number[]) {
    this.from();
    this.set(act, [yawTo(to.x - spot.x, to.z - spot.z), ...more], stays);
  }
  private send(act: number, to: Place, stays: number): boolean {
    this.from();
    const way = route(this.land, this.k.needs, spot.x, spot.z, tenths(to.x) / 10, tenths(to.z) / 10);
    if (way) this.set(act, way.map(tenths), stays);
    return !!way;
  }
  /** Where it gets to going straight that way, or null if that is not worth it. */
  private straight(n: Needs, dx: number, dz: number, far: number, least: number): [x: number, z: number] | null {
    const { land: l } = this;
    for (let f = walks(l, n, spot.x, spot.z, spot.x + dx * far, spot.z + dz * far); f * far > least; f -= 0.35 / far) {
      const x = tenths(spot.x + dx * far * f);
      const z = tenths(spot.z + dz * far * f);
      if (walks(l, n, spot.x, spot.z, x / 10, z / 10) === 1) return [x, z];
    }
    return null;
  }
  private get people() {
    return this.herds.about;
  }
  private off(p: Player) {
    return Math.hypot(p.body.x - this.at.x, p.body.z - this.at.z);
  }

  tick() {
    const now = this.host.ticks;
    this.drop(now);
    if (this.gone) return;
    this.place(now);
    this.strike(now);
    if (this.over) return this.leave(now);
    if (now % THINK) return;
    if (this.k.shy) return this.flit(now);
    this.crowd();
    if (this.foe && (now > this.cross || !this.foe.alive))
      this.foe = now > this.cross ? null : this.nearest(this.k.reach);
    if (now >= this.until) {
      if (this.foe) this.attack(this.foe);
      else this.wander();
    }
  }
  /** Nobody is bothering it. */
  private wander() {
    const { rnd } = this.host;
    if (this.flies) {
      this.until = this.host.ticks + ticks(5);
      return;
    }
    if (rnd() < 0.3) {
      this.set(LOOK, [Math.round(rnd() * 628)], 3 + rnd() * 5);
      return;
    }
    const p = this.roam();
    if (!p || !this.send(CALM, p, 2 + rnd() * 7)) this.until = this.host.ticks + ticks(2);
  }
  private nearest(far: number): Player | null {
    let best: Player | null = null;
    for (const p of this.people) {
      const d = this.off(p);
      if (d < far) {
        far = d;
        best = p;
      }
    }
    return best;
  }
  /** Somebody has stood too near for too long. */
  private crowd() {
    const { k } = this;
    const p = k.near ? this.nearest(k.near) : null;
    this.crowded = p && Math.abs(p.body.y - this.at.y) < 4 ? this.crowded + THINK : Math.max(0, this.crowded - THINK);
    if (p && this.crowded >= ticks(PATIENCE)) {
      this.crowded = 0;
      this.rouse(p, 7);
    }
  }
  /** Cross with somebody, for at least that many seconds. The first thing it does about it is let them know. */
  private rouse(by: Player, seconds: number) {
    const now = this.host.ticks;
    const was = now < this.cross;
    this.cross = Math.max(this.cross, now + ticks(seconds));
    if (!this.foe || !was || this.host.rnd() < 0.2) this.foe = by;
    if (!was && !this.flies && !this.k.shy) this.face(WARN, by.body, 1.2);
    else if (!was) this.until = now;
  }

  // ---- Going for somebody
  private attack(p: Player) {
    const {
      k,
      host: { rnd, world },
    } = this;
    const b = p.body;
    const d = this.off(p);
    const tired = this.hurt / k.tough;
    const rest = k.rest * (0.75 + rnd() * 0.5) * (tired > 0.6 ? 0.8 : 1);
    this.from();
    const { x, z, y } = spot;
    const dx = (b.x - x) / (d || 1);
    const dz = (b.z - z) / (d || 1);
    const fits: Record<Move, () => boolean> = {
      stamp: () => d < RINGS - 4 && Math.abs(b.y - y) < 3,
      hurl: () => d > 5 && d < k.reach,
      spout: () => d < 27 && b.y - y < 9,
      rush: () =>
        d > 3 && d < 26 && Math.abs(b.y - y) < 3 && !!this.straight(this.charging, dx, dz, d + 8, Math.min(d, 8)),
      bolts: () => d < k.reach,
    };
    const can = k.moves.filter(m => fits[m]());
    if (!can.length) return this.chase(p);
    const move = pick(can, rnd);
    if (move === 'stamp') this.face(STAMP, b, WIND.stamp + 0.9 + rest);
    else if (move === 'spout') this.face(SPOUT, b, WIND.spout + BLOWS + rest, tenths(this.clear(world, dx, dz)));
    else if (move === 'rush') {
      this.rushing = p;
      this.face(WARN, b, WIND.rush);
    } else if (move === 'hurl') {
      this.face(HURL, b, WIND.hurl + rest);
      // At where they are going rather than where they are, and sometimes one after another.
      const t = this.act[1] + ticks(WIND.hurl) + THROWN;
      const lead = (WIND.hurl + THROWN * TICK) * 0.55;
      this.mark(b.x + clamp(b.vx, -7, 7) * lead, b.z + clamp(b.vz, -7, 7) * lead, b.y, t);
    } else {
      // Lightning: one where they stand and more about them, one after another, or a row of it going by.
      const t = this.host.ticks + REACT + ticks(WIND.bolts);
      const many = tired > 0.5 ? 6 : 4;
      const row = rnd() < 0.4;
      const a = rnd() * Math.PI * 2;
      for (let i = 0; i < many; i++) {
        const out = row ? (i - (many - 1) / 2) * 4.6 : i ? 4 + rnd() * 5 : 0;
        const turn = row ? a : a + i * 2.4;
        this.mark(
          b.x + b.vx * 0.5 + Math.cos(turn) * out,
          b.z + b.vz * 0.5 + Math.sin(turn) * out,
          b.y,
          t + i * (row ? 12 : 17),
        );
      }
      this.until = this.host.ticks + ticks(WIND.bolts + many * 0.25 + rest);
      this.circle(b);
    }
  }
  /** It charges through less room than it would choose to walk in. */
  private get charging(): Needs {
    return { ...this.k.needs, wide: Math.max(0, this.k.needs.wide - 1) };
  }
  private rushing: Player | null = null;
  /** How far a jet of water goes that way before something is in it. */
  private clear(w: Host['world'], dx: number, dz: number): number {
    const { x, y, z } = spot;
    const mouth = y + 3.6 * this.k.big;
    for (let d = 6; d <= 27; d += 1.5) {
      if (!sees(w, x + dx * 4, mouth, z + dz * 4, x + dx * d, mouth - ((mouth - y - 1) / 27) * d, z + dz * d))
        return Math.max(6, d - 1);
    }
    return 27;
  }
  /** Something will come down there, on whatever there is to stand on near that height. */
  private mark(x: number, z: number, y: number, at: number) {
    const c = cellAt(this.land, x, z);
    if (c < 0) return;
    const floor = Math.max(this.land.y[c], this.land.water[c]);
    this.marks = [...this.marks, tenths(x), tenths(z), Math.round((Math.abs(floor - y) < 6 ? floor : y) * 10), at];
  }
  /** After whoever is too far off to be got at, though not far from home. */
  private chase(p: Player) {
    const { home } = this;
    const b = p.body;
    const dx = b.x - home[0];
    const dz = b.z - home[1];
    const d = Math.hypot(dx, dz) || 1;
    const f = Math.min(1, (home[2] * 1.5) / d);
    if (this.flies) {
      this.until = this.host.ticks + ticks(1);
      this.circle(b);
      return;
    }
    for (const g of [f, f * 0.7, f * 0.4]) {
      const to = { x: home[0] + dx * g, z: home[1] + dz * g };
      const near = can(this.land, this.k.needs, cellAt(this.land, to.x, to.z))
        ? to
        : beside(this.land, this.k.needs, to, 6, this.host.rnd);
      if (near && Math.hypot(near.x - this.at.x, near.z - this.at.z) > 2 && this.send(GO, near, 0.3)) return;
    }
    this.face(LOOK, b, 1.2);
  }
  /**
   * The top of whatever stands highest where it would be circling, roofs and treetops and all, though a thin mast may
   * be missed.
   */
  private tallest(x: number, z: number): number {
    const { world: w } = this.host;
    const from = 150;
    let top = 0;
    for (let i = -9; i <= 9; i++) {
      for (let k = -9; k <= 9; k++) {
        const q = i * i + k * k < 84 ? cast(w, x + i * 2.4, from, z + k * 2.4, 0, -1, 0, from) : null;
        if (q && q.y > top) top = q.y;
      }
    }
    return top;
  }
  /** It comes to circle over somewhere, though not far from its peaks. */
  private circle(b: Place) {
    const { home, act: a } = this;
    const dx = b.x - home[0];
    const dz = b.z - home[1];
    const d = Math.hypot(dx, dz) || 1;
    const f = Math.min(1, 55 / d);
    const t = this.host.ticks + REACT;
    const x = home[0] + dx * f;
    const z = home[1] + dz * f;
    const far = Math.hypot(a[5] - a[2], a[6] - a[3]);
    const u = clamp(((t - a[1]) * TICK * 14) / (far / 10 + 12), 0, 1);
    const s = u * u * (3 - 2 * u);
    const mid = (i: number) => Math.round(a[i] + (a[i + 3] - a[i]) * s);
    // High enough there, and high enough all the way over.
    const x0 = mid(2) / 10;
    const z0 = mid(3) / 10;
    const y0 = mid(4) / 10;
    let y = Math.max(floorAt(this.land, x, z) + 13, this.tallest(x, z) + CLEAR);
    for (const g of [0.2, 0.35, 0.5, 0.65, 0.8])
      y = Math.max(y, y0 + (this.tallest(x0 + (x - x0) * g, z0 + (z - z0) * g) + CLEAR - y0) / g);
    this.act = [SOAR, t, mid(2), mid(3), mid(4), tenths(x), tenths(z), tenths(y), 130];
  }
  /** What comes of it: whoever is in the way goes flying, and what was in their hands goes the other way. */
  private strike(now: number) {
    const { act: a, at, k } = this;
    const t = (now - a[1]) * TICK;
    if (a[0] === WARN && this.rushing && t >= WIND.rush - REACT * TICK) {
      const p = this.rushing;
      const b = p.body;
      this.rushing = null;
      this.from();
      const d = Math.hypot(b.x - spot.x, b.z - spot.z) || 1;
      const end = d < 34 ? this.straight(this.charging, (b.x - spot.x) / d, (b.z - spot.z) / d, d + 8, 3) : null;
      if (end) this.set(CHARGE, end, k.rest);
      else this.until = now;
    } else if (a[0] === STAMP && t > WIND.stamp) {
      const r = (t - WIND.stamp) * RING;
      if (r < RINGS) {
        for (const p of this.people) {
          const d = this.off(p);
          const b = p.body;
          if (d < r + 0.35 && d > r - THICK - 0.35 && b.ground && b.y < at.y + 2.6 && b.y > at.y - 2.2)
            this.toss(p, b.x - at.x, b.z - at.z, 0.8);
        }
      }
    } else if (a[0] === SPOUT && t > WIND.spout && t < WIND.spout + BLOWS) {
      const front = Math.min(a[5] / 10, (t - WIND.spout) * JET);
      for (const p of this.people) {
        const b = p.body;
        const x = b.x - at.x;
        const z = b.z - at.z;
        const along = x * at.dx + z * at.dz;
        const across = Math.abs(z * at.dx - x * at.dz);
        if (along > 1.5 && along < front && across < BESIDE && b.y < at.y + 5) this.toss(p, at.dx, at.dz, 1.05);
      }
    } else if ((a[0] === CHARGE || (a[0] === BOLT && k.shy)) && at.v > 3) {
      const [l, w, h] = k.sideways ? [k.size[1], k.size[0], k.size[2]] : k.size;
      for (const p of this.people) {
        const b = p.body;
        const x = b.x - at.x;
        const z = b.z - at.z;
        const along = x * at.dx + z * at.dz;
        const across = z * at.dx - x * at.dz;
        const s = across < 0 ? -1 : 1;
        if (Math.abs(along) < l / 2 + 0.8 && Math.abs(across) < w / 2 + 0.5 && b.y < at.y + h && b.y > at.y - 1.6)
          this.toss(p, at.dx * 0.8 - at.dz * s * 0.6, at.dz * 0.8 + at.dx * s * 0.6, 1);
      }
    }
    if (!this.marks.length) return;
    const near = this.flies ? STRUCK : SPLAT;
    for (let i = 0; i < this.marks.length; i += 4) {
      if (this.marks[i + 3] === now) {
        const x = this.marks[i] / 10;
        const z = this.marks[i + 1] / 10;
        const y = this.marks[i + 2] / 10;
        this.got.clear();
        for (const p of this.people) {
          const b = p.body;
          const dx = b.x - x;
          const dz = b.z - z;
          if (Math.hypot(dx, dz) < near && Math.abs(b.y - y) < 2.6) this.toss(p, dx || 0.1, dz, 0.85);
        }
        this.herds.noise(x, z, 30);
      }
    }
    // Long enough after for browsers to have shown it.
    if (now % 30 === 0) {
      const left: number[] = [];
      for (let i = 0; i < this.marks.length; i += 4) {
        if (now < this.marks[i + 3] + 120) left.push(...this.marks.slice(i, i + 4));
      }
      if (left.length < this.marks.length) this.marks = left;
    }
  }
  private toss(p: Player, dx: number, dz: number, k: number) {
    if (this.got.has(p.id) || !this.herds.loose(p)) return;
    this.got.add(p.id);
    const d = Math.hypot(dx, dz) || 1;
    const b = p.body;
    const out = this.k.toss * k;
    const x = b.x;
    const y = b.y;
    const z = b.z;
    const gun = this.host.disarm(p);
    this.herds.fling(p, dx / d, dz / d, out, out * 0.66);
    if (gun) this.host.lay(gun.kind, [x, y, z], gun.n);
  }
  /**
   * The one that never fights: it keeps just out of reach, stops to see whether anybody is still coming, and is off
   * again.
   */
  private flit(now: number) {
    const {
      k,
      at,
      host: { rnd },
      home,
    } = this;
    const p = this.nearest(26);
    const going = at.rest < 0;
    if (p && !(going && this.act[0] === BOLT && at.rest < -0.35)) {
      const d = this.off(p);
      const b = p.body;
      if (d < 15 || now < this.cross) {
        this.from();
        const x0 = spot.x;
        const z0 = spot.z;
        const from = Math.atan2(x0 - b.x, z0 - b.z);
        const back = Math.atan2(home[0] - x0, home[1] - z0);
        const lost = Math.hypot(home[0] - x0, home[1] - z0) > home[2] * 1.4;
        let best: [number, number] | null = null;
        let most = -Infinity;
        for (let i = 0; i < 10; i++) {
          const a = (lost ? back : from) + (rnd() - 0.5) * (i < 6 ? 2.4 : 5);
          const end = this.straight(k.needs, Math.sin(a), Math.cos(a), 9 + rnd() * 9, 4);
          if (!end) continue;
          const x = end[0] / 10;
          const z = end[1] / 10;
          const score =
            Math.hypot(x - b.x, z - b.z) +
            Math.hypot(x - x0, z - z0) * 0.6 -
            Math.max(0, Math.hypot(x - home[0], z - home[1]) - home[2] * 1.3) * 1.5;
          if (score > most) {
            most = score;
            best = end;
          }
        }
        if (best) {
          this.set(BOLT, best, 0.15 + rnd() * 0.5);
          return;
        }
        // Cornered: round whoever it is by any way there is.
        const out = this.roam();
        if (out && this.send(BOLT, out, 0.2)) return;
      }
      if (this.act[0] !== LOOK && !going) this.face(LOOK, b, 1.5);
      return;
    }
    if (now < this.until || going) return;
    if (rnd() < 0.4) {
      this.set(LOOK, [Math.round(rnd() * 628)], 1 + rnd() * 2);
    } else {
      const to = this.roam();
      if (!to || !this.send(rnd() < 0.5 ? GO : CALM, to, 1 + rnd() * 3)) this.until = now + ticks(1);
    }
  }

  // ---- Paint
  /** How far along a ball's way this tick it is, or null. */
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    if (this.gone || this.act[0] === HIDE) return null;
    return met(this.k, this.at, ox, oy, oz, dx, dy, dz);
  }
  hit(by: Player, at: readonly [number, number, number]) {
    this.stain(by, ...at);
    this.bother(by, 1);
  }
  boom(by: Player, [x, y, z]: readonly [number, number, number], reach: number) {
    if (this.gone || this.act[0] === HIDE) return;
    const { at, k } = this;
    const dx = at.x - x;
    const dz = at.z - z;
    const dy = Math.max(0, Math.abs(at.y + k.size[2] / 2 - y) - k.size[2] / 2);
    const d = Math.hypot(dx, dz);
    if (Math.max(0, d - k.size[0] / 2) + dy > reach * 0.8) return;
    for (let i = 0; i < k.blast; i++)
      this.stain(
        by,
        at.x - dx * 0.6 + (this.host.rnd() - 0.5) * k.size[0] * 0.7,
        at.y + this.host.rnd() * k.size[2],
        at.z - dz * 0.6 + (this.host.rnd() - 0.5) * k.size[0] * 0.7,
      );
    this.bother(by, k.blast);
  }
  private stain(by: Player, x: number, y: number, z: number) {
    const {
      at,
      k: {
        size: [l, w, h],
      },
    } = this;
    const rx = x - at.x;
    const rz = z - at.z;
    const c = this.host.teams ? by.team : by.color;
    const along = clamp(-(rx * at.dx + rz * at.dz) / l, -0.5, 0.5);
    const across = clamp((rz * at.dx - rx * at.dz) / w, -0.5, 0.5);
    const up = clamp((y - at.y) / h - 0.5, -0.5, 0.5);
    const side =
      up > 0.42
        ? 2
        : Math.abs(along) * l > Math.abs(across) * w + (l - w) / 2
          ? along < 0
            ? 4
            : 3
          : across < 0
            ? 0
            : 1;
    const u = Math.round((side > 2 ? across : along) * 15 + 7.5);
    const v = Math.round(((side === 2 ? across : up) + 0.5) * 15);
    const n = c + 32 * (side + 8 * (clamp(u, 0, 15) + 16 * v));
    this.coat = this.coat.length < COAT ? [...this.coat, n] : this.coat.with(Math.floor(this.host.rnd() * COAT), n);
  }
  private bother(by: Player, n: number) {
    if (this.over) return;
    this.hurt += n;
    this.rouse(by, CROSS);
    if (this.hurt >= this.k.tough) this.yields(by);
  }

  // ---- Having had enough
  private yields(by: Player) {
    this.over = true;
    this.foe = this.rushing = null;
    this.cross = 0;
    this.marks = [];
    if (this.flies) this.until = this.host.ticks + YIELDS;
    else this.face(YIELD, by.body, 0);
    const from = this.flies ? this.host.ticks : this.act[1];
    const { at, host } = this;
    // What it has lands where there is room for a fight over it.
    let best: readonly [number, number, number] | null = null;
    let near = Infinity;
    for (const c of CLEARINGS) {
      const d = Math.hypot(c[0] - at.x, c[2] - at.z);
      if (
        d > 5 &&
        d < near &&
        isClear(host.world, [c[0], c[1], c[2]]) &&
        !fieldOf(host.world)
          ?.near(c[0], c[2])
          ?.some(t => Math.hypot(t.x - c[0], t.z - c[2]) < 4)
      ) {
        near = d;
        best = c;
      }
    }
    if (best) this.prize = [tenths(best[0]), tenths(best[2]), Math.round(best[1] * 10), from + LETS + PRIZE];
    this.begun = from;
  }
  private begun = 0;
  private leave(now: number) {
    if (now < this.begun + YIELDS) return;
    const { k, act: a } = this;
    if (a[0] === YIELD || (this.flies && a[8] !== 131)) {
      if (k.leaves === 'runs' && this.run()) return;
      if (this.flies) {
        const t = this.from();
        const out = Math.atan2(this.home[0], this.home[1]);
        const x = Math.sin(out) * 520;
        const z = Math.cos(out) * 520;
        this.act = [SOAR, t, ...a.slice(5, 8), tenths(x), tenths(z), a[7] + 500, 131];
        this.until = t + ticks(20);
        return;
      }
      this.set(HIDE, [], GOES * TICK);
    } else if (now > this.until) {
      this.gone = true;
      this.act = [];
      this.coat = [];
    }
  }
  /** Off as far as it can get. */
  private run(): boolean {
    const {
      land: l,
      k,
      at,
      host: { rnd },
    } = this;
    let best: Place | null = null;
    let far = 9;
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 20 + rnd() * 22;
      const x = at.x + Math.cos(a) * d;
      const z = at.z + Math.sin(a) * d;
      if (d > far && can(l, k.needs, cellAt(l, x, z)) && route(l, k.needs, at.x, at.z, x, z)) {
        far = d;
        best = { x, z };
      }
    }
    return !!best && this.send(BOLT, best, 0.3);
  }
  /** What it let go of comes down, and is there for whoever gets to it first. */
  private drop(now: number) {
    const { prize: p, k, host } = this;
    if (!p.length || now !== p[3]) return;
    const others = [...k.rare];
    const spots = layout([p[0] / 10, p[2] / 10, p[1] / 10]);
    const rare = others.splice(Math.floor(host.rnd() * others.length), 1)[0];
    ([k.gold, rare, pick(others, host.rnd), 'grenades'] as Find[]).forEach((kind, i) =>
      this.laid.push(host.lay(kind, spots[i])),
    );
    this.herds.noise(p[0] / 10, p[1] / 10, 40);
  }

  // ---- Robots
  /**
   * Which way a robot had better go to be out of the way of what it is about to do, and whether to jump, or null if
   * there is nothing to get out of the way of.
   */
  dodge(p: Player): { x: number; z: number; jump?: true } | null {
    if (this.gone || this.over) return null;
    const { act: a, at, marks: m } = this;
    const b = p.body;
    const now = this.host.ticks;
    const t = (now - a[1]) * TICK;
    const x = b.x - at.x;
    const z = b.z - at.z;
    const d = Math.hypot(x, z) || 1;
    const along = x * at.dx + z * at.dz;
    const across = z * at.dx - x * at.dz;
    const s = across < 0 ? -1 : 1;
    const aside = { x: -at.dz * s, z: at.dx * s };
    const near = this.flies ? STRUCK : SPLAT;
    for (let i = 0; i < m.length; i += 4) {
      const mx = b.x - m[i] / 10;
      const mz = b.z - m[i + 1] / 10;
      const r = Math.hypot(mx, mz) || 1;
      if (now < m[i + 3] && r < near + 1.2) return { x: mx / r, z: mz / r };
    }
    if (a[0] === STAMP && d < RINGS + 1) {
      const due = WIND.stamp + d / RING - t;
      if (due > 0.02 && due < 0.2) return { x: x / d, z: z / d, jump: true };
      if (t < WIND.stamp) return { x: x / d, z: z / d };
    }
    if (
      a[0] === SPOUT &&
      t < WIND.spout + BLOWS &&
      along > 0 &&
      along < a[5] / 10 + 1 &&
      Math.abs(across) < BESIDE + 1.4
    )
      return aside;
    if (
      a[0] === CHARGE &&
      at.v > 1 &&
      along > -2 &&
      along < 22 &&
      Math.abs(across) < Math.max(this.k.size[0], this.k.size[1]) / 2 + 1.6
    )
      return aside;
    if (a[0] === WARN && d < 16) return this.rushing === p ? aside : { x: x / d, z: z / d };
    return null;
  }
  /** Every other robot that is not far off goes to see what it left. */
  quest(p: Player): Spot | null {
    const { prize: q, host } = this;
    if (
      !q.length ||
      !(p.id & 1) ||
      host.ticks > q[3] + WORTH ||
      (host.ticks > q[3] && !this.laid.some(id => host.lying.some(f => f.id === id)))
    )
      return null;
    const x = q[0] / 10;
    const z = q[1] / 10;
    return Math.hypot(x - p.body.x, z - p.body.z) < DRAWN && host.inside(x, z, 20) ? { x, y: q[2] / 10, z } : null;
  }
  told(): Told {
    return {
      kind: this.kind,
      act: this.act,
      coat: this.coat,
      hurt: Math.min(100, Math.round((this.hurt / this.k.tough) * 100)),
      cross: this.host.ticks < this.cross ? 1 : 0,
      trail: this.trail,
      marks: this.marks,
      prize: this.prize,
    };
  }
}
/** How far along a ball's way it is in any part of it, standing or going as `at` has it. */
export function met(
  k: Legend,
  at: ReturnType<typeof newAt>,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let near: number | null = null;
  for (const [l, w, h, ahead, side, up] of k.bulk) {
    const f = through(at, l, w, h, ahead, side, up, ox, oy, oz, dx, dy, dz);
    if (f !== null && (near === null || f < near)) near = f;
  }
  return near;
}

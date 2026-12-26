// People digging on the server: strokes of the spade, and what comes up at the last of them.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../../../engine/numbers.ts';
import type { Player } from '../fight/players.ts';
import { spotsFor } from '../chests/hoard.ts';
import { KINDS, type Kind } from '../gear.ts';
import { unaided } from '../jumper.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import type { Cache, Caches } from './caches.ts';
import type { Clues } from './clues.ts';
import { AGAIN, FINDS, dealFinds, numberOf } from './finds.ts';
import type { Sketches } from './sketches.ts';
import { BITE, DIGS, EMPTIED, LOOKS, LOOSE, REACH, RUNS, STROKE, SURPRISE } from './told.ts';
import { round } from '../../../kit/math.ts';

/** `at` is when it began, `more` that they mean to go on after it, and `bit` that the spade has been in the ground. */
type Stroke = { to: Cache; at: number; more: boolean; bit: boolean };
/** What is on its way out of a hole, where each will lie, and when. */
type Heaved = { at: number; from: Cache; kinds: Kind[]; to: Spot[] };
/**
 * How long after its last bite a spade is put away, and how far from a cross is too far to go on digging, in seconds
 * and metres.
 */
const DOWN = 0.9;
const STRAY = 2.4;
/** How hard a mole and a main throw people, in metres a second, and how wide a main is. */
const SHOVE = 5.5;
const SPOUT = 13;
const WIDE = 1.15;
/** Seconds between two looks at who is in a main, and before it throws the same one again. */
const GUSH = 0.15;
const LANDS = 1.4;

/** Whether they have their hands free: on their feet, or swimming. */
export const handsFree = (p: Player) => p.alive && !p.away && !jumper(p).perch && unaided(jumper(p));

export class Digging {
  private readonly strokes = new Map<number, Stroke>();
  /** Who has something small behind them that thinks they are its mother. */
  private readonly mothers = new Set<number>();
  /** Until when a main leaves alone whom it has thrown. */
  private readonly thrown = new Map<number, number>();
  private heaved: Heaved[] = [];
  toldHeaved: number[] = [];
  /** What there still is to come up, in this order. */
  private readonly finds: number[];
  private readonly host: Host;
  private readonly rnd: () => number;
  private readonly clues: Clues;
  private readonly caches: Caches;
  private readonly sketches: Sketches;
  private readonly ready: () => boolean;
  private readonly floor: (x: number, y: number, z: number) => number;
  private readonly later: (seconds: number, act: () => void) => void;
  /** Told of whoever has dug something up. */
  private readonly dugUp: (p: Player) => void;
  constructor(given: {
    host: Host;
    rnd: () => number;
    clues: Clues;
    caches: Caches;
    sketches: Sketches;
    ready: () => boolean;
    floor: (x: number, y: number, z: number) => number;
    later: (seconds: number, act: () => void) => void;
    dugUp: (p: Player) => void;
  }) {
    this.host = given.host;
    this.rnd = given.rnd;
    this.clues = given.clues;
    this.caches = given.caches;
    this.sketches = given.sketches;
    this.ready = given.ready;
    this.floor = given.floor;
    this.later = given.later;
    this.dugUp = given.dugUp;
    this.finds = dealFinds(this.rnd);
  }

  /** Where they are digging, or null. */
  at(id: number): Cache | null {
    return this.strokes.get(id)?.to ?? null;
  }
  /** When the stroke they are at began. */
  since(id: number) {
    return this.strokes.get(id)?.at;
  }
  stop(id: number) {
    this.strokes.delete(id);
  }
  forget(id: number) {
    for (const all of [this.strokes, this.mothers, this.thrown]) all.delete(id);
  }
  /** One stroke, or another after the one they are at. */
  dig(p: Player, c: Cache) {
    const s = this.strokes.get(p.id);
    if (s && s.to === c && this.host.ticks - s.at < STROKE) s.more = true;
    else this.begin(p.id, c);
  }
  private begin(id: number, to: Cache) {
    this.strokes.set(id, { to, at: this.host.ticks, more: false, bit: false });
  }

  tick() {
    const now = this.host.ticks;
    for (const [id, s] of this.strokes) {
      const p = this.host.find(id);
      const { cross } = s.to.view;
      if (!p || !handsFree(p) || Math.hypot(p.body.x - cross.x, p.body.z - cross.z) > STRAY) {
        this.strokes.delete(id);
        continue;
      }
      const age = now - s.at;
      if (age >= BITE && !s.bit) {
        s.bit = true;
        if (s.to.dug < DIGS) this.bite(p, s.to);
      }
      const finished = s.bit && s.to.dug === DIGS;
      if (age >= STROKE && s.more && s.to.dug < DIGS) this.begin(id, s.to);
      else if (age > (finished ? BITE + ticks(LOOKS) : STROKE + ticks(DOWN))) this.strokes.delete(id);
    }
  }
  /** Lays down whatever has come to rest by now. */
  land() {
    const now = this.host.ticks;
    if (!this.heaved.length || this.heaved[0].at > now) return;
    for (const o of this.heaved) {
      if (o.at <= now) o.kinds.forEach((k, i) => this.host.lay(k, [o.to[i].x, o.to[i].y, o.to[i].z]));
    }
    this.heaved = this.heaved.filter(o => o.at > now);
    this.tellHeaved();
  }
  private tellHeaved() {
    this.toldHeaved = this.heaved.flatMap(({ from, kinds, to }) =>
      kinds.flatMap((k, i) => [
        from.id,
        1 + KINDS.indexOf(k),
        round(to[i].x, 100),
        round(to[i].y, 100),
        round(to[i].z, 100),
      ]),
    );
  }
  view() {
    return {
      heaved: this.toldHeaved,
      spades: [...this.strokes].flatMap(([id, s]) => [id, s.at, s.to.view.cross.x, s.to.view.cross.z]),
      mothers: [...this.mothers],
    };
  }

  private bite(p: Player, c: Cache) {
    const { cross } = c.view;
    c.dug++;
    c.at = this.host.ticks;
    c.yaw = Math.atan2(p.body.x - cross.x, p.body.z - cross.z);
    if (c.dug === DIGS) this.up(p, c);
    this.caches.tell();
  }
  /** Here it comes. */
  private up(p: Player, c: Cache) {
    const { cross } = c.view;
    const again = !c.leg && this.rnd() <= AGAIN && this.ready();
    const next = again ? this.caches.drawFrom(cross, 1, isRobot(p.id)) : null;
    if (c.leg) c.what = numberOf('hoard');
    else c.what = next ? numberOf('tube') : (this.finds.shift() ?? 0);
    const find = FINDS[c.what];
    this.heave(p, c, find.gives(this.rnd));
    this.sketches.spend(c);
    this.dugUp(p);
    this.host.did(p, 'dig', c.what);
    if (next) this.later(EMPTIED - 0.5, () => this.leadOn(p, cross, next));
    if (find.id === 'mole') this.later(SURPRISE, () => this.shove(cross));
    if (find.id === 'main') {
      for (let t = SURPRISE; t < RUNS; t += GUSH) this.later(t, () => this.gush(cross, t > SURPRISE ? WIDE : REACH));
    }
    if (find.id === 'egg')
      this.later(EMPTIED, () => {
        if (p.alive) this.mothers.add(p.id);
      });
  }
  private heave(p: Player, from: Cache, kinds: Kind[]) {
    const { x, y, z } = from.view.cross;
    const chest = { x, y: y - 0.3, z, yaw: p.yaw + Math.PI, kind: 'dug' };
    const { body } = p;
    const to = spotsFor(this.host.world, chest, kinds.length, { x: body.x, y: body.y, z: body.z });
    this.heaved = [...this.heaved, { at: this.host.ticks + ticks(EMPTIED), from, kinds, to }];
    this.tellHeaved();
  }
  /** What came up is another sketch: it is theirs if they are still by it. */
  private leadOn(p: Player, { x, y, z }: Spot, to: Cache) {
    if (handsFree(p) && Math.hypot(p.body.x - x, p.body.z - z) < 9) this.sketches.give(p, to, 1);
    else this.clues.add(LOOSE, { x: x + 0.7, y: this.floor(x + 0.7, y, z), z, yaw: 0 }, to, 1);
  }

  // ---- What takes people by surprise
  private fling(p: Player, dx: number, dz: number, out: number, high: number) {
    const b = p.body;
    b.vx = dx * out;
    b.vz = dz * out;
    b.vy = high;
    b.ground = b.climb = false;
    this.thrown.set(p.id, this.host.ticks + ticks(LANDS));
  }
  /** A mole shoves whoever is by it. */
  private shove({ x, y, z }: Spot) {
    for (const p of this.host.players) {
      const dx = p.body.x - x;
      const dz = p.body.z - z;
      const d = Math.hypot(dx, dz) || 1;
      if (handsFree(p) && d < 2 && Math.abs(p.body.y - y) < 1.5) this.fling(p, dx / d, dz / d, SHOVE, 4);
    }
  }
  /** A main throws up whoever is in it, and fills what they carry. */
  private gush({ x, y, z }: Spot, wide: number) {
    for (const p of this.host.players) {
      const dx = p.body.x - x;
      const dz = p.body.z - z;
      const d = Math.hypot(dx, dz) || 1;
      const isIn = d < wide && p.body.y > y - 1 && p.body.y < y + 2.5;
      if (!isIn || !handsFree(p) || jumper(p).swim || (this.thrown.get(p.id) ?? 0) >= this.host.ticks) continue;
      this.fling(p, dx / d, dz / d, 1.6, SPOUT);
      if (!p.weapon.reload) p.weapon.ammo = p.weapon.hopper;
    }
  }
}

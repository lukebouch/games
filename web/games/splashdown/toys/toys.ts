// The server's side of the toys: where they stand this match, what each does when it is splatted, and what comes out of
// it.
import { TICK } from '../../../shared/protocol.ts';
import { fixed } from '../../../shared/delta.ts';
import type { Player } from '../fight/players.ts';
import type { Kind as Find } from '../gear.ts';
import { fits } from '../../../engine/body.ts';
import type { Placed } from '../../../engine/level.ts';
import { groundAt, sees, type World } from '../../../engine/world.ts';
import level from '../levels/island.json' with { type: 'json' };
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { Known } from './known.ts';
import { placeAll, scout } from './place.ts';
import { KINDS } from './table.ts';
import { DONE, Field, cents, furnish, holdsOf, out, settle, type Kind, type Toy, type Works } from './toy.ts';

/** Seconds before one that says nothing of it answers again. */
const REST = 0.3;
/** Ticks between turns of those that do something by themselves. */
const TURN = 10;
/** How far from a toy's middle the furthest of its holds can be, in metres, for whatever goes off near one. */
const BIGGEST = 5;
/** Whoever is up and about on the island, or in the sea. */
const about = (p: Player) => p.alive && !p.away && !jumper(p).aboard && !jumper(p).air;

/** Where a find may land in front of a toy: how far round from straight ahead, and how much further out. */
const LANDS = [
  [0, 0],
  [0.5, 0.2],
  [-0.5, 0.2],
  [1.1, 0.4],
  [-1.1, 0.4],
  [0, 1],
  [Math.PI, 0.3],
] as const;
/** How far round from one find to the next, in radians. */
const FAN = 0.55;

/** Gets on with finding places for toys on an island, for that many milliseconds, so that a match needn't. */
export const scoutToys = (w: World, ms: number) => scout(KINDS, w, ms);

/** Whether a find can lie there and be got to from the toy. */
const lands = (w: World, t: Toy, x: number, y: number, z: number) =>
  Math.abs(y - t.y) < 3 &&
  fits(w, x, y + 0.02, z) &&
  !fits(w, x, y - 0.3, z, 0.4) &&
  sees(w, t.x, y + 1.1, t.z, x, y + 0.6, z);

/** Somewhere in front of it for find `i` of so many. */
function before(w: World, t: Toy, i: number, of: number): readonly [number, number, number] {
  const far = Math.min(3, t.k.size ?? 1.2) + 0.45;
  for (const [turn, more] of LANDS) {
    const a = t.yaw + turn + (i - (of - 1) / 2) * FAN;
    const x = t.x + Math.sin(a) * (far + more);
    const z = t.z + Math.cos(a) * (far + more);
    for (const y of [t.y, groundAt(w, x, z)]) {
      if (lands(w, t, x, y, z)) return [x, y, z];
    }
  }
  const x = t.x + Math.sin(t.yaw) * far;
  const z = t.z + Math.cos(t.yaw) * far;
  return [x, groundAt(w, x, z), z];
}

/** All of them in one match. */
class Yard implements Works {
  readonly host: Host;
  readonly toys: Toy[];
  readonly known: Known;
  /** What everyone is told. Lists are new whenever anything in them is, so that one already sent never changes. */
  stand: number[] = [];
  done: number[] = [];
  private readonly kinds: readonly Kind[];
  private readonly field = new Field();
  /** Those that do something by themselves. */
  private readonly busy: readonly Toy[];
  private due: { at: number; act: () => void }[] = [];
  /** What the ball that is being asked about would hit. */
  private met: { t: Toy; on: number } | null = null;

  constructor(host: Host, kinds: readonly Kind[], all: Toy[]) {
    this.host = host;
    this.kinds = kinds;
    this.toys = all;
    this.known = new Known(host);
    this.busy = all.filter(t => t.k.turn);
    this.field.set(all);
    furnish(host.world, this.field);
    for (const t of all) {
      t.k.start?.(t, this);
      settle(t);
    }
    this.stood();
    this.done = fixed(all.flatMap(t => [t.n, t.t, t.by, t.on]));
  }

  private stood() {
    this.stand = fixed(this.toys.flatMap(t => [this.kinds.indexOf(t.k), t.x, t.y, t.z, t.yaw, t.is]));
  }

  // ---- What a toy may do (Works)

  tell(t: Toy) {
    settle(t);
    const next = [...this.done];
    next.splice(t.i * DONE, DONE, t.n, t.t, t.by, t.on);
    this.done = fixed(next);
  }
  pay(t: Toy, ...finds: Find[]) {
    finds.forEach((f, i) => this.host.lay(f, before(this.host.world, t, i, finds.length)));
  }
  pick<T>(of: readonly T[]): T {
    return of[Math.floor(this.host.rnd() * of.length)];
  }
  later(seconds: number, act: () => void) {
    this.due.push({ at: this.host.ticks + Math.round(seconds / TICK), act });
  }
  nearest(t: Spot, reach: number, not?: Player): Player | null {
    let best: Player | null = null;
    let near = reach;
    for (const p of this.host.players) {
      const d = Math.hypot(p.body.x - t.x, p.body.y - t.y, p.body.z - t.z);
      if (p !== not && about(p) && d < near) {
        near = d;
        best = p;
      }
    }
    return best;
  }
  go(t: Toy, to: Spot, yaw: number) {
    Object.assign(t, { x: cents(to.x), y: cents(to.y), z: cents(to.z), yaw: cents(yaw) });
    this.tell(t);
    this.field.set(this.toys);
    this.stood();
  }
  splat(by: Player, t: Toy, on: number) {
    const { host } = this;
    if (host.ticks < t.next) return;
    const { k } = t;
    t.next = host.ticks + Math.round((k.rest ?? REST) / TICK);
    t.t = host.ticks;
    t.by = by.id;
    t.on = on;
    host.did(by, 'toy', t.i);
    if (k.does) k.does(t, by, on, this);
    else t.n++;
    if (k.gives && !t.gave && t.n >= (k.gives.from ?? 1)) {
      t.gave = 1;
      if (host.rnd() < k.gives.odds) this.pay(t, this.pick(k.gives.of));
    }
    this.tell(t);
  }
  reveal(p: Player, seconds: number) {
    this.known.reveal(p, seconds);
  }
  spot(p: Player, whom: Player, seconds: number) {
    this.known.spot(p, whom, seconds);
  }
  learnt(p: Player, name: string) {
    this.known.learnt(p, name);
  }
  cross(p: Player, at: Spot) {
    this.known.cross(p, at);
  }
  dug(at: Spot) {
    this.known.dug(at);
  }

  // ---- What the match asks of them (Part)

  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    const hit = this.field.cast(ox, oy, oz, dx, dy, dz, this.host.ticks * TICK);
    this.met = hit;
    return hit && hit.f;
  }
  hit(by: Player) {
    if (this.met) this.splat(by, this.met.t, this.met.on);
  }
  /** Everything it reaches goes off at once, each by whichever part of it is nearest. */
  boom(by: Player, at: readonly number[], reach: number) {
    for (const t of this.toys) {
      if (Math.abs(t.x - at[0]) > reach + BIGGEST || Math.abs(t.z - at[2]) > reach + BIGGEST) continue;
      if (t.k.booms) {
        if (t.k.booms(t, by, at, reach, this)) this.tell(t);
        continue;
      }
      const on = this.nearestHold(t, at, reach);
      if (on >= 0) this.splat(by, t, on);
    }
  }
  /** Which of its holds is nearest within reach and in plain sight, or -1. */
  private nearestHold(t: Toy, at: readonly number[], reach: number): number {
    let on = -1;
    let near = reach;
    holdsOf(t, this.host.ticks * TICK).forEach(([x, y, z, wide, tall], i) => {
      const p = out(t, x, y, z);
      const d = Math.max(0, Math.hypot(p.x - at[0], p.y - at[1], p.z - at[2]) - Math.min(wide, tall) / 2);
      if (d < near && sees(this.host.world, at[0], at[1] + 0.3, at[2], p.x, p.y, p.z)) {
        near = d;
        on = i;
      }
    });
    return on;
  }
  tick() {
    const { ticks } = this.host;
    if (this.due.length) this.catchUp(ticks);
    if (ticks % TURN === 0) {
      for (const t of this.busy) t.k.turn!(t, this);
    }
  }
  /** Does whatever has fallen due. */
  private catchUp(ticks: number) {
    const now = this.due.filter(d => d.at <= ticks);
    if (!now.length) return;
    this.due = this.due.filter(d => d.at > ticks);
    for (const d of now) d.act();
  }
}

/** `only` is for a page or a test that wants toys of its own, already where they are to stand. */
export function toys(h: Host, kinds: readonly Kind[] = KINDS, only?: Toy[]): Part & { readonly toys: readonly Toy[] } {
  const all = only ?? placeAll(kinds, h.world, (level as { pieces: Placed[] }).pieces, h.rnd);
  const yard = new Yard(h, kinds, all);
  return {
    toys: all,
    blocks: (ox, oy, oz, dx, dy, dz) => yard.blocks(ox, oy, oz, dx, dy, dz),
    hit: by => yard.hit(by),
    boom: (by, at, reach) => yard.boom(by, at, reach),
    tick: () => yard.tick(),
    out: p => yard.known.out(p),
    view: () => ({ toys: yard.stand, toyed: yard.done }),
    own: id => yard.known.own(id),
  };
}

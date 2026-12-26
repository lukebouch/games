// All there is to pick up in a match: what the island was dealt, what people drop, who takes what and in place of what,
// and where robots go looking for it.
import { isRobot } from '../../kit/robots.ts';
import { TICK } from '../../shared/protocol.ts';
import { fixed } from '../../shared/delta.ts';
import { AFLOAT, sees, sunk } from '../../engine/world.ts';
import { inRing } from './fight/ring.ts';
import * as P from './fight/guns.ts';
import * as K from './fight/messages.ts';
import * as G from './fight/numbers.ts';
import type { Player } from './fight/players.ts';
import { heightOver, type Jumper } from './drop.ts';
import { suits } from './arms/guns.ts';
import { POCKET_KINDS, hasRoom, kindsOf, manyOf, pocket, taken } from './arms/pocket.ts';
import { plainly, type Spot } from './parts.ts';
import {
  GUN_OF,
  KINDS,
  LOAD,
  POCKET,
  ROBOT,
  SLOTS,
  WORN,
  gunWith,
  inAll,
  isGold,
  isPocketed,
  isWorn,
  kindOf,
  most,
  roundsOf,
  weightOf,
  type Find,
  type Kind,
  type Pocketed,
} from './gear.ts';
import type { Splashdown } from './match.ts';
import { LOOT } from './places.ts';
import type { Own } from './protocol.ts';
import { Roam } from './roam.ts';
import * as R from './rules.ts';
import { kindIn } from './slots.ts';
import { DAYS } from './twists/days.ts';

/** The most dropped things kept, oldest gone first. */
const LITTER = 120;
/** How far off robots notice finds, in metres, and how far with no water left. */
const NOTICE = 80;
const DRY = 160;
/** Ticks for which a robot thinks no more of something it could not get to. */
const FORGET = 90 / TICK;
/** A number for where something lies, never 0. */
const markOf = ([x, , z]: readonly [number, number, number]) =>
  1 + Math.round((x + 500) * 10) * 10000 + Math.round((z + 500) * 10);
/** Static 2D spatial index over LOOT so proximity lookups don't scan all 318 spots. */
const LOOT_CELL = 16;
const LOOT_GRID = (() => {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const [x, , z] of LOOT) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const nx = Math.max(1, Math.floor((x1 - x0) / LOOT_CELL) + 1);
  const nz = Math.max(1, Math.floor((z1 - z0) / LOOT_CELL) + 1);
  const cells: (number[] | undefined)[] = new Array(nx * nz);
  for (let i = 0; i < LOOT.length; i++) {
    const cx = Math.floor((LOOT[i][0] - x0) / LOOT_CELL);
    const cz = Math.floor((LOOT[i][2] - z0) / LOOT_CELL);
    const c = cz * nx + cx;
    const a = cells[c];
    if (a) a.push(i);
    else cells[c] = [i];
  }
  return { x0, z0, nx, nz, cells };
})();
type Lying = { kind: Kind; n: number; p: readonly [x: number, y: number, z: number]; far?: true; take(): void };

export class Finds {
  /** What lies at each of LOOT, as in View.loot. */
  readonly loot: number[];
  dropped: Find[] = [];
  /** Who wears a raincoat. */
  readonly smocks = new Set<number>();
  private readonly m: Splashdown;
  private readonly roams = new Roam();
  /**
   * What each robot is set on picking up, by markOf, until when it tries, and what it has given up on, with when it may
   * think of it again.
   */
  private readonly minds = new Map<number, { at: number; idx: number; till: number; not: Map<number, number> }>();
  private made = 0;
  /** The last thing each person picked up. */
  private got = new Map<number, NonNullable<Own['got']>>();
  /** `loot` as it was last sent, so that views in which it is the same share it. */
  private seen: number[] | null = null;
  constructor(m: Splashdown, loot: number[]) {
    this.m = m;
    this.loot = loot;
  }
  view() {
    return { smocks: [...this.smocks], loot: (this.seen ??= fixed([...this.loot])), dropped: this.dropped };
  }
  /** The last thing they picked up, for them alone. */
  gotBy(id: number): Pick<Own, 'got'> {
    const got = this.got.get(id);
    return got ? { got } : {};
  }
  /** What all they carry weighs. */
  packOf(p: Player) {
    let pack = this.smocks.has(p.id) ? weightOf('smock') : 0;
    for (const kind of POCKET_KINDS) {
      const n = manyOf(p, kind);
      if (n) pack += weightOf(kind) * n;
    }
    return pack;
  }

  /** How many balls a gun nobody has had yet comes with, or how many there are of what is thrown or set down. */
  loaded(kind: Kind) {
    const gun = GUN_OF[kind];
    return gun === undefined ? (isPocketed(kind) ? POCKET[kind].n : 0) : roundsOf(gun, isGold(kind));
  }
  *lying(): Generator<Lying> {
    for (let i = 0; i < this.loot.length; i++) {
      if (this.loot[i]) {
        const kind = KINDS[this.loot[i] - 1];
        yield {
          kind,
          n: this.loaded(kind),
          p: LOOT[i],
          take: () => {
            this.loot[i] = 0;
            this.seen = null;
          },
        };
      }
    }
    for (const f of this.dropped)
      yield {
        kind: f.kind,
        n: f.n ?? this.loaded(f.kind),
        p: f.p,
        take: () => {
          this.dropped = this.dropped.filter(o => o !== f);
        },
      };
    for (const q of this.m.having('lies')) {
      for (const f of q.lies()) yield { ...f, n: this.loaded(f.kind) };
    }
  }
  /**
   * Whether they'd have it without being asked: a gun there is room for, water a gun of theirs has room for, and any
   * gear they lack.
   * Robots fill up only once they run low, carry no more than they find a use for, and leave what they can't use: the
   * RPG, which is aimed on the map, bounce pads, and what is only for getting about or finding people.
   */
  wants(p: Player, { kind, n, far }: { kind: Kind; n: number; far?: true }) {
    const bot = isRobot(p.id);
    const b = p.body as Jumper;
    const bag = P.bagOf(p.weapon);
    const gun = GUN_OF[kind];
    if (bot && far) return false;
    if (gun !== undefined) {
      const h = bag.find(h => h.gun === gun);
      if (!n || (bot && gun === G.RPG)) return false;
      return !h
        ? taken(p) < SLOTS && !(bot && bag.length >= ROBOT.guns)
        : (isGold(kind) && !h.gold) || h.spare < (bot ? LOAD[gun] : most(gun));
    }
    if (kind === 'paint') return bag.some(h => (bot ? h.spare < LOAD[h.gun] : h.spare <= most(h.gun) - LOAD[h.gun]));
    if (isPocketed(kind))
      return hasRoom(p, kind) && !(bot && (kind === 'pad' || (!manyOf(p, kind) && kindsOf(p).length >= ROBOT.kinds)));
    if (kind === 'smock') return !this.smocks.has(p.id);
    return !bot && isWorn(kind) && !b[kind];
  }
  /** What they have in hand, a gun or a kind of thing, by the last they did or by `k`. */
  private hand(p: Player, k: K.Control = p.inbox.held): Pocketed | null {
    const kind = kindIn(K.itemOf(k));
    return kind && manyOf(p, kind) ? kind : null;
  }
  /**
   * What is at their feet that they'd have: when `asked`, a gun or a kind of thing they lack, in place of what is in
   * hand if there is no room, else whatever they want.
   * Their only gun never goes for something that can't be fired, so nobody is left without one.
   */
  *takes(p: Player, asked: boolean, k?: K.Control) {
    const b = p.body;
    const bx = b.x;
    const by = b.y;
    const bz = b.z;
    const bag = P.bagOf(p.weapon);
    const stuck = asked && taken(p) >= SLOTS && bag.length < 2 && !this.hand(p, k);
    const fits = (kind: Kind, n: number, far?: true) => {
      const gun = GUN_OF[kind];
      return asked
        ? !(gun === undefined ? stuck || !isPocketed(kind) || manyOf(p, kind) > 0 : bag.some(h => h.gun === gun))
        : this.wants(p, { kind, n, far });
    };
    const { x0, z0, nx, nz, cells } = LOOT_GRID;
    const cx0 = Math.max(0, Math.floor((bx - R.REACH - x0) / LOOT_CELL));
    const cx1 = Math.min(nx - 1, Math.floor((bx + R.REACH - x0) / LOOT_CELL));
    const cz0 = Math.max(0, Math.floor((bz - R.REACH - z0) / LOOT_CELL));
    const cz1 = Math.min(nz - 1, Math.floor((bz + R.REACH - z0) / LOOT_CELL));
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const bin = cells[cz * nx + cx];
        if (!bin) continue;
        for (let j = 0; j < bin.length; j++) {
          const i = bin[j];
          const code = this.loot[i];
          if (!code) continue;
          const pos = LOOT[i];
          if (Math.abs(pos[0] - bx) > R.REACH || Math.abs(pos[2] - bz) > R.REACH || Math.abs(pos[1] - by) > 1.3)
            continue;
          const kind = KINDS[code - 1];
          const n = this.loaded(kind);
          if (!fits(kind, n)) continue;
          yield {
            kind,
            n,
            p: pos,
            take: () => {
              this.loot[i] = 0;
              this.seen = null;
            },
          };
        }
      }
    }
    for (const f of this.dropped) {
      const pos = f.p;
      if (Math.abs(pos[0] - bx) > R.REACH || Math.abs(pos[2] - bz) > R.REACH || Math.abs(pos[1] - by) > 1.3) continue;
      const n = f.n ?? this.loaded(f.kind);
      if (!fits(f.kind, n)) continue;
      yield {
        kind: f.kind,
        n,
        p: pos,
        take: () => {
          this.dropped = this.dropped.filter(o => o !== f);
        },
      };
    }
    for (const q of this.m.having('lies')) {
      for (const f of q.lies(bx, by, bz, R.REACH)) {
        const pos = f.p;
        if (Math.abs(pos[0] - bx) > R.REACH || Math.abs(pos[2] - bz) > R.REACH || Math.abs(pos[1] - by) > 1.3) continue;
        const n = this.loaded(f.kind);
        if (!fits(f.kind, n, f.far)) continue;
        yield { ...f, n };
      }
    }
  }
  /** What at their feet they would only take if asked, the plainest first. */
  swaps(p: Player, k?: K.Control) {
    return [...this.takes(p, true, k)].sort(
      (a, b) => plainly(p, { x: a.p[0], z: a.p[2] }) - plainly(p, { x: b.p[0], z: b.p[2] }),
    );
  }
  /**
   * Picks up the first of those, or of what they want. `k` is their control, when they asked. Whether there was
   * anything.
   */
  take(p: Player, k?: K.Control): boolean {
    const b = p.body as Jumper;
    for (const f of k ? this.swaps(p, k) : this.takes(p, false)) {
      const { kind } = f;
      const gun = GUN_OF[kind];
      const had = P.bagOf(p.weapon).some(h => h.gun === gun);
      const more = had && (!isGold(kind) || P.bagOf(p.weapon).some(h => h.gun === gun && h.gold));
      f.take();
      // What they lack takes the place of what is in hand, once every slot is full.
      const swap = !!k && taken(p) >= SLOTS;
      const thing = swap ? this.hand(p, k) : null;
      if (thing) {
        this.lay(thing, f.p, manyOf(p, thing));
        pocket(p, thing, 0);
      }
      if (gun !== undefined) this.takeGun(p, gun, isGold(kind), f.n, f.p, !!thing);
      else if (kind === 'paint')
        this.fill(
          p,
          P.bagOf(p.weapon).map(h => ({ ...h, spare: Math.min(most(h.gun), h.spare + LOAD[h.gun]) })),
        );
      else if (kind === 'smock') this.smocks.add(p.id);
      else if (isPocketed(kind)) {
        const out = swap && !thing ? this.disarm(p) : null;
        if (out) this.lay(out.kind, f.p, out.n);
        pocket(p, kind, Math.min(POCKET[kind].most, f.n + manyOf(p, kind)));
      } else if (isWorn(kind)) b[kind] = true;
      this.m.diary.took(p, kind, f.n);
      if (!isRobot(p.id))
        this.got.set(p.id, { n: (this.got.get(p.id)?.n ?? 0) + 1, kind, ...(more ? { more: 1 as const } : {}) });
      return true;
    }
    return false;
  }
  /** `draws` has it in hand at once, for what was. */
  private takeGun(
    p: Player,
    gun: G.Gun,
    gold: boolean,
    n: number,
    at: readonly [number, number, number],
    draws: boolean,
  ) {
    const m = p.weapon;
    const bag = P.bagOf(m);
    const old = bag.find(h => h.gun === gun);
    if (old) {
      // Gold takes over from the plain one, and its water. Otherwise it is only water for the one they have.
      const now =
        gold && !old.gold ? gunWith(gun, true, n + inAll(old)) : { ...old, spare: Math.min(most(gun), old.spare + n) };
      const next = bag.map(h => (h === old ? now : h));
      if (gold && !old.gold && m.gun === gun) P.draw(m, next, gun);
      else this.fill(p, next);
    } else if (draws) P.draw(m, [...bag, gunWith(gun, gold, n)], gun);
    else if (taken(p) < SLOTS) {
      this.fill(p, [...bag, gunWith(gun, gold, n)]);
    } else {
      const out = P.inHand(m);
      P.draw(
        m,
        bag.map(h => (h.gun === m.gun ? gunWith(gun, gold, n) : h)),
        gun,
      );
      this.lay(kindOf(out), at, inAll(out));
    }
  }
  /**
   * The gun in their hands is gone from them, unless it is all they have. What it was and how many balls it had, or
   * null.
   */
  disarm(p: Player): { kind: Kind; n: number } | null {
    const m = p.weapon;
    const out = P.inHand(m);
    const left = P.bagOf(m).filter(h => h.gun !== m.gun);
    if (!left.length) return null;
    P.draw(m, left, left.reduce((a, h) => (inAll(h) > inAll(a) ? h : a)).gun);
    return { kind: kindOf(out), n: inAll(out) };
  }
  /** What they carry now, with the gun in hand still in it. */
  private fill(p: Player, bag: readonly P.Held[]) {
    const m = p.weapon;
    m.bag = bag;
    m.spare = bag.find(h => h.gun === m.gun)!.spare;
  }
  /**
   * The gun a robot would rather have in hand: gold, else the first it found, with any water left, and one of the odd
   * ones when what it is good for comes up.
   */
  pick(p: Player): G.Gun {
    const foe = this.m.find(this.m.crew!.robot(p).foe);
    const d = foe?.alive ? Math.hypot(foe.body.x - p.body.x, foe.body.z - p.body.z) : null;
    // It keeps to the one in hand unless another is clearly better, as changing takes a moment.
    const worth = (h: P.Held) =>
      (inAll(h) ? 4 : 0) +
      (h.gun === G.PISTOL ? 0 : 2) +
      (h.gold ? 1 : 0) +
      suits(h.gun, d) +
      (h.gun === p.weapon.gun ? 0.4 : 0);
    return (
      P.bagOf(p.weapon)
        .filter(h => h.gun !== G.RPG)
        .reduce<P.Held | null>((a, h) => (!a || worth(h) > worth(a) ? h : a), null)?.gun ?? p.weapon.gun
    );
  }
  lay(kind: Kind, p: readonly [number, number, number], n?: number): number {
    this.dropped = [
      ...this.dropped,
      {
        id: ++this.made,
        kind,
        p: [K.mm(p[0]), K.mm(p[1]), K.mm(p[2])] as [number, number, number],
        ...(n === undefined ? {} : { n }),
      },
    ].slice(-LITTER);
    return this.made;
  }
  /**
   * Leaves everything they had round where they stand, each in a place of its own where there is floor for it. What a
   * swimmer had sinks to the bed right under them.
   */
  spill(p: Player) {
    const b = p.body as Jumper;
    const w = this.m.world;
    const y = b.swim || b.mount || b.rail ? b.y + 0.1 - heightOver(w, b) : b.y;
    const things: [Kind, number?][] = P.bagOf(p.weapon)
      .filter(h => inAll(h) && (h.gun !== G.PISTOL || h.gold))
      .map(h => [kindOf(h), inAll(h)]);
    for (const kind of kindsOf(p)) things.push([kind, manyOf(p, kind)]);
    for (const kind of WORN) {
      if (b[kind] && !DAYS[this.m.day].worn?.includes(kind)) things.push([kind]);
    }
    things.forEach(([kind, n], i) => {
      const a = i * 2.4;
      const d = i ? 1.1 + i * 0.12 : 0;
      const x = b.x + Math.cos(a) * d;
      const z = b.z + Math.sin(a) * d;
      const clear =
        P.fits(w, x, y + 0.02, z) && !P.fits(w, x, y - 0.3, z, 0.4) && sees(w, b.x, y + 1, b.z, x, y + 1, z);
      this.lay(kind, clear ? [x, y, z] : [b.x, y, b.z], n);
    });
  }
  /** The nearest thing a robot wants, if the ring leaves it time and it needn't dive. */
  quest(p: Player): Spot | null {
    const mind = this.minds.get(p.id) ?? { at: 0, idx: -1, till: 0, not: new Map<number, number>() };
    const { ticks: now, ring, world } = this.m;
    const b = p.body;
    this.minds.set(p.id, mind);
    // What they have not got to by now they leave be for a while: it may be on a roof, or behind a wall.
    if (mind.at && now > mind.till) {
      mind.not.set(mind.at, now + FORGET);
      mind.at = 0;
      mind.idx = -1;
    }
    let best: Spot | null = null;
    let near = P.bagOf(p.weapon).some(inAll) ? NOTICE : DRY;
    let at = 0;
    let atIdx = -1;
    const bx = b.x;
    const by = b.y;
    const bz = b.z;
    const left = this.m.phase.left * TICK;
    const consider = (
      kind: Kind,
      n: number,
      pos: readonly [number, number, number],
      idx: number,
      far?: true,
    ): boolean => {
      const dx = pos[0] - bx;
      const dz = pos[2] - bz;
      const dy = Math.abs(pos[1] - by);
      // Fast Manhattan lower-bound before hypot.
      if (!mind.at && (Math.abs(dx) >= near || Math.abs(dz) >= near || 3 * dy >= near)) return false;
      const d = Math.hypot(dx, dz) + 3 * dy;
      if (d >= near && !mind.at) return false;
      const k = markOf(pos);
      const set = k === mind.at;
      if (
        (set || (d < near && (mind.not.get(k) ?? 0) < now)) &&
        this.wants(p, { kind, n, far }) &&
        !this.m.beyond(pos) &&
        inRing(ring, left - 20, pos[0], pos[2]) &&
        !sunk(world, pos[0], pos[1] + AFLOAT, pos[2])
      ) {
        near = d;
        best = { x: pos[0], y: pos[1], z: pos[2] };
        at = k;
        atIdx = idx;
        return set;
      }
      return false;
    };
    let done = false;
    // Fast path: if still pursuing a known LOOT index, check it first in O(1).
    if (mind.at && mind.idx >= 0) {
      const code = this.loot[mind.idx];
      if (code) {
        const kind = KINDS[code - 1];
        if (consider(kind, this.loaded(kind), LOOT[mind.idx], mind.idx)) done = true;
      }
    }
    if (!done) {
      if (mind.at) {
        for (let i = 0; i < this.loot.length; i++) {
          const code = this.loot[i];
          if (!code) continue;
          const kind = KINDS[code - 1];
          if (consider(kind, this.loaded(kind), LOOT[i], i)) {
            done = true;
            break;
          }
        }
      } else {
        // Expand outward in 16m cell rings around the robot and stop once the ring's min distance >= near.
        const { x0, z0, nx, nz, cells } = LOOT_GRID;
        const cx = Math.floor((bx - x0) / LOOT_CELL);
        const cz = Math.floor((bz - z0) / LOOT_CELL);
        const maxR = Math.ceil(near / LOOT_CELL) + 1;
        for (let rad = 0; rad <= maxR; rad++) {
          if (rad > 1 && (rad - 1) * LOOT_CELL >= near) break;
          const xMin = Math.max(0, cx - rad);
          const xMax = Math.min(nx - 1, cx + rad);
          const zMin = Math.max(0, cz - rad);
          const zMax = Math.min(nz - 1, cz + rad);
          for (let iz = zMin; iz <= zMax; iz++) {
            const onEdgeZ = iz === cz - rad || iz === cz + rad;
            const row = iz * nx;
            for (let ix = xMin; ix <= xMax; ix++) {
              if (!onEdgeZ && ix !== cx - rad && ix !== cx + rad) continue;
              const bin = cells[row + ix];
              if (!bin) continue;
              for (let j = 0; j < bin.length; j++) {
                const i = bin[j];
                const code = this.loot[i];
                if (!code) continue;
                const kind = KINDS[code - 1];
                consider(kind, this.loaded(kind), LOOT[i], i);
              }
            }
          }
        }
      }
    }
    if (!done) {
      for (const f of this.dropped) {
        if (consider(f.kind, f.n ?? this.loaded(f.kind), f.p, -1)) {
          done = true;
          break;
        }
      }
    }
    if (!done) {
      for (const q of this.m.having('lies')) {
        const iter = mind.at ? q.lies() : q.lies(bx, by, bz, near);
        for (const f of iter) {
          if (consider(f.kind, this.loaded(f.kind), f.p, -1, f.far)) {
            done = true;
            break;
          }
        }
        if (done) break;
      }
    }
    // Once set on something they stay with it, or the way round to one thing takes them nearer another and they go to
    // and fro between the two.
    if (at !== mind.at) {
      mind.at = at;
      mind.idx = atIdx;
      mind.till = now + (8 + near / 3) / TICK;
    }
    if (best) return best;
    for (const q of this.m.having('quest')) {
      const to = q.quest(p);
      if (to) return to;
    }
    return this.roams.next(p, this.m.players, ring, left, now, this.m.rnd, i => !!this.loot[i]);
  }
}

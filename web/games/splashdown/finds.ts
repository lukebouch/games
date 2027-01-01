// All there is to pick up in a match: what the island was dealt, what people drop, who takes what and in place of what,
// and where robots go looking for it.
import { isRobot } from '../../kit/robots.ts';
import { fixed } from '../../shared/delta.ts';
import { sees } from '../../engine/world.ts';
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
import { chartOf, type Spots } from './chart.ts';
import type { Own } from './protocol.ts';
import { Quests } from './finds/quests.ts';
import { squaresOf } from './finds/squares.ts';
import * as R from './rules.ts';
import { kindIn } from './slots.ts';
import { DAYS } from './twists/days.ts';
import type { Layout } from './layout.ts';

/** The most dropped things kept, oldest gone first. */
const LITTER = 120;
/**
 * How far ahead of them something is put down, in metres: within REACH, so that it is only theirs again once they have
 * left it.
 */
const AHEAD = 0.8;
/** Something to be picked up, and how many balls or how many of it there are. */
type Lying = { kind: Kind; n: number; p: readonly [x: number, y: number, z: number]; far?: true; take(): void };

export class Finds {
  readonly spots: Spots;
  readonly squares: ReturnType<typeof squaresOf>;
  /** What lies at each of LOOT, as in View.loot. */
  readonly loot: number[];
  dropped: Find[] = [];
  /** Who wears a raincoat. */
  readonly smocks: Set<number>;
  private readonly m: Splashdown;
  private readonly quests: Quests;
  private made = 0;
  /**
   * Who put down each dropped thing, by its number, until they have walked away from it, so that it isn't in their hands
   * again at once.
   */
  private readonly shed = new Map<number, number>();
  /** The last thing each person picked up. */
  private got = new Map<number, NonNullable<Own['got']>>();
  /** `loot` as it was last sent, so that views in which it is the same share it. */
  private seen: number[] | null = null;
  constructor(m: Splashdown, { loot, smocks }: Pick<Layout, 'loot' | 'smocks'>) {
    this.m = m;
    this.spots = chartOf(m.world).loot;
    this.squares = squaresOf(this.spots);
    this.loot = loot;
    this.smocks = smocks;
    this.quests = new Quests(m, this);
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
    if (gun !== undefined) return roundsOf(gun, isGold(kind));
    return isPocketed(kind) ? POCKET[kind].n : 0;
  }
  /** What still lies at one of LOOT. */
  private dealt(i: number, kind: Kind, n: number): Lying {
    return {
      kind,
      n,
      p: this.spots[i],
      take: () => {
        this.loot[i] = 0;
        this.seen = null;
      },
    };
  }
  private left(f: Find, n: number): Lying {
    return {
      kind: f.kind,
      n,
      p: f.p,
      take: () => {
        this.dropped = this.dropped.filter(o => o !== f);
      },
    };
  }
  *lying(): Generator<Lying> {
    for (let i = 0; i < this.loot.length; i++) {
      if (!this.loot[i]) continue;
      const kind = KINDS[this.loot[i] - 1];
      yield this.dealt(i, kind, this.loaded(kind));
    }
    for (const f of this.dropped) yield this.left(f, f.n ?? this.loaded(f.kind));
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
    if (bot && far) return false;
    const gun = GUN_OF[kind];
    if (gun !== undefined) return this.wantsGun(p, gun, isGold(kind), n);
    if (kind === 'paint')
      return P.bagOf(p.weapon).some(h => (bot ? h.spare < LOAD[h.gun] : h.spare <= most(h.gun) - LOAD[h.gun]));
    if (isPocketed(kind)) return hasRoom(p, kind) && !(bot && this.leaves(p, kind));
    if (kind === 'smock') return !this.smocks.has(p.id);
    return !bot && isWorn(kind) && !(p.body as Jumper)[kind];
  }
  private wantsGun(p: Player, gun: G.Gun, gold: boolean, n: number) {
    const bot = isRobot(p.id);
    const bag = P.bagOf(p.weapon);
    if (!n || (bot && gun === G.RPG)) return false;
    const h = bag.find(h => h.gun === gun);
    if (!h) return taken(p) < SLOTS && !(bot && bag.length >= ROBOT.guns);
    return (gold && !h.gold) || h.spare < (bot ? LOAD[gun] : most(gun));
  }
  /** Whether a robot has no use for it, or has enough sorts of thing already. */
  private leaves(p: Player, kind: Pocketed) {
    return kind === 'pad' || (!manyOf(p, kind) && kindsOf(p).length >= ROBOT.kinds);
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
  takes(p: Player, asked: boolean, k?: K.Control): Lying[] {
    const { x, y, z } = p.body;
    const all: Lying[] = [];
    const bag = P.bagOf(p.weapon);
    const stuck = asked && taken(p) >= SLOTS && bag.length < 2 && !this.hand(p, k);
    const fits = (kind: Kind, n: number, far?: true) => {
      if (!asked) return this.wants(p, { kind, n, far });
      const gun = GUN_OF[kind];
      return gun === undefined ? !stuck && isPocketed(kind) && !manyOf(p, kind) : !bag.some(h => h.gun === gun);
    };
    const { columnOf, rowOf, inSquare } = this.squares;
    for (let row = rowOf(z - R.REACH); row <= rowOf(z + R.REACH); row++) {
      for (let column = columnOf(x - R.REACH); column <= columnOf(x + R.REACH); column++) {
        for (const i of inSquare(column, row)) {
          if (!this.loot[i] || !isAtFeet(p, this.spots[i])) continue;
          const kind = KINDS[this.loot[i] - 1];
          const n = this.loaded(kind);
          if (fits(kind, n)) all.push(this.dealt(i, kind, n));
        }
      }
    }
    for (const f of this.dropped) {
      const isTheirs = this.shed.get(f.id) === p.id;
      if (!isAtFeet(p, f.p)) {
        if (isTheirs) this.shed.delete(f.id);
        continue;
      }
      if (isTheirs && !asked) continue;
      const n = f.n ?? this.loaded(f.kind);
      if (fits(f.kind, n)) all.push(this.left(f, n));
    }
    for (const q of this.m.having('lies')) {
      for (const f of q.lies(x, y, z, R.REACH)) {
        if (!isAtFeet(p, f.p)) continue;
        const n = this.loaded(f.kind);
        if (fits(f.kind, n, f.far)) all.push({ ...f, n });
      }
    }
    return all;
  }
  /**
   * What at their feet they would swap for what is in hand, the plainest first. None while they have room, as what there
   * is room for is theirs without asking.
   */
  swaps(p: Player, k?: K.Control) {
    if (taken(p) < SLOTS) return [];
    return this.takes(p, true, k).sort(
      (a, b) => plainly(p, { x: a.p[0], z: a.p[2] }) - plainly(p, { x: b.p[0], z: b.p[2] }),
    );
  }
  /**
   * Picks up the first of those, or of what they want. `k` is their control, when they asked. Whether there was
   * anything.
   */
  take(p: Player, k?: K.Control): boolean {
    const [f] = k ? this.swaps(p, k) : this.takes(p, false);
    if (!f) return false;
    const { kind } = f;
    const gun = GUN_OF[kind];
    const had = P.bagOf(p.weapon).find(h => h.gun === gun);
    const more = had && (!isGold(kind) || had.gold);
    f.take();
    // What they lack takes the place of what is in hand, once every slot is full.
    const swap = !!k;
    const thing = swap ? this.hand(p, k) : null;
    if (thing) {
      this.lay(thing, f.p, manyOf(p, thing));
      pocket(p, thing, 0);
    }
    if (gun === undefined) this.takeThing(p, f, swap && !thing);
    else this.takeGun(p, gun, f, !!thing);
    this.m.diary.took(p, kind, f.n);
    if (!isRobot(p.id))
      this.got.set(p.id, { n: (this.got.get(p.id)?.n ?? 0) + 1, kind, ...(more ? { more: 1 as const } : {}) });
    return true;
  }
  /**
   * Puts down what is in hand, all there is of it, just ahead of them. Not their only gun, nor anything else in place of
   * what they have already let go of.
   */
  toss(p: Player, k: K.Control) {
    const thing = this.hand(p, k);
    if (!thing && K.itemOf(k) !== p.weapon.gun) return;
    const out = thing ? { kind: thing, n: manyOf(p, thing) } : this.disarm(p);
    if (!out) return;
    if (thing) pocket(p, thing, 0);
    const b = p.body;
    const y = b.y + 0.1 - heightOver(this.m.world, b);
    const at = this.clear(p, b.x - Math.sin(p.yaw) * AHEAD, y, b.z - Math.cos(p.yaw) * AHEAD);
    this.shed.set(this.lay(out.kind, at, out.n), p.id);
  }
  /** There, if there is floor for something with nothing in between, or else right under them. */
  private clear(p: Player, x: number, y: number, z: number): [number, number, number] {
    const w = this.m.world;
    const b = p.body;
    const isClear =
      P.fits(w, x, y + 0.02, z) && !P.fits(w, x, y - 0.3, z, 0.4) && sees(w, b.x, y + 1, b.z, x, y + 1, z);
    return isClear ? [x, y, z] : [b.x, y, b.z];
  }
  /** Anything but a gun. `swap` has it take the place of the gun in hand, if it takes up room. */
  private takeThing(p: Player, { kind, n, p: at }: Lying, swap: boolean) {
    if (kind === 'paint') {
      const bag = P.bagOf(p.weapon);
      this.fill(
        p,
        bag.map(h => ({ ...h, spare: Math.min(most(h.gun), h.spare + LOAD[h.gun]) })),
      );
    } else if (kind === 'smock') this.smocks.add(p.id);
    else if (isPocketed(kind)) {
      const out = swap ? this.disarm(p) : null;
      if (out) this.lay(out.kind, at, out.n);
      pocket(p, kind, Math.min(POCKET[kind].most, n + manyOf(p, kind)));
    } else if (isWorn(kind)) (p.body as Jumper)[kind] = true;
  }
  /** `draws` has it in hand at once, for what was. */
  private takeGun(p: Player, gun: G.Gun, { kind, n, p: at }: Lying, draws: boolean) {
    const m = p.weapon;
    const gold = isGold(kind);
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
      this.lay(kind, this.clear(p, b.x + Math.cos(a) * d, y, b.z + Math.sin(a) * d), n);
    });
  }
  /** Where a robot goes next. */
  quest(p: Player): Spot | null {
    return this.quests.next(p);
  }
}
/** Whether something lies near enough to a player to be picked up. */
function isAtFeet({ body: b }: Player, [x, y, z]: readonly [number, number, number]) {
  return Math.abs(x - b.x) <= R.REACH && Math.abs(z - b.z) <= R.REACH && Math.abs(y - b.y) <= 1.3;
}

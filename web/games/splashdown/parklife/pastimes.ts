// Who is at what in the park, on the server: what they may start, what comes next as time runs on or they press G, and
// what a fish leaves them.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host } from '../parts.ts';
import { CATCHES, bite } from './fish.ts';
import { afloat } from './ground.ts';
import { Perks } from './perks.ts';
import { settle } from './settle.ts';
import { Spotting } from './spotting.ts';
import {
  ALONE,
  BITE,
  BURNS,
  CUPS,
  DIP,
  DRINK,
  DRINKING,
  FLY,
  GIFT,
  HOLD,
  HOLDING,
  KITE,
  LIGHT,
  LIGHTING,
  LOOK,
  LOOKING,
  REEL,
  REELING,
  SOAK,
  SOAKING,
  STRAY,
  THROW,
  TOAST,
  TOASTING,
  WAIT,
  within,
  type Doing,
  type Kind,
  type Stand,
} from './stand.ts';

/** Someone at something: which of standsOf, what they are doing, and the tick they began. */
export type Use = {
  n: number;
  what: Doing;
  at: number;
  /** Which of CATCHES they have, or -1. */ fish: number;
  /** Where they stood. */ x: number;
  z: number;
  /** The next thing happens then. */ till: number;
  /** What was in the fish has dropped out. */ given?: true;
  /** Bites at this rod so far, which make the next slower. */ goes: number;
};
/** Seconds between bites, from the least to the most, and how much longer each catch makes the next. */
const SOON = 3;
const LATE = 8;
const SLOWER = 1.2;
/** Ticks between looks through a viewfinder or down from a kite. */
const LOOKS = 8;
/** Ticks before anyone can be made out through a viewfinder. */
const FOCUSED = 30;

export function onFoot(p: Player) {
  const b = jumper(p);
  const carried = b.aboard || b.drive || b.seat || b.mount || b.rail || b.ride || b.line;
  return p.alive && !carried && !b.air && !b.swim && !b.glide;
}

export class Pastimes {
  readonly using = new Map<number, Use>();
  /** Fires that are lit, and the tick each caught. */
  readonly lit = new Map<number, number>();
  /** Cups left in every jug that has been drunk from. */
  readonly jugs = new Map<number, number>();
  /** The rods that brought each person up a map in a bottle. */
  readonly charts = new Map<number, number[]>();
  readonly perks: Perks;
  readonly spotting: Spotting;
  readonly stands: readonly (Stand | null)[];
  /** Which of `stands` are set out this match. */
  readonly park: readonly number[];
  private readonly host: Host;
  constructor(host: Host, stands: readonly (Stand | null)[], park: readonly number[]) {
    this.host = host;
    this.stands = stands;
    this.park = park;
    this.perks = new Perks(host);
    this.spotting = new Spotting(host);
  }

  // ---- What there is to do
  private taken(n: number, by: number) {
    return ALONE.includes(this.stands[n]!.kind) && [...this.using].some(([id, u]) => id !== by && u.n === n);
  }
  /** Whether the sea has gone out from under its float. */
  private dry(n: number) {
    const { float } = this.stands[n]!;
    return !!float && afloat(this.host.world, float) === undefined;
  }
  /** Whether there is anything to do at one now. */
  works(p: Player, n: number) {
    if (this.taken(n, p.id) || this.dry(n)) return false;
    const { kind } = this.stands[n]!;
    if (kind === 'stall') return (this.jugs.get(n) ?? CUPS) > 0 && !this.perks.zip.has(p.id);
    return kind !== 'spring' || !this.perks.clean.has(p.id);
  }
  /** Whichever they could start on from there, the nearest if there are several, or -1. */
  handy(p: Player): number {
    let best = -1;
    let close = Infinity;
    if (!onFoot(p) || !p.body.ground) return best;
    for (const n of this.park) {
      const s = this.stands[n]!;
      const d = Math.hypot(s.x - p.body.x, s.z - p.body.z);
      if (d < close && within(p.body, s) && this.works(p, n)) {
        best = n;
        close = d;
      }
    }
    return best;
  }

  // ---- Starting and stopping
  private set(p: Player, n: number, what: Doing, lasts: number, goes = 0) {
    if (this.using.get(p.id)?.n !== n) settle(this.host, p, this.stands[n]!, what);
    const { ticks: at } = this.host;
    this.using.set(p.id, { n, what, at, till: at + lasts, fish: -1, x: p.body.x, z: p.body.z, goes });
  }
  private readonly begin: Record<Kind, (p: Player, n: number) => void> = {
    rod: (p, n) => this.set(p, n, WAIT, this.tillBite(0)),
    viewer: (p, n) => this.set(p, n, LOOK, LOOKING),
    kite: (p, n) => this.set(p, n, FLY, Infinity),
    fire: (p, n) => (this.lit.has(n) ? this.set(p, n, TOAST, TOASTING) : this.set(p, n, LIGHT, LIGHTING)),
    spring: (p, n) => this.set(p, n, SOAK, SOAKING),
    stall: (p, n) => this.set(p, n, DRINK, DRINKING),
  };
  start(p: Player, n: number) {
    this.begin[this.stands[n]!.kind](p, n);
  }
  stop(id: number) {
    const u = this.using.get(id);
    const p = this.host.find(id);
    this.using.delete(id);
    if (u?.what === HOLD && !u.given && p?.alive) this.gift(p, u);
  }
  /** They pressed G: whether that was for anything here. */
  press(p: Player): boolean {
    const u = this.using.get(p.id);
    if (!u) {
      const n = this.handy(p);
      if (n >= 0) this.start(p, n);
      return n >= 0;
    }
    if (u.what === BITE) {
      u.fish = bite(this.stands[u.n]!.float!.water, this.host.rnd);
      this.go(u, REEL, REELING);
    } else if (u.what === HOLD) {
      // Holding it up, they throw again.
      if (!u.given) this.gift(p, u);
      this.set(p, u.n, WAIT, this.tillBite(u.goes), u.goes);
    } else if (u.what !== REEL) {
      this.stop(p.id);
    }
    return true;
  }

  // ---- As time goes on
  private bitesIn() {
    return ticks(SOON + this.host.rnd() * (LATE - SOON));
  }
  /** How long from throwing it in until something bites. */
  private tillBite(goes: number) {
    return THROW + this.bitesIn() + ticks(goes * SLOWER);
  }
  private gift(p: Player, u: Use) {
    const { host, charts } = this;
    const { id, gift } = CATCHES[u.fish];
    const b = p.body;
    u.given = true;
    host.did(p, 'fish', host.ticks);
    if (id === 'bottle') charts.set(p.id, [...(charts.get(p.id) ?? []), u.n]);
    else host.lay(gift[Math.floor(host.rnd() * gift.length)], [b.x, b.y, b.z]);
  }
  private go(u: Use, what: Doing, lasts: number) {
    u.what = what;
    u.at = this.host.ticks;
    u.till = this.host.ticks + lasts;
  }
  /** What comes next, once `till` is up. */
  private next(p: Player, u: Use) {
    switch (u.what) {
      case WAIT:
        this.go(u, BITE, DIP);
        break;
      case BITE:
        // It got away. The float is still out there.
        this.go(u, WAIT, this.bitesIn());
        u.at -= THROW;
        break;
      case REEL:
        this.go(u, HOLD, HOLDING);
        u.goes++;
        break;
      case HOLD:
        if (isRobot(p.id) || !within(p.body, this.stands[u.n]!)) this.stop(p.id);
        else this.go(u, WAIT, this.tillBite(u.goes));
        u.fish = -1;
        delete u.given;
        break;
      case LIGHT:
        this.lit.set(u.n, this.host.ticks);
        this.go(u, TOAST, TOASTING);
        settle(this.host, p, this.stands[u.n]!, TOAST);
        u.x = p.body.x;
        u.z = p.body.z;
        break;
      default:
        this.stop(p.id);
        this.done(p, u);
    }
  }
  /** What good it did them to see it through. */
  private done(p: Player, u: Use) {
    if (u.what === TOAST) this.perks.toasted(p.id);
    if (u.what === SOAK) this.perks.soaked(p.id);
    if (u.what === DRINK) {
      this.perks.drank(p.id);
      this.jugs.set(u.n, Math.max(0, (this.jugs.get(u.n) ?? CUPS) - 1));
    }
  }
  /** Whether they have wandered off from it, or it has gone out. */
  private hasLeft(p: Player, u: Use) {
    return !onFoot(p) || Math.hypot(p.body.x - u.x, p.body.z - u.z) > STRAY || (u.what === TOAST && !this.lit.has(u.n));
  }
  private carryOn(id: number, u: Use) {
    const { host } = this;
    const now = host.ticks;
    const p = host.find(id);
    if (!p || this.hasLeft(p, u)) {
      this.stop(id);
      return;
    }
    if (now >= u.till) this.next(p, u);
    else if (u.what === HOLD && !u.given && now >= u.at + GIFT) this.gift(p, u);
    if ((now + id) % LOOKS) return;
    if (u.what < REEL && this.dry(u.n)) this.stop(id);
    else if (u.what === LOOK && now - u.at > FOCUSED) this.spotting.look(p);
    else if (u.what === FLY && now - u.at > ticks(KITE.rise)) this.spotting.watch(p);
  }
  tick() {
    for (const [id, u] of this.using) this.carryOn(id, u);
    for (const [n, at] of this.lit) {
      if (this.host.ticks - at > ticks(BURNS)) this.lit.delete(n);
    }
    this.perks.tick();
    this.spotting.tick();
    this.perks.quicken();
  }
  /** They are out, or gone, and drop nothing. */
  forget(p: Player) {
    this.using.delete(p.id);
    this.charts.delete(p.id);
    this.perks.forget(p.id);
    delete p.body.calm;
  }
}

// Robots with nothing better to do: every so often one fancies whatever there is to do near by, goes there, and is at
// it a while.
import { TICK } from '../../../shared/protocol.ts';
import type { Step } from '../../../engine/inbox.ts';
import { sees } from '../../../engine/world.ts';
import { eyeOf } from '../fight/guns.ts';
import { IDLE, holding, tidy, type Control } from '../fight/messages.ts';
import { ticks } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { onFoot, type Pastimes, type Use } from './pastimes.ts';
import { isFoe } from './spotting.ts';
import { BITE, FLY, LOOK, facing, within, type Doing } from './stand.ts';

/**
 * Seconds between a robot doing one thing and fancying another, how far off it goes to one, in metres, how far off
 * someone has to be for it to carry on regardless, and how long it tries to get there.
 */
const FANCY = [35, 130] as const;
const STROLL = 65;
const WARY = 42;
const TRY = 40;
/** Ticks for which paint that went close by still puts it off starting, and between looks round once it has. */
const SHAKEN = 300;
const GLANCES = 12;
/** Seconds before it has had enough of what doesn't end soon by itself. */
const ENOUGH: Partial<Record<Doing, number>> = { [LOOK]: 9, [FLY]: 16 };

const does = (p: Player, k: Partial<Control>): Step[] => [
  { seq: 1, k: tidy({ ...IDLE, ...k, b: holding(p.weapon.gun) }) },
];

export class Idlers {
  /** Where each is off to and how long it tries, or -1 and when it next fancies something. */
  private readonly plans = new Map<number, { n: number; till: number }>();
  private readonly host: Host;
  private readonly pastimes: Pastimes;
  constructor(host: Host, pastimes: Pastimes) {
    this.host = host;
    this.pastimes = pastimes;
  }
  forget(id: number) {
    this.plans.delete(id);
  }
  private rest(p: Player) {
    const [least, most] = FANCY;
    this.plans.set(p.id, { n: -1, till: this.host.ticks + ticks(least + this.host.rnd() * (most - least)) });
  }
  /** Someone near enough to worry about, or paint that has gone close by since then. */
  private worried(p: Player, since: number) {
    const { host } = this;
    return (
      [...p.near.values()].some(t => t >= since) ||
      host.players.some(
        o =>
          isFoe(host, p, o) &&
          !jumper(o).aboard &&
          Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) < WARY &&
          sees(host.world, p.body.x, eyeOf(p.body), p.body.z, o.body.x, eyeOf(o.body), o.body.z),
      )
    );
  }
  /** The nearest thing to do that nobody else is off to, or -1. */
  private fancied(p: Player) {
    const { host, pastimes, plans } = this;
    const b = p.body;
    let best = -1;
    let close = STROLL;
    for (const n of pastimes.park) {
      const s = pastimes.stands[n]!;
      const d = Math.hypot(s.x - b.x, s.z - b.z) + 3 * Math.abs(s.y - b.y);
      if (d < close && pastimes.works(p, n) && host.inside(s.x, s.z, 45) && ![...plans.values()].some(o => o.n === n)) {
        close = d;
        best = n;
      }
    }
    return best;
  }
  private placeOf(n: number): Spot {
    const { x, y, z } = this.pastimes.stands[n]!;
    return { x, y, z };
  }
  /** Where it is off to, or null. */
  quest(p: Player): Spot | null {
    const { host, pastimes, plans } = this;
    if (!onFoot(p) || pastimes.using.has(p.id)) return null;
    const plan = plans.get(p.id);
    const resting = plan && plan.n < 0 && host.ticks < plan.till;
    if (resting) return null;
    const going = plan && plan.n >= 0;
    if (going && host.ticks < plan.till && pastimes.works(p, plan.n)) return this.placeOf(plan.n);
    const n = plan && !going ? this.fancied(p) : -1;
    if (n < 0) {
      this.rest(p);
      return null;
    }
    plans.set(p.id, { n, till: host.ticks + ticks(TRY) });
    return this.placeOf(n);
  }
  steps(p: Player): Step[] | null {
    const u = this.pastimes.using.get(p.id);
    return u ? this.carryOn(p, u) : this.arrive(p);
  }
  /** Starts on what it was off to, once it is there. */
  private arrive(p: Player): Step[] | null {
    const { pastimes, plans } = this;
    const n = plans.get(p.id)?.n ?? -1;
    if (n < 0) return null;
    const s = pastimes.stands[n]!;
    if (!within(p.body, s) || !p.body.ground || !onFoot(p)) return null;
    this.rest(p);
    if (this.worried(p, this.host.ticks - SHAKEN) || !pastimes.works(p, n)) return null;
    pastimes.start(p, n);
    return does(p, { yaw: s.yaw });
  }
  private carryOn(p: Player, u: Use): Step[] | null {
    const { host, pastimes } = this;
    if ((host.ticks + p.id) % GLANCES === 0 && this.worried(p, u.at)) {
      pastimes.stop(p.id);
      return null;
    }
    const s = pastimes.stands[u.n]!;
    const t = (host.ticks - u.at) * TICK;
    // They are never quicker than a person, and now and then too late.
    if (u.what === BITE && t > 0.35 && host.rnd() < 0.05) pastimes.press(p);
    if (t > (ENOUGH[u.what] ?? Infinity)) {
      pastimes.stop(p.id);
      return null;
    }
    const yaw = facing(s, p.body);
    return does(p, u.what === LOOK ? { yaw: yaw + Math.sin(t * 0.7) * 0.9, pitch: -0.08 } : { yaw });
  }
}

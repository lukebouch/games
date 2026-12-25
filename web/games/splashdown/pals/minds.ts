// What each small animal makes up its mind to do from one moment to the next, on the server: going along with its
// person, into whatever they ride in, flat on the ground until something dreadful has gone by, and home when it has
// nobody.
import { ticks } from '../../../engine/numbers.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import { CRAFT, type Drive } from '../fleet/drive.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import { dreadOf } from '../tempest/great.ts';
import { leaves, wayBack } from './comings.ts';
import { spotted } from './eyes.ts';
import { follows, go } from './go.ts';
import { DUCK } from './kinds.ts';
import type { One, Pack } from './pack.ts';
import { ABOARD, GROUND, newLead, newMoment, put, type Lead, type Moment, type Pal } from './pal.ts';
import { rideIn, ridesIn } from './seats.ts';
import type { Talents } from './talents.ts';
import { AWAY, BUTT, COWER, GLAD, HEEL, POINT, RIDE, ROOT, STAY, WAIT, WAY } from './told.ts';
import { carNo, caught, frameOf, placeIn, placesIn } from './train.ts';

/** Seconds from one step of each to the next: they are run every other tick. */
const DT = 2 * TICK;
/** Seconds one is gone for at the least, once it has lost its person, on an errand, and on its way home. */
const LOST = 2.2;
const ERRAND = 7;
const HOME = 6;
/** Seconds it goes on trying to come back, and to get out of sight, before it gives that up. */
const COMES_FOR = 11;
const HIDES_FOR = 12;
const LINGERS = 40;
/**
 * How near a twister or an avalanche has to be for one to lie down flat, if nobody it knows is running from it, in
 * metres.
 */
const FEARS = 26;
/** How near its person's ride it has to be to jump in, in metres. */
const BOARDS = 7;

type Mind = (o: One, p: Player, lead: Lead) => void;

export class Minds {
  private readonly pack: Pack;
  private readonly host: Host;
  private readonly talents: Talents;
  private readonly leads = new Map<number, Lead>();
  private readonly now: Moment;

  constructor(pack: Pack, talents: Talents) {
    this.pack = pack;
    this.host = pack.host;
    this.talents = talents;
    this.now = newMoment(
      pack.host.world,
      pack.all.map(o => o.pal),
    );
    this.now.dt = DT;
  }
  forgets(id: number) {
    this.leads.delete(id);
  }

  /** One step for one of them, every other tick. */
  step(o: One) {
    const { pal } = o;
    const { world, ticks: tick } = this.host;
    const p = o.by ? this.host.find(o.by) : undefined;
    if (o.act[0] === WAIT) return;
    const lead = p ? this.leadOf(o, p) : null;
    const { now } = this;
    now.tide = p && jumper(p).tide;
    now.tick = tick;
    now.act = o.act;
    now.soaked = o.wet;
    now.lead = lead;
    now.seat = p && o.act[0] === RIDE ? this.seatOf(o, p) : null;
    now.foe = p && o.act[0] === BUTT ? (this.host.find(o.act[2])?.body ?? null) : null;
    go(pal, now);
    // Nowhere to jump to, and the train is upon it: it is gone before anybody can see how, and turns up again by
    // itself.
    if (pal.here && pal.place === GROUND && !pal.leap && caught(world, pal, tick)) this.pack.vanishes(o);
    else if (!o.by) this.alone(o);
    else if (p?.alive && lead) (this.minds[o.act[0]] ?? this.along)(o, p, lead);
  }
  private leadOf({ by, pal }: One, p: Player): Lead {
    let lead = this.leads.get(by);
    if (!lead) this.leads.set(by, (lead = newLead()));
    const { x, y, z, crouch, tide } = jumper(p);
    follows(lead, this.host.world, pal.kind, { x, y, z, yaw: p.yaw, crouch }, DT, tide);
    return lead;
  }

  // ---- With nobody
  /** By where somebody went out, on its way home, or home before anybody knew. */
  private alone(o: One) {
    const { pal, home } = o;
    const { host: h, pack } = this;
    const what = o.act[0];
    if (what === STAY) {
      if (h.ticks > o.till) leaves(pack, o);
    } else if (what === WAY) {
      const late = h.ticks > o.till;
      if (late ? !spotted(h, pal) || h.ticks > o.till + ticks(LINGERS) : this.hasArrived(o) && !spotted(h, pal))
        pack.vanishes(o);
    } else if (what === AWAY && h.ticks - o.gone > ticks(HOME) && h.ticks % 30 < 2 && !spotted(h, home)) {
      pack.act(o, WAIT);
      put(pal, home.x, home.y, home.z, home.yaw);
      pal.act = o.act;
    }
  }
  private hasArrived({ pal, till }: One) {
    return pal.since > 1.5 && this.host.ticks < till;
  }

  // ---- With somebody
  /** What it goes by while it is about each thing, by act, besides going along with them. */
  private readonly minds: Partial<Record<number, Mind>> = {
    [GLAD]: o => {
      if (this.host.ticks > o.till) this.pack.act(o, HEEL);
    },
    [AWAY]: (o, p, lead) => this.returns(o, p, lead),
    [WAY]: (o, p) => this.travels(o, p),
    [RIDE]: (o, p) => this.rides(o, p),
    [BUTT]: o => {
      this.talents.butts(o);
      if (o.act[0] === BUTT && this.host.ticks > o.till) this.pack.act(o, HEEL);
    },
    [COWER]: (o, _, lead) => {
      if (this.host.ticks % 20 < 2 && (!this.dreads(o.pal) || runs(lead))) this.pack.act(o, HEEL);
    },
    [POINT]: (o, p) => {
      if (this.host.ticks > o.till || off(p, o.pal) > 17) this.pack.act(o, HEEL);
    },
    [ROOT]: (o, p) => {
      const found = Math.hypot(p.body.x - o.act[2] / 10, p.body.z - o.act[3] / 10) < 1.3;
      if (this.host.ticks > o.till || off(p, o.pal) > 17 || found) this.pack.act(o, HEEL);
    },
  };
  /** Comes back to them, once they are somewhere it can come to. */
  private returns(o: One, p: Player, lead: Lead) {
    const { ticks: now } = this.host;
    if (now - o.gone < ticks(o.owes ? ERRAND : LOST) || (now % 60 >= 2 && !this.craftOf(p))) return;
    if (!lead.on || lead.speed >= 7.5) return;
    const way = wayBack(this.pack, o, p);
    if (!way) return;
    if (o.owes) this.talents.fetched(o);
    this.pack.act(o, WAY, ...way);
    o.till = this.pack.after(COMES_FOR);
  }
  /** On its way back to them, or off on an errand until it is out of sight. */
  private travels(o: One, p: Player) {
    const { pal } = o;
    const { ticks: now } = this.host;
    const arrived = pal.since > 0.2 || now > o.till;
    if (!o.owes) {
      if (off(p, pal) < 5 || arrived) this.pack.act(o, HEEL);
      return;
    }
    if ((pal.since > 0.5 || now > o.till) && !spotted(this.host, pal)) this.pack.vanishes(o);
    else if (now > o.till + ticks(8)) {
      o.owes = false;
      this.pack.act(o, HEEL);
    }
  }
  /** Along with them, wherever they go. */
  private readonly along: Mind = (o, p, lead) => {
    const { pal } = o;
    if (this.cowers(o, lead) || this.boardsTrain(o, p) || this.boardsCraft(o, p) || this.givesUp(o)) return;
    const settled = pal.here && pal.place !== ABOARD && !pal.leap;
    if (settled && this.lays(o, p)) return;
    if (settled && lead.on && !pal.lost) this.talents.use(o, p, lead);
  };
  private cowers(o: One, lead: Lead): boolean {
    const { pal } = o;
    const settled = pal.place === GROUND && !pal.leap && !pal.swims;
    if (this.host.ticks % 20 >= 2 || !settled || runs(lead) || !this.dreads(pal)) return false;
    this.pack.act(o, COWER);
    return true;
  }
  /** Gives up on them, out of the way before it goes if anybody is looking, for as long as that is any use. */
  private givesUp(o: One): boolean {
    const { pal } = o;
    const { ticks: now } = this.host;
    if (!pal.lost) o.gone = 0;
    if (!pal.lost || now % 20 >= 2 || pal.leap) return false;
    if (!o.gone) o.gone = now;
    if (spotted(this.host, pal) && now - o.gone <= ticks(HIDES_FOR)) return false;
    this.pack.vanishes(o);
    return true;
  }
  /** Puts down whatever it has brought them, once it has their attention. */
  private lays(o: One, p: Player): boolean {
    if (!o.brings || off(p, o.pal) >= 2.6) return false;
    const stops = Math.hypot(p.body.vx, p.body.vz) < 3 || this.host.ticks > o.till + ticks(8);
    if (stops) this.talents.laysDown(o);
    return stops;
  }
  private dreads({ x, z }: Spot): boolean {
    const dread = dreadOf(this.host.world);
    return !!dread && Math.hypot(x - dread.x, z - dread.z) < Math.min(FEARS, dread.r);
  }

  // ---- In whatever they ride in
  /** Where its place is in that, just now. */
  private seatOf(o: One, p: Player): Moment['seat'] {
    const [, , ride, n] = o.act;
    if (ride < 0) return placeIn(frameOf(this.host.world, carNo(ride), this.host.ticks), carNo(ride), n);
    const craft = this.craftOf(p);
    return craft?.id === ride ? rideIn(craft, CRAFT.indexOf(craft.kind), n) : null;
  }
  /** From car to car of the train after them, and out of anything that they are no longer in. */
  private rides(o: One, p: Player) {
    const { ticks: now } = this.host;
    const ride = o.act[2];
    const car = carOf(p);
    if (ride < 0 && car >= 0) {
      if (now % 60 >= 2 || car === carNo(ride) || o.pal.leap) return;
      const n = this.roomIn(o, car);
      if (n >= 0) this.pack.act(o, RIDE, carNo(car), n);
      return;
    }
    if (this.craftOf(p)?.id !== ride) this.pack.act(o, HEEL);
  }
  /** Up into the train with them, from wherever it can run alongside. */
  private boardsTrain(o: One, p: Player): boolean {
    const { pal } = o;
    const { world, ticks: now } = this.host;
    const car = carOf(p);
    if (car < 0 || pal.kind.shoulder || now % 10 >= 2 || pal.leap) return false;
    const n = this.roomIn(o, car);
    const to = n < 0 ? null : placeIn(frameOf(world, car, now), car, n);
    if (!to || Math.hypot(to.x - pal.x, to.z - pal.z) >= BOARDS || Math.abs(to.y - pal.y) >= 4) return false;
    this.pack.act(o, RIDE, carNo(car), n);
    return true;
  }
  private boardsCraft(o: One, p: Player): boolean {
    const { pal } = o;
    if (this.host.ticks % 10 >= 2 || pal.kind.shoulder) return false;
    const craft = this.craftOf(p);
    if (!craft) return false;
    const near = Math.hypot(craft.x - pal.x, craft.z - pal.z) < BOARDS || pal.place !== GROUND;
    const places = near ? ridesIn(CRAFT.indexOf(craft.kind)) : 0;
    for (let n = 0; n < places; n++) {
      if (this.isTaken(o, craft.id, n)) continue;
      this.pack.act(o, RIDE, craft.id, n);
      return true;
    }
    return false;
  }
  /** Which of the fleet they are in, if any. */
  private craftOf(p: Player): Drive | null {
    const { drive, seat } = jumper(p);
    if (drive) return drive;
    if (!seat) return null;
    for (const q of this.host.players) {
      const other = jumper(q).drive;
      if (other?.id === seat.id) return other;
    }
    return null;
  }
  /**
   * A place in that car of the train that no other has, on the floor for choice if there are ducklings to think of, or
   * -1.
   */
  private roomIn(o: One, car: number): number {
    const places = placesIn(car);
    for (let i = 0; i < places; i++) {
      const n = o.dealt.kind === DUCK ? places - 1 - i : i;
      if (!this.isTaken(o, carNo(car), n)) return n;
    }
    return -1;
  }
  private isTaken(o: One, ride: number, n: number): boolean {
    return this.pack.all.some(q => q !== o && q.act[0] === RIDE && q.act[2] === ride && q.act[3] === n);
  }
}
/** Which car of the train they are on, or -1. */
const carOf = (p: Player): number => jumper(p).train?.on?.c ?? -1;
const off = ({ body }: Player, pal: Pal): number => Math.hypot(body.x - pal.x, body.z - pal.z);
const runs = (lead: Lead): boolean => lead.on && lead.speed > 2;

// The server's side of going down and being helped up: who is floored and for how much longer, who is drying them off,
// and the robots that come to help. Who goes down rather than out is the match's to say (match.ts).
import { IDLE, tidy } from '../../../engine/control.ts';
import type { Step } from '../../../engine/inbox.ts';
import { RUN, ticks } from '../../../engine/numbers.ts';
import { isRobot } from '../../../kit/robots.ts';
import { fixed } from '../../../shared/delta.ts';
import { TICK } from '../../../shared/protocol.ts';
import { GADGET, holding, type Control } from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { isCarried, unaided } from '../jumper.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import type { Own } from '../protocol.ts';
import { BESIDE, LEVEL, TOLD, TOWEL, lastsFor } from './rules.ts';

export type Told = {
  /** Everyone floored, FLOORED numbers each (rules.ts): their id, seconds left, and how dry, in hundredths. */
  floored: number[];
};
/** How far off a robot goes to help, in metres, and how much longer the way there is than it looks. */
const FAR = 80;
const ROUND = 1.35;
/** Ticks for which a robot that has been hit thinks of itself first. */
const STUNG = ticks(2.5);
/** Which way they look at someone at their feet. */
const DOWN = -0.7;

/** Someone floored: since when, how many ticks they have been dried for, and which robot is on its way. */
type Down = { since: number; dry: number; helper: number };
const NOBODY: number[] = fixed([]);

export const isUp = (p: Player) => p.alive && !p.fate && !jumper(p).floored;
const flat = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export class Rescue implements Part {
  private readonly host: Host;
  private readonly downs = new Map<number, Down>();
  /** Who held the button for it at their last control, and when each was last hit. */
  private readonly asking = new Set<number>();
  private readonly stung = new Map<number, number>();
  constructor(host: Host) {
    this.host = host;
  }

  /** Whether there is a friend still up, wherever they are, who could come. */
  hasFriend(p: Player) {
    return this.host.teams && this.host.players.some(o => this.areMates(p, o) && isUp(o));
  }
  private areMates(p: Player, o: Player) {
    return o !== p && o.team === p.team;
  }
  /** They go down where they are. */
  floor(p: Player) {
    const b = jumper(p);
    b.floored = lastsFor(p.downs);
    delete b.tends;
    this.asking.delete(p.id);
    this.downs.set(p.id, { since: this.host.ticks, dry: 0, helper: 0 });
  }
  /** One control as they sent it, before anything is taken off it (step.ts). */
  asks(p: Player, k: Control) {
    if (k.b & GADGET) this.asking.add(p.id);
    else this.asking.delete(p.id);
  }

  tick() {
    const { host, downs } = this;
    for (const p of host.players) this.look(p);
    for (const [id, d] of downs) {
      const p = host.find(id);
      const b = p && jumper(p);
      if (!p || !b?.floored) {
        downs.delete(id);
        continue;
      }
      const by = host.players.find(o => jumper(o).tends === id && this.asking.has(o.id) && !o.away);
      if (by) {
        if (++d.dry >= TOWEL) this.raise(p, by);
        continue;
      }
      // Left half dry, they are soon as wet as before.
      d.dry = Math.max(0, d.dry - 2);
      if (!--b.floored) host.giveUp(p);
    }
  }
  /** Notes which friend is at their feet, for as long as one is. */
  private look(p: Player) {
    const b = jumper(p);
    const o = this.downs.size && isUp(p) && unaided(b) && !isCarried(b) && !b.swim ? this.atFeet(p) : null;
    if (o) b.tends = o.id;
    else delete b.tends;
  }
  private atFeet(p: Player): Player | null {
    let best: Player | null = null;
    let near = BESIDE;
    for (const id of this.downs.keys()) {
      const o = this.host.find(id);
      if (!o || !this.areMates(p, o) || !jumper(o).floored) continue;
      const d = flat(o.body, p.body);
      if (d >= near || Math.abs(o.body.y - p.body.y) > LEVEL) continue;
      near = d;
      best = o;
    }
    return best;
  }
  private raise(p: Player, by: Player) {
    delete jumper(p).floored;
    this.downs.delete(p.id);
    this.host.helpUp(p, by);
  }

  // ---- Robots
  doused(p: Player) {
    this.stung.set(p.id, this.host.ticks);
  }
  /** Which friend a robot goes to help, ahead of anything it would pick up: the nearest it can get to in time. */
  calls(p: Player): Spot | null {
    const { downs, host } = this;
    if (!downs.size || !isUp(p)) return null;
    let best: Player | null = null;
    let near = FAR;
    for (const [id, d] of downs) {
      const o = host.find(id);
      if (!o || !this.areMates(p, o)) continue;
      const far = flat(o.body, p.body);
      if (far >= near || !this.isFor(p, o, d, far)) continue;
      near = far;
      best = o;
    }
    for (const d of downs.values()) if (d.helper === p.id) d.helper = 0;
    if (!best) return null;
    downs.get(best.id)!.helper = p.id;
    const { x, y, z } = best.body;
    return { x, y, z };
  }
  /** Whether that is for this one to do: it would be there in time, and nobody nearer is on their way. */
  private isFor(p: Player, o: Player, d: Down, far: number) {
    const { host } = this;
    const takes = (far * ROUND) / RUN;
    const { x, z } = o.body;
    if (takes > (jumper(o).floored ?? 0) * TICK || !host.inside(x, z, takes + TOWEL * TICK)) return false;
    if (host.players.some(q => q !== p && jumper(q).tends === o.id && this.asking.has(q.id))) return false;
    const other = d.helper === p.id ? undefined : host.find(d.helper);
    return !other || !isUp(other) || flat(other.body, o.body) > far + 4;
  }
  /** Beside them it gets down to it, unless there is somebody to fight first. */
  steps(p: Player): Step[] | null {
    const { tends } = jumper(p);
    const o = tends ? this.host.find(tends) : undefined;
    if (!o || !isRobot(p.id) || this.isWorried(p)) return null;
    const { x, z } = p.body;
    const yaw = Math.atan2(x - o.body.x, z - o.body.z);
    return [{ seq: 1, k: tidy({ ...IDLE, b: GADGET | holding(p.weapon.gun), yaw, pitch: DOWN }) }];
  }
  private isWorried(p: Player) {
    const { host, stung } = this;
    return host.fights(p) || host.ticks - (stung.get(p.id) ?? -Infinity) < STUNG;
  }

  out(p: Player) {
    this.downs.delete(p.id);
    this.asking.delete(p.id);
    this.stung.delete(p.id);
    delete jumper(p).tends;
  }
  view(): Told {
    const { downs, host } = this;
    if (!downs.size) return { floored: NOBODY };
    return {
      floored: [...downs].flatMap(([id, d]) => {
        const left = (jumper(host.find(id)!).floored ?? 0) * TICK;
        return [id, Math.ceil(left), Math.round((d.dry / TOWEL) * 100)];
      }),
    };
  }
  own(id: number): Partial<Own> {
    const d = this.downs.get(id);
    return d && this.host.ticks - d.since < ticks(TOLD) ? { felled: 1, by: this.host.find(id)!.by } : {};
  }
}
export const rescue = (host: Host) => new Rescue(host);

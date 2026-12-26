// Robots, who like a tune or a sit down as well as anybody, as long as nobody is about.
import { mod } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { fits } from '../../../engine/body.ts';
import { ticks } from '../../../engine/numbers.ts';
import { sees } from '../../../engine/world.ts';
import { eyeOf } from '../fight/guns.ts';
import { FIRE, IDLE, holding, tidy } from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { unaided } from '../jumper.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { POSES } from './company.ts';
import { WAYS } from './kinds.ts';
import { between, isSit, type Perches } from './perches.ts';
import type { Left, Sit } from './places.ts';

/**
 * Seconds between a robot having had enough of one thing and fancying another, how far it goes for one, how long it
 * tries, and how far off someone puts it off.
 */
const FANCY = [50, 170] as const;
const STROLL = 80;
const TRY = 45;
const WARY = 40;
/** The furthest any goes for a sit down, in metres. */
const SIT = 38;
/** How far off robots with nothing better to do hear a tune and think of joining in, in metres. */
const JOIN = 95;
/** What a robot is on its way to, if it is, and when it gives up, or thinks of something. */
type Goal = { to: Left | Sit | null; till: number };
type Steps = ReturnType<NonNullable<Part['steps']>>;

/** Whether they are on their feet, out of the water and held by nothing. */
export const onFoot = (p: Player) => {
  const b = jumper(p);
  return p.alive && unaided(b) && !b.swim && !b.line;
};
/** Where somebody's feet are when they are there. */
const feetAt = (q: Left | Sit): Spot => (isSit(q) ? { x: q.fx, y: q.fy, z: q.fz } : { x: q.x, y: q.y, z: q.z });

export class Buskers {
  private readonly host: Host;
  private readonly perches: Perches;
  private readonly places: readonly Sit[];
  private readonly goals = new Map<number, Goal>();
  constructor(host: Host, perches: Perches, places: readonly Sit[]) {
    this.host = host;
    this.perches = perches;
    this.places = places;
  }
  /** Two robots who are both at it, or on their way to be, leave each other be. */
  easy(p: Player) {
    const to = this.goals.get(p.id)?.to;
    return isRobot(p.id) && (!!jumper(p).perch || (!!to && !isSit(to)));
  }
  private worried(p: Player, since: number) {
    const { host } = this;
    const foe = (o: Player) => o !== p && o.alive && !(host.teams && o.team === p.team);
    const a = p.body;
    return (
      [...p.near.values()].some(t => t >= since) ||
      host.players.some(
        o =>
          foe(o) &&
          !this.easy(o) &&
          !jumper(o).aboard &&
          Math.hypot(o.body.x - a.x, o.body.z - a.z) < WARY &&
          sees(host.world, a.x, eyeOf(a), a.z, o.body.x, eyeOf(o.body), o.body.z),
      )
    );
  }
  /** Thinks no more of it for a while. */
  rest(p: Player) {
    this.goals.set(p.id, { to: null, till: this.host.ticks + between(this.host, FANCY) });
  }
  out(p: Player) {
    this.goals.delete(p.id);
  }

  /** Where it would like to go. */
  quest(p: Player): Spot | null {
    if (!onFoot(p) || jumper(p).perch) return null;
    const g = this.goals.get(p.id);
    const waits = !!g && this.host.ticks < g.till;
    if (g?.to && waits && !this.perches.taken(g.to)) return feetAt(g.to);
    if (!g || g.to) {
      this.rest(p);
      return null;
    }
    if (waits && !this.called(p, g)) return null;
    const next = this.fancy(p);
    if (next) this.goals.set(p.id, next);
    else this.rest(p);
    return null;
  }
  /** Whether somebody has struck up near by, and it would like to join in. */
  private called(p: Player, g: Goal) {
    const { host } = this;
    if ((host.ticks + p.id * 7) % 120 || g.till - host.ticks < ticks(12) || host.rnd() > 0.5) return false;
    return this.perches.ones().some(o => isRobot(o.id) && Math.hypot(o.x - p.body.x, o.z - p.body.z) < JOIN);
  }
  /**
   * What a robot would like to do near there: an instrument by others who are playing, any instrument, or a sit down.
   */
  private fancy(p: Player): Goal | null {
    const { host, perches } = this;
    const b = p.body;
    const off = (q: Left | Sit) => Math.hypot(q.x - b.x, q.z - b.z) + 3 * Math.abs(q.y - b.y);
    const playing = perches.ones().filter(o => isRobot(o.id));
    const wanted = (q: Left) => perches.taken(q) || [...this.goals.values()].some(g => g.to === q);
    let best: Left | Sit | null = null;
    let least = Infinity;
    for (const q of perches.left) {
      const others = playing.filter(o => Math.hypot(o.x - q.x, o.z - q.z) < 14).length;
      const d = off(q);
      if (d > (others ? JOIN : STROLL) || wanted(q) || !host.inside(q.x, q.z, 45)) continue;
      const cost = d - others * 60;
      if (cost < least) {
        least = cost;
        best = q;
      }
    }
    if (!best || (host.rnd() < 0.35 && least > 0)) {
      for (const s of this.places) {
        const d = off(s);
        if (d >= Math.min(SIT, least) || s.pose === POSES.indexOf('edge')) continue;
        if (perches.taken(s) || !host.inside(s.x, s.z, 45)) continue;
        least = d;
        best = s;
      }
    }
    return best && { to: best, till: host.ticks + ticks(TRY) };
  }

  /** What it does this tick, if it is there or as good as. */
  steps(p: Player): Steps {
    return jumper(p).perch ? this.stay(p) : this.settle(p);
  }
  private settle(p: Player): Steps {
    const { host, perches } = this;
    const b = jumper(p);
    const to = this.goals.get(p.id)?.to;
    if (!to || !b.ground || !onFoot(p)) return null;
    const { x, y, z } = feetAt(to);
    if (Math.hypot(x - b.x, z - b.z) > 1.4 || Math.abs(y - b.y) > 1.3) return null;
    this.rest(p);
    if (this.worried(p, host.ticks - 300) || perches.taken(to) || !fits(host.world, x, y + 0.03, z)) return null;
    perches.put(p, to);
    return [{ seq: 1, k: tidy({ ...IDLE, yaw: to.yaw ?? p.yaw, b: holding(p.weapon.gun) }) }];
  }
  private stay(p: Player): Steps {
    const { host, perches } = this;
    const b = jumper(p);
    const q = b.perch!;
    const at = perches.playing.get(p.id) ?? perches.seated.get(p.id);
    const thinks = (host.ticks + p.id) % 12 === 0;
    if (!at || host.ticks > at.till || (thinks && this.worried(p, at.since)) || !host.inside(b.x, b.z, 20)) {
      perches.up(p);
      this.rest(p);
      return null;
    }
    const t = host.ticks - at.since;
    const hold = holding(p.weapon.gun);
    if (q.i < 0) {
      const yaw = perches.seated.get(p.id)!.yaw + Math.sin(t * 0.01) * 0.5;
      return [{ seq: 1, k: tidy({ ...IDLE, yaw, pitch: 0, side: 0, b: hold }) }];
    }
    // It gets into its stride, and thinks again now and then.
    const n = Math.floor(t / 300) + p.id;
    const side = t % 300 === 150 ? mod(n * 7, 3) - 1 || (q.busy < WAYS - 1 ? 1 : -1) : 0;
    const flourish = t % 390 === 260 ? FIRE : 0;
    const pitch = [0, 0.3, 0, -0.3][mod(n, 4)];
    return [{ seq: 1, k: tidy({ ...IDLE, yaw: perches.left[q.i].yaw, pitch, side, b: hold | flourish }) }];
  }
}

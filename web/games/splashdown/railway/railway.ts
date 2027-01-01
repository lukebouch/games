// The server's side of the railway: when it sets off, who is on it, what lies in it and at its stations, and what water
// that hits it does. Where the train is follows from the match's ticks (plan.ts).
import { TICK } from '../../../shared/protocol.ts';
import { round } from '../../../kit/math.ts';
import { IDLE, holding, type Control } from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { balloonsOf } from '../balloons/balloons.ts';
import { BASKET, REACH } from '../balloons/shape.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { nowOf } from '../tempest/sway.ts';
import type { Day } from '../twists/days.ts';
import { NOSE, SEEDS, SOLID, TAIL, ahead, trainAt } from './cars.ts';
import { Goods } from './goods.ts';
import { BLOWN, RUNG, inWay, type Met } from './in-the-way.ts';
import { beside, inTheWay, inTunnel, nearest, newOn, on } from './line.ts';
import { passengers } from './passengers.ts';
import { Plan } from './plan.ts';
import { lay } from './rails.ts';
import { shunted } from './shunt.ts';
import { trained } from './step.ts';
import type { Itinerary, Told } from './told.ts';
import { halting } from './weather.ts';

export type { Told };
/** Before play begins it stands where it will set off from, however long that is. */
const NEVER = 1e9;
/** How fast a balloon is bumped off it, out to the side and up, in metres a second. */
const BUMP = 1.8;
const LIFTS = 2.2;
const BALLOON = { wide: BASKET.half, long: BASKET.half, low: 0, high: BASKET.tall };
/** How often things left on the line are looked for, in ticks. */
const SWEEPS = 6;
const WAGON = 3;
const FREIGHT = 4;

/** Someone whose controls are late is still carried on. */
function carryOn(host: Host, p: Player) {
  const b = jumper(p);
  if (!p.alive || !b.train?.on || b.train.t >= host.ticks) return;
  b.train = { ...b.train, t: host.ticks };
  const still: Control = { ...IDLE, b: holding(p.weapon.gun), yaw: p.yaw, pitch: p.pitch };
  trained(host.world, b, { ...p.weapon }, still);
}
/** A balloon that stands on the line or comes down on the train is bumped off it, and goes on from there. */
function bumpBalloons({ world, ticks }: Host) {
  const up = balloonsOf.get(world);
  if (!up) return;
  for (const { id, x, y, z, vx, vy, vz, c, s } of up.all()) {
    const balloon = { x, y, z, vx, vy, vz, yaw: Math.atan2(s, c), turn: 0 };
    const to = shunted(world, ticks, balloon, BALLOON, () => true);
    if (!to) continue;
    // At a tunnel mouth the train can wedge the basket under the arch while the balloon is still
    // outside. Deflect it across the track without carrying it into the tunnel.
    const rail = to.turn ? beside(x, z) : null;
    if (rail && inTunnel(rail.s, REACH)) {
      const { dx, dz } = on(rail.s, newOn());
      const along = to.vx * dx + to.vz * dz;
      to.vx -= along * dx;
      to.vz -= along * dz;
    }
    const dx = to.x - x;
    const dz = to.z - z;
    const far = Math.hypot(dx, dz) || 1;
    const more = Math.max(0, BUMP - (to.vx * dx + to.vz * dz) / far);
    up.push(id, to.vx + (dx / far) * more, Math.max(to.vy, LIFTS), to.vz + (dz / far) * more);
  }
}
/** Which of Told.knocks a ball that met that is one of, or -1. */
function knockOf({ car, box }: Met): number {
  if (box === RUNG) return 0;
  if (box === BLOWN) return 1;
  return car === WAGON && box >= SOLID.wagon.length ? 2 : -1;
}

/** `day` is what is odd about today, which goes for what the train carries too. */
export function railway(host: Host, day: Day): Part & { readonly plan: Plan } {
  const seed = Math.floor(host.rnd() * SEEDS);
  const goods = new Goods(host, day);
  let plan = new Plan(NEVER, 60 * 480, seed, host.ring);
  let all = lay(host.world, plan);
  let rails: Itinerary = [NEVER, 0, seed];
  let knocks: Told['knocks'] = [0, 0, 0];
  let going = false;
  let storm = '';
  let met: Met | null = null;
  const train = () => trainAt(plan, host.ticks);
  const robots = passengers(host, () => plan);

  function replan(to: Itinerary) {
    const [since, whole, , ...halts] = to;
    rails = to;
    plan = new Plan(since, whole, seed, host.ring, halts);
    all = lay(host.world, plan);
  }
  /** Once a twister or an avalanche has begun, it may have to stand still for that. */
  function mindWeather() {
    const { gale, slip } = nowOf(host.world) ?? {};
    let begun = '';
    if (gale) begun = `gale ${gale.id}`;
    else if (slip) begun = `slip ${slip.id}`;
    if (begun === storm) return;
    storm = begun;
    const halt = begun && halting(host.world, plan, host.ticks);
    if (halt) replan([...rails, ...halt]);
  }
  /** Sentries, tents and the like that somebody has set down on the line go the way of anything left there. */
  function clearLine() {
    const { now } = train();
    if (!now.v || host.ticks % SWEEPS) return;
    host.wash(
      () => false,
      (x, y, z) => {
        if (!inTheWay(x, y + 0.5, z, -0.4)) return false;
        const gap = ahead(now, nearest(x, z).s);
        return gap < 0.6 && gap > -NOSE - TAIL;
      },
    );
  }

  return {
    get plan() {
      return plan;
    },
    tick() {
      if (!going) replan([host.ticks - 1, Math.round(host.left / TICK) + 1, seed]);
      going = true;
      for (const p of host.players) carryOn(host, p);
      robots.tick();
      mindWeather();
      bumpBalloons(host);
      clearLine();
    },
    steps: robots.steps,
    quest: robots.quest,
    floored: p => robots.out(p),
    out(p) {
      delete jumper(p).train;
      robots.out(p);
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      met = inWay(all, train(), ox, oy, oz, dx, dy, dz, true);
      return met && met.share;
    },
    hit() {
      if (!met) return;
      const which = knockOf(met);
      if (which < 0) return;
      const more: [bell: number, whistle: number, load: number] = [...knocks];
      more[which]++;
      knocks = more;
    },
    veils: (ax, ay, az, bx, by, bz) => !!inWay(all, train(), ax, ay, az, bx - ax, by - ay, bz - az),
    lies: (x, _y, z, r) => goods.lies(train().cars[FREIGHT], x, z, r),
    view() {
      const riding: number[] = [];
      for (const p of host.players) {
        const on = p.alive ? jumper(p).train?.on : undefined;
        if (on) riding.push(p.id, on.c, round(on.at.x, 100), round(on.at.y, 100), round(on.at.z, 100));
      }
      return { rails, riding, goods: goods.told, knocks };
    },
  };
}

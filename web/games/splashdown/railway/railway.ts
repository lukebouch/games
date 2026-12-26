// The server's side of the railway: when it sets off, who is on it, what lies in it and at its stations, and what water
// that hits it does. Where the train is follows from the match's ticks (plan.ts).
import { TICK } from '../../../shared/protocol.ts';
import { fixed } from '../../../shared/delta.ts';
import { pick } from '../../../kit/math.ts';
import * as K from '../fight/messages.ts';
import type { Player } from '../fight/players.ts';
import { balloonsOf } from '../balloons/balloons.ts';
import { BASKET } from '../balloons/shape.ts';
import { KINDS, type Kind } from '../gear.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { nowOf } from '../tempest/sway.ts';
import type { Day } from '../twists/days.ts';
import { NOSE, SEEDS, SOLID, STOWED, TAIL, ahead, outOf, trainAt } from './cars.ts';
import { inTheWay, nearest } from './line.ts';
import { passengers } from './passengers.ts';
import { Plan } from './plan.ts';
import { shunted } from './shunt.ts';
import { inWay, lay, trained } from './step.ts';
import { GOODS, PLATFORM, type Told } from './told.ts';
import { halting } from './weather.ts';

export type { Told };
/** Before play begins it stands where it will set off from, however long that is. */
const NEVER = 1e9;
/** What it carries that is worth catching a train for, and what waits on the platforms. */
const FREIGHT: readonly Kind[] = [
  'goldRifle',
  'goldSniper',
  'goldMachine',
  'goldPistol',
  'rpg',
  'smock',
  'smock',
  'sentry',
  'wings',
  'boots',
  'radar',
  'jets',
  'jets',
  'hook',
  'hook',
  'blunderbuss',
  'bouncer',
  'bubbles',
  'bush',
  'sprinkler',
];
const PARCELS: readonly Kind[] = [
  'rifle',
  'machine',
  'sniper',
  'paint',
  'paint',
  'smock',
  'grenades',
  'smoke',
  'duck',
  'pad',
  'tent',
  'boots',
  'hook',
  'scuba',
  'slingshot',
];

/** How fast a balloon is bumped off it, out to the side and up, in metres a second. */
const BUMP = 1.8;
const LIFTS = 2.2;
const SIZE = { wide: BASKET.half, long: BASKET.half, low: 0, high: BASKET.tall };
/** `day` is what is odd about today, which goes for what the train carries too. */
export function railway(host: Host, day: Day): Part & { readonly plan: Plan } {
  const seed = Math.floor(host.rnd() * SEEDS);
  const goods = Array.from({ length: GOODS }, (_, i) => {
    const kind = pick(i < STOWED.length ? FREIGHT : PARCELS, host.rnd);
    return 1 + KINDS.indexOf(day.swap ? day.swap(kind, host.rnd) : kind);
  });
  let plan = new Plan(NEVER, 60 * 480, seed, host.ring);
  let all = lay(host.world, plan);
  let rails: Told['rails'] = [NEVER, 0, seed];
  let knocks: Told['knocks'] = [0, 0, 0];
  let going = false;
  let storm = '';
  let met: ReturnType<typeof inWay> = null;
  let goodsView = fixed([...goods]);
  let nowTick = -1;
  let nowPlan: Plan | null = null;
  let nowTrain: ReturnType<typeof trainAt> | null = null;
  const now = () => {
    if (nowTick !== host.ticks || nowPlan !== plan) {
      nowTick = host.ticks;
      nowPlan = plan;
      nowTrain = trainAt(plan, host.ticks);
    }
    return nowTrain!;
  };
  const cents = (n: number) => Math.round(n * 100) / 100;
  const still = (p: Player): K.Control => ({ ...K.IDLE, b: K.holding(p.weapon.gun), yaw: p.yaw, pitch: p.pitch });
  const robots = passengers(
    host,
    () => plan,
    () => all,
  );
  return {
    get plan() {
      return plan;
    },
    tick() {
      if (!going) {
        going = true;
        const since = host.ticks - 1;
        const whole = Math.round(host.left / TICK) + 1;
        plan = new Plan(since, whole, seed, host.ring);
        all = lay(host.world, plan);
        rails = [since, whole, seed];
      }
      // Someone whose controls are late is still carried on.
      for (const p of host.players) {
        if (p.alive) {
          const q = jumper(p);
          if (q.train?.on && q.train.t < host.ticks) {
            q.train = { ...q.train, t: host.ticks };
            trained(host.world, q, { ...p.weapon }, still(p));
          }
        }
      }
      robots.tick();
      // A twister or an avalanche has begun.
      const { gale, slip } = nowOf(host.world) ?? {};
      const is = gale ? `gale ${gale.id}` : slip ? `slip ${slip.id}` : '';
      if (is !== storm) {
        storm = is;
        const halt = is && halting(host.world, plan, host.ticks);
        if (halt) {
          rails = [...rails, ...halt];
          plan = new Plan(rails[0], rails[1], seed, host.ring, rails.slice(3));
          all = lay(host.world, plan);
        }
      }
      // A balloon that stands on the line or comes down on the train is bumped off it, and goes on from there.
      const up = balloonsOf.get(host.world);
      if (up) {
        for (const { id, x, y, z, vx, vy, vz, c, s } of up.all()) {
          const to = shunted(
            host.world,
            host.ticks,
            { x, y, z, vx, vy, vz, yaw: Math.atan2(s, c), turn: 0 },
            SIZE,
            () => true,
          );
          if (!to) continue;
          const dx = to.x - x;
          const dz = to.z - z;
          const l = Math.hypot(dx, dz) || 1;
          const more = Math.max(0, BUMP - (to.vx * dx + to.vz * dz) / l);
          up.push(id, to.vx + (dx / l) * more, Math.max(to.vy, LIFTS), to.vz + (dz / l) * more);
        }
      }
      // Sentries, tents and the like that somebody has set down on the line go the way of anything left there.
      const { now: n } = now();
      if (n.v && host.ticks % 6 === 0)
        host.wash(
          () => false,
          (x, y, z) => {
            if (!inTheWay(x, y + 0.5, z, -0.4)) return false;
            const gap = ahead(n, nearest(x, z).s);
            return gap < 0.6 && gap > -NOSE - TAIL;
          },
        );
    },
    steps: robots.steps,
    quest: robots.quest,
    out(p) {
      delete jumper(p).train;
      robots.out(p);
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      met = inWay(all, now(), ox, oy, oz, dx, dy, dz, true);
      return met && met.f;
    },
    hit() {
      if (!met) return;
      const n = met.box === -1 ? 0 : met.box === -2 ? 1 : met.c === 3 && met.box >= SOLID.wagon.length ? 2 : -1;
      if (n >= 0) knocks = [knocks[0] + +(n === 0), knocks[1] + +(n === 1), knocks[2] + +(n === 2)];
    },
    veils: (ax, ay, az, bx, by, bz) => !!inWay(all, now(), ax, ay, az, bx - ax, by - ay, bz - az),
    lies(x?: number, _y?: number, z?: number, r?: number) {
      const f = now().cars[4];
      const moving = f.v !== 0;
      const nearCar = r === undefined || (Math.abs(f.x - x!) <= r + 15 && Math.abs(f.z - z!) <= r + 15);
      let out: { kind: Kind; p: readonly [number, number, number]; far?: true; take(): void }[] | null = null;
      if (nearCar) {
        for (let i = 0; i < STOWED.length; i++) {
          if (goods[i]) {
            const q = outOf(f, ...STOWED[i], { x: 0, y: 0, z: 0 });
            if (r !== undefined && (Math.abs(q.x - x!) > r || Math.abs(q.z - z!) > r)) continue;
            const kind = KINDS[goods[i] - 1];
            const take = () => {
              goods[i] = 0;
              goodsView = fixed([...goods]);
            };
            (out ??= []).push({ kind, p: [q.x, q.y, q.z], take, ...(moving ? { far: true as const } : {}) });
          }
        }
      }
      for (let i = STOWED.length; i < GOODS; i++) {
        if (goods[i]) {
          const p = PLATFORM[i - STOWED.length];
          if (r !== undefined && (Math.abs(p[0] - x!) > r || Math.abs(p[2] - z!) > r)) continue;
          const kind = KINDS[goods[i] - 1];
          const take = () => {
            goods[i] = 0;
            goodsView = fixed([...goods]);
          };
          (out ??= []).push({ kind, p, take });
        }
      }
      return out ?? [];
    },
    view() {
      const riding: number[] = [];
      for (const p of host.players) {
        const on = p.alive ? jumper(p).train?.on : undefined;
        if (on) riding.push(p.id, on.c, cents(on.at.x), cents(on.at.y), cents(on.at.z));
      }
      return { rails, riding, goods: goodsView, knocks };
    },
  };
}

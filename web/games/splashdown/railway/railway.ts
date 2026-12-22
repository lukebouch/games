// The server's side of the railway: when it sets off, who is on it, what lies in it and at its stations, what paint that hits it does, and what it does to carts that are in its way. Where the train is follows from the match's ticks (plan.ts).
import { TICK } from '../../../shared/protocol.ts';
import { pick } from '../../../kit/math.ts';
import * as K from '../../paintball/protocol.ts';
import type { Player } from '../../paintball/match.ts';
import type { World } from '../../paintball/world.ts';
import type { Drive } from '../fleet/drive.ts';
import { SPEC } from '../fleet/craft.ts';
import { meet } from '../fleet/solid.ts';
import { KINDS, type Kind } from '../gear.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { CARS, NOSE, ROOF, SEEDS, SIDE, SOLID, STOWED, TAIL, ahead, into, outOf, trainAt, type Spot } from './cars.ts';
import { inTheWay, nearest } from './line.ts';
import { passengers } from './passengers.ts';
import { Plan } from './plan.ts';
import { headOf, inWay, lay, railsOf, trained } from './step.ts';
import { GOODS, PLATFORM, type Told } from './told.ts';

export type { Told };
/** Before play begins it stands where it will set off from, however long that is. */
const NEVER = 1e9;
/** What it carries that is worth catching a train for, and what waits on the platforms. */
const FREIGHT: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol', 'rpg', 'smock', 'smock', 'sentry', 'wings', 'boots', 'radar', 'jets', 'jets', 'hook', 'hook', 'blunderbuss', 'bouncer', 'bubbles', 'bush', 'sprinkler'];
const PARCELS: readonly Kind[] = ['rifle', 'machine', 'sniper', 'paint', 'paint', 'smock', 'grenades', 'smoke', 'duck', 'pad', 'tent', 'boots', 'hook', 'scuba', 'slingshot'];
const a: Spot = { x: 0, y: 0, z: 0 };

/** Someone's cart that the train has run into, thrown off the line, or null. `fits` is whether it could stand there. */
export function shunted(w: World, tick: number, q: Drive, fits: (x: number, z: number) => boolean): Drive | null {
  const all = railsOf(w); if (!all) return null;
  const t = trainAt(all.plan, tick), s = SPEC[q.kind], n = { x: 0, z: 0 }, mid = t.cars[3]; if ((q.x - mid.x) ** 2 + (q.z - mid.z) ** 2 > 32 * 32) return null;
  for (let c = 0; c < CARS.length; c++) {
    const f = t.cars[c], fore = c ? 0 : 0.45; if (q.y + s.low > f.y + ROOF || q.y + s.high < f.y + 0.35) continue;
    const deep = meet(q.x, q.z, q.yaw, s.wide, s.long, f.x + f.fx * fore, f.z + f.fz * fore, headOf(f), SIDE + 0.1, CARS[c].half + (c ? 0.3 : 0.45), n); if (!deep) continue;
    // Off to the side it is more on already, and on ahead a little if it was hit head on. Something that heavy is only nudged by a train that stands.
    into(f, q.x, q.y, q.z, a); const way = a.x < 0 ? -1 : 1, front = c === 0 && a.z < -CARS[0].half && f.v > 0.6 || c === CARS.length - 1 && a.z > CARS[c].half && f.v < -0.6, rx = -f.fz * way, rz = f.fx * way;
    if (!front) { const out = Math.max(0, q.vx * n.x + q.vz * n.z), at = [deep + 0.03, deep + 0.4].map(d => [q.x + n.x * d, q.z + n.z * d]).find(([x, z]) => fits(x, z)) ?? [q.x, q.z]; const go = Math.max(out, f.v ? 1.6 : 0); return { ...q, x: at[0], z: at[1], vx: n.x * go, vz: n.z * go }; }
    const hard = Math.abs(f.v), at = [[0.22, deep], [0.4, deep], [0.5, 0], [0.3, 0]].map(([o, d]) => [q.x + rx * o + n.x * d, q.z + rz * o + n.z * d]).find(([x, z]) => fits(x, z)) ?? [q.x, q.z];
    return { ...q, x: at[0], z: at[1], vx: f.fx * f.v * 0.9 + rx * (3.4 + hard * 0.35), vz: f.fz * f.v * 0.9 + rz * (3.4 + hard * 0.35), vy: 1.5 + hard * 0.12, turn: way * (a.z < 0 ? 1 : -1) * (1.4 + hard * 0.18) };
  }
  return null;
}

export function railway(host: Host): Part & { readonly plan: Plan } {
  const seed = Math.floor(host.rnd() * SEEDS), goods = Array.from({ length: GOODS }, (_, i) => 1 + KINDS.indexOf(pick(i < STOWED.length ? FREIGHT : PARCELS, host.rnd)));
  let plan = new Plan(NEVER, 60 * 480, seed, host.ring), all = lay(host.world, plan), rails: Told['rails'] = [NEVER, 0, seed], knocks: Told['knocks'] = [0, 0, 0], going = false, met: ReturnType<typeof inWay> = null;
  const now = () => trainAt(plan, host.ticks), cents = (n: number) => Math.round(n * 100) / 100, still = (p: Player): K.Control => ({ ...K.IDLE, b: K.holding(p.weapon.gun), yaw: p.yaw, pitch: p.pitch }), robots = passengers(host, () => plan, () => all);
  return {
    get plan() { return plan; },
    tick() {
      if (!going) { going = true; const since = host.ticks - 1, whole = Math.round(host.left / TICK) + 1; plan = new Plan(since, whole, seed, host.ring); all = lay(host.world, plan); rails = [since, whole, seed]; }
      // Someone whose controls are late is still carried on.
      for (const p of host.players) if (p.alive) { const q = jumper(p); if (q.train?.on && q.train.t < host.ticks) { q.train = { ...q.train, t: host.ticks }; trained(host.world, q, { ...p.weapon }, still(p)); } }
      robots.tick();
      // Sentries, tents and the like that somebody has set down on the line go the way of anything left there.
      const { now: n } = now(); if (n.v && host.ticks % 6 === 0) host.wash(() => false, (x, y, z) => { if (!inTheWay(x, y + 0.5, z, -0.4)) return false; const gap = ahead(n, nearest(x, z).s); return gap < 0.6 && gap > -NOSE - TAIL; });
    },
    steps: robots.steps, quest: robots.quest,
    out(p) { delete jumper(p).train; robots.out(p); },
    blocks(ox, oy, oz, dx, dy, dz) { met = inWay(all, now(), ox, oy, oz, dx, dy, dz, true); return met && met.f; },
    hit() { if (!met) return; const n = met.box === -1 ? 0 : met.box === -2 ? 1 : met.c === 3 && met.box >= SOLID.wagon.length ? 2 : -1; if (n >= 0) knocks = [knocks[0] + +(n === 0), knocks[1] + +(n === 1), knocks[2] + +(n === 2)]; },
    veils: (ax, ay, az, bx, by, bz) => !!inWay(all, now(), ax, ay, az, bx - ax, by - ay, bz - az),
    *lies() {
      const f = now().cars[4], moving = f.v !== 0;
      for (let i = 0; i < GOODS; i++) if (goods[i]) {
        const kind = KINDS[goods[i] - 1], take = () => { goods[i] = 0; };
        // Robots leave what goes by alone, and fetch it where the train stands.
        if (i < STOWED.length) { const q = outOf(f, ...STOWED[i], { x: 0, y: 0, z: 0 }); yield { kind, p: [q.x, q.y, q.z], take, ...(moving ? { far: true as const } : {}) }; } else yield { kind, p: PLATFORM[i - STOWED.length], take };
      }
    },
    view() {
      const riding: number[] = [];
      for (const p of host.players) { const on = p.alive ? jumper(p).train?.on : undefined; if (on) riding.push(p.id, on.c, cents(on.at.x), cents(on.at.y), cents(on.at.z)); }
      return { rails, riding, goods: [...goods], knocks };
    },
  };
}

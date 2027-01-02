// The server's side of what there is to drive: how each one goes on from tick to tick, and what happens when they meet
// each other, people and paint. Getting in and out is in seats.ts.
import { isRobot } from '../../../kit/robots.ts';
import { angle } from '../../../kit/math.ts';
import { fixed } from '../../../shared/delta.ts';
import type { World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { nowOf } from '../tempest/sway.ts';
import { chauffeur } from './chauffeur.ts';
import { CRAFT, HORN, type Drive } from './drive.ts';
import { Seats } from './seats.ts';
import { tideOf } from './stands.ts';
import { REACH, SEATS, besideOf, helm, levelWith, stopped, type Told } from './told.ts';
import { Traffic } from './traffic.ts';
import { Vehicles, type Vehicle } from './vehicles.ts';

export type { Told };

/**
 * Every craft of the match being played in a world, and a way to push one along, for whatever else goes about in it.
 */
export const craftOf = new WeakMap<
  World,
  { all(): readonly Drive[]; push(id: number, vx: number, vz: number): void }
>();
/** Whatever else stands or goes about in a world that people and craft bump into, told as Jumper.near has it. */
export const bulky = new WeakMap<World, () => readonly number[]>();

/** And the match's one flying carpet, which lies somewhere else every time: put out, and taken away again. */
type Carpet = { unroll(at: Spot): void; rollUp(): void };
export const fleet = (host: Host): Part & Carpet => {
  const w = host.world;
  const vehicles = new Vehicles(host);
  const { all } = vehicles;
  const seats = new Seats(host, vehicles);
  const drives = chauffeur(host, {
    count: () => all.length,
    beside(id) {
      const at = seats.beside(all[id], 0, true);
      return at && { x: at.x, y: at.y, z: at.z };
    },
    free(id) {
      const v = all[id];
      return v && !v.seats.some(Boolean) && Math.hypot(v.at.vx, v.at.vz) < 0.5 ? v.at : null;
    },
    leave: p => seats.getOut(p),
  });
  const traffic = new Traffic(host, vehicles, seats);
  let told: number[] = [];

  /** A robot that has got to what it was after takes the wheel, and one that is waited for gets in. */
  function robotGetsIn(p: Player) {
    const b = jumper(p);
    if (b.drive || b.seat || b.rail || b.aboard || b.air) return;
    const mine = all[drives.wants(p)];
    if (mine && !mine.seats.some(Boolean) && besideOf(mine.at, b.x, b.z) < REACH && levelWith(mine.at, b.y)) {
      seats.take(p, mine, 0);
      drives.set(p);
      return;
    }
    const v = seats.hailed(p);
    if (v && besideOf(v.at, b.x, b.z) < REACH + 0.6 && levelWith(v.at, b.y)) seats.take(p, v, v.seats.indexOf(0, 1));
  }

  craftOf.set(w, {
    all: () => all.map(v => v.at),
    push(id, vx, vz) {
      const v = all[id];
      if (!v.moored) vehicles.put(v, { ...v.at, vx, vz });
    },
  });
  return {
    is: 'craft',
    unroll: at => vehicles.add('carpet', at, host.rnd() * Math.PI * 2),
    rollUp() {
      if (all.at(-1)?.at.kind === 'carpet') vehicles.drop();
    },
    press: p => seats.press(p),
    reach: p => seats.reach(p),
    floored(p) {
      drives.out(p);
      if (jumper(p).drive || jumper(p).seat) seats.getOut(p);
    },
    out(p) {
      drives.out(p);
      seats.letGo(p);
    },
    heed: drives.heed,
    steps: drives.steps,
    tick() {
      if (!all.length) return;
      const more = bulky.get(w)?.() ?? [];
      const weather = { tide: tideOf(host), nature: nowOf(w), more };
      for (const p of host.players) traffic.claim(p);
      for (const v of all) traffic.goOn(v, weather);
      traffic.bumps();
      for (const v of all) traffic.shunt(v);
      for (const v of all) traffic.carryOn(v);
      for (const p of host.players) if (p.alive) traffic.tellNear(p, more);
      if (host.ticks % 10) return;
      for (const p of host.players) if (p.alive && isRobot(p.id)) robotGetsIn(p);
    },
    /** Robots walk over to someone of theirs who waits for them. */
    quest(p) {
      const v = jumper(p).seat ? null : seats.hailed(p);
      return v && { x: v.at.x, y: v.at.y, z: v.at.z };
    },
    blocks(...ball) {
      return stopped(
        all.map(v => [v.trail[0] ?? v.at, v.at.kind] as const),
        ...ball,
      );
    },
    view() {
      if (!vehicles.changed) return { fleet: told };
      vehicles.changed = false;
      told = fixed(listOf(all, host.ticks));
      return { fleet: told };
    },
  };
};
/** All there is to tell of them, as Told.fleet has it. */
function listOf(all: readonly Vehicle[], now: number): number[] {
  const fleet: number[] = [];
  for (const { at: q, seats, toot } of all) {
    fleet.push(
      CRAFT.indexOf(q.kind),
      K.mm(q.x),
      K.mm(q.y),
      K.mm(q.z),
      K.mm(angle(q.yaw)),
      K.mm(q.pitch),
      K.mm(q.roll),
      Math.round((-Math.sin(q.yaw) * q.vx - Math.cos(q.yaw) * q.vz) * 10) / 10,
      helm(q.steer, q.gas),
      (q.on & ~HORN) | (toot > now ? HORN : 0),
    );
    for (let i = 0; i < SEATS; i++) fleet.push(seats[i] ?? 0);
  }
  return fleet;
}

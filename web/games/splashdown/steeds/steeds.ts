// The server's side of the animals people ride: how each goes on from tick to tick, and how it takes paint, a bang, the
// train, or something in its way. Which there are is in stable.ts, getting on and off in saddle.ts, what those left
// alone get up to in minds.ts, and what they won't have in temper.ts.
import { angle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import type { Drive } from '../fleet/drive.ts';
import { craftOf } from '../fleet/fleet.ts';
import { meet, waterAt } from '../fleet/solid.ts';
import { keepOut, leaveTrail, sameList, tideOf } from '../fleet/stands.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { struck } from '../railway/shunt.ts';
import { spouting } from '../rides/lines.ts';
import type { Tide } from '../sea/surface.ts';
import { dreadOf } from '../tempest/great.ts';
import { onto } from '../tempest/slide.ts';
import { stirred } from '../wave/tide.ts';
import { against, leavesOf, listed, met as blocked } from './ground.ts';
import { KINDS, LIVES, RAIL, SPEC, type Name } from './kinds.ts';
import { mind } from './minds.ts';
import { AFLOAT, ALOFT, BALKS, GRAZES, UNDER, moveOn, standing, type Steed } from './move.ts';
import { stain, sting } from './paint.ts';
import { riders } from './riders.ts';
import { Saddle } from './saddle.ts';
import { OVER, Stable, type Mount } from './stable.ts';
import { REACH, besideOf, free } from './step.ts';
import { Temper } from './temper.ts';
import { met, stopped, type Told, type ToldOne } from './told.ts';

export type { Told, ToldOne };

/** How far off others are told of to whoever rides, to whoever is on foot, and to those left to themselves. */
const FAR = 14;
const CLOSE = 6;
const ABOUT = 9;
/** Ticks at rest before one is left alone. */
const SETTLE = 30;
/** How near paint lands to give the skittish a start, in metres. */
const STARTS = 2.6;
/** How heavy one must be to push craft along, and how fast it must go to put anything out of its way. */
const HEFTY = 10;
const BARGES = 3.5;
/** What everyone is told of Steed.on. The rest is only for how it moves. */
const TOLD = 255;

/** Whether it is as good as still, and can be left alone until something moves it. */
const rests = (was: Steed, q: Steed) =>
  Math.hypot(q.vx, q.vz) < 0.03 &&
  Math.abs(q.y - was.y) < 0.0005 &&
  Math.abs(q.turn) < 0.01 &&
  Math.abs(q.pitch - was.pitch) < 0.0005 &&
  !q.wild &&
  !(q.on & (ALOFT | AFLOAT));

/**
 * `only` is for trying them out: exactly these, facing north, whatever the luck of the match. They may be changed
 * later, too.
 */
export type Steeds = Part & {
  readonly all: readonly Mount[];
  only(these: readonly (readonly [kind: Name, x: number, z: number])[]): void;
  leave(p: Player): void;
};
export const steeds = (host: Host): Steeds => {
  const w = host.world;
  const { rnd } = host;
  const stable = new Stable(host);
  const { all } = stable;
  const temper = new Temper(host, stable);
  const saddle = new Saddle(host, stable, temper);
  const saddled = riders(host, {
    land: () => stable.land,
    needs: kind => OVER[kind],
    ones: () => all.map(m => m.at),
    free(id) {
      const m = all[id];
      if (!m || m.rider || m.at.wild > 0 || host.ticks <= m.sulks) return false;
      return Math.hypot(m.at.vx, m.at.vz) < 4;
    },
    leave: p => saddle.off(p),
  });
  /** The one that `blocks` last said was in a ball's way. */
  let hitOne: Mount | null = null;
  const poses: [Steed, number, boolean][] = [];
  let railed = false;
  // Now, or everybody waits for it when the first of them takes a step.
  leavesOf(w);

  /** Has robots walk round the hitching rail, once they know their way about. */
  function fenceRail() {
    if (railed || !stable.hitch || !host.guide) return;
    railed = true;
    const at = { ...stable.hitch, yaw: RAIL.yaw };
    keepOut(host.guide, at, RAIL.long + 0.4, { wide: RAIL.long, long: 0.12, high: 1, low: 0 });
  }
  /**
   * Whoever has just taken over from a robot is put right here, and whoever has stepped across into something else is
   * let go.
   */
  function claim(p: Player) {
    const b = jumper(p);
    if (!b.mount) return;
    const m = all[b.mount.id];
    if (m.rider !== p.id) {
      if (p.alive && !host.find(m.rider)) m.rider = p.id;
      else delete b.mount;
    }
    if (b.mount && (b.drive || b.seat || b.rail || b.air || b.aboard)) {
      m.at = b.mount;
      delete b.mount;
      if (m.rider === p.id) saddle.loose(m);
    }
  }

  // ---- Those left to themselves
  /** Off, away from a twister or an avalanche, and up onto whatever snow has set where it stands. */
  function heedWeather(m: Mount) {
    const { x, y, z, id, kind } = m.at;
    if (kind === 'dolphin') return;
    const dread = dreadOf(w);
    if (dread && (host.ticks + id) % 20 === 0 && Math.hypot(x - dread.x, z - dread.z) < dread.r)
      temper.scare(m, dread.x, dread.z);
    const up = { x, y, z };
    onto(w, up);
    // Snow that still comes may go from under it as well.
    if (up.y > y) stable.put(m, { ...m.at, y: up.y });
    else if (dread?.until) stable.wake(m);
  }
  /** A tick of its own, as it has a mind to. */
  function roams(m: Mount, tide: Tide | undefined, craft: () => readonly Drive[]) {
    heedWeather(m);
    // The train puts one that is in its way out of it, and it goes on by itself from there.
    const hit = struck(w, m.at, host.ticks, 0);
    if (hit) {
      stable.put(m, hit);
      temper.scare(m, hit.x - hit.vx, hit.z - hit.vz, 0.6);
    }
    const was = m.at;
    const { x, y, z } = was;
    const k = mind(host, stable, m);
    const moves = !!k.fwd || !!k.b || was.wild > 0;
    if (moves || (tide && stirred(w, tide, x, z)) || was !== m.at) stable.wake(m);
    if (m.awake) {
      const next = moveOn(w, m.at, k, tide, stable.near(x, y, z, ABOUT, m), listed(craft(), x, y, z, ABOUT), false);
      if (moves) next.on &= ~GRAZES;
      m.at = next;
      if (moves || !rests(was, next)) m.still = 0;
      else if (++m.still > SETTLE) {
        m.awake = false;
        m.at = { ...next, vx: 0, vy: 0, vz: 0, turn: 0 };
        m.trail.length = 0;
      }
    }
    if (m.at.kind === 'dolphin') comeHome(m, tide !== undefined);
  }
  /** A dolphin the great wave has left on dry land finds its own way back, once nobody is looking for it there. */
  function comeHome(m: Mount, wave: boolean) {
    const q = m.at;
    if (wave || q.on & (AFLOAT | ALOFT) || waterAt(w, q.x, q.z)) {
      m.balks = 0;
      return;
    }
    if (host.ticks % 60 || host.players.some(p => p.alive && Math.hypot(p.body.x - q.x, p.body.z - q.z) < 40)) return;
    const homes = LIVES.dolphin.homes.map(home => ({ home, at: stable.spot('dolphin', home) }));
    const to = homes.find(({ at }) => at);
    if (!to?.at) return;
    const { x, z } = to.at;
    m.home = to.home;
    stable.put(m, standing(q.id, q.kind, x, (waterAt(w, x, z)?.y ?? 0) - 1.5, z, q.yaw));
  }
  function goOn(m: Mount, tide: Tide | undefined, craft: () => readonly Drive[]) {
    // Gone, or flung off.
    const rider = stable.riderOf(m);
    if (m.rider && !(rider?.alive && jumper(rider).mount)) {
      saddle.loose(m);
      if (rider?.alive) temper.scare(m, rider.body.x, rider.body.z);
    }
    if (m.rider) {
      m.at = jumper(rider!).mount!;
      stable.wake(m);
    } else {
      roams(m, tide, craft);
    }
    if (host.ticks < m.balks) {
      if (!(m.at.on & BALKS)) m.at = { ...m.at, on: m.at.on | BALKS };
    } else if (m.at.on & BALKS && !m.awake) m.at = { ...m.at, on: m.at.on & ~BALKS };
  }

  // ---- What they run into
  /** One that is heavy and going somewhere puts lighter ones and craft out of its way. */
  function barge(m: Mount) {
    const q = m.at;
    const { mass, toss } = SPEC[q.kind];
    if (!toss || Math.hypot(q.vx, q.vz) < BARGES) return;
    for (const other of all) if (other !== m && SPEC[other.at.kind].mass < mass) shove(q, other);
    if (mass >= HEFTY) pushCraft(q);
  }
  function shove(q: Steed, other: Mount) {
    const o = other.at;
    const { wide, long } = SPEC[q.kind];
    const spec = SPEC[o.kind];
    if (Math.abs(o.x - q.x) > 5 || Math.abs(o.z - q.z) > 5 || Math.abs(o.y - q.y) > 2) return;
    if (!meet(q.x, q.z, q.yaw, wide + 0.15, long + 0.25, o.x, o.z, o.yaw, spec.wide, spec.long)) return;
    const side = (o.x - q.x) * Math.cos(q.yaw) - (o.z - q.z) * Math.sin(q.yaw) < 0 ? -1 : 1;
    const vx = q.vx * 0.8 + Math.cos(q.yaw) * side * 3;
    const vz = q.vz * 0.8 - Math.sin(q.yaw) * side * 3;
    stable.put(other, { ...o, vx, vz });
    temper.scare(other, q.x, q.z, 0.6);
  }
  function pushCraft(q: Steed) {
    const fleet = craftOf.get(w);
    const x = q.x - Math.sin(q.yaw) * 0.3;
    const z = q.z - Math.cos(q.yaw) * 0.3;
    for (const c of fleet?.all() ?? []) {
      if (Math.abs(c.x - q.x) >= 6 || Math.abs(c.z - q.z) >= 6 || Math.abs(c.y - q.y) >= 2) continue;
      const deep = against(w, q.kind, x, q.y, z, q.yaw, undefined, listed([c], q.x, q.y, q.z, 6));
      if (deep > 0 && blocked.x * q.vx + blocked.z * q.vz < 0) fleet!.push(c.id, q.vx * 0.85, q.vz * 0.85);
    }
  }
  /** Over a geyser as it goes off, whoever is on one goes up without it. */
  function gush(m: Mount) {
    if (host.ticks % 6 || !m.awake) return;
    const q = m.at;
    const up = spouting(w, q.x, q.y, q.z, host.ticks);
    if (!up) return;
    const rider = stable.riderOf(m);
    if (rider) saddle.tossed(rider, q, up);
    stable.put(m, { ...m.at, vy: 9, up: 0.1 });
    temper.scare(m, q.x + 1, q.z);
  }

  // ---- What people are told, and robots do
  /** Tells everyone which there are about them. */
  function tellNear(p: Player) {
    const b = jumper(p);
    let herd: readonly number[] | undefined;
    if (!(b.aboard || b.air || b.seat || b.drive || b.rail))
      herd = b.mount ? stable.near(b.x, b.y, b.z, FAR, all[b.mount.id]) : stable.near(b.x, b.y, b.z, CLOSE, null);
    if (sameList(b.herd, herd)) return;
    if (herd) b.herd = [...herd];
    else delete b.herd;
  }
  /** A robot that has got to the one it was after gets on. */
  function robotGetsOn(p: Player) {
    const q = all[saddled.wants(p)]?.at;
    const b = jumper(p);
    if (!q || !free(b) || Math.abs(b.y - q.y) >= 2) return;
    if (besideOf(KINDS.indexOf(q.kind), q.x, q.z, q.yaw, b.x, b.z) >= REACH) return;
    if (saddle.getOn(p, q.id)) saddled.set(p);
  }

  return {
    is: 'steed',
    all,
    only: these => stable.only(these),
    leave: p => saddle.off(p),
    press(p) {
      if (jumper(p).mount) {
        saddle.off(p);
        return true;
      }
      const id = saddle.handy(p);
      if (id < 0) return false;
      // Whether it will have them or not, that was what they asked.
      saddle.getOn(p, id);
      return true;
    },
    reach: p => (jumper(p).mount ? p.body : saddle.near(p)),
    own(id) {
      const p = host.find(id);
      const steed = p?.alive && !isRobot(id) ? saddle.handy(p) : -1;
      return steed < 0 ? {} : { steed };
    },
    out(p) {
      saddled.out(p);
      const m = stable.of(p);
      if (m) {
        m.at = jumper(p).mount!;
        saddle.loose(m);
      }
      delete jumper(p).mount;
    },
    heed: saddled.heed,
    steps: saddled.steps,
    tick() {
      if (!all.length) return;
      fenceRail();
      const tide = tideOf(host);
      let fleet: readonly Drive[] | null = null;
      const craft = () => (fleet ??= craftOf.get(w)?.all() ?? []);
      for (const p of host.players) claim(p);
      for (const m of all) goOn(m, tide, craft);
      for (const m of all) {
        if (m.awake) barge(m);
        gush(m);
      }
      for (const m of all) {
        m.hinders.update(host.guide, !m.awake && m.at.kind !== 'dolphin', m.at, SPEC[m.at.kind]);
        if (m.awake) leaveTrail(m.trail, m.at);
      }
      for (const p of host.players) if (p.alive) tellNear(p);
      if (host.ticks % 10) return;
      for (const p of host.players) if (p.alive && isRobot(p.id)) robotGetsOn(p);
    },
    blocks(...ball) {
      poses.length = 0;
      for (const m of all) poses.push([m.trail[0] ?? m.at, KINDS.indexOf(m.at.kind), m.rider > 0]);
      if (stable.hitch) poses.push([stable.hitch, KINDS.length, false]);
      const at = stopped(poses, ...ball);
      if (at !== null) hitOne = all[met.n] ?? null;
      return at;
    },
    hit(by, [x, y, z]) {
      const m = hitOne;
      if (!m) return;
      const { id } = m.at;
      stain(host, m, by, { x, y, z });
      sting(host, stable, temper, saddle, m, by, { x, y, z });
      host.did(by, 'animal', 1000 + id);
    },
    painted(_, [x, y, z]) {
      for (const m of all) {
        const q = m.at;
        if (m.rider || q.kind !== 'ostrich') continue;
        if (Math.hypot(q.x - x, q.z - z) < STARTS && Math.abs(q.y - y) < 3) temper.scare(m, x, z);
      }
    },
    boom(by, [x, y, z], reach) {
      for (const m of all) {
        const q = m.at;
        const d = Math.hypot(q.x - x, q.y + 1 - y, q.z - z);
        if (d > reach + 2) continue;
        for (let i = 0; i < 3 && d < reach * 0.9; i++)
          stain(host, m, by, {
            x: x + (q.x - x) * 0.6 + stable.span(-0.7, 0.7),
            y: q.y + rnd() * SPEC[q.kind].high,
            z: z + (q.z - z) * 0.6 + stable.span(-0.7, 0.7),
          });
        temper.scare(m, x, z);
      }
    },
    view() {
      const list: number[] = [];
      for (const { at: q, coat, rider } of all)
        list.push(
          KINDS.indexOf(q.kind) * 8 + coat,
          K.mm(q.x),
          K.mm(q.y),
          K.mm(q.z),
          K.mm(angle(q.yaw)),
          K.mm(q.pitch),
          q.on & TOLD & ~(q.kind === 'dolphin' ? 0 : UNDER),
          rider,
        );
      const { hitch } = stable;
      if (hitch) list.push(KINDS.length * 8, hitch.x, K.mm(hitch.y), hitch.z, hitch.yaw, 0, 0, 0);
      return { steeds: list, steedCoats: all.map(m => m.paint) };
    },
  };
};

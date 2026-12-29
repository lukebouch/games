// The server's side of the animals people ride: how each goes on from tick to tick, and how it takes paint, a bang, the
// train, or something in its way. Which there are is in stable.ts, getting on and off in saddle.ts, what those left
// alone get up to in minds.ts, and what they won't have in temper.ts.
import { angle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import type { Drive } from '../fleet/drive.ts';
import { craftOf } from '../fleet/fleet.ts';
import { keepOut, leaveTrail, sameList, tideOf } from '../fleet/stands.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import { leavesOf } from './ground.ts';
import { KINDS, RAIL, SPEC, type Name } from './kinds.ts';
import { UNDER, type Steed } from './move.ts';
import { stain, sting } from './paint.ts';
import { riders } from './riders.ts';
import { Saddle } from './saddle.ts';
import { OVER, Stable, type Mount } from './stable.ts';
import { REACH, besideOf, free } from './step.ts';
import { Temper } from './temper.ts';
import { Barging } from './barging.ts';
import { Ways } from './ways.ts';
import { met, stopped, type Told, type ToldOne } from './told.ts';

export type { Told, ToldOne };

/** How far off others are told of to whoever rides, and to whoever is on foot. */
const FAR = 14;
const CLOSE = 6;
/** How near paint lands to give the skittish a start, in metres. */
const STARTS = 2.6;
/** What everyone is told of Steed.on. The rest is only for how it moves. */
const TOLD = 255;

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
  const ways = new Ways(host, stable, temper, saddle);
  const barging = new Barging(host, stable, temper, saddle);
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
    floored(p) {
      saddled.out(p);
      if (jumper(p).mount) saddle.off(p);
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
      for (const p of host.players) ways.claim(p);
      for (const m of all) ways.goOn(m, tide, craft);
      for (const m of all) {
        if (m.awake) barging.barge(m);
        barging.gush(m);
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
      return { steeds: listOf(stable), steedCoats: all.map(m => m.paint) };
    },
  };
};
/** All there is to tell of them, as Told.steeds has it. */
function listOf({ all, hitch }: Stable): number[] {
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
  if (hitch) list.push(KINDS.length * 8, hitch.x, K.mm(hitch.y), hitch.z, hitch.yaw, 0, 0, 0);
  return list;
}

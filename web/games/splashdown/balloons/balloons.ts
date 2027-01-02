// The server's side of the balloons: getting in and out of one, what meets it, and robots that take one.
import type { Player } from '../fight/players.ts';
import { mm } from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import { bulky } from '../fleet/fleet.ts';
import { BASKET_AT } from '../fleet/drive.ts';
import { AGAINST, jumper, type Host, type Part } from '../parts.ts';
import type { Told as Sky } from '../skies/today.ts';
import { aeronauts } from './aeronauts.ts';
import { Flock, clothOf } from './flock.ts';
import type { Balloon } from './fly.ts';
import type { Bird } from './harm.ts';
import type { One } from './one.ts';
import { besideOf } from './step.ts';
import { last, met } from './told.ts';

export { UP } from './flock.ts';
export type { Bird } from './harm.ts';
export type { One } from './one.ts';
/**
 * Every balloon of the match being played in a world, and a way to push one along or put holes in it, for whatever else
 * goes about in it.
 */
export const balloonsOf = new WeakMap<
  World,
  {
    all(): readonly Balloon[];
    push(id: number, vx: number, vy: number, vz: number): void;
    tear(id: number, holes: number): void;
  }
>();
type Place = { x: number; z: number };

/** Whether anything of a match's own is too near a place that needs so much room round it. */
export function clearing(w: World, there: readonly (Place & { room: number })[]) {
  const taken = [
    ...there,
    ...(w.posts ?? []).map(({ x, z, r }) => ({ x, z, room: r })),
    ...(w.marks ?? [])
      .filter(m => m.is !== 'balloon')
      .map(({ x, z, kind }) => ({ x, z, room: kind === 'craft' ? 3 : 1 })),
  ];
  return (x: number, z: number, room: number) =>
    taken.every(o => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.room + room) ** 2);
}

/**
 * `there` is whatever else has been put about the island for this match, and how much room it takes, and `meet` is
 * where the balloon meet is, if it is there.
 */
export function balloons(
  host: Host,
  sky: Sky['sky'],
  there: readonly (Place & { room: number })[],
  bird?: Bird,
  meet?: Place,
): Part & { balloons: readonly One[] } {
  const w = host.world;
  const flock = new Flock(host, sky, { clear: clearing(w, there), meet, bird });
  const { all, crew, harm } = flock;
  const robots = aeronauts(host, () => all, crew);
  /** Every basket, for whoever walks or drives into one. */
  const bulk = () =>
    all.flatMap(({ at: q, now }) => [BASKET_AT, mm(q.x), mm(q.y), mm(q.z), mm(now.yaw), mm(q.vx), mm(q.vz)]);
  let baskets = bulk();
  bulky.set(w, () => baskets);
  balloonsOf.set(w, {
    all: () => all.map(c => c.at),
    push(id, vx, vy, vz) {
      const c = all[id];
      crew.put(c, { ...c.at, vx, vy, vz, tied: false, down: false });
    },
    tear: (id, holes) => harm.rip(all[id], holes),
  });

  return {
    is: 'balloon',
    balloons: all,
    press(p) {
      if (crew.of(p)) {
        crew.getOut(p);
        return true;
      }
      const c = crew.handy(p);
      if (!c) return false;
      crew.letIn(p, c);
      return true;
    },
    reach(p) {
      const { x, y, z } = p.body;
      if (crew.of(p)) return p.body;
      const c = crew.handy(p)?.at;
      if (!c) return null;
      const share = Math.max(AGAINST, besideOf(c, x, z)) / (Math.sqrt((c.x - x) ** 2 + (c.z - z) ** 2) || 1);
      return { x: x + (c.x - x) * share, y, z: z + (c.z - z) * share };
    },
    floored(p: Player) {
      crew.getOut(p);
      robots.out(p);
    },
    out(p: Player) {
      const c = crew.gone(p.id);
      const b = jumper(p);
      if (c && b.rail?.on === 'balloon') delete b.rail;
      robots.out(p);
    },
    heed: robots.heed,
    quest: robots.quest,
    /** Robots in a balloon shoot at whoever is about as they would on foot, and `robots` sees to the burner for them. */
    tick() {
      flock.tick();
      robots.tick();
      baskets = bulk();
    },
    blocks(...way) {
      return met(
        all.map(c => [c.trail[0] ?? c.now, clothOf(c)] as const),
        ...way,
      );
    },
    hit(by) {
      const c = all[last.n];
      if (c && last.cell >= 0) harm.tear(c, by.id, last.cell);
    },
    boom(by, at, reach) {
      for (const c of all) harm.blast(c, by.id, at, reach);
    },
    baits: p => robots.baits(p),
    view: () => flock.view(),
  };
}

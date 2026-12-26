// What tests of robots share: matches with them in, and a look at what only a robot itself knows.
import { mock } from 'node:test';
import type { Settings } from '../rules.ts';
import type { PaintballMatch } from '../match.ts';
import type { Robot } from '../robot.ts';
import { testYard } from '../maps/test-yard.ts';
import { guideOf } from '../../../engine/nav.ts';
import type { World } from '../../../engine/world.ts';
import { begin, field, matchOn, seeded } from './match.ts';

// They look for a way for a millisecond a tick, so by the real clock no two matches would go alike, even from one seed.
mock.method(performance, 'now', () => 0);

export const yard = testYard();
/** An open yard, and one with a wall to duck behind at x 14, z 1 to 7. */
export const open = field(undefined, -20);
export const walled = field(k => k.box(0.4, 3, 6, '#fff', 14, 0, 4), -20);

/** Outside a real match nothing gives it time to learn the map. */
export async function learn(w: World) {
  while (!guideOf(w, 200)) await new Promise(f => setTimeout(f, 11));
}

export function setup(n: number, change: Partial<Settings> = {}, w = yard, seed = 3) {
  const t = matchOn(w, n, change, seeded(seed));
  const { m } = t;
  begin(t);
  const go = (ticks: number) => {
    for (let i = 0; i < ticks && !m.phase.is('over'); i++) {
      t.tick();
      if (i % 2) m.view();
    }
  };
  const come = (id: number) => t.join(id, id - 1);
  const robots = () => m.players.filter(p => p.bot);
  return { m, go, gone: t.remove, come, robots };
}

export const crewOf = (m: PaintballMatch) => m.crew!;
type Seen = { x: number; z: number };
type Inside = {
  hand: { yaw: number };
  memory: { trace: { at: number; felt?: boolean } | null; watch: unknown; rumour: unknown; intel: Seen[] };
};
/** What only the robot itself knows. */
export const inside = (robot: Robot) => robot as unknown as Inside;
/** How far round someone at `from` looking that way would turn to face `to`. */
export function yawOf(k: { yaw: number }, from: Seen, to: Seen) {
  const off = k.yaw - Math.atan2(from.x - to.x, from.z - to.z);
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
}
/** Nobody but the robots about: the person is out, and stays out. */
export function bench(m: PaintballMatch) {
  const me = m.find(1)!;
  me.alive = false;
  me.back = 1e9;
}

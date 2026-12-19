// A proving ground for the physics tests: an empty concrete pen, cars put down moving, and a way to run them.
import * as P from './physics.ts';
import type { Arena } from './arenas.ts';
import type { Car } from './car.ts';
import type { Bale, Control } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';

export const W = 60;
/** A big concrete pen with nothing in it. */
export const pen = (more: Partial<Arena> = {}, s = W): Arena => ({ name: 'Pen', about: '', theme: 'day', w: 130, h: 130, mud: 0, walls: [{ kind: 'concrete', points: [[-s, -s], [s, -s], [s, s], [-s, s]], loop: true }], posts: [], patches: [], oil: [], ramps: [], bales: [], spawns: [], ...more });
export const car = (id: number, x: number, y: number, h: number, v = 0) => { const c = P.newCar(id, { x, y, h }); c.vx = Math.cos(h) * v; c.vy = Math.sin(h) * v; return c; };
export function run(cars: Car[], seconds: number, k: Record<number, Partial<Control>> = {}, arena = pen(), bales: Bale[] = [], edge = 0) {
  const hits: P.Hit[] = [];
  for (let i = 0; i < Math.round(seconds / TICK); i++) hits.push(...P.step(arena, cars, bales, id => ({ ...P.IDLE, ...k[id] }), { damage: 1, edge }, TICK));
  return hits;
}

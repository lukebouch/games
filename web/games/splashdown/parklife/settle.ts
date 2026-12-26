// Where someone who uses a thing in the park goes to do it: right up to it, onto a log by the fire, or in round the
// edge of the pool.
import { fits } from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import type { Host } from '../parts.ts';
import { LIGHT, SOAK, TOAST, type Doing, type Stand } from './stand.ts';

type Place = [x: number, z: number];

/** Three places on each of the two logs. */
function onLogs(s: Stand): Place[] {
  const sin = Math.sin(s.yaw);
  const cos = Math.cos(s.yaw);
  const places: Place[] = [];
  for (const x of [-1.38, 1.38]) {
    for (const z of [-0.3, 0.1, 0.5]) places.push([s.x + x * cos + z * sin, s.z - x * sin + z * cos]);
  }
  return places;
}
const roundPool = (s: Stand): Place[] =>
  Array.from({ length: 6 }, (_, i) => [
    s.x + Math.cos((i * Math.PI) / 3) * 1.1,
    s.z + Math.sin((i * Math.PI) / 3) * 1.1,
  ]);
/** A metre from the middle of it, on the side they came from. */
function besideFire(s: Stand, b: { x: number; z: number }): Place[] {
  const d = Math.hypot(b.x - s.x, b.z - s.z) || 1;
  return [[s.x + (b.x - s.x) / d, s.z + (b.z - s.z) / d]];
}
function placesFor(s: Stand, what: Doing, b: { x: number; z: number }): Place[] {
  if (what === TOAST) return onLogs(s);
  if (what === SOAK) return roundPool(s);
  if (what === LIGHT) return besideFire(s, b);
  return [[s.x, s.z]];
}

/** Puts them at the nearest place that is free, or leaves them where they are if none is. */
export function settle(host: Host, p: Player, s: Stand, what: Doing) {
  const b = p.body;
  const free = placesFor(s, what, b).filter(
    ([x, z]) =>
      fits(host.world, x, s.y + 0.02, z) &&
      host.players.every(o => o === p || !o.alive || Math.hypot(o.body.x - x, o.body.z - z) > 0.38),
  );
  if (!free.length) return;
  const far = ([x, z]: Place) => Math.hypot(x - b.x, z - b.z);
  [b.x, b.z] = free.reduce((best, place) => (far(place) < far(best) ? place : best));
  b.y = s.y;
  b.vx = b.vy = b.vz = 0;
}

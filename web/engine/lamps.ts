// What light falls on, what stands in its way, and what leaves let through.
import { LAMP_NEAR } from './numbers.ts';
import { cast, sees, type World } from './world.ts';

/** How a light shines: half how wide in radians, how far, how strongly, and how soft its edge. */
export type Lamp = { angle: number; far: number; power: number; soft: number };
export type Shining = { x: number; y: number; z: number; yaw: number; pitch: number; angle: number; far: number };
/** Whether a light at some eye falls on a point. `far` may be shorter for those who need to see more than a glint. */
export function falls(w: World, l: Shining, x: number, y: number, z: number, far = l.far): boolean {
  const dx = x - l.x;
  const dy = y - l.y;
  const dz = z - l.z;
  const d = Math.hypot(dx, dy, dz);
  const c = Math.cos(l.pitch);
  if (d > far) return false;
  return (
    d < 0.5 ||
    ((-Math.sin(l.yaw) * c * dx + Math.sin(l.pitch) * dy - Math.cos(l.yaw) * c * dz) / d > Math.cos(l.angle) &&
      sees(w, l.x, l.y, l.z, x, y, z))
  );
}
/** Whether a lamp or lantern shows someone up there. */
export const glows = (w: World, x: number, y: number, z: number) =>
  w.lamps.some(l => Math.hypot(l.x - x, l.y - y, l.z - z) < LAMP_NEAR && sees(w, l.x, l.y, l.z, x, y, z));
const days = new WeakMap<World, World>();
/** The map by day, when its lanterns hang unlit. */
export function byDay(w: World): World {
  let d = days.get(w);
  if (!d) days.set(w, (d = { ...w, lamps: w.lamps.filter(l => !l.night) }));
  return d;
}
/**
 * The colours leaves are drawn in, by the kit and on the land round about: green, autumn's, the pale ones of the
 * frontier's sagebrush and cottonwoods, the alp's larches, dwarf pines and alpenroses, and the island's birches, maples
 * and willows.
 */
export const LEAVES = new Set([
  '#3f9148',
  '#378544',
  '#4c9a48',
  '#4faa52',
  '#66bd5c',
  '#2f6b46',
  '#387a4c',
  '#2a5f45',
  '#42855a',
  '#43875a',
  '#4fa352',
  '#459a4e',
  '#d98a35',
  '#c8663a',
  '#e0a53f',
  '#e6a744',
  '#f0bf57',
  '#9fb08a',
  '#b4c49c',
  '#b5cc5a',
  '#c9d86a',
  '#dbe37c',
  '#93c050',
  '#a3cb5a',
  '#b2d465',
  '#c0dc72',
  '#cfe582',
  '#2d5638',
  '#35633f',
  '#3d6b3e',
  '#477a45',
  '#195f50',
  '#206a4a',
  '#287951',
  '#308759',
  '#549c56',
  '#247141',
  '#77b63e',
  '#276a42',
  '#7fb84a',
  '#97cc58',
  '#b4de72',
  '#b5342a',
  '#d3472f',
  '#e9683f',
  '#cf6420',
  '#e5822c',
  '#f7a243',
  '#d39a22',
  '#ebb734',
  '#ffd65c',
  '#3f8a45',
  '#55a14c',
  '#74bb58',
  '#6f9f3c',
  '#86b548',
  '#a0c95a',
  '#4fa052',
  '#6abb5c',
  '#5aa850',
]);
const leafy = new WeakMap<World, Uint8Array>();
/** Whether nothing but leaves stands between two points, so the binoculars see someone's warmth through them. */
export function throughLeaves(
  w: World,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): boolean {
  let l = leafy.get(w);
  if (!l) leafy.set(w, (l = Uint8Array.from(w.boxes, q => +LEAVES.has(q.c.toLowerCase()))));
  const d = Math.hypot(bx - ax, by - ay, bz - az);
  const dx = (bx - ax) / d;
  const dy = (by - ay) / d;
  const dz = (bz - az) / d;
  const b = w.grid.b;
  let x = ax;
  let y = ay;
  let z = az;
  let left = d;
  for (let i = 0; i < 8 && left > 0; i++) {
    const h = cast(w, x, y, z, dx, dy, dz, left);
    if (!h) return true;
    if (h.box < 0 || !l[h.box]) return false;
    // On past the far side of those leaves.
    const o = h.box * 6;
    const out = (lo: number, hi: number, p: number, v: number) =>
      v > 0 ? (hi - p) / v : v < 0 ? (lo - p) / v : Infinity;
    const t =
      Math.min(out(b[o], b[o + 3], x, dx), out(b[o + 1], b[o + 4], y, dy), out(b[o + 2], b[o + 5], z, dz)) + 0.01;
    x += dx * t;
    y += dy * t;
    z += dz * t;
    left -= t;
  }
  return left <= 0;
}

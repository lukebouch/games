// What can be seen in the dark. Robots go by it on the server, and browsers for whose names may show.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { isGun } from './physics.ts';
import { sees, type World } from './world.ts';

/** What a control's lights show of it in PlayerView.f: the flashlight, and the light on their gun while they look down it. Both may be on. */
export const shineOf = (b: number) => (b & K.LIGHT ? K.SHINING | K.glare(K.brightOf({ b })) : 0) | (b & K.GUN_LIGHT && b & K.ZOOM && isGun(K.itemOf({ b })) ? K.GUNLIT | K.gunGlare(K.gunBrightOf({ b })) : 0);
/** How a light shines: half how wide in radians, how far, how strongly, and how soft its edge. */
export type Lamp = { angle: number; far: number; power: number; soft: number };
/** Dim lights are broad and soft, and bright ones narrow to a hot spot that reaches further. A gun's light is narrower than a flashlight, and the Sniper's a pencil. */
export function lampOf(level: number, gun: G.Gun | null): Lamp {
  const t = level / (G.LEVELS - 1), wide = gun === null ? 1 : gun === G.SNIPER ? 0.16 : 0.5;
  return { angle: G.BEAM * wide * (1.25 - 0.6 * t), far: G.BEAM_FAR * (0.6 + 0.7 * t) * (gun === null ? 1 : 1.2), power: 7 * (0.35 + 1.3 * t) * (gun === null ? 1 : gun === G.SNIPER ? 1.6 : 1.25), soft: 0.95 - 0.6 * t };
}
/** The lights shown in PlayerView.f that are on: the flashlight first. */
export const lampsIn = (f: number): Lamp[] => [...f & K.SHINING ? [lampOf(K.glareOf(f), null)] : [], ...f & K.GUNLIT ? [lampOf(K.gunGlareOf(f), K.gunOf(f))] : []];
/** Whether a control is looking through the thermal binoculars. */
export const peering = (b: number) => !!(b & K.ZOOM) && K.itemOf({ b }) === G.THERMAL;
export type Shining = { x: number; y: number; z: number; yaw: number; pitch: number; angle: number; far: number };
/** Whether a light at some eye falls on a point. `far` may be shorter for those who need to see more than a glint. */
export function falls(w: World, l: Shining, x: number, y: number, z: number, far = l.far): boolean {
  const dx = x - l.x, dy = y - l.y, dz = z - l.z, d = Math.hypot(dx, dy, dz), c = Math.cos(l.pitch);
  if (d > far) return false;
  return d < 0.5 || (-Math.sin(l.yaw) * c * dx + Math.sin(l.pitch) * dy - Math.cos(l.yaw) * c * dz) / d > Math.cos(l.angle) && sees(w, l.x, l.y, l.z, x, y, z);
}
/** Whether a lamp or lantern shows someone up there. */
export const glows = (w: World, x: number, y: number, z: number) => w.lamps.some(l => Math.hypot(l.x - x, l.y - y, l.z - z) < G.LAMP_NEAR && sees(w, l.x, l.y, l.z, x, y, z));
const days = new WeakMap<World, World>();
/** The map by day, when its lanterns hang unlit. */
export function byDay(w: World): World {
  let d = days.get(w);
  if (!d) days.set(w, d = { ...w, lamps: w.lamps.filter(l => !l.night) });
  return d;
}

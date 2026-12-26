// What a robot can make out: who is in plain sight, by day or by whatever light falls on them at night.
import { BEAM_FAR } from './rules.ts';
import { gunBits } from './protocol.ts';
import { eyeOf } from '../../engine/body.ts';
import { clouded, shows } from '../../engine/robots/spots.ts';
import { baseAt } from '../../engine/world.ts';
import { falls, glows } from '../../engine/lamps.ts';
import { lampsIn } from './night.ts';
import type { PaintballMatch, Player } from './match.ts';

/** How far a flashlight shows them someone. */
const TORCH = 18;
/**
 * How far off by moonlight alone they make out someone on the move, and someone keeping still. Crouched, a little
 * nearer than that.
 */
const MOON = 16;
const STILL = 11;

/** Whether someone is in plain sight, whichever way they are facing. */
export function plain({ world: w }: PaintballMatch, { body: a }: Player, { body: b }: Player) {
  return !clouded(w, a, b) && !baseAt(w, a.x, a.y, a.z) && !baseAt(w, b.x, b.y, b.z) && shows(w, a, b);
}

/**
 * How far off they could make someone out. At night that takes a light, one they carry or one that falls on them,
 * unless they are close enough to make out by the moon, as people can.
 */
export function visible(m: PaintballMatch, p: Player, o: Player, far: number): number {
  if (!m.night || o.shine || o.fired) return far;
  const { x, y: feet, z, crouch, vx, vz } = o.body;
  const y = feet + (crouch ? 0.7 : 1.1);
  const byMoon = (Math.hypot(vx, vz) > 1 ? MOON : STILL) * (crouch ? 0.75 : 1);
  const near = Math.min(far, byMoon);
  if (Math.hypot(x - p.body.x, z - p.body.z) < near) return near;
  if (glows(m.world, x, y, z)) return far;
  return m.players.some(q => q !== o && q.alive && q.shine && isLitBy(m, q, x, y, z)) ? far : near;
}

/** Whether someone's lights fall on a point near enough for a robot to make out who is there. */
function isLitBy(m: PaintballMatch, q: Player, x: number, y: number, z: number) {
  const from = { x: q.body.x, y: eyeOf(q.body), z: q.body.z, yaw: q.yaw, pitch: q.pitch };
  return lampsIn(q.shine | gunBits(q.weapon.gun)).some(lamp =>
    falls(m.world, { ...from, ...lamp }, x, y, z, (TORCH * lamp.far) / BEAM_FAR),
  );
}

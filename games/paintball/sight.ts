// What a robot can make out: who is in plain sight, by day or by whatever light falls on them at night, a teammate in the way, and corners to see round.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { eyeOf } from './physics.ts';
import { baseAt, cast, sees, type World } from './world.ts';
import { falls, glows, lampsIn } from './night.ts';
import type { PaintballMatch, Player } from './match.ts';

export type Spot = { x: number; y: number; z: number };
/** How far a flashlight shows them someone. */
const TORCH = 18;
/** How far off by moonlight alone they make out someone on the move, and someone keeping still. Crouched, a little nearer than that. */
const MOON = 16, STILL = 11;
/** Whether someone is in plain sight, whichever way they are facing. */
export const plain = (m: PaintballMatch, p: Player, o: Player) => !baseAt(m.world, p.body.x, p.body.y, p.body.z) && !baseAt(m.world, o.body.x, o.body.y, o.body.z) && [1.5, 0.9].some(h => sees(m.world, p.body.x, eyeOf(p.body), p.body.z, o.body.x, o.body.y + (o.body.crouch ? h * 0.66 : h), o.body.z));
export const toward = (from: Spot, to: Spot) => Math.atan2(from.x - to.x, from.z - to.z);
/** How far to the right of someone facing `yaw` a spot is. */
export const across = (b: Spot, yaw: number, s: Spot) => (s.x - b.x) * Math.cos(yaw) - (s.z - b.z) * Math.sin(yaw);
/** A teammate standing in the way of paint from `p` to `o`, if any: between them, near the line, and as high as it passes. */
export function inTheWay(mates: Player[], p: Player, o: { body: Spot }): Player | undefined {
  const b = p.body, q = o.body, dx = q.x - b.x, dz = q.z - b.z, l = Math.hypot(dx, dz), eye = eyeOf(b);
  if (l < 0.1) return undefined;
  return mates.find(m => {
    const u = m.body, k = ((u.x - b.x) * dx + (u.z - b.z) * dz) / (l * l), y = eye + (q.y + 1 - eye) * k;
    return k > 0 && k < 1 && Math.abs((u.x - b.x) * dz - (u.z - b.z) * dx) / l < 0.8 && y > u.y - 0.2 && y < u.y + 2;
  });
}
/** Looks out from an eye either side of `way` for the nearest corner ahead: something close on one side and open ground just past it. Which way to look to see round it, or null. */
export function edge(w: World, x: number, y: number, z: number, way: number): number | null {
  const offs = [-0.8, -0.55, -0.3, 0, 0.3, 0.55, 0.8], far = offs.map(o => { const a = way + o, hit = cast(w, x, y, z, -Math.sin(a), 0, -Math.cos(a), 20); return hit ? hit.dist : 20; });
  let best: number | null = null, near = 10;
  for (let i = 0; i + 1 < offs.length; i++) {
    const [s, l] = far[i] < far[i + 1] ? [i, i + 1] : [i + 1, i];
    // Looks just past the edge, into where the open is.
    if (far[s] < near && far[l] > far[s] + 5) { near = far[s]; best = way + offs[l] + (offs[s] - offs[l]) * 0.3; }
  }
  return best;
}

/** How far off they could make someone out. At night that takes a light, one they carry or one that falls on them, unless they are close enough to make out by the moon, as people can. */
export function visible(m: PaintballMatch, p: Player, o: Player, far: number): number {
  if (!m.night || o.shine || o.fired) return far;
  const q = o.body, { x, z } = q, y = q.y + (q.crouch ? 0.7 : 1.1), near = Math.min(far, (Math.hypot(q.vx, q.vz) > 1 ? MOON : STILL) * (q.crouch ? 0.75 : 1));
  if (Math.hypot(x - p.body.x, z - p.body.z) < near) return near;
  if (glows(m.world, x, y, z)) return far;
  return m.players.some(q => q !== o && q.alive && q.shine && lit(m, q, x, y, z)) ? far : near;
}

/** Whether someone's lights fall on a point near enough for a robot to make out who is there. */
function lit(m: PaintballMatch, q: Player, x: number, y: number, z: number) {
  return lampsIn(q.shine | K.gunBits(q.marker.gun)).some(l => falls(m.world, { x: q.body.x, y: eyeOf(q.body), z: q.body.z, yaw: q.yaw, pitch: q.pitch, ...l }, x, y, z, TORCH * l.far / G.BEAM_FAR));
}

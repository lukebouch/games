import { clamp } from '../../kit/math.ts';
import { barrel, mounts, outline } from './hull.ts';
import { broadside, distance, gravity, heading, muzzle, rangeOf } from './physics.ts';
import type { Ship, Shot } from './rules.ts';

export const damage = 9;

/** One shell per turret that can bear. Set the range once, leaving the captain to lead the target. */
export function volley(s: Ship) {
  const way = s.angle + s.turret;
  const dx = Math.sin(way), dy = -Math.cos(way);
  const reach = rangeOf(s.elevation);
  const level = muzzle * Math.cos(s.elevation);
  const forward = 0.4 + barrel * Math.cos(s.elevation);
  const to = { x: s.x + dx * reach, y: s.y + dy * reach };
  const shots: Shot[] = [];
  for (const mount of mounts) {
    if (mount.z > 0 && !broadside(s)) continue;
    const x = s.x - Math.sin(s.angle) * mount.z + dx * forward;
    const y = s.y + Math.cos(s.angle) * mount.z + dy * forward;
    const z = mount.y + 0.54 + barrel * Math.sin(s.elevation);
    const flight = distance({ x, y }, to) / level;
    const angle = heading({ x, y }, to) + (Math.random() - 0.5) * 0.016;
    // Compensate for the different heights and positions of the mounts so the shells meet at the sight.
    const dz = gravity * flight / 2 - z / flight;
    shots.push({ id: s.id, x, y, z, age: 0, dx: level * Math.sin(angle), dy: -level * Math.cos(angle), dz });
  }
  return shots;
}

// Clip each tick's flight against the deck outline, including a little room for the shell itself.
const edges = outline.map(([x, z], i) => {
  const [u, v] = outline[(i + 1) % outline.length];
  const length = Math.hypot(u - x, v - z);
  return { x, z, nx: (z - v) / length, nz: (u - x) / length };
});
function contact(b: Shot, s: Ship, dt: number, rise: number) {
  const sin = Math.sin(s.angle), cos = Math.cos(s.angle);
  const x = (b.x - s.x) * cos + (b.y - s.y) * sin;
  const z = (b.y - s.y) * cos - (b.x - s.x) * sin;
  const dx = (b.dx * cos + b.dy * sin) * dt;
  const dz = (b.dy * cos - b.dx * sin) * dt;
  let enter = 0, leave = 1;
  // High shells can pass over a nearer ship.
  if (b.z > 4.5) {
    if (rise >= 0) return Infinity;
    enter = (4.5 - b.z) / rise;
  } else if (rise > 0) leave = Math.min(leave, (4.5 - b.z) / rise);
  for (const edge of edges) {
    const start = (x - edge.x) * edge.nx + (z - edge.z) * edge.nz + 0.3;
    const change = dx * edge.nx + dz * edge.nz;
    if (change < 0) leave = Math.min(leave, -start / change);
    else if (change > 0) enter = Math.max(enter, -start / change);
    else if (start < 0) return Infinity;
    if (enter > leave) return Infinity;
  }
  return enter;
}

/** Stop at the first hull, shore or water contact, even between ticks. */
export function advance(b: Shot, ships: Ship[], land: number[][], dt: number) {
  const speed = Math.hypot(b.dx, b.dy), step = speed * dt;
  const rise = (b.dz - gravity * dt / 2) * dt;
  let end = b.z + rise <= 0 ? -b.z / rise : Infinity;
  for (const [x, y, r] of land) {
    const along = ((x - b.x) * b.dx + (y - b.y) * b.dy) / speed;
    const across = ((x - b.x) * b.dy - (y - b.y) * b.dx) / speed;
    if (Math.abs(across) > r) continue;
    const half = Math.sqrt(r * r - across * across);
    if (along + half < 0 || along - half > step) continue;
    // A high arc can clear the coast or pass over the entire hill.
    const near = clamp(along, 0, step);
    const hill = 0.7 * (r - Math.hypot(across, along - near)) + 1;
    if (b.z + rise * near / step <= hill) end = Math.min(end, Math.max(0, along - half) / step);
  }
  let hit: Ship | undefined;
  for (const s of ships) {
    if (s.id === b.id || s.sunk || s.shield || distance(b, s) > 16 + step) continue;
    const at = contact(b, s, dt, rise);
    if (at < end) {
      hit = s;
      end = at;
    }
  }
  const t = Math.min(1, end);
  b.age += dt * t;
  b.x += b.dx * dt * t;
  b.y += b.dy * dt * t;
  b.z += rise * t;
  b.dz -= gravity * dt * t;
  return { hit, landed: end <= 1 };
}

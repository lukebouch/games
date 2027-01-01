// Collision columns omit decoration. When choosing a site, also keep it clear of the visible leaves, rails,
// machinery and lamps that a player can walk through.
import { Box3, Euler, Matrix4 } from 'three';
import { Rig } from '../../kit/three/rig.ts';
import { cast, groundAt, overlaps, waterAt, type Bounds, type Box, type World } from '../../engine/world.ts';
import { PLACES } from '../../games/splashdown/dress/places.ts';
import { partsOf } from '../../games/splashdown/dress/world.ts';
import { line, pitch } from '../../games/splashdown/parklife/models.ts';
import { HULL } from '../../games/splashdown/parklife/stand.ts';
import type { Spot } from './reach.ts';

/** A clear view of the float doesn't guarantee room for the resting rod or the slack in its line.
 * Check each piece as drawn, including the bucket and the float's line. */
export function clearCast(w: World) {
  const boats = w.marks?.filter(m => m.kind === 'craft') ?? [];
  const tip = { x: 0, y: 0, z: 0 };
  let blocked = false;
  const rig = new Rig((m, width, height, depth) => {
    if (blocked) return;
    // The rig gives the three axes of the box followed by its centre.
    const half = (i: number) => (Math.abs(m[i]) * width + Math.abs(m[i + 3]) * height + Math.abs(m[i + 6]) * depth) / 2;
    const a = half(0);
    const b = half(1);
    const c = half(2);
    blocked = overlaps(w, m[9] - a, m[10] - b, m[11] - c, m[9] + a, m[10] + b, m[11] + c);
  });
  return (p: Spot & { yaw: number }, f: Spot) => {
    // There should be water under the rod tip and a clear channel all the way to the float.
    const dx = f.x - p.x;
    const dz = f.z - p.z;
    const distance = Math.hypot(dx, dz);
    for (let d = 2.5; d < distance; d += 0.5) {
      const x = p.x + (d * dx) / distance;
      const z = p.z + (d * dz) / distance;
      if (waterAt(w, x, groundAt(w, x, z) + 0.02, z) === undefined) return false;
    }
    blocked = false;
    pitch(rig.reset().move(p.x, p.y, p.z).ry(p.yaw), 0, true, tip);
    line(rig, tip, { x: f.x, y: f.y + 0.3, z: f.z }, 0.5);
    if (blocked) return false;
    return boats.every(m => {
      if (Math.abs(m.y - f.y) > 3) return true;
      const t = Math.min(1, Math.max(0, ((m.x - p.x) * dx + (m.z - p.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(p.x + t * dx - m.x, p.z + t * dz - m.z) >= HULL + 0.5;
    });
  };
}

/** Leave space for the awning and the lemon sign above it, even under the edges of trees. */
export function fitsStall(w: World, bare: ReturnType<typeof bareGround>, p: Spot) {
  const { x, y, z } = p;
  return bare(p, 2, 3) && !overlaps(w, x - 1.8, y + 0.03, z - 1.8, x + 1.8, y + 3, z + 1.8);
}

/** The windsock on a kite stand swings over the ground, above head height. */
export function fitsKite(w: World, bare: ReturnType<typeof bareGround>, p: Spot) {
  const { x, y, z } = p;
  return bare(p, 2.35, 3.4) && !overlaps(w, x - 1.4, y + 0.03, z - 1.4, x + 1.4, y + 3.4, z + 1.4);
}

// Asphalt and centre lines on Splashdown Island, paving on Cinder Peak. All three islands mark dirt paths.
const paved = new Set(['#666b76', '#f0c94a', '#77727c', '#6a6570']);

/** Keep camps on natural ground and leave roads, trails and the ends of footbridges clear. */
export function offRoad(w: World, { x, y, z }: Spot, r: number) {
  if (Math.abs(groundAt(w, x, z) - y) > 0.1) return false;
  const { start, ids } = w.grid;
  for (let i = Math.floor(x - r); i < x + r; i++) {
    for (let k = Math.floor(z - r); k < z + r; k++) {
      const cell = (k + w.d / 2) * w.w + i + w.w / 2;
      // Boards can be flush with the ground and still occupy the approach to a bridge.
      for (let j = start[cell]; j < start[cell + 1]; j++) {
        const b = w.boxes[ids[j]];
        if (b.y0 < y + 0.05 && b.y1 > y - 0.05) return false;
      }
      const c = w.terrain.cap[cell];
      if (Math.abs(w.terrain.h[cell] - y) > 0.5) continue;
      if (paved.has(c) || w.undergrowth?.[c] === 'path') return false;
    }
  }
  return true;
}

/** The stones sit at two metres. The steps, towel rail and folded towels reach further out. */
export function fitsSpring(w: World, { x, y, z }: Spot) {
  const r = 2.85;
  if (overlaps(w, x - r, y + 0.02, z - r, x + r, y + 1.1, z + r)) return false;
  for (let i = Math.floor(x - r); i < x + r; i++) {
    for (let k = Math.floor(z - r); k < z + r; k++) {
      if (Math.abs(groundAt(w, i + 0.5, k + 0.5) - y) > 0.05) return false;
    }
  }
  return true;
}

/** Decoration is turned about the middle of its box, in the same order as engine/bake/boxes.ts. */
export function extent(b: Box): Bounds {
  const { rx, ry, rz, xFirst } = b;
  if (!rx && !ry && !rz) return b;
  const x = (b.x1 - b.x0) / 2;
  const y = (b.y1 - b.y0) / 2;
  const z = (b.z1 - b.z0) / 2;
  const turn = new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz, xFirst ? 'ZYX' : 'XYZ'));
  turn.setPosition(b.x0 + x, b.y0 + y, b.z0 + z);
  const box = new Box3();
  box.min.set(-x, -y, -z);
  box.max.set(x, y, z);
  const { min, max } = box.applyMatrix4(turn);
  return { x0: min.x, y0: min.y, z0: min.z, x1: max.x, y1: max.y, z1: max.z };
}

/** The octagonal plinth reaches 65 cm from the centre of a find, beyond the half-metre navigation grid. */
export function fitsPlinth(w: World, x: number, y: number, z: number) {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const floor = cast(w, x + 0.65 * Math.cos(a), y + 0.25, z + 0.65 * Math.sin(a), 0, -1, 0, 0.35);
    if (!floor || Math.abs(floor.y - y) > 0.05) return false;
  }
  return true;
}

/** The same pickup and supply sites are used in every match, even under the castle or the octopus. */
export function allSeasons(w: World) {
  return PLACES.flatMap(p => p.states.flatMap(s => partsOf(s, w).boxes));
}

export function bareGround(w: World, extra: readonly Box[] = []) {
  const byMetre = new Map<number, Bounds[]>();
  const key = (x: number, z: number) => x + w.w * z;
  const add = (box: Box) => {
    // Animated pieces such as the jellies in the maze have invisible solid boxes.
    if (box.deco && box.hide) return;
    const q = extent(box);
    for (let x = Math.floor(q.x0); x <= q.x1; x++) {
      for (let z = Math.floor(q.z0); z <= q.z1; z++) {
        const k = key(x, z);
        const list = byMetre.get(k);
        if (list) list.push(q);
        else byMetre.set(k, [q]);
      }
    }
  };
  for (const box of w.boxes) if (box.deco) add(box);
  for (const box of extra) add(box);
  return (p: Spot, r: number, height = 1.8) => {
    for (let x = Math.floor(p.x - r); x <= p.x + r; x++) {
      for (let z = Math.floor(p.z - r); z <= p.z + r; z++) {
        for (const q of byMetre.get(key(x, z)) ?? []) {
          if (
            q.x1 > p.x - r &&
            q.x0 < p.x + r &&
            q.z1 > p.z - r &&
            q.z0 < p.z + r &&
            q.y1 > p.y + 0.07 &&
            q.y0 < p.y + height
          )
            return false;
        }
      }
    }
    return true;
  };
}

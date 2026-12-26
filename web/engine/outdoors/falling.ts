// Leaves, petals and snow coming down near the camera, and the fireflies that take the place of leaves and petals at
// night.
import type { Vector3 } from 'three';
import type { Rig } from '../../kit/three/rig.ts';
import { hash } from '../kit.ts';
import { groundAt, lieAt, type Box, type World } from '../world.ts';

/** A tree by the underside of its leaves, and the ground below. */
type Tree = { x: number; y: number; z: number; floor: number; seed: number };
/** The same in blossom, and how far the blossom reaches to each side. */
type Blossom = Tree & { hx: number; hz: number };

const seedAt = (x: number, z: number, n: number) => hash(Math.round(x * 10), Math.round(z * 10), n);
export function treeOf(b: Box): Tree {
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  return { x, y: b.y0, z, floor: b.y0 - 4.8 * (b.x1 - b.x0), seed: seedAt(x, z, 8) };
}
export function blossomOf(b: Box, w: World): Blossom {
  const x = (b.x0 + b.x1) / 2;
  const z = (b.z0 + b.z1) / 2;
  const floor = Math.min(b.y0 - 0.5, lieAt(w, x, z));
  return { x, y: b.y0, z, floor, seed: seedAt(x, z, 9), hx: (b.x1 - b.x0) / 2, hz: (b.z1 - b.z0) / 2 };
}

/** Farther off than this nothing comes down from a tree. */
const NEAR = 32;
/** How big what is by a tree is, from 0 at `NEAR` to 1. */
function nearness({ x, z }: Tree, eye: Vector3) {
  const distance = (x - eye.x) ** 2 + (z - eye.z) ** 2;
  return distance > NEAR ** 2 ? 0 : Math.min(1, (NEAR ** 2 - distance) / 420);
}
const cube = (r: Rig, size: number, c: string, x: number, y: number, z: number) =>
  r.reset().box(size, size, size, c, x, y, z);
/** Too small to be worth drawing. */
const SPECK = 0.005;

export function firefly(r: Rig, tree: Tree, eye: Vector3, t: number) {
  const { x, z, floor, seed } = tree;
  const a = seed * 53;
  const size = nearness(tree, eye) * 0.052 * Math.max(0, Math.sin(t * 2.5 + a));
  if (size <= SPECK) return;
  cube(
    r,
    size,
    '#fff584',
    x + 2 * Math.cos(t * 0.6 + a),
    floor + 1.25 + 0.55 * Math.sin(t + a),
    z + 2 * Math.sin(t * 0.7 + a),
  );
}
export function leaf(r: Rig, tree: Tree, eye: Vector3, t: number) {
  const near = nearness(tree, eye);
  if (!near) return;
  const { x, y, z, floor, seed } = tree;
  const a = seed * 53;
  const turn = (t / (7 + seed * 5) + seed) % 1;
  if (turn > 0.56) return;
  const u = turn / 0.56;
  const size = near * 0.15 * Math.min(1, u * 10, (1 - u) * 8);
  r.reset().move(
    x + 1.75 + 1.8 * u + 0.5 * Math.sin(t * 2 + a),
    y + (floor - y) * u,
    z + 1.4 * Math.cos(a) + 0.55 * Math.sin(t * 1.4 + a),
  );
  r.ry(t * 2 + a)
    .rx(Math.sin(t * 4 + a))
    .box(size, size * 0.16, size * 0.62, seed < 0.5 ? '#9dc74a' : '#d9b54c');
}

/** Three to a tree, each on its own clock, so only two or three are ever falling at once. */
const PETALS = 3;
export function petals(r: Rig, tree: Blossom, eye: Vector3, t: number, night: boolean) {
  const near = nearness(tree, eye);
  if (!near) return;
  for (let i = 0; i < PETALS; i++) {
    if (night) blossomLight(r, tree, near, t, i);
    else petal(r, tree, near, t, i);
  }
}
function blossomLight(r: Rig, { x, z, hx, hz, floor, seed }: Blossom, near: number, t: number, i: number) {
  const a = seed * 53 + i * 2.1;
  const size = near * 0.05 * Math.max(0, Math.sin(t * 2.1 + a));
  if (size <= SPECK) return;
  cube(
    r,
    size,
    i % 2 ? '#ffd27a' : '#ffbf5e',
    x + hx * 0.8 * Math.cos(a) + 1.4 * Math.cos(t * 0.5 + a),
    floor + 1.1 + 0.5 * Math.sin(t * 0.8 + a),
    z + hz * 0.8 * Math.sin(a) + 1.4 * Math.sin(t * 0.6 + a),
  );
}
function petal(r: Rig, { x, y, z, hx, hz, floor, seed }: Blossom, near: number, t: number, i: number) {
  const a = seed * 53 + i * 2.1;
  const turn = (t / (6 + seed * 4 + i) + seed + i * 0.33) % 1;
  if (turn > 0.7) return;
  const u = turn / 0.7;
  const size = near * 0.11 * Math.min(1, u * 10, (1 - u) * 8);
  const sway = Math.sin(t * 2.3 + a);
  r.reset().move(
    x + hx * 0.8 * Math.cos(a) + 1.2 * u + 0.45 * sway,
    y + (floor - y) * u,
    z + hz * 0.8 * Math.sin(a) + 0.4 * Math.cos(t * 1.7 + a),
  );
  r.ry(t * 1.5 + a)
    .rx(0.9 * sway)
    .rz(0.5 * Math.sin(t * 3.1 + a))
    .box(size, size * 0.12, size * 0.8, i ? '#ffc4d8' : '#ff9fc0');
}

/**
 * Snow from a box's top through its footprint. A flake for every few square metres, each on its own clock, falling
 * slowly and carried east on the wind, turning as it goes.
 */
export function snow(r: Rig, b: Box, w: World, eye: Vector3, t: number) {
  const wide = b.x1 - b.x0;
  const deep = b.z1 - b.z0;
  const middle = Math.hypot((b.x0 + b.x1) / 2 - eye.x, (b.z0 + b.z1) / 2 - eye.z);
  const distance = middle - Math.max(wide, deep) / 2;
  if (distance > 45) return;
  const near = Math.min(1, (45 - distance) / 12);
  const flakes = Math.min(40, Math.max(6, Math.round((wide * deep) / 5)));
  const fall = b.y1 - b.y0;
  for (let i = 0; i < flakes; i++) {
    const a = hash(Math.round(b.x0), Math.round(b.z0), i);
    const c = hash(i, Math.round(b.y0), 31);
    const long = fall / (0.7 + 0.4 * c);
    const u = (t / long + a) % 1;
    const lap = Math.floor(t / long + a);
    const x = b.x0 + wide * hash(lap, i, 32) + u * long * 0.55 + 0.4 * Math.sin(t * 1.3 + a * 20);
    const z = b.z0 + deep * hash(lap, i, 33) + u * long * 0.12 + 0.3 * Math.cos(t * 1.1 + c * 20);
    const y = b.y1 - fall * u;
    if (y < groundAt(w, x, z)) continue;
    const size = near * (0.08 + 0.05 * c) * Math.min(1, u * 12, (1 - u) * 12);
    r.reset()
      .move(x, y, z)
      .ry(t * 1.7 + a * 9)
      .rx(t * 1.1 + c * 7)
      .box(size, size, size, c < 0.5 ? '#ffffff' : '#eef5ff');
  }
}

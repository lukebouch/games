// The paint on an animal, which stays where it landed: blobs over whichever box of its body each ball met.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Block, Pose } from './bones.ts';

/** Which way a side of it faces: out to the left or right, up, or ahead or behind. */
const ACROSS = 0;
const UP = 1;
const ALONG = 2;
/** The splat being drawn: which way the side it hit faces and which end of that, where it is, and what colour. */
const splat = { faces: ACROSS, end: 1, x: 0, y: 0, z: 0, out: 0, c: '' };

/** How far a place is outside of one of its blocks, along one axis. */
const past = (at: number, mid: number, size: number) => Math.max(0, Math.abs(at - mid) - size / 2);
const inside = (at: number, mid: number, half: number) => Math.max(mid - half, Math.min(mid + half, at));

/** How far off `b` the splat is, seen square on to the side it hit. */
function missesBy(b: Block): number {
  const { faces, x, y, z } = splat;
  const ox = past(x, b[4], b[0]);
  const oy = past(y, b[5], b[1]);
  const oz = past(z, b[6], b[2]);
  if (faces === ACROSS) return oy + oz;
  return faces === UP ? ox + oz : ox + oy;
}
/** How far out the side of `b` is that faces the way it came from. */
function faceOf(b: Block): number {
  const { faces, end } = splat;
  if (faces === ACROSS) return end * b[4] + b[0] / 2;
  return faces === UP ? b[5] + b[1] / 2 : end * b[6] + b[2] / 2;
}
/** Finds the block that it is on: the nearest, and of those the furthest out. False if there is none. */
function land(skin: readonly Block[], size: number): boolean {
  let best = Infinity;
  let hit: Block | null = null;
  splat.out = 0;
  for (const b of skin) {
    const off = missesBy(b);
    const face = faceOf(b);
    if (off < best - 1e-6 || (off <= best + 1e-6 && face > splat.out)) {
      best = off;
      splat.out = face;
      hit = b;
    }
  }
  if (!hit) return false;
  splat.x = inside(splat.x, hit[4], Math.max(0, hit[0] / 2 - size * 0.4));
  splat.y = inside(splat.y, hit[5], Math.max(0, hit[1] / 2 - size * 0.4));
  splat.z = inside(splat.z, hit[6], Math.max(0, hit[2] / 2 - size * 0.4));
  return true;
}
/** One blob of it, `w` by `h` and `thick`, moved `dw` and `dh` along the side it is on. */
function daub(r: Rig, w: number, h: number, thick: number, dw: number, dh: number) {
  const { faces, end, x, y, z, out, c } = splat;
  if (faces === ACROSS) r.box(thick * 2, h, w, c, end * out, y + dh, z + dw);
  else if (faces === UP) r.box(h, thick * 2, w, c, x + dh, out, z + dw);
  else r.box(w, h, thick * 2, c, x + dw, y + dh, end * out);
}

/**
 * Draws the paint on it over `skin`, the blocks a ball meets, whose places are from `base` metres over the ground.
 * `size` is how long, wide and high the kind is, and `blob` how big a splat of it is.
 */
export function coat(
  r: Rig,
  p: Pose,
  skin: readonly Block[],
  base: number,
  [long, wide, high]: readonly [number, number, number],
  blob = Math.min(0.4, 0.03 + 0.2 * high),
) {
  const a = blob * (p.far ? 1.25 : 1);
  for (let i = 0; i < p.coat.length; i++) {
    const n = p.coat[i];
    const side = (n >> 5) & 7;
    const u = (((n >> 8) & 15) / 15 - 0.5) * 0.92;
    const v = (((n >> 12) & 15) / 15 - 0.5) * 0.92;
    splat.c = p.paint(n & 31);
    splat.end = side === 0 || side === 4 ? -1 : 1;
    // Where it is on the two of its axes that lie in the side it hit.
    splat.x = 0;
    splat.y = (v + 0.5) * high - base;
    splat.z = u * long;
    if (side === 2) {
      splat.faces = UP;
      splat.x = v * wide;
    } else if (side > 2) {
      splat.faces = ALONG;
      splat.x = (((i * 0.37) % 1) - 0.5) * wide * 0.6;
    } else splat.faces = ACROSS;
    if (!land(skin, a)) return;
    // A blob, longer one way than the other, with a drop flung off it and a run down the side. Each lies a hair over
    // the last, so that none fight.
    const k = 0.8 + ((n * 13) % 7) / 14;
    const f = i % 2 ? 1 : -1;
    const on = 0.024 + (i % 5) * 0.007;
    daub(r, a * k * 1.2, a * k * 0.86, on, 0, 0);
    if (p.far) continue;
    daub(r, a * k * 0.8, a * k * 1.24, on + 0.003, a * 0.06 * f, 0);
    if (i % 3) daub(r, a * k * 0.3, a * k * 0.3, on, a * 0.86 * f, a * 0.52);
    if (splat.faces !== UP && i % 2) daub(r, a * 0.22, a * k * 0.8, on + 0.004, a * -0.24 * f, a * -0.7);
  }
}

// The ducklings behind a duck: each goes after the one before it, and hops up and down whatever steps she takes one at
// a time.
import { angle } from '../../../kit/math.ts';
import { mix } from '../wildlife/bones.ts';
import type { About } from './moves.ts';
import { ABOARD, type Pal, type Spot } from './pal.ts';

/**
 * One duckling: where it is, how far it has gone and how fast, how high it hops from, and how much of that it has done.
 */
export type Chick = Spot & { yaw: number; gone: number; speed: number; from: number; hop: number };
/** The most that come after any, and how big a gap each keeps, in metres. */
const MOST = 5;
const GAP = 0.36;
/** One further than that from the one before it has been left behind for good, and is put where it should be. */
const LOST = 7;

/** Has them come along behind her, `dt` seconds on, all anew if it is the first time. */
export function trails(brood: Chick[], p: Pal, about: About, dt: number, first: boolean) {
  while (brood.length < MOST) {
    const i = brood.length;
    brood.push({ x: p.hx, y: p.hy, z: p.hz, yaw: p.yaw, gone: i * 0.1, speed: 0, from: p.hy, hop: 1 });
  }
  if (p.place === ABOARD || p.leap?.to === ABOARD) {
    for (let i = 0; i < brood.length; i++) huddles(brood[i], i, p);
    return;
  }
  mother.x = p.hx;
  mother.y = p.hy;
  mother.z = p.hz;
  for (let i = 0; i < brood.length; i++) follows(brood, i, p, about, dt, first);
}
/** Where the first of them follows. */
const mother: Spot = { x: 0, y: 0, z: 0 };
/** In anything that goes along they sit close round her, two and two. */
function huddles(c: Chick, i: number, p: Pal) {
  const side = i % 2 ? 0.21 : -0.21;
  const back = p.kind.long + 0.08 + 0.24 * (i >> 1);
  c.x = p.x + Math.sin(p.yaw) * back + Math.cos(p.yaw) * side;
  c.z = p.z + Math.cos(p.yaw) * back - Math.sin(p.yaw) * side;
  stands(c, p.y, p.yaw);
}
function stands(c: Chick, y: number, yaw: number) {
  c.y = c.from = y;
  c.hop = 1;
  c.yaw = yaw;
  c.speed = 0;
}
/** Number `i` goes after the one before it, and no nearer than it has to. */
function follows(brood: Chick[], i: number, p: Pal, about: About, dt: number, first: boolean) {
  const c = brood[i];
  const { x, y, z } = i ? brood[i - 1] : mother;
  const gap = i ? GAP : GAP * 1.35;
  const left = first || Math.sqrt((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z)) > LOST;
  if (left) {
    const a = p.yaw + Math.sin(i * 2) * 0.3;
    c.x = x + Math.sin(a) * gap;
    c.z = z + Math.cos(a) * gap;
    stands(c, about.floor(c.x, c.z, y), p.yaw);
  }
  // While she sits they have a look about, never far.
  const roams = p.still > 2 && p.speed < 0.1 ? 0.3 : 0;
  const dx = x + roams * Math.sin(about.t * 0.5 + i * 2.1) - c.x;
  const dz = z + roams * Math.cos(about.t * 0.43 + i * 1.7) - c.z;
  const d = left && !roams ? gap : Math.sqrt(dx * dx + dz * dz);
  const short = Math.max(0, d - gap * (roams ? 0.8 : 1));
  const by = Math.min(short, (3 + short * 9) * dt);
  const moves = by > 1e-4;
  if (moves) {
    c.x += (dx / d) * by;
    c.z += (dz / d) * by;
    c.gone += by;
    c.yaw += angle(Math.atan2(-dx, -dz) - c.yaw) * Math.min(1, dt * 11);
  }
  c.speed += (by / Math.max(dt, 1e-3) - c.speed) * Math.min(1, dt * 14);
  if (c.hop < 1) {
    c.hop = Math.min(1, c.hop + dt / (0.26 + 0.1 * Math.abs(c.y - c.from)));
    return;
  }
  // Up or down whatever step she took.
  const from = Math.abs(y - c.y) < 0.7 ? y : c.y;
  const to = about.far && !moves ? c.y : about.floor(c.x, c.z, Math.max(c.y, from));
  if (Math.abs(to - c.y) > 0.09) {
    c.from = c.y;
    c.hop = 0;
  }
  c.y = to;
}
/** How high it is as it is drawn: over its own feet, halfway through a hop. */
export function heightOf({ y, from, hop }: Chick): number {
  if (hop >= 1) return y;
  return mix(from, y, hop) + 4 * (0.12 + Math.max(0, y - from) * 0.35) * hop * (1 - hop);
}

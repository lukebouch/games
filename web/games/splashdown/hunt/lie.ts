// Where a match's clues are to be come by, and which of the places worth a sketch (views.ts) each leads to.
import { round } from '../../../kit/math.ts';
import type { Placed } from '../../../engine/level.ts';
import { fits } from '../../../engine/body.ts';
import { cast, groundAt, type World } from '../../../engine/world.ts';
import { SAND, cellAt, depthAt, type Land } from '../wildlife/land.ts';
import { dressed, type View } from './views.ts';

export type Lie = { x: number; y: number; z: number; yaw: number };
/** Metres between two clues at the least, and how far over the ground one is pinned. */
export const APART = 75;
export const PIN = 1.5;
const TRIES = 4000;
const clear = (x: number, z: number, not: readonly { x: number; z: number }[]) =>
  not.every(o => Math.hypot(o.x - x, o.z - z) > APART);
/** How high the sea stands at rest: whatever most of the water there is does. */
export function seaOf(w: World): number {
  let y = 0;
  let most = 0;
  for (const q of w.water) {
    const a = (q.x1 - q.x0) * (q.z1 - q.z0);
    if (a > most) {
      most = a;
      y = q.y;
    }
  }
  return y;
}
/** Whether any of the metres round one, that many away, will do. */
const anyRound = (l: Land, c: number, n: number, will: (c: number) => boolean) => {
  for (const o of [n, -n, n * l.w, -n * l.w]) {
    if (c + o >= 0 && c + o < l.y.length && will(c + o)) return true;
  }
  return false;
};

/** In the sea, no further out than somebody can wade, off a beach they can walk down. */
export function adrift(w: World, l: Land, rnd: () => number, not: readonly { x: number; z: number }[]): Lie | null {
  const sea = seaOf(w);
  for (let i = 0; i < TRIES; i++) {
    const c = Math.floor(rnd() * l.y.length);
    const deep = sea - l.y[c];
    if (Math.abs(l.water[c] - sea) > 0.05 || deep < 0.35 || deep > 1.15 || l.head[c] < 60) continue;
    const x = (c % l.w) + 0.5 - l.w / 2;
    const z = Math.floor(c / l.w) + 0.5 - l.d / 2;
    if (
      Math.abs(x) > l.w / 2 - 6 ||
      Math.abs(z) > l.d / 2 - 6 ||
      !clear(x, z, not) ||
      !(anyRound(l, c, 2, dry) || anyRound(l, c, 3, dry)) ||
      dressed(w, x, sea - 0.3, z, 0.8)
    )
      continue;
    return { x, y: sea, z, yaw: round(rnd() * 6.28, 100) };
  }
  return null;
  function dry(c: number) {
    return l.of[c] === SAND && depthAt(l, c) === 0 && l.wide[c] >= 1 && l.y[c] - sea < 1.6;
  }
}
/** On a beach, with room to run about in and the sea near by. */
export function beach(w: World, l: Land, rnd: () => number, not: readonly { x: number; z: number }[]): Lie | null {
  const sea = seaOf(w);
  const wet = (c: number) => Math.abs(l.water[c] - sea) < 0.05 && l.water[c] > l.y[c];
  for (let i = 0; i < TRIES; i++) {
    const c = Math.floor(rnd() * l.y.length);
    if (
      l.of[c] !== SAND ||
      depthAt(l, c) > 0 ||
      l.wide[c] < 3 ||
      l.head[c] !== 255 ||
      l.y[c] - sea > 2.5 ||
      !(anyRound(l, c, 5, wet) || anyRound(l, c, 9, wet))
    )
      continue;
    const x = (c % l.w) + 0.5 - l.w / 2;
    const z = Math.floor(c / l.w) + 0.5 - l.d / 2;
    if (clear(x, z, not) && !dressed(w, x, l.y[c], z, 0.8)) return { x, y: l.y[c], z, yaw: 0 };
  }
  return null;
}
/** On the face of one of the park's signs, to one side, where somebody can stand in front of it. */
export function pinned(
  w: World,
  l: Land,
  pieces: readonly Placed[],
  rnd: () => number,
  not: readonly { x: number; z: number }[],
): Lie | null {
  const signs = pieces.filter(p => p.piece === 'park-sign');
  for (let i = 0; i < 60 && signs.length; i++) {
    const p = signs[Math.floor(rnd() * signs.length)];
    const yaw = (-(p.turn ?? 0) * Math.PI) / 2 + (rnd() < 0.5 ? Math.PI : 0);
    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);
    const side = (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.5);
    const x = p.x + nz * side;
    const z = p.z - nx * side;
    const c = cellAt(l, x + nx * 1.4, z + nz * 1.4);
    const y = groundAt(w, x + nx * 1.4, z + nz * 1.4);
    if (!clear(p.x, p.z, not) || c < 0 || l.wide[c] < 1 || depthAt(l, c) > 0 || Math.abs(l.y[c] - y) > 0.3) continue;
    const fx = x + nx * 1;
    const fz = z + nz * 1;
    const foot = groundAt(w, fx, fz);
    if (Math.abs(foot - y) > 0.55 || ![0.9, 1, 1.1].every(d => fits(w, x + nx * d, foot + 0.02, z + nz * d))) continue;
    const hit = cast(w, x + nx * 1.6, y + PIN, z + nz * 1.6, -nx, 0, -nz, 1.7);
    if (hit && hit.dist > 1.35 && hit.dist < 1.6 && !dressed(w, x + nx * 0.9, y, z + nz * 0.9, 0.7))
      return {
        x: round(x + nx * (1.61 - hit.dist), 100),
        y: round(y + PIN, 100),
        z: round(z + nz * (1.61 - hit.dist), 100),
        yaw: round(yaw, 100),
      };
  }
  return null;
}

/**
 * Metres of the way to a cross that count as near enough to go to, and as much as anyone wants of a walk, and seconds
 * it takes to find the very spot once there.
 */
const NEAR = 55;
const FAR = 230;
const FINDING = 45;
const PACE = 5;
/**
 * One of them to send somebody to from there: not so near that they can see it already, nor too far to be worth it, and
 * where the ring leaves them time. `not` is what in this match has been drawn already, or can't be dug. Robots are sent
 * no further than they need go.
 */
export function choose(
  views: readonly View[],
  from: { x: number; z: number },
  inside: (x: number, z: number, seconds: number) => boolean,
  rnd: () => number,
  not: (v: View) => boolean,
  robot = false,
): View | null {
  let best: View | null = null;
  let most = -Infinity;
  for (const v of views) {
    const { x, z } = v.cross;
    const d = Math.hypot(x - from.x, z - from.z);
    if (d < 30 || !inside(x, z, d / PACE + FINDING) || not(v)) continue;
    const near = robot ? 40 : NEAR;
    const far = robot ? 130 : FAR;
    const wrong = d < near ? (near - d) / 25 : d > far ? (d - far) / 60 : 0;
    const score = v.worth * 0.7 + rnd() - wrong * 1.5;
    if (score > most) {
      most = score;
      best = v;
    }
  }
  return best;
}

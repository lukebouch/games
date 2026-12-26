// Where what comes out of the sky is, worked out from the tick alone: falling stars, and the balloons of the runaway
// parade with their prizes. The server and browsers both go by it. None of it moves anyone's own body, so it needn't
// come out the same to the last bit.
import { TICK } from '../../../shared/protocol.ts';
import { lerp } from '../../../kit/math.ts';
import * as G from '../fight/numbers.ts';
import { lieAt, type World } from '../../../engine/world.ts';
import { strungOver } from '../rides/lines.ts';

type Vec = [x: number, y: number, z: number];

// ---- Falling stars
/** `p` is where it lands and `at` the tick it does. */
export type Star = { id: number; p: Vec; at: number };
/** How long it is seen coming, and how fast it comes, in metres a second. */
export const COMING = G.ticks(9);
const FAST = 55;
/** How far one still has to go at a tick, and where that puts it: down a slope, each from a side of its own. */
export function starAt(s: Star, tick: number): { x: number; y: number; z: number; far: number; a: number } {
  const far = Math.max(0, (s.at - tick) * TICK * FAST);
  const a = s.id * 2.4;
  return { x: s.p[0] + Math.cos(a) * 0.6 * far, y: s.p[1] + 0.8 * far, z: s.p[2] + Math.sin(a) * 0.6 * far, far, a };
}

// ---- The runaway parade
export const BALLOONS = ['bison', 'trout', 'duck', 'bear', 'hotdog', 'beaver'] as const;
export type Balloon = (typeof BALLOONS)[number];
/** How many hits burst one, and how big they are, in metres out from the middle: across, up and along. */
export const TOUGH = 10;
export const SIZE = [3, 3.4, 5.2] as const;
/**
 * The way they drift, round the island, in metres out from its middle, how fast, how far apart, and how high over what
 * is under them.
 */
const ROUND = [185, 160] as const;
const PACE = 2.6;
const GAP = 62;
const OVER = 17;
const STEPS = 180;
/** How high they go all along that way, worked out once for a world. */
export type Route = Float64Array;
export function routeOver(w: World): Route {
  const under = Float64Array.from({ length: STEPS }, (_, i) => {
    const a = (i / STEPS) * Math.PI * 2;
    return Math.max(
      0,
      strungOver(w, Math.cos(a) * ROUND[0], Math.sin(a) * ROUND[1], 12),
      ...[-8, 0, 8].flatMap(d => [-8, 0, 8].map(e => lieAt(w, Math.cos(a) * ROUND[0] + d, Math.sin(a) * ROUND[1] + e))),
    );
  });
  // Over the highest there is a good way ahead and behind, so that they rise early and never run into a hill, and then
  // evened out.
  const near = (l: Float64Array, i: number, n: number, f: (a: number, b: number) => number) => {
    let v = l[i];
    for (let j = -n; j <= n; j++) v = f(v, l[(i + j + STEPS) % STEPS]);
    return v;
  };
  const high = under.map((_, i) => near(under, i, 6, Math.max));
  return high.map((_, i) => near(high, i, 5, (a, b) => a + b) / 12 + OVER);
}
const LONG = Math.PI * (ROUND[0] + ROUND[1]);
/** Where the middle of the `n`th is and the way it faces, bobbing as it goes. They set off as the match does. */
export function balloonAt(r: Route, n: number, tick: number): { x: number; y: number; z: number; yaw: number } {
  const u = ((((tick * TICK * PACE + n * GAP) / LONG) % 1) + 1) % 1;
  const a = u * Math.PI * 2;
  const i = Math.floor(u * STEPS);
  const k = u * STEPS - i;
  return {
    x: Math.cos(a) * ROUND[0],
    y: lerp(r[i % STEPS], r[(i + 1) % STEPS], k) + Math.sin(tick * TICK * 0.5 + n * 2) * 0.8,
    z: Math.sin(a) * ROUND[1],
    yaw: Math.atan2(Math.sin(a) * ROUND[0], -Math.cos(a) * ROUND[1]),
  };
}
/** How far along a ball's way, 0 to 1, it meets a balloon there, or null. */
export function meets(
  b: { x: number; y: number; z: number; yaw: number },
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  const s = Math.sin(b.yaw);
  const c = Math.cos(b.yaw);
  const [w, h, l] = SIZE;
  const x = ox - b.x;
  const z = oz - b.z;
  // As a ball about its middle, by squeezing everything to its size.
  const px = (x * c - z * s) / w;
  const py = (oy - b.y) / h;
  const pz = (x * s + z * c) / l;
  const qx = (dx * c - dz * s) / w;
  const qy = dy / h;
  const qz = (dx * s + dz * c) / l;
  const a = qx * qx + qy * qy + qz * qz;
  const e = px * qx + py * qy + pz * qz;
  const f = px * px + py * py + pz * pz - 1;
  const d = e * e - a * f;
  if (f <= 0) return 0;
  if (a === 0 || d < 0) return null;
  const t = (-e - Math.sqrt(d)) / a;
  return t >= 0 && t <= 1 ? t : null;
}
/** What was tied under a balloon, on its way down: from where it burst, at which tick, to where it lands. */
export type Prize = { id: number; from: Vec; p: Vec; at: number };
export const FLOAT = G.ticks(9);
export function prizeAt(q: Prize, tick: number): { x: number; y: number; z: number; left: number } {
  const u = Math.min(1, Math.max(0, (tick - q.at) / FLOAT));
  return { x: lerp(q.from[0], q.p[0], u), y: lerp(q.from[1], q.p[1], u), z: lerp(q.from[2], q.p[2], u), left: 1 - u };
}

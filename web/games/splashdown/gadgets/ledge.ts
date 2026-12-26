// Moving someone who isn't on their feet, and getting them up onto an edge. The server and browsers both run it.
import type { World } from '../../../engine/world.ts';
import { slide } from '../../../engine/world.ts';
import { fits, heightOf } from '../../../engine/body.ts';
import type { Control } from '../../../engine/control.ts';
import * as G from '../fight/numbers.ts';
import { TICK } from '../../../shared/protocol.ts';
import { clamp } from '../../../kit/math.ts';
import type { Jumper } from '../jumper.ts';

const R = G.HALF;
/** How high what they are getting up onto is, and which way it lies: along one axis, as everything here is square. */
export type Edge = readonly [top: number, dx: number, dz: number];
/** Bits for what stopped them. */
export const ACROSS = 1;
export const UPWARD = 2;
export const ALONG = 4;

/** How far they can go along an axis (0 x, 1 y, 2 z) before something is in the way. */
export const room = (w: World, b: Jumper, axis: 0 | 1 | 2, d: number, h = heightOf(b)) =>
  slide(w, axis, d, b.x - R, b.y, b.z - R, b.x + R, b.y + h, b.z + R);
/** Which way they are pushing on the ground, no longer than 1. */
export function heading(k: Control): [x: number, z: number, len: number] {
  const s = Math.sin(k.yaw);
  const c = Math.cos(k.yaw);
  const l = Math.sqrt(k.side * k.side + k.fwd * k.fwd);
  const f = l > 1 ? 1 / l : 1;
  return [(c * k.side - s * k.fwd) * f, (-s * k.side - c * k.fwd) * f, Math.min(1, l)];
}
const KEYS = ['x', 'y', 'z'] as const;
const SPEEDS = ['vx', 'vy', 'vz'] as const;
const BITS = [ACROSS, UPWARD, ALONG] as const;
const ORDER = [0, 2, 1] as const;
/** How far off a hole may be for them to be eased into it, and how fast, in metres and metres a second. */
const NEAR = 0.45;
const EASE = 1.9;

/**
 * Moves them a tick by their own speed, and says what stopped them. Where they are pressing on (`ax`, `ay`, `az`) and
 * would get through a little to one side, they are eased that way, so that nobody has to line up with a hatch.
 * `level` is for whoever floats, who is only eased along.
 */
export function drift(w: World, b: Jumper, ax: number, ay: number, az: number, level = false): number {
  const h = heightOf(b);
  const want = [ax, ay, az];
  let shut = 0;
  for (const axis of ORDER) {
    const d = b[SPEEDS[axis]] * TICK;
    const got = room(w, b, axis, d, h);
    b[KEYS[axis]] += got;
    if (Math.abs(d - got) < 1e-9) continue;
    shut |= BITS[axis];
    b[SPEEDS[axis]] = 0;
    if (Math.abs(want[axis]) > 0.35 && want[axis] > 0 === d > 0) aside(w, b, axis, Math.sign(d), h, level);
  }
  const ex = w.w / 2 - G.EDGE;
  const ez = w.d / 2 - G.EDGE;
  if (Math.abs(b.x) > ex) {
    b.x = Math.sign(b.x) * ex;
    b.vx = 0;
  }
  if (Math.abs(b.z) > ez) {
    b.z = Math.sign(b.z) * ez;
    b.vz = 0;
  }
  return shut;
}
/** Which ways aside to try, nearest first, as shares of the most. */
const ASIDE = [-1, -0.5, 0, 0.5, 1]
  .flatMap(i => [-1, -0.5, 0, 0.5, 1].map(j => [i, j] as const))
  .filter(([i, j]) => i || j)
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function aside(w: World, b: Jumper, axis: 0 | 1 | 2, way: number, h: number, level: boolean) {
  const one = axis === 0 ? 2 : 0;
  const two = axis === 1 ? 2 : 1;
  const p = KEYS[one];
  const q = KEYS[two];
  const was = b[p];
  const at = b[q];
  for (const [i, j] of ASIDE) {
    if (level && j && two === 1) continue;
    const s = i * NEAR;
    const t = j * NEAR;
    let open = Math.abs(room(w, b, one, s, h) - s) < 1e-9;
    if (open) {
      b[p] = was + s;
      open = Math.abs(room(w, b, two, t, h) - t) < 1e-9;
    }
    if (open) {
      b[q] = at + t;
      open = Math.abs(room(w, b, axis, way * 0.4, h)) > 0.4 - 1e-9;
    }
    b[p] = was;
    b[q] = at;
    if (open) {
      b[p] += clamp(s, -EASE * TICK, EASE * TICK);
      b[q] += clamp(t, -EASE * TICK, EASE * TICK);
      return;
    }
  }
}

/**
 * An edge they could get up onto that way, no higher than `most`, or null: with a floor, room on it, and nothing over
 * them on the way up.
 */
export function edgeAt(w: World, b: Jumper, dx: number, dz: number, most: number): Edge | null {
  const x = b.x + dx * 0.4;
  const z = b.z + dz * 0.4;
  for (let y = most; y > b.y + 0.02; y -= 0.5) {
    if (!fits(w, x, y, z, G.LOW)) continue;
    const fall = slide(w, 1, b.y - y, x - R, y, z - R, x + R, y + G.LOW, z + R);
    // Nothing there at all: it is open water, or a hole in a wall that they can go through as they are.
    if (fall <= b.y - y + 1e-9) return null;
    const top = y + fall;
    const up = top + 0.02 - b.y;
    return room(w, b, 1, up) < up - 1e-9 ? null : [top, dx, dz];
  }
  return null;
}
/** How fast they go over an edge once they are up beside it. */
const OVER = 3.4;
/**
 * A tick of getting up onto an edge, at `pace` metres a second: 'up' while on the way, 'on' once they stand there, and
 * 'off' if something has got in the way.
 */
export function mount(w: World, b: Jumper, [top, dx, dz]: Edge, pace: number): 'up' | 'on' | 'off' {
  const rise = top + 0.02 - b.y;
  b.ground = false;
  if (rise > 1e-6) {
    const d = Math.min(pace * TICK, rise);
    const got = room(w, b, 1, d);
    b.y += got;
    b.vx = b.vz = 0;
    b.vy = pace;
    return got < d - 1e-6 ? 'off' : 'up';
  }
  // Low over there: they go in at a crouch.
  if (!b.crouch && !fits(w, b.x + dx * 0.4, b.y, b.z + dz * 0.4)) b.crouch = true;
  const axis = dx ? 0 : 2;
  const d = (dx + dz) * OVER * TICK;
  const got = room(w, b, axis, d);
  b[KEYS[axis]] += got;
  b.vx = dx * OVER;
  b.vz = dz * OVER;
  b.vy = 0;
  if (Math.abs(got) < Math.abs(d) - 1e-6) return 'off';
  const down = room(w, b, 1, -0.08);
  if (down <= -0.08 + 1e-9) return 'up';
  b.y += down;
  b.ground = true;
  return 'on';
}

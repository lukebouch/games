// The clothesline behind each plane, which goes wherever the plane went, and laundry falling. The server and browsers
// work both out the same way.
import { CUT, FALL, FULL, PIN_CONE, PIN_SPEED, type Loose, type Vec } from '../rules.ts';
import { surface } from '../land.ts';
import { SPAN, lean, type Body } from '../physics.ts';

/** Where the first piece hangs behind the plane's middle, and how far apart they are. */
const LEAD = 6;
export const GAP = 2.7;
/** How often the way is noted down, and how many places on it are kept, which is enough for a full line. */
const STEP = 1.1;
const KEPT = Math.ceil((LEAD + GAP * FULL) / STEP) + 6;
/**
 * How far the line has sagged below the way it came, and blown out to the right of it, which is where its owner can see
 * it without it being in the way.
 */
const sag = (s: number) => 1.7 * (1 - Math.exp(-s / 10));
const aside = (s: number) => 8 * (1 - Math.exp(-s / 9));
/** Half of the length of the way that each piece hangs from the middle of. */
const SOFT = 3.5;
const PLACES = 128;
const way = new Float64Array(PLACES * 7);
const A = new Float64Array(3);
const B = new Float64Array(3);
const C = new Float64Array(3);
const D = new Float64Array(3);
const E = new Float64Array(3);
/** `Math.hypot` leaves something to clear away each time, and this is asked hundreds of times a frame. */
const far = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const lengthOf = (n: number) => (n ? LEAD + (n - 1) * GAP : 0);

export class Trail {
  /** Newest first. */
  pts: { x: number; y: number; z: number }[] = [];
  reset() {
    this.pts = [];
  }
  push(x: number, y: number, z: number) {
    const last = this.pts[0];
    const d = last ? far(x - last.x, y - last.y, z - last.z) : Infinity;
    if (d > 40) this.reset();
    if (d < STEP) return;
    // The oldest is written over, as this goes on in every frame.
    const p = this.pts.length >= KEPT ? this.pts.pop()! : { x, y, z };
    p.x = x;
    p.y = y;
    p.z = z;
    this.pts.unshift(p);
  }
  /**
   * Where the tail is and then each of `n` pieces, as x, y, z. Until there is enough way behind it, the rest hang at
   * its end.
   */
  hang(x: number, y: number, z: number, n: number, out: number[]) {
    const { pts } = this;
    const most = LEAD + (n - 1) * GAP + SOFT * 2;
    out[0] = x;
    out[1] = y;
    out[2] = z;
    out.length = 3 + n * 3;
    if (!n) return out;
    // How far along each place on the way is, and the sum of all of the way up to it, so that the middle of any length
    // of it is at hand.
    let m = 0;
    way[0] = 0;
    way[1] = x;
    way[2] = y;
    way[3] = z;
    way[4] = way[5] = way[6] = 0;
    for (let i = 0; i < pts.length && m < PLACES - 1 && way[m * 7] < most; i++) {
      const p = pts[i];
      const a = m * 7;
      const l = far(p.x - way[a + 1], p.y - way[a + 2], p.z - way[a + 3]);
      if (l < 1e-6) continue;
      const b = ++m * 7;
      way[b] = way[a] + l;
      way[b + 1] = p.x;
      way[b + 2] = p.y;
      way[b + 3] = p.z;
      for (let j = 1; j < 4; j++) way[b + 3 + j] = way[a + 3 + j] + ((way[a + j] + way[b + j]) / 2) * l;
    }
    let from = 0;
    let rx = 0;
    let rz = 0;
    for (let k = 0; k < n; k++) {
      // Each hangs from the middle of a length of the way, and which way is right goes by twice as much of it. A line
      // that took every corner sharply, as at a barrel roll, would shake all along.
      const want = LEAD + k * GAP;
      const r = Math.min(SOFT, want / 2);
      const o = aside(want);
      const q = 3 + k * 3;
      while (from < m && way[(from + 1) * 7] <= want - 2 * r) from++;
      sum(from, m, want - 2 * r, A);
      sum(from, m, want - r, B);
      sum(from, m, want, C);
      sum(from, m, want + r, D);
      sum(from, m, want + 2 * r, E);
      const dx = E[0] - 2 * C[0] + A[0];
      const dz = E[2] - 2 * C[2] + A[2];
      const d = Math.hypot(dx, dz);
      if (d > 1e-6) {
        rx = dz / d;
        rz = -dx / d;
      }
      out[q] = (D[0] - B[0]) / (2 * r) + rx * o;
      out[q + 1] = (D[1] - B[1]) / (2 * r) - sag(want);
      out[q + 2] = (D[2] - B[2]) / (2 * r) + rz * o;
    }
    return out;
  }
}
/**
 * The sum of the way up to `s` along it, into `to`. Past its end it stays there. `i` is a place before that, of `m`.
 */
function sum(i: number, m: number, s: number, to: Float64Array) {
  while (i < m && way[(i + 1) * 7] <= s) i++;
  const a = i * 7;
  const d = s - way[a];
  const l = i < m ? way[a + 7] - way[a] : 1;
  for (let j = 0; j < 3; j++)
    to[j] = way[a + 4 + j] + way[a + 1 + j] * d + (i < m ? ((way[a + 8 + j] - way[a + 1 + j]) * d * d) / (2 * l) : 0);
}
/** How near two lengths come to each other, squared. */
function nearest(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  dx: number,
  dy: number,
  dz: number,
) {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = dx - cx;
  const vy = dy - cy;
  const vz = dz - cz;
  const rx = ax - cx;
  const ry = ay - cy;
  const rz = az - cz;
  const a = ux * ux + uy * uy + uz * uz;
  const e = vx * vx + vy * vy + vz * vz;
  const f = vx * rx + vy * ry + vz * rz;
  const c = ux * rx + uy * ry + uz * rz;
  const b = ux * vx + uy * vy + uz * vz;
  const den = a * e - b * b;
  const lim = (t: number) => Math.max(0, Math.min(1, t));
  let s = den > 1e-9 ? lim((b * f - c * e) / den) : 0;
  let t = e > 1e-9 ? (b * s + f) / e : 0;
  if (t < 0) {
    t = 0;
    s = a > 1e-9 ? lim(-c / a) : 0;
  } else if (t > 1) {
    t = 1;
    s = a > 1e-9 ? lim((b - c) / a) : 0;
  }
  const x = rx + ux * s - vx * t;
  const y = ry + uy * s - vy * t;
  const z = rz + uz * s - vz * t;
  return x * x + y * y + z * z;
}
/** The first piece of the `n` on a line that comes this `near` to the way from one place to another, or -1. */
export function struck(
  l: readonly number[],
  n: number,
  near: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
) {
  for (let i = 0, m = Math.min(n, l.length / 3 - 1); i < m; i++) {
    const j = i * 3;
    if (nearest(ax, ay, az, bx, by, bz, l[j], l[j + 1], l[j + 2], l[j + 3], l[j + 4], l[j + 5]) < near * near) return i;
  }
  return -1;
}
/** The first piece of it that someone's wings go through, or -1. */
export function clipped(l: readonly number[], n: number, b: Body) {
  const a = lean(b);
  const h = SPAN / 2;
  const x = Math.cos(b.yaw) * Math.cos(a) * h;
  const y = Math.sin(a) * h;
  const z = -Math.sin(b.yaw) * Math.cos(a) * h;
  return struck(l, n, CUT, b.x - x, b.y - y, b.z - z, b.x + x, b.y + y, b.z + z);
}
/**
 * How a clothespin fired from `b` flies. There is a little help: it goes for the nearest of these lines that it is
 * nearly pointed at.
 */
export function aim(
  b: Pick<Body, 'x' | 'y' | 'z' | 'yaw' | 'pitch'>,
  lines: { hang: number[]; yaw: number; v: number }[],
): Vec {
  const c = Math.cos(b.pitch);
  let d = [-Math.sin(b.yaw) * c, Math.sin(b.pitch), -Math.cos(b.yaw) * c];
  let best = Math.cos(PIN_CONE);
  for (const { hang: h, yaw, v } of lines) {
    for (let i = 3; i < h.length; i += 3) {
      const x = h[i] - b.x;
      const y = h[i + 1] - b.y;
      const z = h[i + 2] - b.z;
      const r = far(x, y, z);
      const t = r / PIN_SPEED;
      if (r > 75 || r < 1) continue;
      // Where that piece will be, as the line goes the way the plane went.
      const ax = x - Math.sin(yaw) * v * t * 0.6;
      const az = z - Math.cos(yaw) * v * t * 0.6;
      const l = far(ax, y, az);
      const dot = (ax * d[0] + y * d[1] + az * d[2]) / l;
      if (dot > best) {
        best = dot;
        d = [ax / l, y / l, az / l];
      }
    }
  }
  return [d[0] * PIN_SPEED, d[1] * PIN_SPEED, d[2] * PIN_SPEED];
}
/** Where something that came loose is, and whether it has come to rest. */
export function falling(l: Loose, time: number, out = { x: 0, y: 0, z: 0, down: false }) {
  const t = Math.max(0, time - l.t);
  const drift = (1 - Math.exp(-1.3 * t)) / 1.3;
  const sway = Math.min(1, t) * 1.3;
  const x = l.x + l.vx * drift + Math.sin(t * 1.9 + l.id) * sway;
  const z = l.z + l.vz * drift + Math.cos(t * 1.6 + l.id * 2) * sway;
  const y = l.y - FALL * Math.max(0, t - 0.3 * (1 - Math.exp(-3 * t)));
  const floor = surface(x, z) + 0.7;
  out.x = x;
  out.y = Math.max(floor, y);
  out.z = z;
  out.down = y <= floor;
  return out;
}

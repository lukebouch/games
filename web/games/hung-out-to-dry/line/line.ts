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
const sag = (along: number) => 1.7 * (1 - Math.exp(-along / 10));
const aside = (along: number) => 8 * (1 - Math.exp(-along / 9));
/** Half of the length of the way that each piece hangs from the middle of. */
const SOFT = 3.5;
/**
 * The way behind the plane being worked on, written over each time. Each mark on it has how far along it is, where, and
 * the sum of all of the way up to it as x, y, z, so that the middle of any length of it is at hand.
 */
const MARKS = 128;
const PER_MARK = 7;
const way = new Float64Array(MARKS * PER_MARK);
/** The sum of the way up to where a piece hangs from, and up to one and two halves of its length before and after. */
const sumBefore2 = new Float64Array(3);
const sumBefore = new Float64Array(3);
const sumHere = new Float64Array(3);
const sumAfter = new Float64Array(3);
const sumAfter2 = new Float64Array(3);
/** `Math.hypot` leaves something to clear away each time, and this is asked hundreds of times a frame. */
const part = (t: number) => Math.max(0, Math.min(1, t));
const far = (dx: number, dy: number, dz: number) => Math.sqrt(dx * dx + dy * dy + dz * dz);
export const lengthOf = (n: number) => (n ? LEAD + (n - 1) * GAP : 0);

export class Trail {
  /** Newest first. */
  pts: { x: number; y: number; z: number }[] = [];
  reset() {
    this.pts = [];
  }
  push(x: number, y: number, z: number) {
    const last = this.pts[0];
    const gap = last ? far(x - last.x, y - last.y, z - last.z) : Infinity;
    if (gap > 40) this.reset();
    if (gap < STEP) return;
    // The oldest is written over, as this goes on in every frame.
    const point = this.pts.length >= KEPT ? this.pts.pop()! : { x, y, z };
    point.x = x;
    point.y = y;
    point.z = z;
    this.pts.unshift(point);
  }
  /**
   * Where the tail is and then each of `n` pieces, as x, y, z. Until there is enough way behind it, the rest hang at
   * its end.
   */
  hang(x: number, y: number, z: number, n: number, out: number[]) {
    out[0] = x;
    out[1] = y;
    out[2] = z;
    out.length = 3 + n * 3;
    if (!n) return out;
    const marks = this.measure(x, y, z, LEAD + (n - 1) * GAP + SOFT * 2);
    let from = 0;
    let rightX = 0;
    let rightZ = 0;
    for (let piece = 0; piece < n; piece++) {
      // Each hangs from the middle of a length of the way, and which way is right goes by twice as much of it. A line
      // that took every corner sharply, as at a barrel roll, would shake all along.
      const along = LEAD + piece * GAP;
      const half = Math.min(SOFT, along / 2);
      while (from < marks && way[(from + 1) * PER_MARK] <= along - 2 * half) from++;
      sum(from, marks, along - 2 * half, sumBefore2);
      sum(from, marks, along - half, sumBefore);
      sum(from, marks, along, sumHere);
      sum(from, marks, along + half, sumAfter);
      sum(from, marks, along + 2 * half, sumAfter2);
      const dx = sumAfter2[0] - 2 * sumHere[0] + sumBefore2[0];
      const dz = sumAfter2[2] - 2 * sumHere[2] + sumBefore2[2];
      const length = Math.hypot(dx, dz);
      if (length > 1e-6) {
        rightX = dz / length;
        rightZ = -dx / length;
      }
      const at = 3 + piece * 3;
      const blown = aside(along);
      out[at] = (sumAfter[0] - sumBefore[0]) / (2 * half) + rightX * blown;
      out[at + 1] = (sumAfter[1] - sumBefore[1]) / (2 * half) - sag(along);
      out[at + 2] = (sumAfter[2] - sumBefore[2]) / (2 * half) + rightZ * blown;
    }
    return out;
  }
  /** Marks out the way back from where the plane is, for `most` metres. Gives back the last mark. */
  private measure(x: number, y: number, z: number, most: number) {
    const { pts } = this;
    let marks = 0;
    way[0] = 0;
    way[1] = x;
    way[2] = y;
    way[3] = z;
    way[4] = way[5] = way[6] = 0;
    for (let i = 0; i < pts.length && marks < MARKS - 1 && way[marks * PER_MARK] < most; i++) {
      const point = pts[i];
      const last = marks * PER_MARK;
      const length = far(point.x - way[last + 1], point.y - way[last + 2], point.z - way[last + 3]);
      if (length < 1e-6) continue;
      const mark = ++marks * PER_MARK;
      way[mark] = way[last] + length;
      way[mark + 1] = point.x;
      way[mark + 2] = point.y;
      way[mark + 3] = point.z;
      for (let j = 1; j < 4; j++)
        way[mark + 3 + j] = way[last + 3 + j] + ((way[last + j] + way[mark + j]) / 2) * length;
    }
    return marks;
  }
}
/**
 * The sum of the way up to `along` it, into `to`. Past its end it stays there. `mark` is one before that, of `marks`.
 */
function sum(mark: number, marks: number, along: number, to: Float64Array) {
  while (mark < marks && way[(mark + 1) * PER_MARK] <= along) mark++;
  const at = mark * PER_MARK;
  const next = at + PER_MARK;
  const over = along - way[at];
  for (let j = 0; j < 3; j++) {
    const here = way[at + 1 + j];
    const curve = mark < marks ? ((way[next + 1 + j] - here) * over * over) / (2 * (way[next] - way[at])) : 0;
    to[j] = way[at + 4 + j] + here * over + curve;
  }
}
/**
 * How near two lengths come to each other, squared: from a to b, and from c to d. Numbers rather than points, as every
 * piece of every line is asked about for every wing and pin.
 */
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
  // Along each of them, and from the start of the second to that of the first.
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = dx - cx;
  const vy = dy - cy;
  const vz = dz - cz;
  const rx = ax - cx;
  const ry = ay - cy;
  const rz = az - cz;
  const uu = ux * ux + uy * uy + uz * uz;
  const vv = vx * vx + vy * vy + vz * vz;
  const vr = vx * rx + vy * ry + vz * rz;
  const ur = ux * rx + uy * ry + uz * rz;
  const uv = ux * vx + uy * vy + uz * vz;
  const apart = uu * vv - uv * uv;
  // How far along each is nearest to the other, 0 to 1.
  let s = apart > 1e-9 ? part((uv * vr - ur * vv) / apart) : 0;
  let t = vv > 1e-9 ? (uv * s + vr) / vv : 0;
  if (t < 0) {
    t = 0;
    s = uu > 1e-9 ? part(-ur / uu) : 0;
  } else if (t > 1) {
    t = 1;
    s = uu > 1e-9 ? part((uv - ur) / uu) : 0;
  }
  const x = rx + ux * s - vx * t;
  const y = ry + uy * s - vy * t;
  const z = rz + uz * s - vz * t;
  return x * x + y * y + z * z;
}
/** The first of the `pieces` on a line that comes this `near` to the way from one place to another, or -1. */
export function struck(
  line: readonly number[],
  pieces: number,
  near: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
) {
  for (let i = 0, m = Math.min(pieces, line.length / 3 - 1); i < m; i++) {
    const j = i * 3;
    if (
      nearest(ax, ay, az, bx, by, bz, line[j], line[j + 1], line[j + 2], line[j + 3], line[j + 4], line[j + 5]) <
      near * near
    )
      return i;
  }
  return -1;
}
/** The first piece of it that someone's wings go through, or -1. */
export function clipped(line: readonly number[], pieces: number, body: Body) {
  const tilt = lean(body);
  const half = SPAN / 2;
  const x = Math.cos(body.yaw) * Math.cos(tilt) * half;
  const y = Math.sin(tilt) * half;
  const z = -Math.sin(body.yaw) * Math.cos(tilt) * half;
  return struck(line, pieces, CUT, body.x - x, body.y - y, body.z - z, body.x + x, body.y + y, body.z + z);
}
/**
 * How a clothespin fired from `b` flies. There is a little help: it goes for the nearest of these lines that it is
 * nearly pointed at.
 */
export function aim(
  from: Pick<Body, 'x' | 'y' | 'z' | 'yaw' | 'pitch'>,
  lines: { hang: number[]; yaw: number; v: number }[],
): Vec {
  const level = Math.cos(from.pitch);
  let way = [-Math.sin(from.yaw) * level, Math.sin(from.pitch), -Math.cos(from.yaw) * level];
  let best = Math.cos(PIN_CONE);
  for (const { hang, yaw, v } of lines) {
    for (let i = 3; i < hang.length; i += 3) {
      const x = hang[i] - from.x;
      const y = hang[i + 1] - from.y;
      const z = hang[i + 2] - from.z;
      const away = far(x, y, z);
      const t = away / PIN_SPEED;
      if (away > 75 || away < 1) continue;
      // Where that piece will be, as the line goes the way the plane went.
      const ax = x - Math.sin(yaw) * v * t * 0.6;
      const az = z - Math.cos(yaw) * v * t * 0.6;
      const length = far(ax, y, az);
      const dot = (ax * way[0] + y * way[1] + az * way[2]) / length;
      if (dot > best) {
        best = dot;
        way = [ax / length, y / length, az / length];
      }
    }
  }
  return [way[0] * PIN_SPEED, way[1] * PIN_SPEED, way[2] * PIN_SPEED];
}
/** Where something that came loose is, and whether it has come to rest. */
export function falling(piece: Loose, time: number, out = { x: 0, y: 0, z: 0, down: false }) {
  const t = Math.max(0, time - piece.t);
  const drift = (1 - Math.exp(-1.3 * t)) / 1.3;
  const sway = Math.min(1, t) * 1.3;
  const x = piece.x + piece.vx * drift + Math.sin(t * 1.9 + piece.id) * sway;
  const z = piece.z + piece.vz * drift + Math.cos(t * 1.6 + piece.id * 2) * sway;
  const y = piece.y - FALL * Math.max(0, t - 0.3 * (1 - Math.exp(-3 * t)));
  const floor = surface(x, z) + 0.7;
  out.x = x;
  out.y = Math.max(floor, y);
  out.z = z;
  out.down = y <= floor;
  return out;
}

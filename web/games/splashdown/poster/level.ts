// Which of two boxes lies on top where a face of one is dead level with a face of the other, as there is no telling by how deep they are, and they would flicker through each other.
import { Euler, Matrix4, Vector3 } from 'three';
import type { Baked } from '../../../engine/bake.ts';
import type { Box } from '../../../engine/world.ts';

/** How much nearer the eye than it is each step up is drawn, as a share of how far off it is, for a vertex shader to add `STEP` times `projectionMatrix[3][2]` to `gl_Position.z`. It moves nothing in the picture. */
export const STEP = 0.00007;
/** As many steps as there are, and how near two faces are to count as level, in metres. */
export const STEPS = 23, LEVEL = 0.0015;
/** And for what is laid over all of those, such as a dark spot under someone's feet. Trims have 0.0007 besides their steps (built.ts). */
export const OVER = 0.0024;
/** Metres to a side of the squares each plane is searched by. */
const CELL = 8;

/** Faces at any slant. `under` gives the steps of all those that a face of these four corners is level with and overlaps, roughly, and `add` has it be found from then on. */
class Slants {
  private readonly planes = new Map<string, { at: number; lo: Vector3; hi: Vector3; up: number }[]>();
  private readonly n = new Vector3(); private readonly v = new Vector3();
  private face(p: readonly Vector3[]) {
    const { n, v } = this; n.subVectors(p[1], p[0]).cross(v.subVectors(p[2], p[0])).normalize();
    return { way: [n.x, n.y, n.z].map(q => Math.round(q * 200)).join(), at: n.dot(p[0]), lo: p[0].clone().min(p[1]).min(p[2]).min(p[3]), hi: p[0].clone().max(p[1]).max(p[2]).max(p[3]) };
  }
  under(p: readonly Vector3[], found: Set<number>) {
    const { way, at, lo, hi } = this.face(p), k = Math.round(at * 100), over = (a: number, b: number, c: number, d: number) => a < d + LEVEL && b > c - LEVEL;
    for (const q of [k - 1, k, k + 1]) for (const f of this.planes.get(`${way} ${q}`) ?? []) if (Math.abs(f.at - at) < LEVEL && over(lo.x, hi.x, f.lo.x, f.hi.x) && over(lo.y, hi.y, f.lo.y, f.hi.y) && over(lo.z, hi.z, f.lo.z, f.hi.z)) found.add(f.up);
  }
  add(p: readonly Vector3[], up: number) {
    const { way, at, lo, hi } = this.face(p), key = `${way} ${Math.round(at * 100)}`, l = this.planes.get(key), f = { at, lo, hi, up };
    if (l) l.push(f); else this.planes.set(key, [f]);
  }
}
/** Corners of the six faces of a box, by which are at its far end along x, y and z. */
const SIDES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
const turn = new Matrix4(), euler = new Euler();
function facesOf(b: Box) {
  const at = new Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), w = (b.x1 - b.x0) / 2, h = (b.y1 - b.y0) / 2, d = (b.z1 - b.z0) / 2;
  turn.makeRotationFromEuler(euler.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0, b.xFirst ? 'ZYX' : 'XYZ'));
  const p = Array.from({ length: 8 }, (_, i) => new Vector3(i & 4 ? w : -w, i & 2 ? h : -h, i & 1 ? d : -d).applyMatrix4(turn).add(at));
  return SIDES.map(s => s.map(i => p[i]));
}
/** The same for what moves all in one: how many steps up each corner of it is drawn, by the face it is of. */
export function stepsOf(part: Baked) {
  const n = part.pos.length / 12, out = new Uint8Array(n * 4), slants = new Slants(), a = new Vector3(), b = new Vector3();
  const quads = Array.from({ length: n }, (_, i) => { const p = [0, 1, 2, 3].map(k => new Vector3().fromArray(part.pos, i * 12 + k * 3)); return { i, p, size: a.subVectors(p[1], p[0]).cross(b.subVectors(p[3], p[0])).length() }; }).sort((p, q) => q.size - p.size);
  for (const { i, p, size } of quads) {
    if (size < 1e-6) continue;
    const under = new Set<number>(); slants.under(p, under); const up = Math.min(STEPS, Math.max(-1, ...under) + 1);
    slants.add(p, up); out.fill(up, i * 4, i * 4 + 4);
  }
  return out;
}

/** What a box takes up once turned about its upright. */
function room(b: Box) {
  if (!b.ry) return b;
  const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, w = (b.x1 - b.x0) / 2, d = (b.z1 - b.z0) / 2, c = Math.abs(Math.cos(b.ry)), s = Math.abs(Math.sin(b.ry)), X = w * c + d * s, Z = w * s + d * c;
  return { x0: x - X, x1: x + X, y0: b.y0, y1: b.y1, z0: z - Z, z1: z + Z };
}
/** Faces square to the axes: which way each looks, where it is along that and what it spans, and lists of them by the square of its plane they are in. All in typed arrays, as there are a million of them. */
class Squares {
  private readonly heads = new Int32Array(1 << 20).fill(-1);
  private readonly way: Uint8Array; private readonly up: Uint8Array; private readonly span: Float32Array;
  private of = new Int32Array(1 << 20); private after = new Int32Array(1 << 20); private n = 0; private faces = 0;
  constructor(most: number) { this.way = new Uint8Array(most); this.up = new Uint8Array(most); this.span = new Float32Array(most * 5); }
  private bucket(way: number, k: number, u: number, v: number) { return (Math.imul(k, 73856093) ^ Math.imul(u, 19349663) ^ Math.imul(v, 83492791) ^ Math.imul(way + 1, 50331653)) >>> 12; }
  /** The highest step of all that are level with it and overlap it, or -1. */
  under(way: number, at: number, u0: number, u1: number, v0: number, v1: number) {
    const { heads, of, after, span } = this, first = Math.round((at - LEVEL) * 100), last = Math.round((at + LEVEL) * 100); let top = -1;
    for (let k = first; k <= last; k++) for (let u = Math.floor(u0 / CELL); u <= u1 / CELL; u++) for (let v = Math.floor(v0 / CELL); v <= v1 / CELL; v++) for (let e = heads[this.bucket(way, k, u, v)]; e >= 0; e = after[e]) {
      const f = of[e], o = f * 5;
      if (this.up[f] > top && this.way[f] === way && Math.abs(span[o] - at) < LEVEL && span[o + 1] < u1 - LEVEL && span[o + 2] > u0 + LEVEL && span[o + 3] < v1 - LEVEL && span[o + 4] > v0 + LEVEL) top = this.up[f];
    }
    return top;
  }
  add(way: number, at: number, u0: number, u1: number, v0: number, v1: number, up: number) {
    const f = this.faces++, k = Math.round(at * 100); this.way[f] = way; this.up[f] = up; this.span.set([at, u0, u1, v0, v1], f * 5);
    for (let u = Math.floor(u0 / CELL); u <= u1 / CELL; u++) for (let v = Math.floor(v0 / CELL); v <= v1 / CELL; v++) {
      if (this.n === this.of.length) { const a = new Int32Array(this.n * 2), b = new Int32Array(this.n * 2); a.set(this.of); b.set(this.after); this.of = a; this.after = b; }
      const b = this.bucket(way, k, u, v), e = this.n++; this.of[e] = f; this.after[e] = this.heads[b]; this.heads[b] = e;
    }
  }
}
/** How many steps up each of them is drawn: small ones over the big ones they are level with, and what is only for looks over what is solid. Those that aren't in it are at none. `fixed` says so for those that are placed already. It stops for breath now and then, as there may be a hundred thousand of them. */
export function* steps(boxes: readonly Box[], fixed?: ReadonlyMap<Box, number>): Generator<number, Map<Box, number>> {
  const up = new Map<Box, number>(), slants = new Slants(), squares = new Squares(boxes.length * 6), n = boxes.length, rank = new Float64Array(n), order = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const b = boxes[i], w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0; order[i] = i;
    rank[i] = (fixed?.has(b) ? 0 : b.deco ? 2e6 : 1e6) - Math.min(9e5, w * h + h * d + d * w);
  }
  order.sort((a, b) => rank[a] - rank[b] || a - b);
  let done = 0;
  for (const i of order) {
    if (++done % 4096 === 0) yield done / order.length;
    const b = boxes[i];
    // Only its top and bottom are square to the rest once it is turned about its upright, and nothing is if it leans.
    const leans = !!(b.rx || b.rz), r = room(b), sides = leans ? facesOf(b) : b.ry ? facesOf(b).filter((_, i) => i !== 2 && i !== 3) : [], found = new Set<number>(); let top = -1;
    if (!leans) {
      top = Math.max(squares.under(2, r.y0, r.x0, r.x1, r.z0, r.z1), squares.under(3, r.y1, r.x0, r.x1, r.z0, r.z1));
      if (!b.ry) top = Math.max(top, squares.under(0, r.x0, r.y0, r.y1, r.z0, r.z1), squares.under(1, r.x1, r.y0, r.y1, r.z0, r.z1), squares.under(4, r.z0, r.x0, r.x1, r.y0, r.y1), squares.under(5, r.z1, r.x0, r.x1, r.y0, r.y1));
    }
    for (const p of sides) slants.under(p, found);
    for (const f of found) top = Math.max(top, f);
    const n = fixed?.get(b) ?? Math.min(STEPS, top + 1); if (n) up.set(b, n);
    if (!leans) {
      squares.add(2, r.y0, r.x0, r.x1, r.z0, r.z1, n); squares.add(3, r.y1, r.x0, r.x1, r.z0, r.z1, n);
      if (!b.ry) { squares.add(0, r.x0, r.y0, r.y1, r.z0, r.z1, n); squares.add(1, r.x1, r.y0, r.y1, r.z0, r.z1, n); squares.add(4, r.z0, r.x0, r.x1, r.y0, r.y1, n); squares.add(5, r.z1, r.x0, r.x1, r.y0, r.y1, n); }
    }
    for (const p of sides) slants.add(p, n);
  }
  return up;
}

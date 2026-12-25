// What grows, cut from paper: every kind of tree and bush as a mesh, three ways, from near to far. Each is drawn in metres about its foot, in the size its piece has as
// the level's builders made it (engine/pieces/ and ../pieces/), and fills the same space as its boxes, as those are what stops people and water.
import { BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Euler, LatheGeometry, Matrix4, Quaternion, SphereGeometry, Vector2, Vector3 } from 'three';
import { FAMILIES, type Family } from './families.ts';

/** In place of a family of ink: what each tree has of its own, its leaves, and its fruit or blossom. */
export const LEAF = 255, SPOT = 254;
/** How finely it is drawn: 0 close by, 1, and 2 a long way off. */
export type Fine = 0 | 1 | 2;
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
type P3 = readonly [number, number, number];

/** Puts shapes together into one mesh, each in an ink. */
export class Cut {
  private pos: number[] = []; private nor: number[] = []; private inks: number[] = []; private idx: number[] = [];
  readonly fine: Fine;
  constructor(fine: Fine = 0) { this.fine = fine; }
  add(g: BufferGeometry, ink: number, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0], size: P3 = [1, 1, 1]) {
    g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)));
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), from = this.pos.length / 3;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.inks.push(ink); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(from + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(from + i);
    return this;
  }
  /** Triangles by their corners, three numbers to each. */
  raw(pos: readonly number[], nor: readonly number[], ink: number) { for (let i = 0; i < pos.length; i += 3) { this.idx.push(this.pos.length / 3); this.pos.push(pos[i], pos[i + 1], pos[i + 2]); this.nor.push(nor[i], nor[i + 1], nor[i + 2]); this.inks.push(ink); } }
  /** A ball, `rx` by `ry` by `rz` from its middle. */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, ink = LEAF) { const [w, h] = [[18, 11], [12, 7], [7, 4]][this.fine]; return this.add(new SphereGeometry(1, w, h), ink, [x, y, z], [0, x * 1.7 + z, 0], [rx, ry, rz]); }
  /** A trunk or a branch from one point to another. */
  limb(a: P3, b: P3, r0: number, r1: number, ink: number, sides = [10, 7, 4][this.fine]) {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new CylinderGeometry(r1, r0, l, sides, 1, true);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
    return this.add(g, ink, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }
  /** A paper skirt whose hem is at `y`. */
  skirt(y: number, r: number, h: number, turn: number, lean: number) { const n = [9, 8, 6][this.fine]; return this.add(new ConeGeometry(r, h, n, 1), LEAF, [0, y + h / 2, 0], [lean * 0.05, turn, lean * 0.04]); }
  /** A blade or a leaf, `w` across at its widest, along points given as how far out and how high, and `a` the way it goes. Seen from both sides, with a fold down its middle if it is `folded`. */
  blade(path: readonly (readonly [out: number, up: number])[], w: number, a: number, ink: number, { folded = false, from = [0, 0, 0] as P3, foot = 0.5 } = {}) {
    const n = path.length, c = Math.cos(a), s = Math.sin(a), at = (i: number, side: number, drop: number) => { const [o, u] = path[i], t = i / (n - 1), k = side * w / 2 * (i === n - 1 ? 0 : foot + (1 - foot) * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2)) * (1 - 0.35 * t); return [from[0] + o * c - k * s, from[1] + u - drop, from[2] + o * s + k * c]; };
    const tri = (p: number[][], ink_: number) => { const u = [0, 1, 2].map(i => p[1][i] - p[0][i]), v = [0, 1, 2].map(i => p[2][i] - p[0][i]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1, k = m[1] < 0 ? -1 / l : 1 / l; if (k < 0) p.reverse(); for (const q of p) { this.idx.push(this.pos.length / 3); this.pos.push(q[0], q[1], q[2]); this.nor.push(m[0] * k, m[1] * k, m[2] * k); this.inks.push(ink_); } };
    for (let i = 0; i < n - 1; i++) for (const side of folded ? [-1, 1] : [0]) {
      const drop = folded ? w * 0.16 : 0, A = side ? at(i, 0, 0) : at(i, -1, 0), B = side ? at(i, side, drop) : at(i, 1, 0), C = side ? at(i + 1, 0, 0) : at(i + 1, -1, 0), D = side ? at(i + 1, side, i === n - 2 ? 0 : drop) : at(i + 1, 1, 0);
      tri([A, B, C], ink); if (i < n - 2) tri([B, D, C], ink);
    }
    return this;
  }
  /** A flat round thing looking up, as a fan of `n`, `bulge` higher in its middle, or only so much of it round as `arc`. */
  disc(x: number, y: number, z: number, r: number, n: number, ink: number, bulge = 0, turn = 0, arc = 1) {
    const from = this.pos.length / 3; this.pos.push(x, y + bulge, z); this.nor.push(0, 1, 0); this.inks.push(ink);
    const open = arc < 1 ? 1 : 0; for (let i = 0; i < n + open; i++) { const a = turn + i / n * Math.PI * 2 * arc, k = bulge ? 0.55 : 0; this.pos.push(x + r * Math.cos(a), y, z + r * Math.sin(a)); this.nor.push(k * Math.cos(a), Math.sqrt(1 - k * k), k * Math.sin(a)); this.inks.push(ink); if (i < n) this.idx.push(from, from + 1 + (i + 1) % (n + open), from + 1 + i); }
    return this;
  }
  done() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    const n = new Int8Array(this.nor.length / 3 * 4); for (let i = 0; i < this.nor.length / 3; i++) for (let k = 0; k < 3; k++) n[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127);
    g.setAttribute('normal', new BufferAttribute(n, 4, true));
    g.setAttribute('ink', new BufferAttribute(Uint8Array.from(this.inks), 1)); g.setIndex(this.idx); g.computeBoundingBox();
    return g;
  }
}
const f = (n: Family) => FAMILIES.indexOf(n), BARK = f('bark'), WOOD = f('wood'), CREAM = f('cream'), SLATE = f('slate');

/** What a kind is like: its mesh and how tall it is as drawn. */
export type Model = (c: Cut, way: number) => void;
/** How far a giant's trunk reaches from its middle at each height, in metres. */
const GIANT: readonly (readonly [y: number, r: number])[] = [[-1.5, 3.3], [0, 3.05], [0.9, 2.78], [2.4, 2.64], [3.4, 2.6], [7, 2.5], [12, 2.24], [18, 1.95], [24, 1.45], [30, 0.6], [32, 0.06]];
/** The half that is left of an arch cut right through it. */
const WAY = 1.16, ARCH = 3.4;
function giant(c: Cut, way: number, through: boolean) {
  const sides = [36, 24, 12][c.fine], ring = (y: number, r: number, leg = 0) => Array.from({ length: sides }, (_, i): P3 => {
    // Between round and the square it really is, so that nobody stands inside it or is stopped by nothing.
    const a = i / sides * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), k = Math.min(1 / Math.max(Math.abs(x), Math.abs(z)), 1.17) * r * (1 + 0.035 * Math.sin(a * 9 + way) + 0.02 * Math.sin(a * 17)), X = x * k;
    return [leg ? leg * Math.max(leg * X, WAY) : X, y, z * k];
  });
  const wall = (rings: P3[][]) => {
    const g = new BufferGeometry(), pos: number[] = [], idx: number[] = [], n = sides;
    for (const l of rings) for (const p of l) pos.push(...p);
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
    c.add(g, WOOD);
  };
  if (through) {
    for (const leg of [-1, 1]) wall(GIANT.filter(([y]) => y <= ARCH).map(([y, r]) => ring(y, r, leg)));
    const g = new BufferGeometry(), r = 2.58; g.setAttribute('position', new BufferAttribute(new Float32Array([-WAY, ARCH, -r, WAY, ARCH, -r, WAY, ARCH, r, -WAY, ARCH, r]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); c.add(g, WOOD);
  }
  wall(GIANT.filter(([y]) => !through || y >= ARCH).map(([y, r]) => ring(y, r)));
  const n = [26, 20, 9][c.fine], big = [1, 1.1, 1.5][c.fine];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = 31 * (0.575 + 0.455 * t), a = i * 2.4 + way, r = 4.1 * (1 - t * 0.86) * (0.6 + 0.55 * rnd(i + way)), k = (1.15 - t * 0.6) * big;
    c.add(new SphereGeometry(1, ...([[18, 11], [12, 8], [8, 5]][c.fine] as [number, number])), LEAF, [Math.cos(a) * r, y, Math.sin(a) * r], [0, -a, 0], [2.5 * k, 1.15 * k, 2.25 * k]);
    if (!c.fine && i % 5 === 0) c.limb([0, y - 1.4, 0], [Math.cos(a) * r, y - 0.3, Math.sin(a) * r], 0.3, 0.16, BARK, 7);
  }
}
/** By the name of its piece, and in how many ways. */
export const MODELS: Record<string, { ways: number; tall: number; make: Model }> = {
  fir: { ways: 3, tall: 10, make(c, way) {
    c.limb([0, -1, 0], [0, 8, 0], 0.55, 0.3, BARK); const n = c.fine === 2 ? 3 : 5 + way % 2;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); c.skirt(3.1 + t * 5, 2.55 * (1 - t * 0.7), (c.fine === 2 ? 3.4 : 2.7) * (1.05 - t * 0.35), rnd(i + way * 9) * 6, rnd(i + way * 5) - 0.5); }
  } },
  larch: { ways: 2, tall: 10, make(c, way) {
    c.limb([0, -1, 0], [0, 9.6, 0], 0.27, 0.12, BARK); const n = c.fine === 2 ? 4 : 6;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); c.skirt(2.8 + t * 5.7, 2.3 * (1 - t * 0.74), c.fine === 2 ? 2.2 : 1.55, rnd(i + way * 7) * 6, 1.6 * (rnd(i + way * 3) - 0.5)); }
  } },
  tree: { ways: 3, tall: 5.6, make(c, way) {
    c.limb([0, -0.4, 0], [0, 2.7, 0], 0.4, 0.28, BARK); c.ball(0, 3.55, 0, 1.6, 1.4, 1.6);
    if (c.fine < 2) for (let i = 0; i < 6; i++) { const a = i * 1.047 + rnd(i + way * 31), s = 0.68 + 0.3 * rnd(i + way * 31 + 3); c.ball(Math.cos(a) * 1.05, 2.95 + rnd(i + way * 31 + 7) * 1.05, Math.sin(a) * 1.05, s, s * 0.92, s); }
    c.ball(0.2, 4.75, 0.05, 0.85, 0.82, 0.85);
  } },
  maple: { ways: 2, tall: 5.5, make(c, way) {
    const s = way ? -1 : 1; c.limb([0, -0.4, 0], [0, 2.8, 0], 0.4, 0.3, BARK);
    if (c.fine < 2) for (const e of [-1, 1]) c.limb([0, 1.7, 0], [e * 1.2, 2.9, e * 0.3], 0.17, 0.11, BARK);
    c.ball(0, 3.3, 0, 1.9, 1, 1.75); c.ball(1.05 * s, 3.65, 0.15, 1.25, 0.92, 1.3); c.ball(-1 * s, 3.8, -0.35, 1.2, 0.85, 1.15); c.ball(0.1, 4.45, 0.1, 1.3, 0.9, 1.2);
    if (c.fine < 2) { c.ball(0.15, 3.05, 1.15 * s, 0.95, 0.72, 0.8); c.ball(-0.2, 3.2, -1.2 * s, 0.9, 0.7, 0.75); c.ball(0.05, 5.05, 0, 0.72, 0.48, 0.72); }
  } },
  birch: { ways: 2, tall: 9, make(c, way) {
    const s = way ? -1 : 1; c.limb([0, -0.5, 0], [0, 7, 0], 0.2, 0.1, CREAM);
    if (!c.fine) for (let i = 0; i < 6; i++) c.limb([0, 0.5 + i * 0.62 + 0.2 * rnd(i + way), 0], [0.012 * s, 0.58 + i * 0.62 + 0.2 * rnd(i + way), 0], 0.202 - i * 0.006, 0.2 - i * 0.006, i % 2 ? CREAM : SLATE, 7);
    c.ball(0, 6.55, 0, 1.3, 2.4, 1.3); c.ball(0.72 * s, 4.95, 0.28, 0.98, 1.12, 0.98); c.ball(-0.66 * s, 5.4, -0.34, 0.98, 1.3, 0.98);
  } },
  cottonwood: { ways: 1, tall: 5.4, make(c) {
    c.limb([0, -0.4, 0], [0, 2.9, 0], 0.34, 0.24, WOOD); c.limb([0, 1.6, 0], [1.3, 2.9, 0], 0.17, 0.12, WOOD);
    c.ball(0.1, 3.4, 0, 1.7, 1.25, 1.5); c.ball(1.5, 3.2, 0.3, 0.92, 0.62, 0.85); c.ball(-0.95, 3.25, -0.3, 0.92, 0.75, 0.95); c.ball(-0.1, 4.55, 0, 1.12, 0.84, 1.05);
    if (c.fine < 2) c.ball(0.25, 2.95, -0.95, 0.92, 0.7, 0.75);
  } },
  'apple-tree': { ways: 1, tall: 4.4, make(c) {
    c.limb([0, -0.5, 0], [0, 2.5, 0], 0.29, 0.22, BARK); if (c.fine < 2) for (const e of [-1, 1]) c.limb([0, 1.2, 0], [e * 0.9, 2.1, 0], 0.12, 0.1, BARK);
    c.ball(0, 2.95, 0, 1.75, 0.98, 1.75); for (let i = 0; i < (c.fine === 2 ? 0 : 6); i++) { const a = i * 1.047 + 0.3; c.ball(Math.cos(a) * 1.2, 2.55 + 0.18 * (i % 2), Math.sin(a) * 1.2, 0.8, 0.66, 0.8); } c.ball(0.1, 3.65, 0, 1.05, 0.72, 1.05);
    if (c.fine < 2) for (let i = 0; i < 16; i++) { const a = i * 2.4, u = 0.35 + 0.6 * rnd(i), r = 1.98 * Math.sqrt(Math.max(0, 1 - (u - 0.45) ** 2)); c.add(new SphereGeometry(0.12, 7, 5), SPOT, [Math.cos(a) * r * 0.97, 2.05 + u * 1.25, Math.sin(a) * r * 0.97]); }
  } },
  sakura: { ways: 1, tall: 5.8, make(c) {
    c.limb([0, -0.4, 0], [0, 2.7, 0], 0.34, 0.24, BARK);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = i % 2 ? 2.1 : 2.6, y = 3.6 + (i % 3) * 0.35, x = Math.sin(a) * r, z = Math.cos(a) * r; if (c.fine < 2) c.limb([0, 2.4, 0], [x * 0.9, y - 0.1, z * 0.9], 0.17, 0.09, BARK); c.ball(x, y + 0.2, z, 1.2, 0.76, 1.15); if (!c.fine) c.ball(x * 0.72, y + 0.62, z * 0.72, 0.62, 0.44, 0.62, SPOT); }
    c.ball(0, 4.3, 0, 1.9, 0.8, 1.9); c.ball(0.05, 5, 0, 1.15, 0.76, 1.1);
  } },
  willow: { ways: 1, tall: 6.5, make(c) {
    c.limb([0, -0.4, 0], [0, 4.4, 0], 0.46, 0.32, BARK); for (const e of [-1, 1]) c.limb([0, 3, 0], [e * 1.7, 4.6, 0], 0.18, 0.12, BARK);
    c.ball(0, 4.55, 0, 2.6, 0.95, 2.5); c.ball(0.2, 5.35, -0.1, 1.85, 0.75, 1.75); c.ball(0, 6, 0, 0.95, 0.5, 1);
    // Its hanging branches, with room behind them.
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 2.55, foot = 0.3 + 1.2 * rnd(i + 3) ** 2, h = 4.4 - foot; c.add(new SphereGeometry(1, c.fine ? 6 : 8, 6), LEAF, [Math.cos(a) * r, foot + h / 2, Math.sin(a) * r * 0.96], [0, Math.PI / 2 - a, 0], [0.4, h / 2, 0.17]); }
  } },
  'italian-cypress': { ways: 1, tall: 8, make(c) { c.limb([0, -0.5, 0], [0, 3.2, 0], 0.36, 0.3, BARK); c.ball(0, 4.7, 0, 0.94, 2.35, 0.94); c.ball(0, 6.1, 0, 0.66, 2, 0.66); } },
  'stone-pine': { ways: 1, tall: 8.9, make(c) {
    c.limb([0, -0.5, 0], [0, 6.9, 0], 0.36, 0.26, BARK); if (c.fine < 2) for (const [x, z] of [[2, 0], [-2, 0], [0, 1.8], [0, -1.8]]) c.limb([0, 4.5, 0], [x, 6.8, z], 0.19, 0.12, BARK);
    c.ball(0, 7.25, 0, 3.25, 0.68, 2.65); c.ball(0.75, 7.95, 0.4, 2, 0.75, 1.75); c.ball(-1.15, 7.75, -0.5, 1.65, 0.65, 1.55); c.ball(-0.1, 8.4, 0, 1.3, 0.5, 1.2);
  } },
  'coconut-palm': { ways: 1, tall: 6.6, make(c) {
    const n = [5, 3, 1][c.fine]; for (let i = 0; i < n; i++) c.limb([0, i ? i * 6 / n : -0.5, 0], [0, (i + 1) * 6 / n, 0], 0.4 - 0.12 * i / n, 0.32 - 0.12 * i / n, WOOD);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? 0.8 : 1; c.blade(c.fine === 2 ? [[0.1, 5.95], [2, 6.6], [4.2 * k, 5.5]] : [[0.1, 5.95], [0.8 * k, 6.45], [1.6 * k, 6.66], [2.5 * k, 6.5], [3.4 * k, 6.05], [4.25 * k, 5.35]], 1.35, a, LEAF, { folded: true, foot: 0.35 }); }
    if (c.fine < 2) for (let i = 0; i < 4; i++) c.add(new SphereGeometry(0.27, 8, 6), BARK, [Math.cos(i * 1.6 + 0.4) * 0.5, 5.55, Math.sin(i * 1.6 + 0.4) * 0.5]);
  } },
  sequoia: { ways: 3, tall: 31, make: (c, way) => giant(c, way, false) },
  'sequoia-way': { ways: 1, tall: 31, make: (c, way) => giant(c, way, true) },
  /** One shrub of a thicket, a metre each way from its middle and a metre high. */
  thicket: { ways: 2, tall: 1, make(c, way) {
    const s = way ? -1 : 1; c.ball(0, 0.4, 0, 0.82, 0.55, 0.82); if (c.fine === 2) return;
    c.ball(0.44 * s, 0.32, 0.22, 0.52, 0.42, 0.5); c.ball(-0.42 * s, 0.36, -0.2, 0.52, 0.44, 0.52); c.ball(0.05, 0.3, -0.48, 0.5, 0.4, 0.48); c.ball(0.08 * s, 0.73, 0.06, 0.52, 0.28, 0.5);
    if (!c.fine) for (let i = 0; i < 9; i++) { const a = i * 2.4, u = 0.3 + 0.45 * rnd(i + way * 5); c.add(new SphereGeometry(0.056, 7, 5), SPOT, [Math.cos(a) * 0.86 * (1.1 - u * 0.35), u, Math.sin(a) * 0.86 * (1.1 - u * 0.35)], [0, 0, 0], [1, 0.62, 1]); }
  } },
  bracken: { ways: 2, tall: 1.25, make(c, way) {
    const n = [11, 9, 7][c.fine]; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(i + way * 9), l = 1.3 + 0.4 * rnd(i + way * 9 + 2), w = 0.62; c.blade(c.fine === 2 ? [[0, 0], [0.62 * l, 1.12], [1.3 * l, 0.85]] : [[0, -0.1], [0.24 * l, 0.62], [0.55 * l, 1.1], [0.9 * l, 1.22], [1.3 * l, 0.92]], w, a, i % 3 ? LEAF : SPOT, { folded: c.fine === 0, foot: 0.4 }); }
    for (let i = 0; i < (c.fine === 2 ? 2 : 5); i++) { const a = i * 1.257 + way; c.blade([[0.05, -0.1], [0.18, 0.55], [0.5, 1.02]], 0.46, a, LEAF, { foot: 0.6 }); }
  } },
  'dwarf-pine': { ways: 1, tall: 1.35, make(c) {
    c.ball(0, 0.1, 0, 1.38, 0.74, 1.06); c.ball(-1.22, 0.12, 0.4, 0.66, 0.42, 0.52); c.ball(1.15, 0.14, -0.5, 0.52, 0.45, 0.55); c.ball(0.55, 0.82, -0.25, 0.62, 0.42, 0.52); c.ball(-0.4, 0.86, 0.12, 0.7, 0.48, 0.6);
    // Its shoots stand up all over it.
    if (c.fine < 2) { c.ball(0.3, 0.12, 0.9, 0.66, 0.36, 0.36); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.12 + 0.085 * i; c.add(new ConeGeometry(0.13, 0.42, 5), i % 3 ? LEAF : SPOT, [Math.cos(a) * r, 1.34 - 0.062 * i, Math.sin(a) * r * 0.78], [Math.sin(a) * r * 0.5, 0, -Math.cos(a) * r * 0.5]); } }
  } },
  sagebrush: { ways: 1, tall: 0.95, make(c) { c.ball(0, 0.26, 0, 0.8, 0.42, 0.66); c.ball(0.1, 0.62, -0.05, 0.5, 0.3, 0.44); if (c.fine < 2) { c.ball(-0.45, 0.4, 0.25, 0.36, 0.3, 0.34); for (let i = 0; i < 7; i++) c.add(new ConeGeometry(0.09, 0.42, 4), i % 3 ? LEAF : SPOT, [Math.cos(i * 0.9) * 0.42, 0.68, Math.sin(i * 0.9) * 0.34], [Math.sin(i * 0.9) * 0.5, 0, -Math.cos(i * 0.9) * 0.5]); } } },
  /** The tree with a swing and a deck in its fork. */
  'swing-tree': { ways: 1, tall: 11, make(c) {
    c.limb([0, -0.5, 0], [0, 1.2, 0], 1.05, 0.84, BARK); c.limb([0, 1.2, 0], [0, 7.2, 0], 0.84, 0.66, BARK); c.limb([0.3, 5.25, 0], [5, 5.25, 0], 0.3, 0.22, BARK); c.limb([-0.3, 5.2, 0], [-2, 7, 0], 0.24, 0.18, BARK); for (const [x, z] of [[1.6, 0.9], [-1.6, -0.5], [0.3, -1.7], [-0.6, 1.7]]) c.limb([0, 0.5, 0], [x, -0.15, z], 0.36, 0.2, BARK);
    c.ball(0, 7.6, 0, 3.9, 1.05, 3.65); c.ball(1.5, 8.85, 0.6, 2.7, 1.1, 2.75); c.ball(-1.75, 8.95, -0.8, 2.4, 1.05, 2.4); c.ball(0.2, 10.05, 0, 2, 0.98, 2); if (c.fine < 2) { c.ball(-1.9, 7.75, 1.7, 1.8, 0.95, 1.7); c.ball(2.1, 7.7, -1.6, 1.8, 0.95, 1.7); }
  } },
  treehouse: { ways: 1, tall: 12.4, make(c) { c.limb([0, -0.4, 0], [0, 7.6, 0], 0.8, 0.66, BARK); c.ball(0, 8.4, 0, 3.4, 1.2, 3.4); for (let i = 0; i < 5; i++) c.ball(Math.cos(i * 1.257) * 2, 8.5 + 0.4 * (i % 2), Math.sin(i * 1.257) * 2, 1.7, 1.05, 1.7); c.ball(0.2, 10, 0, 2.5, 1.2, 2.5); c.ball(0, 11.5, 0, 1.35, 0.9, 1.35); } },
};
/** Every way of a kind, near, not so near and far. */
export const cutOut = (kind: string, way: number, fine: Fine) => { const c = new Cut(fine); MODELS[kind].make(c, way); return c.done(); };

/** Simple shapes that fill a box of one metre about its middle, for whatever else grows and is drawn box by box: `far` in fewer corners. */
export const PRIMS = {
  ball: (far: boolean) => new SphereGeometry(0.5, far ? 6 : 10, far ? 4 : 7),
  can: (far: boolean) => new CylinderGeometry(0.42, 0.5, 1, far ? 5 : 9),
  /** The cap of a mushroom. */
  dome: (far: boolean) => new LatheGeometry(([[0, 0.5], [0.24, 0.42], [0.42, 0.18], [0.5, -0.2], [0.47, -0.42], [0.36, -0.5], [0, -0.5]] as const).map(([x, y]) => new Vector2(x, y)).reverse(), far ? 8 : 18),
  /** Stood on its foot and coming to a point. */
  blade: () => new Cut().blade([[0, -0.5], [0, 0.1], [0, 0.5]], 1, 0, LEAF, { foot: 0.7 }).done(),
};
export type Prim = keyof typeof PRIMS;

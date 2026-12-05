// The cars, built from lofted panels with enough metal in them to crumple, and bent by deform.ts whenever their damage changes.
// A car's own frame: origin on the ground under its middle, +x to the nose, +y to the driver's left, +z up.
import {
  BufferAttribute, BufferGeometry, Box3, Color, DoubleSide, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  Object3D, Vector2, Vector3, type Material, type Texture,
} from 'three';
import { AXLE, HALF_L, HALF_W, LOOSE, PART, PARTS, STYLES, WHEEL_AT, WHEEL_R, WHEELS } from './car.ts';
import { bend, chance, grime, paint, shapeOf, type Feel, type Grime, type Shape } from './deform.ts';
import { glassTexture, inkFor, lensTexture, numberTexture, treadTexture } from './paint.ts';

export type Look = { style: number; color: string; num: number };
export type Pose = {
  x: number; y: number; z: number; h: number; roll: number; pitch: number; vx: number; vy: number; steer: number;
  crush: readonly number[]; roof: number; parts: readonly number[]; engine: number; wrecked: number; dirt: number;
};

// ---- shapes ----
/** The body itself stops a little short of the footprint at each end, where the bumpers are. */
const LB = HALF_L - 0.09, WB = HALF_W - 0.02, CB = 0.42, ARCH = 0.47;
type Spec = {
  sill: number; belt: number;
  /** The cabin: base of the windshield, front of the roof, back of the roof, base of the rear window, roof height and half-width. */
  xa: number; xa2: number; xc2: number; xc: number; roof: number; wr: number;
  doors: [front: [number, number], rear: [number, number] | null];
  /** Pillars between side windows, and where the side glass stops at the back. */
  pillars: number[]; sideBack: number;
  bed?: { x: number; floor: number };
  /** The back opens as a tailgate, hinged at the bottom, rather than a trunk lid. */
  gate: boolean; steel: boolean; lamps: 'round' | 'square';
};
const SPECS: Record<typeof STYLES[number], Spec> = {
  sedan: { sill: 0.3, belt: 0.98, xa: 0.78, xa2: 0.06, xc2: -0.95, xc: -1.5, roof: 1.42, wr: 0.74, doors: [[-0.2, 0.9], [-1.2, -0.22]], pillars: [-0.21], sideBack: -0.82, gate: false, steel: false, lamps: 'round' },
  wagon: { sill: 0.3, belt: 0.99, xa: 0.78, xa2: 0.08, xc2: -2.16, xc: -2.3, roof: 1.46, wr: 0.76, doors: [[-0.2, 0.9], [-1.2, -0.22]], pillars: [-0.21, -1.24], sideBack: -2.04, gate: true, steel: false, lamps: 'square' },
  pickup: { sill: 0.36, belt: 1.03, xa: 0.84, xa2: 0.28, xc2: -0.55, xc: -0.63, roof: 1.55, wr: 0.74, doors: [[-0.5, 0.92], null], pillars: [], sideBack: -0.45, bed: { x: -0.72, floor: 0.64 }, gate: true, steel: true, lamps: 'square' },
  coupe: { sill: 0.29, belt: 0.94, xa: 0.7, xa2: -0.02, xc2: -0.62, xc: -1.78, roof: 1.35, wr: 0.72, doors: [[-0.62, 0.9], null], pillars: [], sideBack: -0.78, gate: false, steel: false, lamps: 'round' },
};
const width = (x: number) => { const e = Math.abs(x) - (LB - CB); return e <= 0 ? WB : WB - CB + Math.sqrt(Math.max(0, CB * CB - e * e)); };
const sillAt = (s: Spec, x: number) => {
  let z = s.sill;
  if (x > 1.95) z += (x - 1.95) / (LB - 1.95) * 0.1;
  if (x < -1.95) z += (-1.95 - x) / (LB - 1.95) * 0.12;
  for (const ax of [AXLE, -AXLE]) { const d = Math.abs(x - ax); if (d < ARCH) z = Math.max(z, WHEEL_R + Math.sqrt(ARCH * ARCH - d * d) - 0.03); }
  return z;
};
const deckAt = (s: Spec, x: number) => {
  let z = s.belt;
  if (x > s.xa) z -= 0.035 * (x - s.xa) / (LB - s.xa);
  const e = Math.abs(x) - (LB - 0.28);
  if (e > 0) z -= 0.075 * (e / 0.28) ** 2;
  return z;
};
const tumble = (t: number) => 0.94 + 0.06 * Math.sin(Math.PI * (0.15 + 0.75 * t));
/** Heights up the side, sill to shoulder, as fractions; and across the top. */
const SIDE_T = [0, 0.12, 0.26, 0.4, 0.55, 0.7, 0.85, 1], SIDE = SIDE_T.length, SH = 3, TOP = 13, NJ = 2 * (SIDE + SH) + TOP;
/** A point on the side between sill (0) and shoulder (1). */
function sidePoint(s: Spec, x: number, t: number): [number, number] {
  const sill = sillAt(s, x), zs = deckAt(s, x) - 0.08;
  return [width(x) * tumble(t), sill + (zs - sill) * t];
}
/** One cross-section of the body, left sill round over the top to the right sill, as y, z pairs. */
function section(s: Spec, x: number): number[] {
  const out: number[] = [], top = deckAt(s, x), [ys, zs] = sidePoint(s, x, 1), yt = ys - 0.08, bed = s.bed && x < s.bed.x;
  const left: number[] = [];
  for (const t of SIDE_T) left.push(...sidePoint(s, x, t));
  for (let k = 1; k <= SH; k++) { const a = (k / (SH + 1)) * Math.PI / 2; left.push(ys - 0.08 + 0.08 * Math.cos(a), zs + 0.08 * Math.sin(a)); }
  out.push(...left);
  for (let m = 0; m < TOP; m++) {
    if (bed) {
      const yi = yt - 0.07, f = s.bed!.floor;
      const pts: [number, number][] = [[yt, top], [yi, top], [yi, f]];
      if (m < 3) out.push(...pts[m]);
      else if (m >= TOP - 3) { const p = pts[TOP - 1 - m]; out.push(-p[0], p[1]); }
      else { const u = (m - 2) / (TOP - 5); out.push(yi * (1 - 2 * u), f); }
    } else {
      const y = yt * (1 - 2 * m / (TOP - 1));
      out.push(y, top + 0.035 * (1 - (y / yt) ** 2));
    }
  }
  for (let k = left.length - 2; k >= 0; k -= 2) out.push(-left[k], left[k + 1]);
  return out;
}
/** The cabin: up from the belt to the roof, across, and down. */
const CAB_T = [0, 0.06, 0.3, 0.55, 0.8, 1], CAB_TOP = [0, 0.035, 0.12, 0.3, 0.5, 0.7, 0.88, 0.965, 1], CS = CAB_T.length, NC = 2 * (CS + 2) + CAB_TOP.length;
const ease = (t: number) => Math.sin(Math.min(1, Math.max(0, t)) * Math.PI / 2) ** 0.75;
function roofAt(s: Spec, x: number) {
  if (x >= s.xa2) return s.belt + (s.roof - s.belt) * ease((s.xa - x) / (s.xa - s.xa2));
  if (x <= s.xc2) return s.belt + (s.roof - s.belt) * ease((x - s.xc) / (s.xc2 - s.xc));
  const mid = (s.xa2 + s.xc2) / 2, half = (s.xa2 - s.xc2) / 2;
  return s.roof + 0.025 * (1 - ((x - mid) / half) ** 2);
}
function cabSection(s: Spec, x: number): number[] {
  const zt = roofAt(s, x), wb = width(x) - 0.1, rc = Math.min(0.06, (zt - s.belt) / 2), wr = Math.min(s.wr, wb), left: number[] = [];
  for (const t of CAB_T) left.push(wb + (wr - wb) * t ** 1.4, s.belt + (zt - rc - s.belt) * t);
  for (let k = 1; k <= 2; k++) { const a = (k / 3) * Math.PI / 2; left.push(wr - rc + rc * Math.cos(a), zt - rc + rc * Math.sin(a)); }
  const out = [...left], yt = wr - rc;
  for (const f of CAB_TOP) { const y = yt * (1 - 2 * f); out.push(y, zt + 0.03 * (1 - (y / Math.max(0.1, wr)) ** 2)); }
  for (let k = left.length - 2; k >= 0; k -= 2) out.push(-left[k], left[k + 1]);
  return out;
}
/** Stations along a run: evenly, plus every boundary exactly, with nothing too close to one. */
function stations(from: number, to: number, n: number, bounds: number[]) {
  const b = [...new Set(bounds.filter(x => x >= from - 1e-9 && x <= to + 1e-9).concat([from, to]))];
  const even = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n).filter(x => b.every(y => Math.abs(x - y) > (to - from) / n * 0.4));
  return [...b, ...even].sort((p, q) => p - q);
}

// ---- building ----
type RGB = readonly [number, number, number];
/** Paint kinds, for a car's own colours: its paint, a second tone, the grille, chrome trim, the bed floor. */
const K_PAINT = 0, K_TONE = 1, K_GRILLE = 2, K_TRIM = 3, K_BED = 4;
class Builder {
  p: number[] = []; k: number[] = []; c: number[] = []; uv: number[] = []; ix: number[] = [];
  get n() { return this.p.length / 3; }
  v(x: number, y: number, z: number, kind = 0, col: RGB = [0, 0, 0], u = 0, w = 0) { this.p.push(x, y, z); this.k.push(kind); this.c.push(...col); this.uv.push(u, w); return this.n - 1; }
  tri(a: number, b: number, c: number) { this.ix.push(a, b, c); }
  /** a b c d round the quad, facing out when they go counter-clockwise seen from outside. */
  quad(a: number, b: number, c: number, d: number) { this.ix.push(a, b, c, a, c, d); }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: RGB, top = true) {
    const P = (x: number, y: number, z: number) => this.v(x, y, z, 0, col);
    const f = (a: number[][]) => { const [p, q, r, s] = a.map(([x, y, z]) => P(x, y, z)); this.quad(p, q, r, s); };
    f([[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]);
    if (top) f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
    f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
    f([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]);
    f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
    f([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]);
  }
  /** A round bar from a to b. */
  tube(a: RGB, b: RGB, r: number, col: RGB, seg = 6) {
    const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new Vector3(Math.abs(d.z) < 0.9 ? 0 : 1, 0, Math.abs(d.z) < 0.9 ? 1 : 0).cross(d).normalize(), w = d.clone().cross(u);
    const base = this.n;
    for (let i = 0; i < seg; i++) {
      const t = (i / seg) * Math.PI * 2, ox = (u.x * Math.cos(t) + w.x * Math.sin(t)) * r, oy = (u.y * Math.cos(t) + w.y * Math.sin(t)) * r, oz = (u.z * Math.cos(t) + w.z * Math.sin(t)) * r;
      this.v(a[0] + ox, a[1] + oy, a[2] + oz, 0, col); this.v(b[0] + ox, b[1] + oy, b[2] + oz, 0, col);
    }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.quad(base + i * 2, base + j * 2, base + j * 2 + 1, base + i * 2 + 1); }
  }
  sphere(cx: number, cy: number, cz: number, r: number, col: RGB, sz = 1, seg = 10) {
    const base = this.n, rows = Math.ceil(seg / 2);
    for (let i = 0; i <= rows; i++) for (let j = 0; j < seg; j++) {
      const a = (i / rows) * Math.PI, b = (j / seg) * Math.PI * 2;
      this.v(cx + Math.sin(a) * Math.cos(b) * r, cy + Math.sin(a) * Math.sin(b) * r, cz + Math.cos(a) * r * sz, 0, col);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = base + i * seg + j, b = base + i * seg + (j + 1) % seg; this.quad(a, a + seg, b + seg, b); }
  }
  /** A disc of radius r facing `n` (in the ground plane) at a point, from `seg` wedges. */
  disc(cx: number, cy: number, cz: number, nx: number, ny: number, r: number, col: RGB, seg = 14, kind = 0, rz = r) {
    const c = this.v(cx, cy, cz, kind, col, 0.5, 0.5), base = this.n, tx = -ny, ty = nx, turn = seg === 4 ? Math.PI / 4 : 0, k = seg === 4 ? Math.SQRT2 : 1;
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2 + turn, ca = Math.cos(a) * k, sa = Math.sin(a) * k; this.v(cx + tx * ca * r, cy + ty * ca * r, cz + sa * rz, kind, col, 0.5 + ca / 2, 0.5 + sa / 2); }
    for (let i = 0; i < seg; i++) this.tri(c, base + i, base + (i + 1) % seg);
  }
}
/** A surface of points in rows and columns, and which named piece each of its quads goes to. */
type Grid = { P: number[][]; rows: number; cols: number; kind: (r: number, c: number) => number };
function addRegion(b: Builder, g: Grid, quads: [number, number][], uvOf?: (r: number, c: number, box: number[]) => [number, number]) {
  const map = new Map<number, number>(), box = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [r, c] of quads) { box[0] = Math.min(box[0], r); box[1] = Math.max(box[1], r + 1); box[2] = Math.min(box[2], c); box[3] = Math.max(box[3], c + 1); }
  const at = (r: number, c: number) => {
    const key = r * g.cols + c; let i = map.get(key);
    if (i === undefined) {
      const [x, y, z] = g.P[key], [u, w] = uvOf ? uvOf(r, c, box) : [(r - box[0]) / Math.max(1, box[1] - box[0]), (c - box[2]) / Math.max(1, box[3] - box[2])];
      i = b.v(x, y, z, g.kind(r, c), [0, 0, 0], u, w); map.set(key, i);
    }
    return i;
  };
  for (const [r, c] of quads) b.quad(at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c));
}
/** Jagged teeth of glass left round the frame of a pane that has gone. */
function shardsFor(b: Builder, g: Grid, quads: [number, number][], seed: number) {
  const on = new Set(quads.map(([r, c]) => r * g.cols + c)), has = (r: number, c: number) => on.has(r * g.cols + c);
  let cx = 0, cy = 0, cz = 0, n = 0;
  for (const [r, c] of quads) { const [x, y, z] = g.P[r * g.cols + c]; cx += x; cy += y; cz += z; n++; }
  cx /= n; cy /= n; cz /= n;
  const edge = (a: number[], q: number[], k: number) => {
    if (chance(k, seed, 3) < 0.25) return;
    const mx = (a[0] + q[0]) / 2, my = (a[1] + q[1]) / 2, mz = (a[2] + q[2]) / 2, f = 0.04 + chance(k, seed, 4) ** 2 * 0.3, j = (chance(k, seed, 5) - 0.5) * 0.5;
    const t = b.v(mx + (cx - mx) * f + (q[0] - a[0]) * j, my + (cy - my) * f + (q[1] - a[1]) * j, mz + (cz - mz) * f + (q[2] - a[2]) * j, 0, [0, 0, 0], 0.5, 0.5);
    b.tri(b.v(a[0], a[1], a[2], 0, [0, 0, 0], 0, 0), b.v(q[0], q[1], q[2], 0, [0, 0, 0], 1, 0), t);
  };
  let k = 0;
  for (const [r, c] of quads) {
    const P = (rr: number, cc: number) => g.P[rr * g.cols + cc];
    if (!has(r - 1, c)) edge(P(r, c), P(r, c + 1), k++);
    if (!has(r + 1, c)) edge(P(r + 1, c), P(r + 1, c + 1), k++);
    if (!has(r, c - 1)) edge(P(r, c), P(r + 1, c), k++);
    if (!has(r, c + 1)) edge(P(r, c + 1), P(r + 1, c + 1), k++);
  }
}

/** How each piece of a car is made and drawn, before anybody owns it. */
type Mat = 'paint' | 'interior' | 'chrome' | 'steel' | 'glass' | 'shard' | 'headLens' | 'tailLens' | 'trim' | 'decal';
type Piece = {
  name: string; part: number; mat: Mat; crease: boolean;
  pos: Float32Array; nor: Float32Array; kind: Uint8Array; rgb: Float32Array; uv: BufferAttribute; index: BufferAttribute;
};
type Template = { spec: Spec; feel: Omit<Feel, 'seed'>; pieces: Piece[]; triangles: number; hinge: Map<string, Vector3> };
const ref = new Vector3();
function finish(b: Builder, name: string, part: number, mat: Mat, crease: boolean): Piece {
  const g = new BufferGeometry(), pos = new Float32Array(b.p);
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(b.ix);
  g.computeVertexNormals();
  const nor = new Float32Array(g.getAttribute('normal').array);
  // Ways out of sheet metal face away from the middle of the car, whichever way round its triangles were made.
  if (crease) for (let i = 0; i < nor.length; i += 3) {
    ref.set(pos[i] - pos[i] * 0.5, pos[i + 1], pos[i + 2] - 0.55);
    if (ref.x * nor[i] + ref.y * nor[i + 1] + ref.z * nor[i + 2] < 0) { nor[i] = -nor[i]; nor[i + 1] = -nor[i + 1]; nor[i + 2] = -nor[i + 2]; }
  }
  const index = g.getIndex()!;
  g.dispose();
  return { name, part, mat, crease, pos, nor, kind: Uint8Array.from(b.k), rgb: Float32Array.from(b.c), uv: new BufferAttribute(new Float32Array(b.uv), 2), index };
}

const lin = (hex: string): RGB => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const DARK = lin('#141312'), FLOOR = lin('#1d1c1b'), VINYL = lin('#3b2e27'), BLOCK = lin('#3a3c3e'), VALVE = lin('#b5361d'), CLEANER = lin('#1b1b1b'), RAD = lin('#2a2c2c');
const CHROMEISH = lin('#b9bcbf'), CAGE = lin('#c3c6c8'), SUIT = lin('#d0581d'), HELMET = lin('#ecebe6'), VISOR = lin('#121620'), PIPE = lin('#4a3e34'), TYRE = lin('#181818'), BRASS = lin('#8a7a52');

function build(styleIndex: number): Template {
  const style = STYLES[styleIndex], s = SPECS[style], pieces: Piece[] = [], hinge = new Map<string, Vector3>();
  const [fd, rd] = s.doors;
  // ---- the body's skin, nose to tail ----
  const bounds = [s.xa, s.xc, ...fd, ...(rd ?? []), ...(s.bed ? [s.bed.x, s.bed.x - 0.012] : [])];
  for (let k = 1; k <= 5; k++) { const e = CB * Math.sin((k / 6) * Math.PI / 2); bounds.push(LB - CB + e, -(LB - CB + e)); }
  const X = stations(-LB, LB, 46, bounds);
  const body: Grid = { P: [], rows: X.length, cols: NJ, kind: () => K_PAINT };
  for (const x of X) { const sec = section(s, x); for (let j = 0; j < NJ; j++) body.P.push([x, sec[j * 2], sec[j * 2 + 1]]); }
  const bedAt = (r: number) => !!s.bed && X[r] < s.bed.x - 0.001;
  body.kind = (r, c) => (bedAt(r) && c >= SIDE + SH + 2 && c <= NJ - 1 - SIDE - SH - 2 ? K_BED : K_PAINT);
  const regions = new Map<string, [number, number][]>();
  const put = (name: string, r: number, c: number) => { let l = regions.get(name); if (!l) regions.set(name, l = []); l.push([r, c]); };
  const TOP0 = SIDE + SH, TOP1 = TOP0 + TOP - 1;
  for (let r = 0; r < X.length - 1; r++) {
    const xm = (X[r] + X[r + 1]) / 2;
    for (let c = 0; c < NJ - 1; c++) {
      const top = c >= TOP0 && c < TOP1, left = c < NJ / 2, cc = left ? c : NJ - 2 - c;
      if (top && xm > s.xc && xm < s.xa) continue; // under the cabin
      if (top && xm > s.xa) { put('hood', r, c); continue; }
      if (top && xm < s.xc && !s.gate) { put('trunk', r, c); continue; }
      if (cc >= 1 && cc < SIDE + SH - 1) {
        if (xm > fd[0] && xm < fd[1]) { put(left ? 'doorFL' : 'doorFR', r, c); continue; }
        if (rd && xm > rd[0] && xm < rd[1]) { put(left ? 'doorRL' : 'doorRR', r, c); continue; }
      }
      put('body', r, c);
    }
  }
  // ---- the ends: rows up the section's left side, paired with the right ----
  const M = 12, ends: Grid[] = [];
  for (const front of [true, false]) {
    const sec = section(s, front ? LB : -LB), rows = Math.floor(NJ / 2) + 1, x = front ? LB : -LB;
    const g: Grid = { P: [], rows, cols: M + 1, kind: () => K_PAINT };
    for (let r = 0; r < rows; r++) for (let m = 0; m <= M; m++) {
      const j = r, jj = NJ - 1 - r, f = front ? m / M : 1 - m / M;
      g.P.push([x, sec[j * 2] + (sec[jj * 2] - sec[j * 2]) * f, sec[j * 2 + 1] + (sec[jj * 2 + 1] - sec[j * 2 + 1]) * f]);
    }
    g.kind = (r, m) => { const [, y, z] = g.P[r * g.cols + m]; return front && Math.abs(y) < 0.42 && z > 0.5 && z < 0.82 ? (Math.abs(y) > 0.37 || z < 0.53 || z > 0.79 ? K_TRIM : K_GRILLE) : K_PAINT; };
    ends.push(g);
  }
  // ---- the cabin ----
  const fa = s.xa - s.xa2, ra = s.xc2 - s.xc;
  const winF = [s.xa2 + 0.03 * fa, s.xa - 0.1 * fa], winR = [s.xc + 0.1 * ra, s.xc2 - 0.03 * ra];
  const cb = [s.xa2, s.xc2, s.sideBack, ...winF, ...winR, ...s.pillars.flatMap(p => [p - 0.045, p + 0.045])];
  for (let k = 1; k < 5; k++) cb.push(s.xa2 + fa * k / 5, s.xc + ra * k / 5);
  const CX = stations(s.xc, s.xa, 22, cb), cab: Grid = { P: [], rows: CX.length, cols: NC, kind: () => K_PAINT };
  for (const x of CX) { const sec = cabSection(s, x); for (let j = 0; j < NC; j++) cab.P.push([x, sec[j * 2], sec[j * 2 + 1]]); }
  const cabQ = new Map<string, [number, number][]>(), cput = (name: string, r: number, c: number) => { let l = cabQ.get(name); if (!l) cabQ.set(name, l = []); l.push([r, c]); };
  const C0 = CS + 2, C1 = C0 + CAB_TOP.length - 1;
  cab.kind = (r, c) => (c >= C0 - 1 && c <= C1 + 1 && CX[r] <= s.xa2 + 0.01 && CX[r] >= s.xc2 - 0.01 ? K_TONE : K_PAINT);
  for (let r = 0; r < CX.length - 1; r++) {
    const xm = (CX[r] + CX[r + 1]) / 2;
    for (let c = 0; c < NC - 1; c++) {
      const left = c < NC / 2, cc = left ? c : NC - 2 - c;
      if (c >= C0 && c < C1) {
        const inner = c > C0 && c < C1 - 1;
        if (inner && xm > winF[0] && xm < winF[1]) cput('glassF', r, c);
        else if (inner && xm > winR[0] && xm < winR[1]) cput('glassR', r, c);
        else cput('cab', r, c);
        continue;
      }
      const side = cc < CS - 1, glass = side && cc >= 1 && !(cc === CS - 2 && xm > s.xa2 - 0.02) && xm > s.sideBack && xm < winF[1] && s.pillars.every(p => Math.abs(xm - p) > 0.045);
      cput(glass ? (left ? 'glassL' : 'glassRt') : 'cab', r, c);
    }
  }
  // ---- painted pieces ----
  const paintPiece = (name: string, part: number, fill: (b: Builder) => void) => { const b = new Builder(); fill(b); pieces.push(finish(b, name, part, 'paint', true)); };
  paintPiece('body', -1, b => {
    addRegion(b, body, regions.get('body')!);
    addRegion(b, cab, cabQ.get('cab')!);
    ends.forEach((g, e) => {
      const q: [number, number][] = [];
      for (let r = 0; r < g.rows - 1; r++) for (let m = 0; m < M; m++) {
        const z = (g.P[r * g.cols + m][2] + g.P[(r + 1) * g.cols + m][2]) / 2;
        if (e === 1 && s.bed && r >= SIDE + SH) continue;
        if (e === 1 && s.gate && z > 0.56) continue;
        q.push([r, m]);
      }
      addRegion(b, g, q);
    });
  });
  paintPiece('hood', PART.hood, b => addRegion(b, body, regions.get('hood')!));
  hinge.set('hood', new Vector3(s.xa + 0.02, 0, s.belt));
  if (s.gate) {
    paintPiece('trunk', PART.trunk, b => {
      const g = ends[1], q: [number, number][] = [];
      for (let r = 0; r < g.rows - 1; r++) for (let m = 0; m < M; m++) {
        const z = (g.P[r * g.cols + m][2] + g.P[(r + 1) * g.cols + m][2]) / 2;
        if (s.bed && r >= SIDE + SH) continue;
        if (z > 0.56) q.push([r, m]);
      }
      addRegion(b, g, q);
      // A tailgate has some thickness, so it isn't a sheet of paper when it drops.
      const base = b.n;
      for (let i = 0; i < base; i++) b.v(b.p[i * 3] + 0.05, b.p[i * 3 + 1], b.p[i * 3 + 2], K_PAINT);
      for (let i = 0; i < b.ix.length; i += 3) if (b.ix[i] < base) b.tri(b.ix[i] + base, b.ix[i + 2] + base, b.ix[i + 1] + base);
    });
    hinge.set('trunk', new Vector3(-LB, 0, 0.56));
  } else {
    paintPiece('trunk', PART.trunk, b => addRegion(b, body, regions.get('trunk')!));
    hinge.set('trunk', new Vector3(s.xc - 0.02, 0, s.belt));
  }
  const doorNames = ['doorFL', 'doorFR', 'doorRL', 'doorRR'] as const;
  for (const name of doorNames) {
    const q = regions.get(name);
    if (!q) continue;
    const range = name.startsWith('doorF') ? fd : rd!, sign = name.endsWith('L') ? 1 : -1, part = PART[name];
    paintPiece(name, part, b => addRegion(b, body, q));
    hinge.set(name, new Vector3(range[1], sign * sidePoint(s, range[1], 0.5)[0], (s.sill + s.belt) / 2));
    // The number, sprayed on the front doors.
    if (name === 'doorFL' || name === 'doorFR') {
      const b = new Builder(), cols = 12, rows = 6, x0 = range[0] + 0.1, x1 = range[1] - 0.1, mid = (x0 + x1) / 2, half = Math.min((x1 - x0) / 2, 0.5);
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
        const x = mid - half + (2 * half * i) / cols, t = 0.16 + 0.76 * j / rows, [y, z] = sidePoint(s, x, t);
        b.v(x, sign * (y + 0.006), z, 0, [1, 1, 1], sign > 0 ? 1 - i / cols : i / cols, j / rows);
      }
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j; if (sign > 0) b.quad(a, a + rows + 1, a + rows + 2, a + 1); else b.quad(a, a + 1, a + rows + 2, a + rows + 1); }
      pieces.push(finish(b, `${name}Num`, part, 'decal', true));
    }
  }
  // The number on the roof, read from the left.
  {
    const b = new Builder(), cols = 10, rows = 8, mid = (s.xa2 + s.xc2) / 2, hx = Math.min(0.36, (s.xa2 - s.xc2) / 2 - 0.06), hy = Math.min(0.62, s.wr - 0.15);
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      const y = hy - (2 * hy * i) / cols, x = mid - hx + (2 * hx * j) / rows;
      b.v(x, y, roofAt(s, x) + 0.03 * (1 - (y / s.wr) ** 2) + 0.008, 0, [1, 1, 1], i / cols, j / rows);
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j; b.quad(a, a + 1, a + rows + 2, a + rows + 1); }
    pieces.push(finish(b, 'roofNum', -1, 'decal', true));
  }
  // ---- glass ----
  for (const name of ['glassF', 'glassR', 'glassL', 'glassRt'] as const) {
    const q = cabQ.get(name);
    if (!q) continue;
    const g = new Builder(), sh = new Builder();
    // Set a hair inside the frame.
    const inset: Grid = { ...cab, P: cab.P.map(([x, y, z]) => [x, y * 0.995, z - 0.004]) };
    addRegion(g, inset, q);
    shardsFor(sh, inset, q, PART[name] * 17 + styleIndex);
    pieces.push(finish(g, name, PART[name], 'glass', false));
    pieces.push(finish(sh, `${name}Shards`, PART[name], 'shard', false));
  }
  // ---- lamps ----
  const nose = (y: number) => { const e = Math.abs(y) - (WB - CB); if (e <= 0) return { x: LB, nx: 1, ny: 0 }; const a = Math.asin(Math.min(1, e / CB)); return { x: LB - CB + CB * Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) * Math.sign(y) }; };
  for (const [name, side] of [['lightFL', 1], ['lightFR', -1]] as const) {
    const b = new Builder(), t = new Builder();
    const spots = s.lamps === 'round' ? [0.46, 0.7] : [0.58];
    for (const y0 of spots) {
      const y = side * y0, n = nose(y), z = 0.69;
      if (s.lamps === 'round') { b.disc(n.x + n.nx * 0.008, y + n.ny * 0.008, z, n.nx, n.ny, 0.085, [1, 1, 1]); t.disc(n.x + n.nx * 0.004, y + n.ny * 0.004, z, n.nx, n.ny, 0.105, [1, 1, 1], 14, 0); }
      else { b.disc(n.x + n.nx * 0.008, y + n.ny * 0.008, z, n.nx, n.ny, 0.2, [1, 1, 1], 4, 0, 0.09); t.disc(n.x + n.nx * 0.004, y + n.ny * 0.004, z, n.nx, n.ny, 0.24, [1, 1, 1], 4, 0, 0.115); }
    }
    pieces.push(finish(b, name, PART[name], 'headLens', false));
    pieces.push(finish(t, `${name}Bezel`, -1, 'trim', false));
  }
  for (const [name, side] of [['lightRL', 1], ['lightRR', -1]] as const) {
    const b = new Builder(), y = side * 0.66, n = nose(y);
    b.disc(-n.x - n.nx * 0.008, y + n.ny * 0.008, s.bed ? 0.78 : 0.72, -n.nx, n.ny, 0.2, [1, 1, 1], 4, 0, 0.075);
    pieces.push(finish(b, name, PART[name], 'tailLens', false));
  }
  // ---- bumpers: a bar wrapped round the corners of the outline ----
  for (const front of [true, false]) {
    const b = new Builder(), N = 22, profile = s.steel ? [[0.07, -0.1], [0.07, 0.1], [-0.07, 0.1], [-0.07, -0.1]] : [[0.066, -0.035], [0.066, 0.035], [0.055, 0.07], [0.03, 0.088], [-0.06, 0.088], [-0.06, -0.088], [0.03, -0.088], [0.055, -0.07]];
    const zc = front ? 0.47 : 0.5, P = profile.length, rings: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (front ? 0 : Math.PI) + ((i / N) * 2 - 1) * 0.42 * (front ? 1 : -1);
      const c = Math.cos(a), sn = Math.sin(a);
      // Out along the ray to the footprint's rounded rectangle.
      let lo = 0, hi = 4;
      for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, px = Math.abs(c * m) - (HALF_L - CB), py = Math.abs(sn * m) - (HALF_W - CB); (Math.max(px, 0) ** 2 + Math.max(py, 0) ** 2 <= CB * CB ? (lo = m) : (hi = m)); }
      const x = c * lo, y = sn * lo, ex = Math.max(-(HALF_L - CB), Math.min(HALF_L - CB, x)), ey = Math.max(-(HALF_W - CB), Math.min(HALF_W - CB, y));
      let nx = x - ex, ny = y - ey; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
      rings.push(b.n);
      for (const [dn, dz] of profile) b.v(x + nx * (dn - 0.075), y + ny * (dn - 0.075), zc + dz);
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < P; k++) { const a = rings[i] + k, q = rings[i] + (k + 1) % P; b.quad(a, q, q + P, a + P); }
    for (const r of [rings[0], rings[N]]) for (let k = 1; k < P - 1; k++) b.tri(r, r + k, r + k + 1);
    for (const y of [-0.5, 0.5]) { const x = front ? LB - 0.16 : -LB + 0.16, x1 = front ? HALF_L - 0.12 : -HALF_L + 0.12; b.box(Math.min(x, x1), Math.max(x, x1), y - 0.04, y + 0.04, zc - 0.05, zc + 0.03, [0, 0, 0]); }
    pieces.push(finish(b, front ? 'bumperF' : 'bumperR', front ? PART.bumperF : PART.bumperR, s.steel ? 'steel' : 'chrome', true));
  }
  // ---- inside: the floor, the engine bay, the trunk, the seats, the cage and the driver ----
  {
    const b = new Builder(), belt = s.belt;
    b.box(-LB + 0.25, LB - 0.25, -0.88, 0.88, 0.25, 0.3, FLOOR);
    // Wheel wells.
    for (const [wx, wy] of WHEEL_AT) {
      const sg = Math.sign(wy), base = b.n, n = 10;
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, x = wx + Math.cos(a) * (ARCH - 0.02), z = WHEEL_R + Math.sin(a) * (ARCH - 0.04); b.v(x, sg * 0.55, z, 0, DARK); b.v(x, sg * 0.95, z, 0, DARK); }
      for (let i = 0; i < n; i++) b.quad(base + i * 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      b.box(wx - 0.05, wx + 0.05, sg * 0.5 - 0.06, sg * 0.5 + 0.06, 0.2, 0.36, PIPE);
    }
    // Engine bay: a dark tub, the block, its valve covers, the air cleaner, the radiator and battery.
    b.box(s.xa + 0.02, LB - 0.3, -0.78, 0.78, 0.3, belt - 0.05, DARK, false);
    b.box(s.xa - 0.06, s.xa - 0.02, -0.86, 0.86, 0.3, belt, DARK);
    b.box(1.0, 1.75, -0.3, 0.3, 0.32, 0.72, BLOCK);
    for (const y of [-0.2, 0.2]) b.box(1.05, 1.7, y - 0.07, y + 0.07, 0.72, 0.8, VALVE);
    { const base = b.n; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.v(1.38 + Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.8, 0, CLEANER); b.v(1.38 + Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.9, 0, CLEANER); } for (let i = 0; i < 12; i++) { const j = (i + 1) % 12; b.quad(base + i * 2, base + j * 2, base + j * 2 + 1, base + i * 2 + 1); } b.sphere(1.38, 0, 0.9, 0.2, CHROMEISH, 0.12, 12); }
    b.box(2.06, 2.16, -0.6, 0.6, 0.4, 0.86, RAD);
    b.box(1.82, 2.0, 0.42, 0.66, 0.5, 0.72, DARK);
    // Trunk tub and spare, or the bed's floor shows already.
    if (!s.gate) { b.box(-LB + 0.3, s.xc - 0.02, -0.78, 0.78, 0.32, s.belt - 0.06, DARK, false); b.box(-2.15, -1.6, -0.28, 0.28, 0.32, 0.5, TYRE); }
    // Seats, a dash and a wheel.
    b.box(s.xa - 0.4, s.xa - 0.05, -0.84, 0.84, 0.74, belt + 0.03, DARK);
    // Everything about the seat moves forward in a short cab.
    const sx = Math.max(0, s.xc + 0.1 - -0.72);
    b.box(-0.6 + sx, -0.12 + sx, -0.78, 0.78, 0.3, 0.6, VINYL); b.box(-0.72 + sx, -0.58 + sx, -0.78, 0.78, 0.6, 1.12, VINYL);
    if (style === 'sedan' || style === 'wagon') { b.box(-1.5, -1.0, -0.8, 0.8, 0.3, 0.58, VINYL); b.box(-1.6, -1.48, -0.8, 0.8, 0.58, 1.02, VINYL); }
    const wheel: RGB = [s.xa - 0.46, 0.38, 0.97];
    { const n = 12, r = 0.18; let prev: RGB | null = null; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, p: RGB = [wheel[0] + Math.sin(a) * r * 0.45, wheel[1] + Math.cos(a) * r, wheel[2] + Math.sin(a) * r * 0.85]; if (prev) b.tube(prev, p, 0.018, DARK, 5); prev = p; } }
    b.tube([wheel[0] + 0.05, wheel[1], wheel[2]], [s.xa - 0.15, 0.38, 0.8], 0.025, DARK, 5);
    // The driver: suit, arms to the wheel, a helmet with its visor toward the road.
    b.box(-0.62 + sx, -0.36 + sx, 0.2, 0.56, 0.6, 1.02, SUIT);
    for (const y of [0.22, 0.54]) b.tube([-0.45 + sx, y, 0.98], [wheel[0] - 0.06, y < 0.38 ? 0.28 : 0.48, wheel[2] + 0.04], 0.045, SUIT, 6);
    b.sphere(-0.47 + sx, 0.38, 1.16, 0.14, HELMET, 1.05, 10);
    b.box(-0.37 + sx, -0.33 + sx, 0.29, 0.47, 1.12, 1.2, VISOR);
    // A roll cage: a hoop behind the seat, rails along the roof to the windshield, bars along the doors.
    const top = s.roof - 0.07, hoopX = -0.78 + sx, ry = s.wr - 0.1;
    for (const sg of [-1, 1]) {
      b.tube([hoopX, sg * 0.8, 0.31], [hoopX, sg * ry, top], 0.026, CAGE);
      b.tube([hoopX, sg * ry, top], [s.xa2 + 0.04, sg * (ry - 0.02), roofAt(s, s.xa2 + 0.04) - 0.06], 0.026, CAGE);
      b.tube([s.xa2 + 0.04, sg * (ry - 0.02), roofAt(s, s.xa2 + 0.04) - 0.06], [s.xa - 0.12, sg * 0.82, belt - 0.02], 0.026, CAGE);
      b.tube([hoopX, sg * 0.84, 0.72], [s.xa - 0.12, sg * 0.84, 0.72], 0.024, CAGE);
      b.tube([hoopX, sg * 0.84, 0.5], [s.xa - 0.12, sg * 0.84, 0.86], 0.022, CAGE);
    }
    b.tube([hoopX, ry, top], [hoopX, -ry, top], 0.026, CAGE);
    b.tube([hoopX, 0.8, 0.35], [hoopX, -ry, top], 0.024, CAGE);
    // Exhaust, out of the back on the right, with its muffler.
    b.tube([-0.6, -0.5, 0.22], [-1.1, -0.55, 0.22], 0.035, PIPE);
    b.box(-1.7, -1.1, -0.68, -0.42, 0.14, 0.3, PIPE);
    b.tube([-1.7, -0.55, 0.22], [-HALF_L - 0.04, -0.55, 0.26], 0.035, PIPE);
    b.sphere(-HALF_L - 0.04, -0.55, 0.26, 0.04, BRASS, 1, 6);
    pieces.push(finish(b, 'inside', -1, 'interior', false));
  }
  const triangles = pieces.reduce((n, p) => n + p.index.count / 3, 0) + 4 * WHEEL_TRIS;
  return { spec: s, feel: { belt: s.belt, roof: s.roof }, pieces, triangles, hinge };
}

// ---- what all cars share ----
let shared: ReturnType<typeof makeShared> | null = null;
function makeShared() {
  const tread = treadTexture(), glass = [0, 1, 2, 3].map(glassTexture);
  const head = lensTexture('head'), tail = lensTexture('tail');
  const glassMat = (map: Texture) => new MeshStandardMaterial({ map, transparent: true, roughness: 0.06, metalness: 0.3, side: DoubleSide, depthWrite: false });
  const paintMat = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.22, side: DoubleSide });
  // Crumpled, scraped metal is dull: each point's wear (0 to 1) takes away its shine.
  paintMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float wear;\nvarying float vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWear = wear;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWear;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, vWear);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - vWear;');
  };
  const mats = {
    paint: paintMat,
    interior: new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.15, side: DoubleSide }),
    chrome: new MeshStandardMaterial({ color: '#dfe2e4', metalness: 0.92, roughness: 0.2, side: DoubleSide }),
    steel: new MeshStandardMaterial({ color: '#3b3d3f', metalness: 0.6, roughness: 0.55, side: DoubleSide }),
    trim: new MeshStandardMaterial({ color: '#c9cccf', metalness: 0.9, roughness: 0.25, side: DoubleSide }),
    glass: glass.map(glassMat),
    shard: glassMat(glass[3]),
    headLens: new MeshStandardMaterial({ map: head, emissive: '#fff4d6', emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.1 }),
    headCracked: new MeshStandardMaterial({ map: head, color: '#bdb9a6', emissive: '#fff4d6', emissiveIntensity: 0.12, roughness: 0.5 }),
    tailLens: new MeshStandardMaterial({ map: tail, emissive: '#c01018', emissiveIntensity: 0.4, roughness: 0.2 }),
    tailCracked: new MeshStandardMaterial({ map: tail, color: '#8a6a6a', emissive: '#801010', emissiveIntensity: 0.12, roughness: 0.5 }),
    broken: new MeshStandardMaterial({ color: '#1c1b1a', roughness: 0.9, metalness: 0.3 }),
    rubber: new MeshStandardMaterial({ map: tread.map, bumpMap: tread.bump, bumpScale: 2, roughness: 0.92, metalness: 0 }),
    rim: new MeshStandardMaterial({ color: '#8d9093', metalness: 0.75, roughness: 0.4, side: DoubleSide }),
    hub: new MeshStandardMaterial({ color: '#e4e6e8', metalness: 0.95, roughness: 0.18, side: DoubleSide }),
    drum: new MeshStandardMaterial({ color: '#4a3b30', metalness: 0.6, roughness: 0.7 }),
  };
  // Tyre: a rounded section, lathed round the axle (y).
  const tyreProfile = [[0.25, -0.11], [0.3, -0.122], [0.343, -0.118], [0.358, -0.095], [0.362, -0.05], [0.363, 0], [0.362, 0.05], [0.358, 0.095], [0.343, 0.118], [0.3, 0.122], [0.25, 0.11]].map(([r, y]) => new Vector2(r, y));
  const rimProfile = [[0.245, 0.1], [0.24, 0.085], [0.2, 0.068], [0.12, 0.074], [0.075, 0.095], [0.0, 0.098]].map(([r, y]) => new Vector2(r, y));
  const hubProfile = [[0.13, 0.1], [0.11, 0.112], [0.07, 0.122], [0.0, 0.126]].map(([r, y]) => new Vector2(r, y));
  const geo = {
    tyre: new LatheGeometry(tyreProfile, 22), rim: new LatheGeometry(rimProfile, 16), hub: new LatheGeometry(hubProfile, 14),
    inner: new LatheGeometry([[0.0, -0.06], [0.245, -0.06], [0.25, -0.1]].map(([r, y]) => new Vector2(r, y)), 12),
    drum: new LatheGeometry([[0, 0.06], [0.05, 0.06], [0.06, 0.03], [0.15, 0.03], [0.16, 0.0], [0.16, -0.05], [0.0, -0.05]].map(([r, y]) => new Vector2(r, y)), 14),
  };
  const templates = new Map<number, Template>(), numbers = new Map<string, MeshStandardMaterial>();
  return { mats, geo, templates, numbers };
}
const WHEEL_TRIS = 22 * 10 * 2 + 16 * 5 * 2 + 14 * 3 * 2 + 12 * 2 * 2;
function common() { return (shared ??= makeShared()); }
function template(style: number) { const s = common(); let t = s.templates.get(style); if (!t) s.templates.set(style, t = build(style)); return t; }
function numberMaterial(num: number, color: string) {
  const s = common(), key = `${num}${color}`;
  let m = s.numbers.get(key);
  if (!m) s.numbers.set(key, m = new MeshStandardMaterial({ map: numberTexture(num, color), transparent: true, alphaTest: 0.04, roughness: 0.65, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, side: DoubleSide }));
  return m;
}
/** How many triangles a style is made of. */
export const trianglesOf = (style: number) => template(style).triangles;
/** Frees everything all the cars share. Cars made afterwards build it again. */
export function sharedDispose() {
  if (!shared) return;
  const { mats, geo, numbers } = shared;
  const all: Material[] = Object.values(mats).flat();
  for (const m of [...all, ...numbers.values()]) { for (const t of [(m as MeshStandardMaterial).map, (m as MeshStandardMaterial).bumpMap]) t?.dispose(); m.dispose(); }
  for (const g of Object.values(geo)) g.dispose();
  shared = null;
}

// ---- one car ----
type Live = { piece: Piece; mesh: Mesh; geo: BufferGeometry; pos: Float32Array; col: Float32Array | null; base: Float32Array | null; wear: Float32Array };
/** A part that can come loose: what to turn, round where, and how it swings. */
type Swing = { obj: Group; angle: number; speed: number; side: number };

export class CarModel {
  readonly root = new Group();
  readonly anchors: { engine: Vector3; exhaust: Vector3; radiator: Vector3; wheels: Vector3[]; driver: Vector3; hood: Vector3 };
  private t: Template;
  private feel: Feel;
  private live: Live[] = [];
  /** Each part's meshes, by part index, for hiding and swapping materials. */
  private byPart: Mesh[][] = PARTS.map(() => []);
  private shards: Mesh[][] = PARTS.map(() => []);
  /** The thing that moves when a part hangs: its hinge. */
  private hinges = new Map<number, Group>();
  private swings = new Map<number, Swing>();
  private wheels: { mount: Group; steer: Group; spin: Group; drum: Mesh; rest: Vector3; toe: number; camber: number }[] = [];
  private sig = NaN; private colorSig = NaN;
  private spin = 0; private lastVx = 0; private lastVy = 0; private ax = 0; private ay = 0; private time = 0;
  private grime: Grime = { dirt: 0, scorch: 0 };
  private crush: readonly number[] = [];
  private bumperEnd = [0, 0];
  /** Where each hinge is on the car as new; it moves with the metal round it. */
  private hingeRest = new Map<number, Vector3>();
  private shape: Shape = shapeOf([]);

  constructor(look: Look) {
    const style = ((look.style % STYLES.length) + STYLES.length) % STYLES.length, t = (this.t = template(style)), s = t.spec, { mats } = common();
    this.feel = { ...t.feel, seed: (look.num * 131 + style * 7 + 1) | 0 };
    // A second tone on the roof for some, by their number.
    const paintCol = lin(look.color), tone = chance(look.num, style, 41) < 0.4 ? lin(inkFor(look.color) === '#141414' ? '#f2efe6' : '#1e1e1e') : paintCol;
    const kindCol: RGB[] = [paintCol, tone, lin('#121212'), lin('#a9adb0'), lin('#2b2a28')];
    const numMat = numberMaterial(look.num, look.color);
    for (const name of ['hood', 'trunk', 'doorFL', 'doorFR', 'doorRL', 'doorRR', 'bumperF', 'bumperR']) {
      const h = t.hinge.get(name), g = new Group();
      g.position.copy(h ?? new Vector3());
      this.root.add(g);
      const part = PART[name as keyof typeof PART];
      this.hinges.set(part, g); this.hingeRest.set(part, g.position.clone());
    }
    for (const piece of t.pieces) {
      const geo = new BufferGeometry(), pos = piece.pos.slice();
      geo.setAttribute('position', new BufferAttribute(pos, 3));
      geo.setAttribute('normal', new BufferAttribute(piece.nor.slice(), 3));
      geo.setAttribute('uv', piece.uv);
      geo.setIndex(piece.index);
      let col: Float32Array | null = null, base: Float32Array | null = null;
      if (piece.mat === 'paint' || piece.mat === 'interior') {
        col = new Float32Array(pos.length); base = new Float32Array(pos.length);
        for (let i = 0; i < piece.kind.length; i++) {
          const c = piece.mat === 'paint' ? kindCol[piece.kind[i]] : [piece.rgb[i * 3], piece.rgb[i * 3 + 1], piece.rgb[i * 3 + 2]];
          base[i * 3] = c[0]; base[i * 3 + 1] = c[1]; base[i * 3 + 2] = c[2];
        }
        col.set(base);
        geo.setAttribute('color', new BufferAttribute(col, 3));
      }
      if (piece.mat === 'paint') geo.setAttribute('wear', new BufferAttribute(new Float32Array(pos.length / 3), 1));
      const mat = piece.mat === 'decal' ? numMat : piece.mat === 'glass' ? mats.glass[0] : piece.mat === 'shard' ? mats.shard : mats[piece.mat];
      const mesh = new Mesh(geo, mat);
      mesh.castShadow = piece.mat !== 'glass' && piece.mat !== 'shard' && piece.mat !== 'decal';
      mesh.receiveShadow = piece.mat === 'paint' || piece.mat === 'interior';
      if (piece.mat === 'shard') mesh.visible = false;
      this.live.push({ piece, mesh, geo, pos, col, base, wear: new Float32Array(pos.length / 3) });
      // Where it hangs: hinged parts go in their hinge, offset back so their points stay where they were made.
      const g = piece.part >= 0 ? this.hinges.get(piece.part) : undefined;
      if (g) { mesh.position.copy(g.position).negate(); g.add(mesh); } else this.root.add(mesh);
      if (piece.part >= 0) (piece.mat === 'shard' ? this.shards : this.byPart)[piece.part].push(mesh);
    }
    // Wheels.
    const { geo } = common();
    WHEEL_AT.forEach(([x, y], k) => {
      const mount = new Group(), steer = new Group(), spin = new Group(), flip = new Group();
      mount.position.set(x, y, WHEEL_R);
      if (y < 0) flip.rotation.z = Math.PI;
      for (const [g, m] of [[geo.tyre, mats.rubber], [geo.rim, mats.rim], [geo.hub, mats.hub], [geo.inner, mats.rim]] as const) { const mesh = new Mesh(g, m); mesh.castShadow = true; flip.add(mesh); }
      spin.add(flip); steer.add(spin); mount.add(steer); this.root.add(mount);
      const drum = new Mesh(geo.drum, mats.drum);
      drum.position.set(x, y * 0.9, 0.2); if (y < 0) drum.rotation.z = Math.PI; drum.visible = false;
      this.root.add(drum);
      const sign = chance(look.num, k, 77) < 0.5 ? -1 : 1;
      this.wheels.push({ mount, steer, spin, drum, rest: mount.position.clone(), toe: sign * (0.08 + chance(k, look.num, 78) * 0.1), camber: (y > 0 ? -1 : 1) * (0.1 + chance(k, look.num, 79) * 0.12) });
      this.hinges.set(WHEELS[k], mount);
      this.byPart[WHEELS[k]].push(...(flip.children as Mesh[]));
    });
    this.anchors = {
      engine: new Vector3(1.4, 0, 0.8), exhaust: new Vector3(-HALF_L - 0.06, -0.55, 0.26), radiator: new Vector3(2.1, 0, 0.8),
      wheels: WHEEL_AT.map(([x, y]) => new Vector3(x, y, WHEEL_R)), driver: new Vector3(-0.47 + Math.max(0, s.xc + 0.82), 0.38, 1.16), hood: new Vector3(s.xa + 0.25, 0, s.belt + 0.28),
    };
    this.root.rotation.order = 'ZYX';
  }
  private isDoor(part: number) { return part === PART.doorRL || part === PART.doorRR ? !!this.t.spec.doors[1] : true; }

  update(p: Pose, dt: number) {
    const r = this.root, d = Math.max(dt, 1e-3);
    r.position.set(p.x, p.y, p.z);
    r.rotation.set(p.roll, p.pitch, p.h);
    // How the car is being thrown about, in its own frame, for whatever hangs off it.
    const c = Math.cos(p.h), s = Math.sin(p.h), gx = (p.vx - this.lastVx) / d, gy = (p.vy - this.lastVy) / d;
    this.ax += (Math.max(-40, Math.min(40, gx * c + gy * s)) - this.ax) * Math.min(1, d * 12);
    this.ay += (Math.max(-40, Math.min(40, -gx * s + gy * c)) - this.ay) * Math.min(1, d * 12);
    this.lastVx = p.vx; this.lastVy = p.vy; this.time += d;
    const ahead = p.vx * c + p.vy * s, speed = Math.hypot(p.vx, p.vy);
    this.deform(p);
    this.recolor(p);
    // Wheels: steering, rolling, bent and gone.
    this.spin = (this.spin + ahead * d / WHEEL_R) % (Math.PI * 2);
    this.wheels.forEach((w, k) => {
      const cond = p.parts[WHEELS[k]], gone = cond <= 0, bent = cond < LOOSE;
      w.mount.visible = !gone; w.drum.visible = gone;
      w.steer.rotation.set(bent ? w.camber : 0, 0, (k < 2 ? p.steer : 0) + (bent ? w.toe : 0));
      w.spin.rotation.y = this.spin + (bent ? Math.sin(this.spin) * 0.04 : 0);
    });
    // Panels, glass and lamps by their condition.
    const { mats } = common();
    for (let part = 0; part < PARTS.length; part++) {
      const cond = p.parts[part], name = PARTS[part];
      if (name.startsWith('wheel')) continue;
      const meshes = this.byPart[part];
      if (name.startsWith('glass')) {
        const level = cond >= 0.999 ? 0 : cond > 0.66 ? 1 : cond > 0.33 ? 2 : 3;
        for (const m of meshes) { m.visible = cond > 0; m.material = mats.glass[level]; }
        for (const m of this.shards[part]) m.visible = cond <= 0;
        continue;
      }
      if (name.startsWith('light')) {
        const head = name.startsWith('lightF');
        for (const m of meshes) m.material = cond <= 0 ? mats.broken : cond < 0.5 ? (head ? mats.headCracked : mats.tailCracked) : head ? mats.headLens : mats.tailLens;
        continue;
      }
      const fixed = !this.isDoor(part);
      const hidden = cond <= 0 && !fixed, g = this.hinges.get(part);
      if (g) g.visible = !hidden;
      if (!g || fixed) continue;
      this.hang(part, g, cond, p, speed, d);
    }
  }

  /** Swings whatever has come loose about its hinge. */
  private hang(part: number, g: Group, cond: number, p: Pose, speed: number, d: number) {
    const name = PARTS[part];
    let sw = this.swings.get(part);
    if (cond >= LOOSE || cond <= 0) {
      if (sw) { this.swings.delete(part); g.rotation.set(0, 0, 0); this.rehinge(part, g, 0); }
      return;
    }
    const how = (LOOSE - cond) / LOOSE;
    if (!sw) {
      sw = { obj: g, angle: 0, speed: 0, side: 1 };
      if (name.startsWith('bumper')) {
        // The end on the more crushed side lets go, and the other holds.
        const front = name === 'bumperF', left = this.crushAround(front ? 2 : 10), right = this.crushAround(front ? 22 : 14);
        sw.side = left > right ? -1 : 1; // which end still holds
        this.rehinge(part, g, sw.side);
      }
      this.swings.set(part, sw);
    }
    let rest = 0, drive = 0;
    const flutter = Math.sin(this.time * (6 + speed * 0.9) + part) * Math.min(1, speed / 12);
    if (name.startsWith('door')) {
      const left = name.endsWith('L');
      rest = 0.16 + 0.4 * how;
      drive = -this.ax * 0.06 + (left ? -this.ay : this.ay) * 0.05 + flutter * 0.6;
      sw.angle = Math.max(0, Math.min(1.3, sw.angle));
      g.rotation.set(0, 0, (left ? -1 : 1) * this.step(sw, rest, drive, d, 0, 1.3));
    } else if (name === 'hood') {
      rest = 0.28 + 0.55 * how + Math.min(0.25, speed * 0.012);
      drive = flutter * 1.5 - this.ax * 0.03;
      g.rotation.set(0, -this.step(sw, rest, drive, d, 0, 1.2), 0);
    } else if (name === 'trunk') {
      rest = this.t.spec.gate ? 0.6 + 0.9 * how : 0.3 + 0.5 * how;
      drive = flutter + this.ax * 0.04;
      const a = this.step(sw, rest, drive, d, 0, this.t.spec.gate ? 1.55 : 1.1);
      g.rotation.set(0, this.t.spec.gate ? -a : a, 0);
    } else {
      // A bumper drops at the end that let go, as far as the ground allows, and swings.
      rest = 0.1 + 0.12 * how;
      drive = this.ay * 0.02 * sw.side + flutter * 0.5;
      const a = this.step(sw, rest, drive, d, 0, 0.24);
      g.rotation.set(sw.side * a, 0, sw.side * a * 0.25 * (name === 'bumperF' ? 1 : -1));
    }
  }
  /** One step of a damped spring toward `rest`, kept within its stops. */
  private step(sw: Swing, rest: number, drive: number, d: number, lo: number, hi: number) {
    sw.speed += ((rest - sw.angle) * 60 - sw.speed * 5 + drive * 60) * d;
    sw.angle += sw.speed * d;
    if (sw.angle < lo) { sw.angle = lo; sw.speed = Math.abs(sw.speed) * 0.3; }
    if (sw.angle > hi) { sw.angle = hi; sw.speed = -Math.abs(sw.speed) * 0.3; }
    return sw.angle;
  }
  /** Moves a bumper's hinge to the end that holds (1 left, -1 right), or back to its middle. */
  private rehinge(part: number, g: Group, side: number) {
    if (part !== PART.bumperF && part !== PART.bumperR) return;
    const idx = part === PART.bumperF ? 0 : 1;
    if (this.bumperEnd[idx] === side) return;
    this.bumperEnd[idx] = side;
    const x = part === PART.bumperF ? HALF_L - 0.12 : -HALF_L + 0.12;
    this.hingeRest.get(part)!.set(side ? x : 0, side * 0.92, side ? (part === PART.bumperF ? 0.47 : 0.5) : 0);
    this.place(part, g);
  }
  /** Puts a hinge where the metal round it has been pushed, keeping its part where it is until it turns. */
  private place(part: number, g: Group) {
    const r = this.hingeRest.get(part)!, m = bend(r.x, r.y, r.z, 0, 0, 1, this.shape, 0, this.feel, false);
    g.position.set(m.x, m.y, m.z);
    for (const c of g.children) c.position.set(-m.x, -m.y, -m.z);
  }
  private crushAround(bin: number) { const c = this.crush; return c.length ? c[(bin + c.length - 1) % c.length] + c[bin % c.length] + c[(bin + 1) % c.length] : 0; }

  /** Bends every piece by the car's damage, if it has changed since last time. */
  private deform(p: Pose) {
    let sig = p.roof * 7919 + 1;
    for (let i = 0; i < p.crush.length; i++) sig = (sig * 31 + Math.round(p.crush[i] * 400)) % 2147483647;
    if (sig === this.sig) return;
    this.sig = sig; this.crush = p.crush;
    const { feel } = this, shape = (this.shape = shapeOf(p.crush));
    for (const [part, g] of this.hinges) if (this.hingeRest.has(part)) this.place(part, g);
    for (const l of this.live) {
      const { piece, pos, wear } = l, rest = piece.pos, n = piece.nor;
      for (let i = 0, v = 0; i < rest.length; i += 3, v++) {
        const m = bend(rest[i], rest[i + 1], rest[i + 2], n[i], n[i + 1], n[i + 2], shape, p.roof, feel, piece.crease);
        pos[i] = m.x; pos[i + 1] = m.y; pos[i + 2] = m.z; wear[v] = m.wear;
      }
      l.geo.attributes.position.needsUpdate = true;
      const dull = l.geo.attributes.wear;
      if (dull) { const a = dull.array as Float32Array; for (let v = 0; v < wear.length; v++) a[v] = Math.min(1, wear[v] * 1.6); dull.needsUpdate = true; }
      l.geo.computeVertexNormals();
      l.geo.computeBoundingSphere();
    }
    // Wheels are pushed with the corner they hang from.
    this.wheels.forEach(w => { const m = bend(w.rest.x, w.rest.y, w.rest.z, 0, Math.sign(w.rest.y), 0, shape, 0, feel, false); w.mount.position.set(m.x, m.y, m.z); });
    this.colorSig = NaN;
  }
  /** Paints mud, wear and soot, when any of them have changed enough to see. */
  private recolor(p: Pose) {
    const scorch = p.wrecked > 0 ? 0.5 + Math.min(0.5, p.wrecked / 8) : p.engine < 0.15 ? (0.15 - p.engine) / 0.15 * 0.45 : 0;
    const g = this.grime, dirt = Math.round(Math.max(0, Math.min(1, p.dirt)) * 20) / 20, sc = Math.round(scorch * 20) / 20, sig = dirt * 1000 + sc;
    if (sig === this.colorSig) return;
    this.colorSig = sig; g.dirt = dirt; g.scorch = sc;
    const seed = this.feel.seed;
    for (const l of this.live) {
      if (!l.col || !l.base) continue;
      const rest = l.piece.pos, paintIt = l.piece.mat === 'paint';
      for (let i = 0, v = 0; i < rest.length; i += 3, v++) {
        if (paintIt) paint(l.col, i, l.base, rest[i], rest[i + 1], rest[i + 2], l.wear[v], 0, g, seed);
        else grime(l.col, i, l.base, rest[i], rest[i + 1], rest[i + 2], g, seed);
      }
      l.geo.attributes.color.needsUpdate = true;
    }
  }

  /** A copy of a part as it looks now, bent and all, placed where it is in the world, to fly off as debris. Free it with disposePiece. */
  piece(part: number): Object3D {
    this.root.updateMatrixWorld(true);
    const src: Object3D | undefined = this.hinges.get(part) ?? this.byPart[part][0];
    const pivot = new Group();
    if (!src) { pivot.position.copy(this.root.position); return pivot; }
    const copy = src.clone(true);
    copy.visible = true;
    copy.traverse(o => { o.visible = true; if (o instanceof Mesh) { if (!WHEELS.includes(part as typeof WHEELS[number])) { o.geometry = o.geometry.clone(); o.userData.own = true; } } });
    // Centre it on itself, so that it tumbles about its middle.
    copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0); copy.scale.set(1, 1, 1);
    copy.updateMatrixWorld(true);
    const box = new Box3().setFromObject(copy), mid = box.getCenter(new Vector3());
    copy.position.copy(mid).negate();
    pivot.add(copy);
    src.updateMatrixWorld(true);
    const world = src.matrixWorld.clone(), at = mid.clone().applyMatrix4(world);
    world.decompose(pivot.position, pivot.quaternion, pivot.scale);
    pivot.position.copy(at);
    return pivot;
  }

  dispose() {
    for (const l of this.live) { l.geo.deleteAttribute('uv'); l.geo.setIndex(null); l.geo.dispose(); }
    this.root.removeFromParent();
  }
}
/** Frees a copy made by piece(). */
export function disposePiece(o: Object3D) { o.traverse(m => { if (m instanceof Mesh && m.userData.own) m.geometry.dispose(); }); o.removeFromParent(); }

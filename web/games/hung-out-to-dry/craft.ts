// Planes and laundry as meshes.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  TorusGeometry,
  TorusKnotGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import * as L from './land.ts';
import { LAID } from './livery.ts';
import { ROPE, WOOD } from './look.ts';
import { clamp } from '../../kit/math.ts';

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const m = new Matrix4();
const q = new Quaternion();
const e = new Euler();
const c = new Color();
type At = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
};
/** Many shapes of many colors in one mesh. */
export class Parts {
  protected pos: number[] = [];
  protected nor: number[] = [];
  protected col: number[] = [];
  protected idx: number[] = [];
  /** Where everything added after this goes. */
  frame = new Matrix4();
  add(
    g: BufferGeometry,
    color: string,
    { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 }: At = {},
    outer?: Matrix4,
  ) {
    m.compose(V(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), V(sx, sy, sz));
    if (outer) m.premultiply(outer);
    g.applyMatrix4(m.premultiply(this.frame));
    const n = this.pos.length / 3;
    const p = g.attributes.position;
    const d = g.attributes.normal;
    const flip = m.determinant() < 0;
    c.set(color);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(d.getX(i), d.getY(i), d.getZ(i));
      this.col.push(c.r, c.g, c.b);
    }
    const ix = g.index ? [...g.index.array] : [...Array(p.count).keys()];
    for (let i = 0; i < ix.length; i += 3)
      this.idx.push(n + ix[i], n + ix[i + (flip ? 2 : 1)], n + ix[i + (flip ? 1 : 2)]);
    g.dispose();
  }
  box(w: number, h: number, d: number, color: string, at?: At, outer?: Matrix4) {
    this.add(new BoxGeometry(w, h, d), color, at, outer);
  }
  cyl(a: number, b: number, h: number, color: string, at?: At, sides = 8, outer?: Matrix4) {
    this.add(new CylinderGeometry(a, b, h, sides), color, at, outer);
  }
  ball(r: number, color: string, at?: At, detail = 2) {
    this.add(new IcosahedronGeometry(r, detail), color, at);
  }
  tube(pts: Vector3[], r: number, color: string, n = 8, sides = 4) {
    this.add(new TubeGeometry(new CatmullRomCurve3(pts), n, r, sides), color);
  }
  /** A straight round pole between two places, `open` if nobody sees its ends. */
  pole(a: Vector3, b: Vector3, r: number, color: string, sides = 5, open = false) {
    const d = b.clone().sub(a);
    const o = new Matrix4().compose(
      a.clone().addScaledVector(d, 0.5),
      new Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()),
      V(1, 1, 1),
    );
    this.add(new CylinderGeometry(r, r, d.length(), sides, 1, open), color, {}, o);
  }
  /** How many corners there are so far. */
  get count() {
    return this.pos.length / 3;
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Nearly the color of ink, as a wire is too thin for both. */
const WIRE = '#3d3040';
/** What moves on a plane, by the number its corners carry, about the place they carry with it. */
export const LEFT_AILERON = 1;
export const RIGHT_AILERON = 2;
export const ELEVATOR = 3;
export const RUDDER = 4;
export const BODY = 5;
export const HEAD = 6;
export const SCARF = 7;
export const ARM = 8;
export const BRACE = 9;
const HIP = V(0, 0.36, 0.5);
const NECK = V(0, 0.82, 0.46);
/** Parts that can move and be painted on. */
class Model extends Parts {
  private uv: number[] = [];
  private joint: number[] = [];
  private rough: boolean;
  /** `rough` ones have fewer corners, for far off. */
  constructor(rough: boolean) {
    super();
    this.rough = rough;
  }
  override cyl(a: number, b: number, h: number, color: string, at?: At, sides = 8, outer?: Matrix4) {
    super.cyl(a, b, h, color, at, this.rough ? Math.min(sides, a < 0.1 ? 3 : 9) : sides, outer);
  }
  override ball(r: number, color: string, at?: At, detail = 2) {
    super.ball(r, color, at, this.rough ? +(r > 0.15) : detail);
  }
  override tube(pts: Vector3[], r: number, color: string, n = 8, sides = 4) {
    super.tube(pts, r, color, this.rough ? 3 : n, this.rough ? 3 : sides);
  }
  /** What the next ones are part of. */
  on: readonly [number, number, number, number] = [0, 0, 0, 0];
  override add(g: BufferGeometry, color: string, at: At = {}, outer?: Matrix4) {
    const n = g.attributes.position.count;
    const own = g.userData.laid ? g.attributes.uv : null;
    for (let i = 0; i < n; i++) {
      this.uv.push(own ? own.getX(i) : LAID.bare[0], own ? own.getY(i) : LAID.bare[1]);
      this.joint.push(...this.on);
    }
    super.add(g, color, at, outer);
  }
  /** One whose every corner is part of something of its own. */
  strip(g: BufferGeometry, color: string, joints: number[]) {
    this.add(g, color);
    this.joint.splice(-joints.length, joints.length, ...joints);
  }
  /** A surface `a` by `b` pieces, each corner a place and where it is in the livery. */
  skin(
    a: number,
    b: number,
    at: (u: number, v: number) => readonly [x: number, y: number, z: number, u: number, v: number],
  ) {
    if (this.rough) {
      a = Math.ceil(a * 0.45);
      b = Math.ceil(b * 0.55);
    }
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const g = new BufferGeometry();
    for (let i = 0; i <= a; i++) {
      for (let j = 0; j <= b; j++) {
        const p = at(i / a, j / b);
        pos.push(p[0], p[1], p[2]);
        uv.push(p[3], p[4]);
      }
    }
    for (let i = 0; i < a; i++) {
      for (let j = 0; j < b; j++) {
        const n = i * (b + 1) + j;
        idx.push(n, n + 1, n + b + 1, n + 1, n + b + 2, n + b + 1);
      }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.userData.laid = true;
    this.add(g, '#ffffff');
  }
  override build() {
    const g = super.build();
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('joint', new BufferAttribute(new Float32Array(this.joint), 4));
    return g;
  }
}
/** How thick a wing is above and below, from its front to its back. */
const RISE = [
  [0, 0],
  [0.03, 0.045],
  [0.1, 0.078],
  [0.25, 0.1],
  [0.45, 0.092],
  [0.72, 0.058],
  [1, 0.008],
];
const SINK = [
  [0, 0],
  [0.03, 0.026],
  [0.1, 0.034],
  [0.25, 0.032],
  [0.45, 0.026],
  [0.72, 0.018],
  [1, 0.006],
];
const along = (t: number[][], c: number) => {
  let i = 1;
  while (i < t.length - 1 && t[i][0] < c) i++;
  const [a, b] = [t[i - 1], t[i]];
  return a[1] + ((b[1] - a[1]) * (c - a[0])) / (b[0] - a[0]);
};
type Wing = {
  span: number;
  y: number;
  z: number;
  chord: number;
  rise: number;
  thick: number;
  row: (x: number, back: number) => readonly [number, number];
  under: (x: number, back: number) => readonly [number, number];
  /** Where along it the part that moves is, how far back that starts, and what it is on each side. */ flap: readonly [
    from: number,
    to: number,
    back: number,
    left: number,
    right: number,
  ];
};
function wing(p: Model, w: Wing) {
  const [f0, f1, back, left, right] = w.flap;
  const round = (s: number) => 1 - Math.sqrt(1 - Math.max(0, (s - 0.8) / 0.2) ** 2);
  for (const d of [-1, 1]) {
    /** One piece of it, from `a` to `b` along and `c` to `e` back, over the top and then under. */
    const piece = (a: number, b: number, c: number, e: number, n: number) => {
      for (const side of [1, -1])
        p.skin(n, 7, (u, v) => {
          // Closer together toward the tip, where it is round.
          const s = b > 0.99 ? a + (b - a) * Math.sin((u * Math.PI) / 2) : a + (b - a) * u;
          const r = round(s);
          const q = v ** 1.5;
          const k = c + (e - c) * q;
          const z = w.chord * (r * 0.45 + k * (1 - r * 0.92));
          const x = d * s * w.span;
          // Ordered so that its outside is its front.
          return [
            x,
            w.y + s * w.span * w.rise + side * along(side > 0 ? RISE : SINK, k) * w.thick * (1 - r * 0.75),
            w.z + z,
            ...(side > 0 ? w.row : w.under)(x, z),
          ];
        });
    };
    piece(0, f0, 0, 1, 3);
    piece(f0 - 0.012, f1 + 0.012, 0, back, 3);
    piece(f1, 1, 0, 1, 7);
    p.on = [0, w.y + ((f0 + f1) / 2) * w.span * w.rise, w.z + back * w.chord, d < 0 ? left : right];
    piece(f0, f1, back, 1, 3);
    p.on = [0, 0, 0, 0];
  }
}
/**
 * The body, from behind the engine to the tail: how far along, half as wide, half as tall, and how high its middle is.
 */
const HULL = [
  [-2.05, 0.52, 0.53, 0],
  [-1.3, 0.55, 0.59, 0],
  [-0.4, 0.53, 0.61, 0.01],
  [0.4, 0.49, 0.58, 0.03],
  [1.1, 0.42, 0.51, 0.04],
  [2.1, 0.28, 0.37, 0.07],
  [3, 0.15, 0.24, 0.1],
  [3.7, 0.06, 0.15, 0.13],
  [3.85, 0.01, 0.06, 0.14],
];
const FACES = ['#e0ac86', '#8a5a3e', '#f0c4a0', '#5e3c2a', '#d99a74', '#a8714c', '#eebd9a', '#744a33'];
const SCARVES = ['#f6ead0', '#f6c544', '#e04a38', '#f0a0b8', '#58c0b4', '#f3efe2', '#4f8fd0', '#7fcfae'];
/** Nose along -z, wingtips 9 apart. What is painted on it is in livery.ts. `color` also says who flies it. */
export function plane(color: number, body: string, rough = false) {
  const p = new Model(rough);
  const fine = rough ? 0.4 : 1;
  const metal = '#4a3a38';
  const steel = '#8d8288';
  const skin = FACES[color % 8];
  const wool = SCARVES[color % 8];
  const hair = ['#5b3a26', '#2f2430', '#7a4c2e'][color % 3];
  p.skin(26, 22, (u, v) => {
    const z = -2.05 + u * 5.9;
    const a = v * Math.PI * 2;
    const i = Math.max(
      1,
      HULL.findIndex(h => h[0] >= z - 1e-6),
    );
    const A = HULL[i - 1];
    const B = HULL[i];
    const f = L.smooth(A[0], B[0], z) * 0.5 + clamp((z - A[0]) / (B[0] - A[0]), 0, 1) * 0.5;
    const [w, h, y] = [1, 2, 3].map(k => A[k] + (B[k] - A[k]) * f);
    // Flatter on its sides than round.
    const s = Math.sin(a);
    const c = -Math.cos(a);
    const k = (Math.abs(s) ** 2.5 + Math.abs(c) ** 2.5) ** (-1 / 2.5);
    return [s * k * w, y + c * k * h, z, ...LAID.body(u, v)];
  });
  // The engine: a ring around seven cylinders, a nose cap, and a pipe along each side.
  p.add(
    new LatheGeometry(
      [
        [0.5, -2],
        [0.66, -2.02],
        [0.7, -2.12],
        [0.69, -2.38],
        [0.63, -2.46],
        [0.57, -2.42],
        [0.58, -2.15],
        [0.5, -2.05],
      ].map(([x, y]) => new Vector2(x, y)),
      28 * fine,
    ),
    metal,
    { rx: Math.PI / 2 },
  );
  p.add(new TorusGeometry(0.635, 0.028, rough ? 3 : 5, 28 * fine), '#c9965a', { z: -2.45 });
  p.cyl(0.5, 0.5, 0.04, '#2a2024', { z: -2.08, rx: Math.PI / 2 }, 16);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    p.cyl(0.1, 0.11, 0.34, steel, { x: s * 0.38, y: c * 0.38, z: -2.26, rz: -a }, 7);
    if (!rough) {
      for (const r of [0.34, 0.44]) p.cyl(0.135, 0.135, 0.028, '#5b5058', { x: s * r, y: c * r, z: -2.26, rz: -a }, 8);
    }
  }
  p.ball(0.24, '#6a5a58', { z: -2.3, sz: 0.8 });
  p.cyl(0.02, 0.15, 0.3, '#c9965a', { z: -2.68, rx: -Math.PI / 2 }, 12);
  for (const d of [-1, 1]) {
    p.tube(
      [V(d * 0.42, -0.42, -2), V(d * 0.46, -0.5, -1.7), V(d * 0.42, -0.6, -1), V(d * 0.44, -0.66, -0.55)],
      0.06,
      '#6f5a58',
      8,
      6,
    );
    p.cyl(0.07, 0.064, 0.12, '#3b2a2a', { x: d * 0.44, y: -0.66, z: -0.56, rx: Math.PI / 2 }, 7);
  }
  const [over, below, under] = LAID.wing;
  wing(p, {
    span: 4.5,
    y: 0.95,
    z: -1.45,
    chord: 1.35,
    rise: 0.03,
    thick: 1.15,
    row: over,
    under,
    flap: [0.5, 0.8, 0.74, LEFT_AILERON, RIGHT_AILERON],
  });
  wing(p, {
    span: 4,
    y: -0.42,
    z: -1.1,
    chord: 1.25,
    rise: 0.05,
    thick: 1.05,
    row: below,
    under,
    flap: [0.5, 0.8, 0.74, LEFT_AILERON, RIGHT_AILERON],
  });
  wing(p, {
    span: 1.62,
    y: 0.14,
    z: 2.72,
    chord: 0.98,
    rise: 0.01,
    thick: 0.6,
    row: LAID.tail,
    under: LAID.tail,
    flap: [0.1, 0.96, 0.56, ELEVATOR, ELEVATOR],
  });
  // The fin, and the rudder behind it.
  const fin = (back0: (h: number) => number, back1: (h: number) => number) => {
    for (const [i, d] of [1, -1].entries())
      p.skin(8, 6, (u, v) => {
        const h = 1.32 * Math.sin((u * Math.PI) / 2);
        const a = back0(h / 1.32);
        const b = a + (back1(h / 1.32) - a) * v;
        return [
          d * 0.05 * Math.sqrt(Math.max(0, Math.min(1, (b + 0.02) * 6, (1.25 - b) * 3))) * (1 - 0.6 * (h / 1.32) ** 4),
          0.16 + h,
          2.62 + b,
          ...LAID.fin[i](b, h),
        ];
      });
  };
  const front = (t: number) => 0.62 * t ** 1.7 + 0.12 * t ** 8;
  const rear = (t: number) => 1.16 + 0.14 * Math.sin(t * 2.6) - 0.5 * t ** 7;
  fin(front, t => Math.min(0.72, rear(t)));
  p.on = [0, 0, 3.33, RUDDER];
  fin(() => 0.72, rear);
  p.on = [0, 0, 0, 0];
  for (const d of [-1, 1]) {
    for (const z of [-1.1, -0.3]) {
      p.cyl(0.04, 0.04, 1.38, WOOD, { x: d * 3, y: 0.345, z, rz: d * -0.03 }, 6);
      p.cyl(0.035, 0.035, 0.66, WOOD, { x: d * 0.45, y: 0.66, z: z * 0.75 - 0.2, rz: d * -0.25 }, 6);
    }
    p.on = [0, 0, 0, BRACE];
    p.pole(V(d * 0.5, -0.4, -0.7), V(d * 3, 1.05, -0.7), 0.02, WIRE, 3);
    p.pole(V(d * 0.5, 0.95, -0.7), V(d * 3, -0.3, -0.7), 0.02, WIRE, 3);
    p.pole(V(d * 0.12, 1.2, 3.1), V(d * 1.2, 0.16, 3.1), 0.017, WIRE, 3);
    p.on = [0, 0, 0, 0];
    p.cyl(0.36, 0.36, 0.16, '#2c2a29', { x: d * 0.75, y: -1.25, z: -1.05, rz: Math.PI / 2 }, 18);
    p.cyl(0.2, 0.22, 0.185, body, { x: d * 0.755, y: -1.25, z: -1.05, rz: Math.PI / 2 }, 14);
    p.pole(V(d * 0.3, -0.4, -1.4), V(d * 0.66, -1.22, -1.05), 0.045, WOOD);
    p.pole(V(d * 0.3, -0.4, -0.6), V(d * 0.66, -1.22, -1.05), 0.045, WOOD);
  }
  p.pole(V(-0.7, -1.25, -1.05), V(0.7, -1.25, -1.05), 0.04, WOOD);
  // Under the tail: a skid, and the hook the line is tied to.
  p.pole(V(0, -0.02, 3.1), V(0, -0.36, 3.5), 0.035, WOOD);
  p.tube([V(0, 0.06, 3.6), V(0, -0.02, 3.82), V(0, -0.12, 3.9), V(0, -0.17, 3.8), V(0, -0.1, 3.72)], 0.03, steel, 8, 5);
  // Where the pilot sits: a dark hole with a padded rim, a rest for the head, and a little glass in front.
  p.cyl(0.36, 0.36, 0.1, '#2a1f24', { y: 0.57, z: 0.42, sz: 1.2 }, 18);
  p.add(new TorusGeometry(0.36, 0.055, rough ? 3 : 7, 22 * fine), '#8a5436', {
    y: 0.62,
    z: 0.42,
    rx: Math.PI / 2,
    sy: 1.2,
  });
  p.ball(0.3, body, { y: 0.5, z: 1.12, sx: 0.62, sy: 0.92, sz: 2 });
  for (const [x, turn, w] of [
    [0, 0, 0.3],
    [-0.215, 0.75, 0.2],
    [0.215, -0.75, 0.2],
  ]) {
    p.box(w, 0.26, 0.012, '#bfe3e4', { x, y: 0.77, z: -0.12 + Math.abs(x) * 0.42, ry: -turn, rx: -0.35 });
    p.box(w + 0.02, 0.03, 0.03, metal, { x, y: 0.9, z: -0.075 + Math.abs(x) * 0.42, ry: -turn, rx: -0.35 });
  }
  // The pilot: a coat with a fur collar, and arms down to the stick.
  p.on = [HIP.x, HIP.y, HIP.z, BODY];
  p.ball(0.3, '#6e4a30', { y: 0.52, z: 0.47, sx: 1.12, sy: 0.92, sz: 0.76 });
  for (const d of [-1, 1]) {
    if (d > 0) p.on = [0.25, 0.67, 0.46, ARM];
    p.tube([V(d * 0.25, 0.67, 0.46), V(d * 0.37, 0.55, 0.32), V(d * 0.2, 0.52, 0.08)], 0.085, '#6e4a30', 5, 6);
    p.ball(0.085, '#3f2a20', { x: d * 0.18, y: 0.53, z: 0.06 }, 1);
  }
  p.on = [HIP.x, HIP.y, HIP.z, BODY];
  p.add(new TorusGeometry(0.17, 0.07, rough ? 3 : 6, 14 * fine), '#d8bd92', { y: 0.76, z: 0.46, rx: Math.PI / 2 });
  p.add(new TorusGeometry(0.155, 0.06, rough ? 3 : 6, 14 * fine), wool, { y: 0.82, z: 0.46, rx: Math.PI / 2 + 0.1 });
  // A face, a leather cap with flaps over the ears, goggles, and for some a moustache or a plait.
  p.on = [NECK.x, NECK.y, NECK.z, HEAD];
  p.ball(0.2, skin, { y: 0.98, z: 0.42, sy: 1.12, sx: 0.96 });
  p.ball(0.045, skin, { y: 0.95, z: 0.2 }, 1);
  p.ball(0.222, hair, { y: 1.03, z: 0.462, sy: 1.06 }, 2);
  for (const d of [-1, 1]) p.ball(0.075, hair, { x: d * 0.195, y: 0.93, z: 0.44, sy: 1.5, sx: 0.55 }, 1);
  if (!rough) {
    p.add(new TorusGeometry(0.215, 0.026, 5, 20), '#2b2024', { y: 1.05, z: 0.45, rx: Math.PI / 2 - 0.12 });
    for (const d of [-1, 1]) {
      p.cyl(0.078, 0.078, 0.05, '#c9965a', { x: d * 0.085, y: 1.02, z: 0.222, rx: Math.PI / 2, rz: d * 0.3 }, 12);
      p.cyl(0.056, 0.056, 0.06, '#a9dfe2', { x: d * 0.085, y: 1.02, z: 0.217, rx: Math.PI / 2, rz: d * 0.3 }, 12);
    }
    if (color % 4 === 2) {
      for (const d of [-1, 1])
        p.ball(0.05, '#4a2c1c', { x: d * 0.05, y: 0.895, z: 0.222, sx: 1.5, sy: 0.6, rz: d * -0.3 }, 1);
    }
    if (color % 4 === 1 || color === 7) {
      for (let i = 0; i < 4; i++)
        p.ball(0.062 - i * 0.007, '#7a3f22', { x: 0.03, y: 0.88 - i * 0.075, z: 0.66 + i * 0.045 }, 1);
    }
  }
  // Two ends of a scarf, as strips that only become cloth where they are drawn: each corner carries which end, which
  // edge, how long, and how far along.
  for (const [end, long] of [
    [0, 2.1],
    [1, 1.55],
  ]) {
    const n = rough ? 8 : 16;
    const g = new BufferGeometry();
    const pos: number[] = [];
    const idx: number[] = [];
    const joints: number[] = [];
    for (let i = 0; i <= n; i++) {
      for (const e of [-1, 1]) {
        pos.push(NECK.x, NECK.y, NECK.z + 0.12);
        joints.push(end, e, long, SCARF + (i / n) * 0.98);
      }
    }
    for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).fill(1), 3));
    g.setIndex(idx);
    p.strip(g, wool, joints);
  }
  return p.build();
}

/**
 * A square of cloth, 1 to each side of its middle and 1 down, and two clothespins, `peg` saying which side each is on.
 * The rest of its shape is given where it is drawn.
 */
export function swatch(cols: number, rows: number, pins: boolean) {
  const pos: number[] = [];
  const nor: number[] = [];
  const peg: number[] = [];
  const idx: number[] = [];
  const w = cols + 1;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      pos.push((i / cols) * 2 - 1, -j / rows, 0);
      nor.push(0, 0, 1);
      peg.push(0);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * w + i;
      const b = a + w;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  // Astride the rope, a wooden leg on each side of it. From afar, one flat leg will do.
  for (const x of [-1, 1]) {
    for (const z of pins ? [-1, 1] : [0]) {
      const g = pins ? new BoxGeometry(0.062, 0.25, 0.034) : new PlaneGeometry(0.08, 0.25);
      const n = pos.length / 3;
      g.applyMatrix4(m.compose(V(0, 0.015, z * 0.032), q.setFromEuler(e.set(z * 0.13, 0, x * 0.08)), V(1, 1, 1)));
      pos.push(...g.attributes.position.array);
      nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) peg.push(x);
      idx.push(...[...g.index!.array].map(i => i + n));
      g.dispose();
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('peg', new BufferAttribute(new Float32Array(peg), 1));
  g.setIndex(idx);
  return g;
}
/** The knot at the end of a line. */
export function knot() {
  const p = new Parts();
  p.add(new TorusKnotGeometry(0.085, 0.045, 36, 5, 2, 3), ROPE);
  return p.build();
}
/** A clothespin, for firing. */
export function pin() {
  const p = new Parts();
  for (const s of [-1, 1]) p.box(0.12, 0.2, 1.3, '#d9a45c', { x: s * 0.13, ry: s * 0.08 });
  p.cyl(0.16, 0.16, 0.36, '#55565e', { rz: Math.PI / 2 }, 8);
  return p.build();
}
export const disc = () => new PlaneGeometry(2, 2);

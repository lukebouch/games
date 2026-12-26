// What the village is built of, each kind of building once. They stand on y = 1, with their fronts, which look out over
// the fjord, toward -z.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  Vector2,
  type Vector3,
} from 'three';
import { Parts, V } from './craft.ts';
import { DYED } from './crowd.ts';

const WALLS = DYED;
const TRIM = '#fff3dc';
const STONE = '#8d7f86';
const TIMBER = '#7a5236';
const DARK = '#3c3846';
const SLATE = '#504a58';
const TILE = '#7d4038';
const TURF = '#74893c';
/** Where the glass goes: middle, way it faces, width and height. Some have a light on behind them. */
export type Pane = [x: number, y: number, z: number, turn: number, w: number, h: number];
export type Building = { geo: BufferGeometry; panes: Pane[] };

/** A flat outline pulled out `d` long, its middle at 0. */
function block(p: Parts, pts: [number, number][], d: number, color: string, at = {}, outer?: Matrix4) {
  const g = new ExtrudeGeometry(new Shape(pts.map(([x, y]) => new Vector2(x, y))), { depth: d, bevelEnabled: false });
  p.add(g.translate(0, 0, -d / 2), color, at, outer);
}
/**
 * Walls `w` wide and `d` long up to a gable at either end, on footings that go down to wherever the ground is, under
 * two slopes of roof. A `wing` has no back, as that is inside another roof.
 */
function shell(
  p: Parts,
  w: number,
  d: number,
  eave: number,
  ridge: number,
  roof: string,
  o: { walls?: string; over?: number; at?: Matrix4; low?: number; wing?: boolean } = {},
) {
  const { walls = WALLS, over = 0.55, at, low = -4.5, wing } = o;
  const deep = d + over * (wing ? 1 : 2);
  const mid = wing ? -over / 2 : 0;
  const h = w / 2;
  const slope = Math.atan2(ridge - eave, h);
  const long = h / Math.cos(slope) + over;
  p.box(w + 0.24, 1.35 - low, d + 0.24, STONE, { y: (1.35 + low) / 2 }, at);
  block(
    p,
    [
      [-h, 1.3],
      [h, 1.3],
      [h, eave],
      [0, ridge],
      [-h, eave],
    ],
    d,
    walls,
    {},
    at,
  );
  for (const s of [-1, 1]) {
    const x = s * ((Math.cos(slope) * long) / 2 - 0.03);
    const y = ridge + 0.12 - (Math.sin(slope) * long) / 2;
    p.box(long, 0.26, deep, roof, { x, y, z: mid, rz: -s * slope }, at);
    // Boards along the edge of the roof, and down the corners.
    for (const z of wing ? [-1] : [-1, 1]) {
      p.box(long, 0.34, 0.12, TRIM, { x, y: y - 0.02, z: z * (d / 2 + over + 0.04), rz: -s * slope }, at);
      p.box(0.3, eave - 1.3, 0.3, TRIM, { x: s * h, y: (eave + 1.3) / 2, z: (z * d) / 2 }, at);
    }
  }
  p.box(0.34, 0.2, deep + 0.1, roof, { y: ridge + 0.2, z: mid }, at);
}
const flat = (w: number, h: number) => new PlaneGeometry(w, h);
/** Outward from a wall that faces `turn`. */
const out = (x: number, z: number, turn: number, by: number) => ({
  x: x + Math.sin(turn) * by,
  z: z + Math.cos(turn) * by,
});
function sash(p: Parts, panes: Pane[], x: number, y: number, z: number, turn: number, w = 0.95, h = 1.25) {
  p.add(flat(w + 0.36, h + 0.36), TRIM, { ...out(x, z, turn, 0.04), y, ry: turn });
  p.add(flat(w + 0.6, 0.2), TRIM, { ...out(x, z, turn, 0.14), y: y - h / 2 - 0.2, ry: turn });
  p.add(flat(0.09, h), TRIM, { ...out(x, z, turn, 0.12), y, ry: turn });
  p.add(flat(w, 0.09), TRIM, { ...out(x, z, turn, 0.12), y: y + h * 0.12, ry: turn });
  const o = out(x, z, turn, 0.08);
  panes.push([o.x, y, o.z, turn, w, h]);
}
function door(p: Parts, x: number, z: number, turn: number, color = '#3f6f6a', w = 1.05) {
  p.box(w + 0.36, 2.35, 0.12, TRIM, { ...out(x, z, turn, 0.02), y: 2.4, ry: turn });
  p.box(w, 2.05, 0.12, color, { ...out(x, z, turn, 0.07), y: 2.35, ry: turn });
  p.box(w + 0.9, 0.35, 1, STONE, { ...out(x, z, turn, 0.55), y: 1.12, ry: turn });
}
function chimney(p: Parts, x: number, z: number, y: number, low: number) {
  p.box(0.8, y - low, 0.8, '#a4604a', { x, y: (y + low) / 2, z });
  p.box(1, 0.22, 1, STONE, { x, y, z });
  p.cyl(0.2, 0.24, 0.45, DARK, { x, y: y + 0.3, z }, 6);
}
/** Two posts and a little roof over a door. */
function porch(p: Parts, x: number, z: number, turn: number, roof: string) {
  const at = new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  for (const s of [-1, 1]) {
    p.box(0.16, 2.4, 0.16, TRIM, { x: s * 0.95, y: 2.5, z: 1.35 }, at);
    p.box(1.35, 0.14, 1.7, roof, { x: s * 0.55, y: 4, z: 0.75, rz: -s * 0.6 }, at);
  }
  block(
    p,
    [
      [-1.05, 3.68],
      [1.05, 3.68],
      [0, 4.35],
    ],
    0.1,
    TRIM,
    { z: 1.45 },
    at,
  );
}
const done = (p: Parts, panes: Pane[]): Building => ({ geo: p.build(), panes });

const HOMES: (() => Building)[] = [
  // A family's house: two floors under the roof, a porch at the side.
  () => {
    const p = new Parts();
    const w: Pane[] = [];
    shell(p, 6, 8, 4.9, 8.6, SLATE);
    for (const z of [-4, 4]) {
      for (const x of [-1.6, 1.6]) sash(p, w, x, 3.3, z, z < 0 ? Math.PI : 0);
      sash(p, w, 0, 6.1, z, z < 0 ? Math.PI : 0, 0.8, 1.05);
    }
    for (const x of [-3, 3]) {
      for (const z of [-2.5, 2.3]) sash(p, w, x, 3.3, z, x < 0 ? -Math.PI / 2 : Math.PI / 2);
    }
    door(p, 3, 0, Math.PI / 2);
    porch(p, 3, 0, Math.PI / 2, SLATE);
    chimney(p, -0.5, 1.4, 9.3, 7);
    return done(p, w);
  },
  // A merchant's, tall and narrow, with a beam to hoist goods in by.
  () => {
    const p = new Parts();
    const w: Pane[] = [];
    shell(p, 5.4, 7.8, 6.1, 9, TILE, { over: 0.45 });
    for (const y of [2.9, 5.2]) {
      for (const x of [-1.5, 1.5]) {
        for (const z of [-3.9, 3.9]) sash(p, w, x, y, z, z < 0 ? Math.PI : 0);
      }
      for (const x of [-2.7, 2.7]) {
        for (const z of [-2.3, 0, 2.3]) {
          if (y > 3 || z) sash(p, w, x, y, z, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.85);
        }
      }
    }
    door(p, 0, -3.9, Math.PI, '#b8862f');
    door(p, 2.7, 0, Math.PI / 2, '#5b4a7a');
    p.box(1.1, 1.3, 0.12, TIMBER, { y: 7.3, z: -3.95 });
    p.box(0.2, 0.22, 1.7, TIMBER, { y: 8.25, z: -4.5 });
    p.box(0.05, 1.1, 0.05, DARK, { y: 7.6, z: -5.2 });
    chimney(p, 1.1, 1.9, 9.5, 6.6);
    return done(p, w);
  },
  // Broad side on, with a gable in the middle of its front.
  () => {
    const p = new Parts();
    const w: Pane[] = [];
    const turned = new Matrix4().makeRotationY(Math.PI / 2);
    const wing = new Matrix4().makeTranslation(0, 0, -1.7);
    shell(p, 5, 8.2, 4.5, 7.7, SLATE, { at: turned });
    shell(p, 3.4, 3, 5, 7.45, SLATE, { at: wing, over: 0.4, wing: true });
    for (const x of [-2.9, 2.9]) sash(p, w, x, 3, -2.5, Math.PI);
    for (const x of [-2.7, 0, 2.7]) sash(p, w, x, 3, 2.5, 0);
    for (const x of [-4.1, 4.1]) {
      for (const z of [-1.2, 1.2]) sash(p, w, x, 3, z, x < 0 ? -Math.PI / 2 : Math.PI / 2);
      sash(p, w, x, 5.7, 0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.8, 1);
    }
    sash(p, w, 0, 5.3, -3.2, Math.PI, 0.9, 1.1);
    door(p, 0, -3.2, Math.PI, '#4b7fa0');
    chimney(p, -2.2, 0.5, 8.7, 6.4);
    chimney(p, 2.5, 0.5, 8.7, 6.4);
    return done(p, w);
  },
  // A barn with turf on its roof and a cross on its doors.
  () => {
    const p = new Parts();
    const w: Pane[] = [];
    shell(p, 6.6, 8.6, 3.9, 7.9, TURF, { over: 0.6 });
    for (const z of [-4.3, 4.3]) {
      const k = Math.sign(z);
      const turn = z < 0 ? Math.PI : 0;
      p.box(3.3, 2.7, 0.12, TRIM, { y: 2.65, z: z + k * 0.03 });
      p.box(3, 2.45, 0.12, TIMBER, { y: 2.6, z: z + k * 0.08 });
      for (const x of [-0.75, 0.75]) {
        for (const s of [-1, 1]) p.box(2.65, 0.16, 0.06, TRIM, { x, y: 2.6, z: z + k * 0.16, rz: s * 1.02 });
      }
      p.box(0.14, 2.45, 0.08, TRIM, { y: 2.6, z: z + k * 0.17 });
      sash(p, w, 0, 5.4, z, turn, 0.9, 0.9);
    }
    for (const x of [-3.3, 3.3]) {
      for (const z of [-2.4, 0, 2.4]) sash(p, w, x, 2.9, z, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.8, 0.8);
    }
    return done(p, w);
  },
  // A cabin with a lean-to, a turf roof, and wood for the winter.
  () => {
    const p = new Parts();
    const w: Pane[] = [];
    shell(p, 5.4, 6.8, 4, 7.4, TURF);
    p.box(2, 3.4, 4.6, WALLS, { x: 3.4, y: 1.9, z: 0.6 });
    p.box(2.7, 0.2, 5.2, TURF, { x: 3.6, y: 3.85, z: 0.6, rz: -0.28 });
    for (const x of [-1.4, 1.4]) sash(p, w, x, 3.1, -3.4, Math.PI);
    sash(p, w, 0, 5.4, -3.4, Math.PI, 0.7, 0.8);
    sash(p, w, 0, 3.1, 3.4, 0);
    sash(p, w, -2.7, 3, -1.6, -Math.PI / 2);
    door(p, -2.7, 0.9, -Math.PI / 2, '#a04434');
    chimney(p, 0.4, 1.5, 8.5, 6);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 5; j++)
        p.cyl(
          0.2,
          0.2,
          0.9,
          j % 2 ? '#c79a62' : TIMBER,
          { x: 4.75, y: 1.3 + i * 0.36, z: -0.8 + j * 0.42, rz: Math.PI / 2 },
          5,
        );
    }
    return done(p, w);
  },
];
export const homes = () => HOMES.map(h => h());
/** Where each kind's smoke comes out, if anyone lives in it. */
export const FLUES: (readonly [number, number, number] | null)[] = [
  [-0.5, 10, 1.4],
  [1.1, 10.2, 1.9],
  [-2.2, 9.4, 0.5],
  null,
  [0.4, 9.2, 1.5],
];

/** Half over the water, for boats, with its doors toward it. */
export function boathouse(): Building {
  const p = new Parts();
  const w: Pane[] = [];
  shell(p, 4.4, 6.4, 3.1, 5.4, SLATE, { over: 0.45 });
  p.box(2.7, 2.5, 0.1, DARK, { y: 2.4, z: -3.2 });
  for (const s of [-1, 1]) p.box(1.4, 2.5, 0.1, TIMBER, { x: s * 1.85, y: 2.35, z: -3.75, ry: s * 0.95 });
  sash(p, w, 0, 4.2, -3.2, Math.PI, 0.6, 0.6);
  for (const x of [-2.2, 2.2]) sash(p, w, x, 2.5, 0.4, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.8, 0.8);
  // The slip the boats come up, and a wheel on the wall.
  for (const x of [-0.7, 0.7]) p.box(0.22, 0.22, 9, TIMBER, { x, y: -0.68, z: -7.2, rx: -0.42 });
  return done(p, w);
}
/** Boards on posts, `far` out from the shore toward -z, with crates and barrels at the end. */
export function jetty(p: Parts, far: number) {
  p.box(2.2, 0.2, far + 5, '#a77d55', { y: 1.25, z: -far / 2 + 2.5 });
  p.box(5.6, 0.2, 2.2, '#a77d55', { y: 1.24, z: -far + 0.2 });
  for (let z = 0; z > -far; z -= 3.4) {
    for (const x of [-1.05, 1.05]) p.cyl(0.17, 0.2, 5, TIMBER, { x, y: -0.6, z: z - 1.2 }, 6);
  }
  for (const x of [-2.6, 2.6]) {
    for (const z of [-far - 0.7, -far + 1.1]) p.cyl(0.17, 0.2, 5.4, TIMBER, { x, y: -0.5, z }, 6);
  }
  p.box(0.8, 0.7, 0.8, '#c79a62', { x: 1.9, y: 1.7, z: -far + 0.5, ry: 0.3 });
  p.box(0.7, 0.6, 0.7, '#b98a52', { x: 2.1, y: 2.3, z: -far + 0.4, ry: 0.7 });
  p.cyl(0.36, 0.36, 0.9, '#8a5a3c', { x: -1.9, y: 1.8, z: -far + 0.8 }, 8);
  p.cyl(0.36, 0.36, 0.9, '#6f8f93', { x: -2.1, y: 1.8, z: -far - 0.2 }, 8);
}
/** White boards, a slate roof and a spire at the front with a weathercock. */
export function church(): Building {
  const p = new Parts();
  const w: Pane[] = [];
  const white = '#fff3dc';
  const turn = Math.PI;
  shell(p, 6.2, 9, 5.4, 9.8, SLATE, { walls: white, low: -4 });
  for (const x of [-3.1, 3.1]) {
    for (const z of [-2.6, 0, 2.6]) sash(p, w, x, 3.7, z, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.9, 2.2);
  }
  // The tower, in three steps, each with its own skirt of roof.
  const z = -5.6;
  p.box(3.3, 5.5, 3.3, STONE, { y: -1.4, z });
  p.box(3, 9.8, 3, white, { y: 6.1, z });
  p.box(3.5, 0.3, 3.5, SLATE, { y: 11, z });
  p.box(2.5, 2.7, 2.5, white, { y: 12.4, z });
  p.box(3, 0.3, 3, SLATE, { y: 13.8, z });
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) p.box(0.28, 9.8, 0.28, TRIM, { x: s * 1.5, y: 6.1, z: z + q * 1.5 });
  }
  p.add(new CylinderGeometry(0.02, 1.95, 7.4, 4), SLATE, { y: 17.6, z, ry: Math.PI / 4 });
  p.ball(0.24, '#e8b64a', { y: 21.4, z }, 1);
  p.box(0.07, 1.1, 0.07, '#e8b64a', { y: 21.9, z });
  p.box(0.9, 0.34, 0.07, '#e8b64a', { x: 0.12, y: 22.3, z, ry: 0.6 });
  for (const [x, dz, r] of [
    [0, -1.25, turn],
    [1.25, 0, Math.PI / 2],
    [-1.25, 0, -Math.PI / 2],
    [0, 1.25, 0],
  ] as const) {
    p.add(flat(1, 1.4), '#3c3846', { ...out(x, z + dz, r, 0.03), y: 12.4, ry: r });
  }
  sash(p, w, 0, 7.4, z - 1.5, turn, 0.9, 1.7);
  door(p, 0, z - 1.5, turn, '#8a4a34', 1.5);
  return done(p, w);
}
/** White with two red bands. The lamp is apart, as it turns. */
export function lighthouse(): Building {
  const p = new Parts();
  const w: Pane[] = [];
  const r = (y: number) => 2.05 - y * 0.058;
  p.cyl(2.7, 3, 5, STONE, { y: -0.9 }, 18);
  for (const [a, b, c] of [
    [1.4, 4.4, '#fff3dc'],
    [4.4, 7, '#c8402f'],
    [7, 9.8, '#fff3dc'],
    [9.8, 12.2, '#c8402f'],
    [12.2, 13.4, '#fff3dc'],
  ] as const)
    p.cyl(r(b), r(a), b - a, c, { y: (a + b) / 2 }, 20);
  p.cyl(1.9, 1.6, 0.35, DARK, { y: 13.5 }, 20);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    p.box(0.07, 0.9, 0.07, DARK, { x: Math.cos(a) * 1.75, y: 14.1, z: Math.sin(a) * 1.75 });
  }
  p.add(
    new LatheGeometry(
      [
        [1.72, 0],
        [1.8, 0],
        [1.8, 0.09],
        [1.72, 0.09],
        [1.72, 0],
      ].map(([x, y]) => new Vector2(x, y)),
      20,
    ),
    DARK,
    { y: 14.5 },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.box(0.09, 1.9, 0.09, DARK, { x: Math.cos(a) * 0.98, y: 14.6, z: Math.sin(a) * 0.98 });
  }
  p.add(new SphereGeometry(1.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#c8402f', { y: 15.5, sy: 1.1 });
  p.ball(0.2, DARK, { y: 16.95 }, 1);
  p.box(0.06, 0.9, 0.06, DARK, { y: 17.3 });
  for (const [y, a] of [
    [3.6, Math.PI],
    [8.4, Math.PI * 0.8],
    [11, Math.PI * 1.1],
  ] as const)
    sash(p, w, Math.sin(a) * (r(y) - 0.02), y, Math.cos(a) * (r(y) - 0.02), a, 0.6, 0.9);
  door(p, 0, 2, 0, '#c8402f');
  return done(p, w);
}

/** Somewhere `u` along a field and `v` across it, and how high the ground is there. */
type Place = (u: number, v: number) => Vector3;
/** A fence all round, and what is standing in it. */
export function field(p: Parts, crop: string, long: number, wide: number, at: Place) {
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [corners[k], corners[(k + 1) % 4]];
    const n = Math.round(((k % 2 ? wide : long) * 2) / 4);
    let was: Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const q = at(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
      if (i < n) p.box(0.2, 1.9, 0.2, TIMBER, { x: q.x, y: q.y + 0.45, z: q.z });
      // A gap to come in by, on one side.
      if (was && !(k === 1 && i === 2)) {
        for (const y of [0.6, 1.15]) p.pole(V(was.x, was.y + y, was.z), V(q.x, q.y + y, q.z), 0.08, '#a77d55', 3);
      }
      was = q;
    }
  }
  if (crop === 'rye') {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 3; j++) {
        const q = at(-0.76 + i * 0.38, -0.6 + j * 0.6);
        p.cyl(0.25, 0.7, 1.5, '#e0b050', { x: q.x, y: q.y + 0.7, z: q.z }, 7);
        p.cyl(0.5, 0.22, 0.4, '#f0c868', { x: q.x, y: q.y + 1.55, z: q.z }, 7);
      }
    }
  }
  // Hay hung on racks to dry, like washing.
  if (crop === 'hay') {
    for (let i = 0; i < 3; i++) {
      for (const v of [-0.62, 0, 0.62]) {
        const a = at(-0.8 + i * 0.6, v);
        const b = at(-0.42 + i * 0.6, v);
        const y = Math.atan2(-(b.z - a.z), b.x - a.x);
        const l = Math.hypot(b.x - a.x, b.z - a.z);
        p.add(new CylinderGeometry(0.5, 0.75, l, 7), '#c9b04e', {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2 + 1.1,
          z: (a.z + b.z) / 2,
          ry: y,
          rz: Math.PI / 2,
          sx: 1.5,
        });
        for (const q of [a, b]) p.box(0.16, 2.6, 0.16, TIMBER, { x: q.x, y: q.y + 1.1, z: q.z });
      }
    }
  }
}

/** Many copies of a few shapes, in one mesh. What is painted as WALLS takes a color of its own. */
export function row(list: { geo: BufferGeometry; at: Matrix4; walls?: string }[]) {
  let n = 0;
  let f = 0;
  for (const { geo } of list) {
    n += geo.attributes.position.count;
    f += geo.index!.count;
  }
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const idx = new Uint32Array(f);
  const c = new Color();
  const v: Vector3 = V(0, 0, 0);
  let i = 0;
  let k = 0;
  for (const { geo, at, walls } of list) {
    const { position: p, normal: d, color } = geo.attributes;
    const from = i;
    c.set(walls ?? TRIM);
    for (let j = 0; j < p.count; j++, i++) {
      v.fromBufferAttribute(p, j)
        .applyMatrix4(at)
        .toArray(pos, i * 3);
      v.fromBufferAttribute(d, j)
        .transformDirection(at)
        .toArray(nor, i * 3);
      const r = color.getX(j);
      const g = color.getY(j);
      const b = color.getZ(j);
      if (r > 0.99 && g < 0.01) {
        c.toArray(col, i * 3);
      } else {
        col[i * 3] = r;
        col[i * 3 + 1] = g;
        col[i * 3 + 2] = b;
      }
    }
    for (const j of geo.index!.array) idx[k++] = from + j;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

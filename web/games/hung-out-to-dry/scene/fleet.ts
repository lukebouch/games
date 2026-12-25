// Boats: some lying in the fjord, some on their way along it or round the island, and the wake of each. Nothing hits
// them.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  type DataTexture,
  type Scene,
  type Vector3,
} from 'three';
import * as look from './look.ts';
import * as land from '../land.ts';
import { painted } from './paint.ts';
import { Parts, V } from '../plane/parts.ts';
import { Crowd, DYED } from './crowd.ts';

/** Half as wide as it is there, `t` from the stern to the bow, and how high its side is. */
type Lines = { long: number; wide: number; side: number; bow: number; stern: number; full: number; square?: boolean };
const half = (h: Lines, t: number) =>
  (h.wide / 2) *
  (t < 0.45 ? 1 - (h.square ? 0.32 : 1) * ((0.45 - t) / 0.45) ** h.full : 1 - ((t - 0.45) / 0.55) ** h.full);
const rail = (h: Lines, t: number) =>
  h.side + (t > 0.5 ? h.bow * ((t - 0.5) * 2) ** 2.4 : h.stern * ((0.5 - t) * 2) ** 2.4);
/** Bows toward -z, planked in two colors from the water up, with a deck or a floor inside. */
function hull(p: Parts, h: Lines, below: string, strake: string, floor: number, inside = '#a77d55') {
  const N = 10;
  const skin = (from: number, to: number, M: number, inset: number, color: string, flip: boolean) => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i <= N; i++) {
        for (let j = 0; j <= M; j++) {
          const t = i / N;
          const u = from + ((to - from) * j) / M;
          const y = -0.5 + (rail(h, t) + 0.5) * u;
          const w = Math.max(0, half(h, t) - inset) * Math.min(1, 0.25 + 0.75 * u ** 0.55 * 1.02);
          // The ends rake outward as they rise.
          pos.push(s * w, y, (0.5 - t) * h.long * (0.9 + 0.1 * u));
        }
      }
    }
    for (let q = 0; q < 2; q++) {
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < M; j++) {
          const a = q * (N + 1) * (M + 1) + i * (M + 1) + j;
          const b = a + M + 1;
          if (!!q !== flip) idx.push(a, a + 1, b, b, a + 1, b + 1);
          else idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    p.add(g, color);
  };
  skin(0, 0.72, 3, 0, below, false);
  skin(0.72, 1, 1, 0, strake, false);
  skin(0.35, 1, 2, 0.1, inside, true);
  for (const s of [-1, 1])
    p.tube(
      Array.from({ length: 7 }, (_, i) => {
        const t = i / 6;
        return V(s * half(h, t), rail(h, t) + 0.02, (0.5 - t) * h.long);
      }),
      0.07,
      strake,
      8,
      3,
    );
  // The floor, a fan from the middle.
  const pos = [0, floor, 0];
  const nor = [0, 1, 0];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    for (const s of [-1, 1]) {
      const t = i / N;
      pos.push(s * Math.max(0, half(h, t) - 0.06) * 0.93, floor, (0.5 - t) * h.long * 0.95);
      nor.push(0, 1, 0);
    }
  }
  for (let i = 0; i < N; i++) {
    const a = 1 + i * 2;
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  p.add(g, inside);
  if (h.square)
    p.box(half(h, 0) * 1.94, rail(h, 0) + 0.3, 0.12, strake, { y: rail(h, 0) / 2 - 0.1, z: h.long * 0.485 });
}
/** Cloth between four corners, filled by the wind from +x. The last two may meet. */
function sail(p: Parts, a: Vector3, b: Vector3, c: Vector3, d: Vector3, belly: number, color: string, stripe = color) {
  const N = 6;
  const M = 5;
  const at = (u: number, v: number) => {
    const q = a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), v);
    const k = Math.sin(u * Math.PI) * Math.sin((v * 0.85 + 0.12) * Math.PI) * belly;
    return q.add(V(-k, 0, 0));
  };
  for (let i = 0; i < N; i++) {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= M; j++) {
      for (const u of [i / N, (i + 1) / N]) pos.push(...at(u, j / M).toArray());
    }
    for (let j = 0; j < M; j++) {
      const k = j * 2;
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    p.add(g, i % 2 ? stripe : color);
  }
}
/** Someone sitting or standing in it. */
function hand(p: Parts, x: number, y: number, z: number, coat: string) {
  p.cyl(0.15, 0.27, 0.8, coat, { x, y: y + 0.4, z }, 7);
  p.add(new SphereGeometry(0.17, 7, 5), '#c98f6c', { x, y: y + 0.96, z });
  p.cyl(0.13, 0.2, 0.16, '#3c3846', { x, y: y + 1.09, z }, 7);
}

function smack() {
  const p = new Parts();
  const h: Lines = { long: 9.6, wide: 3.1, side: 0.95, bow: 0.95, stern: 0.25, full: 2.3, square: true };
  hull(p, h, DYED, '#fff3dc', 0.5);
  p.box(1.9, 2, 2.3, '#fff3dc', { y: 1.5, z: 1.5 });
  p.box(2.3, 0.18, 2.9, '#504a58', { y: 2.6, z: 1.45 });
  for (const x of [-0.5, 0.5]) p.box(0.66, 0.66, 0.06, '#ffc35c', { x, y: 1.95, z: 0.33 });
  for (const x of [-0.97, 0.97]) p.box(0.06, 0.66, 1.2, '#ffc35c', { x, y: 1.95, z: 1.3 });
  p.cyl(0.16, 0.2, 1, DYED, { y: 3.1, z: 2.2 }, 8);
  p.cyl(0.21, 0.21, 0.2, '#3c3846', { y: 3.62, z: 2.2 }, 8);
  p.cyl(0.08, 0.12, 5.6, '#6b4a30', { y: 3.2, z: -0.9 }, 6);
  p.pole(V(0, 1.6, -0.9), V(0, 4.1, 2.9), 0.07, '#6b4a30');
  p.pole(V(0, 5.8, -0.9), V(0, 1.95, -4.6), 0.025, '#3c3846', 3);
  p.pole(V(0, 5.8, -0.9), V(0, 4.1, 2.9), 0.025, '#3c3846', 3);
  // Nets, crates of fish, a float or two.
  p.ball(0.62, '#4f7f78', { x: 0.35, y: 0.75, z: -2.3, sx: 1.2, sy: 0.55, sz: 1.3 }, 1);
  p.box(0.8, 0.45, 0.6, '#d9a45c', { x: -0.6, y: 0.75, z: -1.7 });
  p.box(0.8, 0.45, 0.6, '#e2533f', { x: 0.5, y: 0.75, z: 3.5 });
  for (const [x, z] of [
    [-1.55, 0.8],
    [1.55, -0.6],
  ])
    p.ball(0.24, '#e8793a', { x, y: 0.7, z }, 1);
  hand(p, -0.7, 0.55, 3.6, '#d9a02c');
  return p.build();
}
/** The old kind, high at both ends, under one square sail. */
function longboat() {
  const p = new Parts();
  const h: Lines = { long: 9, wide: 2.3, side: 0.6, bow: 1.5, stern: 1.25, full: 2 };
  hull(p, h, DYED, '#c79a62', 0.2);
  p.cyl(0.08, 0.12, 6.4, '#6b4a30', { y: 3.3, z: -0.4 }, 6);
  p.cyl(0.07, 0.07, 4.5, '#6b4a30', { y: 6, z: -0.62, rz: Math.PI / 2, ry: 0.35 }, 6);
  // Made side on, as the others are, then turned across the boat to fill forward.
  p.frame.makeRotationY(-Math.PI / 2 + 0.35).setPosition(0, 0, -0.62);
  sail(p, V(0, 1.7, -2.3), V(0, 1.7, 2.3), V(0, 5.95, 2.1), V(0, 5.95, -2.1), 0.85, '#fff0d2', '#c4553a');
  p.frame.identity();
  for (const z of [-2.2, 1.4]) p.box(1.8, 0.1, 0.4, '#a77d55', { y: 0.55, z });
  hand(p, 0.1, 0.55, 3, '#3f6f9a');
  p.pole(V(0.1, 1.2, 3.2), V(0.55, 1, 4.4), 0.05, '#6b4a30');
  return p.build();
}
/** One mast, a mainsail and a jib. */
function sloop() {
  const p = new Parts();
  const h: Lines = { long: 8, wide: 2.5, side: 0.75, bow: 0.6, stern: 0.15, full: 2.1, square: true };
  hull(p, h, '#fff3dc', DYED, 0.35);
  p.box(1.4, 0.6, 2.1, '#c79a62', { y: 0.95, z: -1 });
  p.box(1.6, 0.1, 2.3, '#fff3dc', { y: 1.28, z: -1 });
  p.cyl(0.06, 0.1, 8.4, '#8a5a3c', { y: 4.4, z: -0.9 }, 6);
  p.pole(V(0, 1.7, -0.85), V(-0.7, 1.75, 3.5), 0.06, '#8a5a3c');
  p.pole(V(0, 1.1, -3.8), V(0, 0.95, -4.9), 0.06, '#8a5a3c');
  sail(p, V(0, 1.85, -0.75), V(-0.7, 1.9, 3.4), V(-0.35, 7.9, 0.2), V(0, 8.2, -0.75), 0.5, '#fff0d2');
  sail(p, V(0, 1.15, -4.7), V(-0.55, 1.6, -0.9), V(0, 7.4, -1), V(0, 7.5, -1.05), 0.45, DYED);
  p.box(0.03, 0.45, 0.9, '#e2533f', { x: -0.1, y: 8.4, z: -0.4 });
  hand(p, 0.5, 0.4, 2.7, '#c8402f');
  return p.build();
}
function rower() {
  const p = new Parts();
  hull(p, { long: 5, wide: 1.6, side: 0.42, bow: 0.4, stern: 0.3, full: 2 }, DYED, '#fff3dc', 0.05);
  for (const z of [-1, 0.3, 1.5]) p.box(1.3, 0.08, 0.35, '#c79a62', { y: 0.3, z });
  hand(p, 0, 0.3, 0.3, '#3f5f8a');
  p.ball(0.26, '#d9a45c', { x: 0.1, y: 0.35, z: 1.9 }, 1);
  for (const s of [-1, 1]) {
    p.pole(V(s * 0.2, 0.85, 0), V(s * 2.5, 0.12, -0.5), 0.04, '#c79a62', 4);
    p.box(0.6, 0.04, 0.2, '#c79a62', { x: s * 2.6, y: 0.1, z: -0.52, ry: s * 0.2 });
  }
  return p.build();
}

// ---- where they go ----
/** A closed way over the water, looked up by how far along it. */
class Way {
  private pts: [number, number][];
  private far: number[] = [0];
  readonly long: number;
  constructor(pts: [number, number][]) {
    this.pts = [...pts, pts[0]];
    for (let i = 1; i < this.pts.length; i++)
      this.far.push(
        this.far[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]),
      );
    this.long = this.far[this.far.length - 1];
  }
  at(d: number, to: { x: number; z: number }) {
    d = ((d % this.long) + this.long) % this.long;
    let a = 0;
    let b = this.far.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this.far[m] > d) b = m;
      else a = m;
    }
    const f = (d - this.far[a]) / (this.far[b] - this.far[a]);
    to.x = this.pts[a][0] + (this.pts[b][0] - this.pts[a][0]) * f;
    to.z = this.pts[a][1] + (this.pts[b][1] - this.pts[a][1]) * f;
  }
}
/** Up one side of the fjord and down the other, turning in the open and at its head. */
function fjordWay() {
  const pts: [number, number][] = [];
  const side = 15;
  const rafts = land
    .strung()
    .flatMap(
      s =>
        [
          [s.a, s.foot[0]],
          [s.b, s.foot[1]],
        ] as const,
    )
    .filter(([, y]) => y <= 0)
    .map(([e]) => e);
  // Wide of the rafts some of the washing stands on, or boats would go through them.
  const lane = (z: number, s: number): [number, number] => [
    rafts.reduce(
      (x, [rx, , rz]) => {
        const d = land.fjord(rz) + s * side - rx;
        return x + Math.sign(d) * Math.max(0, 9 - Math.abs(d)) * Math.exp(-(((z - rz) / 14) ** 2));
      },
      land.fjord(z) + s * side,
    ),
    z,
  ];
  for (let z = 490; z >= -120; z -= 8) pts.push(lane(z, 1));
  for (let a = 0.2; a < 3.1; a += 0.2) pts.push([land.fjord(-124) + side * Math.cos(a), -124 - side * Math.sin(a)]);
  for (let z = -120; z <= 490; z += 8) pts.push(lane(z, -1));
  for (let a = 0.2; a < 3.1; a += 0.2) pts.push([land.fjord(494) - side * Math.cos(a), 494 + side * Math.sin(a)]);
  return new Way(pts);
}
const roundWay = () =>
  new Way(
    Array.from({ length: 90 }, (_, i): [number, number] => {
      const a = (i / 90) * Math.PI * 2;
      return [Math.sin(a) * 650, Math.cos(a) * 545];
    }),
  );

type Boat = {
  of: Crowd;
  n: number;
  way: Way | null;
  along: number;
  speed: number;
  x: number;
  z: number;
  yaw: number;
  seed: number;
  rock: number;
  wake: number;
};
/**
 * What there is of each kind, and its color: on the fjord's way at so many metres, or round the island, and how fast.
 * The slow ones start far enough ahead not to be run through by a fast one while a match lasts.
 */
const KINDS = [smack, longboat, sloop, rower];
const [red, white, gold, blue] = look.HOUSES;
const SAILING: readonly (readonly [kind: number, color: string, round: boolean, along: number, speed: number])[] = [
  [0, blue, false, 95, 4.2],
  [0, red, false, 760, 4.2],
  [1, look.WOOD, false, 650, 3],
  [2, red, false, 560, 3],
  [2, gold, false, 1240, 3],
  [1, look.WOOD, true, 100, 3.4],
  [2, gold, true, 900, 3.4],
  [2, red, true, 2000, 3.4],
  [1, '#3f4a5a', true, 3100, 3.4],
  [2, blue, true, 3650, 3.4],
];
/** And lying about, on nobody's way. */
const LYING: readonly (readonly [kind: number, color: string, x: number, z: number, yaw: number])[] = [
  [3, gold, 38, 425, 0.5],
  [3, white, -62, 268, 2.4],
  [3, red, 28, 372, 1.9],
  [0, blue, -62, 398, 0.7],
  [3, blue, -8, 212, -0.4],
  [0, gold, 24, 150, 0.3],
  [3, gold, 54, 44, 1.2],
  [3, red, 8, -30, 2.7],
  [1, '#3f4a5a', -40, 120, 2.9],
];
export class Fleet {
  private boats: Boat[] = [];
  private kinds: Crowd[];
  private wakes: InstancedMesh;
  private trash: { dispose(): void }[] = [];
  private d = new Object3D();
  private p = { x: 0, z: 0 };
  private q = { x: 0, z: 0 };
  /** Where the boat is that gulls follow. */
  readonly lead = { x: 0, z: 0 };
  constructor(scene: Scene, shade: DataTexture, time: { value: number }, noise: { value: unknown }) {
    const all = [...SAILING, ...LYING];
    const fill = KINDS.map(() => 0);
    this.kinds = KINDS.map((make, k) => {
      const mine = all.filter(b => b[0] === k);
      const of = new Crowd(
        scene,
        make(),
        mine.length,
        1,
        { side: DoubleSide, shade: { value: shade } },
        mine.map(b => b[1]),
      );
      of.mesh.receiveShadow = true;
      return of;
    });
    const fjord = fjordWay();
    const round = roundWay();
    const boat = (k: number, o: Partial<Boat>) => {
      this.boats.push({
        of: this.kinds[k],
        n: fill[k]++,
        way: null,
        along: 0,
        speed: 0,
        x: 0,
        z: 0,
        yaw: 0,
        seed: this.boats.length * 2.4,
        rock: 0,
        wake: -1,
        ...o,
      });
    };
    SAILING.forEach(([k, , r, along, speed], wake) => boat(k, { way: r ? round : fjord, along, speed, wake }));
    for (const [k, , x, z, yaw] of LYING) boat(k, { x, z, yaw });
    // The wake: two lines that spread from the bow, and churned water between them, cut out of a flat sheet. There is
    // none inside the hull, where it would lie on the floor.
    const sheet = new PlaneGeometry(22, 40).rotateX(-Math.PI / 2).translate(0, 0, 16);
    const foam = painted({
      color: look.WATER.foam,
      soft: true,
      shade: { value: shade },
      uniforms: { time, noise },
      head: 'varying vec2 vWake;',
      vertex: 'vWake = vec2(position.x, position.z + 4.);',
      pixel: 'varying vec2 vWake; uniform float time; uniform sampler2D noise;',
      tint: `float w = abs(vWake.x), l = vWake.y, n = texture2D(noise, vec2(vWake.x * .05, l * .03 - time * .11)).r, age = l / 38., k = (l - 4.) / 5.6, hull = k > 1. ? 0. : 1.75 * (1. - pow(abs(k), k < 0. ? 2. : 6.)), arm = abs(w - max(.5 + l * .19, hull + .2));
if (w < hull || (arm > (.42 - age * .28) + (n - .5) * 1.1 * (.35 + age) && (w > .55 + l * .035 || n < .36 + age * .32))) discard;`,
    });
    this.wakes = new InstancedMesh(sheet, foam, SAILING.length);
    this.wakes.renderOrder = 1;
    this.wakes.frustumCulled = false;
    this.wakes.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(this.wakes);
    this.trash.push(sheet, foam, this.wakes);
  }
  update(time: number, dt: number, planes: readonly Vector3[]) {
    const { d, p, q } = this;
    for (const b of this.boats) {
      if (b.way) {
        b.along += b.speed * dt;
        b.way.at(b.along, p);
        b.way.at(b.along + 4, q);
        b.x = p.x;
        b.z = p.z;
        b.yaw = Math.atan2(p.x - q.x, p.z - q.z);
      }
      // Planes low overhead set them rocking.
      for (const a of planes) {
        const n = Math.hypot(a.x - b.x, a.z - b.z);
        if (a.y < 24 && n < 22) b.rock = Math.min(1, b.rock + dt * 5 * (1 - n / 22));
      }
      b.rock *= Math.exp(-dt * 0.7);
      const t = time * 1.15 + b.seed;
      const r = 0.045 + b.rock * 0.2;
      d.rotation.set(
        Math.sin(t * 0.83) * r * 0.55,
        b.yaw,
        Math.sin(t * (1 + b.rock * 0.6)) * r + (b.way && b.speed < 4 ? 0.07 : 0),
        'YXZ',
      );
      d.position.set(b.x, -0.05 + Math.sin(t * 1.27 + 1) * 0.12, b.z);
      d.scale.setScalar(1.15);
      d.updateMatrix();
      b.of.mesh.setMatrixAt(b.n, d.matrix);
      if (b.wake < 0) continue;
      d.rotation.set(0, b.yaw, 0);
      d.position.y = 0.14;
      d.scale.setScalar(b.speed < 4 ? 0.8 : 1);
      d.updateMatrix();
      this.wakes.setMatrixAt(b.wake, d.matrix);
    }
    this.lead.x = this.boats[0].x;
    this.lead.z = this.boats[0].z;
    for (const k of this.kinds) k.changed();
    this.wakes.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    for (const t of [...this.kinds, ...this.trash]) t.dispose();
  }
}

// The small fish, hundreds at a time: each kind is one mesh of a few boxes, drawn in one call, and beats its tail in
// the shader.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type Object3D,
} from 'three';
import { lit } from '../../../engine/shading.ts';

type Bit = [
  w: number,
  h: number,
  d: number,
  c: string,
  x?: number,
  y?: number,
  z?: number,
  rx?: number,
  ry?: number,
  rz?: number,
];
/** `l` long, `h` high and `w` thick, its nose toward -Z. */
type Look = {
  l: number;
  h: number;
  w: number;
  body: string;
  belly?: string;
  fin: string;
  tail?: 'fork' | 'fan';
  /** Bands down its sides: how far back, of its length, how wide, and the colour. */ bands?: [
    number,
    number,
    string,
  ][];
  /** A line along it, how high up. */ line?: [number, string];
  nose?: string;
  eye?: string;
  more?: Bit[];
};
const both = [-1, 1];
function bits({
  l,
  h,
  w,
  body,
  belly,
  fin,
  tail = 'fork',
  bands = [],
  line,
  nose = body,
  eye = '#16222e',
  more = [],
}: Look): Bit[] {
  const out: Bit[] = [
    [w, h, l * 0.46, body, 0, 0, -l * 0.06],
    [w * 0.82, h * 0.66, l * 0.17, nose, 0, -h * 0.02, -l * 0.35],
    [w * 0.62, h * 0.56, l * 0.2, body, 0, 0, l * 0.24],
    [w * 0.36, h * 0.3, l * 0.12, body, 0, 0, l * 0.36],
    // Fins above and below, and one either side.
    [w * 0.2, h * 0.3, l * 0.34, fin, 0, h * 0.58, l * 0.02, 0.18],
    [w * 0.2, h * 0.24, l * 0.16, fin, 0, -h * 0.54, l * 0.1, -0.35],
    ...both.map((s): Bit => [w * 0.12, h * 0.2, l * 0.17, fin, s * w * 0.62, -h * 0.1, -l * 0.08, 0, s * 0.6, 0]),
    ...both.map((s): Bit => [w * 0.1, h * 0.15, h * 0.15, eye, s * w * 0.42, h * 0.1, -l * 0.35]),
  ];
  if (belly) out.push([w * 0.9, h * 0.2, l * 0.5, belly, 0, -h * 0.44, -l * 0.08]);
  if (line) out.push([w * 1.05, h * 0.15, l * 0.6, line[1], 0, h * line[0], l * 0.02]);
  for (const [at, wide, c] of bands)
    out.push([w * 1.06, h * (at > 0.72 ? 0.62 : 1.03), l * wide, c, 0, 0, l * (at - 0.5)]);
  if (tail === 'fan') {
    out.push([w * 0.16, h * 0.62, l * 0.17, fin, 0, 0, l * 0.46]);
  } else {
    for (const s of both) out.push([w * 0.16, h * 0.24, l * 0.24, fin, 0, s * h * 0.2, l * 0.47, -s * 0.55]);
  }
  return [...out, ...more];
}
const LOOKS = {
  fusilier: { l: 0.5, h: 0.15, w: 0.1, body: '#2f86ea', belly: '#d6ecff', fin: '#ffd03a', line: [0.3, '#ffe05a'] },
  anthias: { l: 0.3, h: 0.13, w: 0.07, body: '#ff7a4d', belly: '#ffb45e', fin: '#ff4f9a' },
  silver: { l: 0.3, h: 0.09, w: 0.05, body: '#cfe3ee', belly: '#ffffff', fin: '#9fc0d2', line: [0.25, '#6f9fc0'] },
  tang: { l: 0.42, h: 0.32, w: 0.09, body: '#ffdc2e', fin: '#ffc414', tail: 'fan', nose: '#ffe666' },
  sergeant: {
    l: 0.36,
    h: 0.23,
    w: 0.09,
    body: '#f2f7f4',
    fin: '#3a4a5c',
    bands: [
      [0.3, 0.06, '#26313f'],
      [0.45, 0.06, '#26313f'],
      [0.6, 0.06, '#26313f'],
      [0.74, 0.05, '#26313f'],
    ],
    line: [0.46, '#ffe04d'],
  },
  barracuda: {
    l: 1.5,
    h: 0.2,
    w: 0.14,
    body: '#9fb6c2',
    belly: '#eef6f8',
    fin: '#4d6472',
    nose: '#8aa3b1',
    bands: [
      [0.4, 0.03, '#6b8594'],
      [0.5, 0.03, '#6b8594'],
      [0.6, 0.03, '#6b8594'],
      [0.7, 0.03, '#6b8594'],
    ],
  },
  lantern: {
    l: 0.32,
    h: 0.12,
    w: 0.08,
    body: '#16264f',
    fin: '#2b4a8a',
    line: [-0.28, '#7ff6ff'],
    eye: '#d9fff4',
    more: [
      [0.09, 0.03, 0.03, '#ff8df0', 0, 0.045, -0.02],
      [0.04, 0.04, 0.04, '#7ff6ff', 0, 0.02, 0.12],
    ],
  },
  angel: {
    l: 0.7,
    h: 0.5,
    w: 0.12,
    body: '#2747c9',
    fin: '#ff9f2e',
    tail: 'fan',
    nose: '#ffe07a',
    bands: [
      [0.34, 0.04, '#ffd84a'],
      [0.45, 0.04, '#7fe3ff'],
      [0.56, 0.04, '#ffd84a'],
      [0.67, 0.04, '#7fe3ff'],
    ],
  },
  parrot: {
    l: 0.9,
    h: 0.34,
    w: 0.2,
    body: '#25b8a6',
    belly: '#ff8fb0',
    fin: '#ff6fa8',
    tail: 'fan',
    nose: '#ffd27a',
    bands: [
      [0.42, 0.05, '#5fdcc4'],
      [0.6, 0.05, '#5a86e8'],
    ],
  },
  idol: {
    l: 0.44,
    h: 0.4,
    w: 0.08,
    body: '#fff6d8',
    fin: '#26282f',
    tail: 'fan',
    nose: '#ff9d3c',
    bands: [
      [0.3, 0.09, '#26282f'],
      [0.68, 0.1, '#26282f'],
      [0.52, 0.05, '#ffe25a'],
    ],
    // The streamer, from the top of its fin up and back.
    more: [
      [0.02, 0.05, 0.26, '#ffffff', 0, 0.339, 0.074, -0.65],
      [0.018, 0.035, 0.29, '#ffffff', 0, 0.428, 0.308, -0.12],
    ],
  },
  grouper: {
    l: 1.8,
    h: 0.62,
    w: 0.42,
    body: '#c9663a',
    belly: '#ffd9a8',
    fin: '#8f4030',
    tail: 'fan',
    nose: '#b9572f',
    bands: [
      [0.35, 0.05, '#f2a35e'],
      [0.55, 0.05, '#f2a35e'],
      [0.72, 0.05, '#f2a35e'],
    ],
    more: [
      [0.36, 0.05, 0.26, '#4a3326', 0, -0.14, -0.66],
      [0.3, 0.05, 0.2, '#d9c4a0', 0, -0.2, -0.68],
    ],
  },
  clown: {
    l: 0.28,
    h: 0.15,
    w: 0.09,
    body: '#ff7a1f',
    fin: '#ff9a3d',
    tail: 'fan',
    bands: [
      [0.27, 0.07, '#ffffff'],
      [0.5, 0.08, '#ffffff'],
      [0.74, 0.05, '#ffffff'],
    ],
  },
} satisfies Record<string, Look>;
export type FishKind = keyof typeof LOOKS;
/** The boxes a kind is made of. */
export const partsOf = (kind: FishKind) => bits(LOOKS[kind]);
export const LENGTH = Object.fromEntries(Object.entries(LOOKS).map(([k, q]) => [k, q.l])) as Record<FishKind, number>;

/** Boxes made into one mesh, with their colours in it. */
function weld(all: Bit[]): BufferGeometry {
  const p: number[] = [];
  const n: number[] = [];
  const c: number[] = [];
  const index: number[] = [];
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const v = new Vector3();
  const one = new Vector3(1, 1, 1);
  const shade = new Color();
  for (const [w, h, d, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of all) {
    const g = new BoxGeometry(w, h, d).applyMatrix4(m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    const from = p.length / 3;
    shade.set(colour);
    p.push(...g.attributes.position.array);
    n.push(...g.attributes.normal.array);
    for (let i = 0; i < 24; i++) c.push(shade.r, shade.g, shade.b);
    for (const i of g.index!.array) index.push(from + i);
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setIndex(index);
  for (const [name, a] of [
    ['position', p],
    ['normal', n],
    ['color', c],
  ] as const)
    g.setAttribute(name, new BufferAttribute(new Float32Array(a), 3));
  return g;
}
/** `lit`, with whatever is drawn bending from side to side toward its tail. */
function swimming(l: number) {
  const m = lit(new MeshLambertMaterial({ vertexColors: true }));
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    base.call(m, s, gl);
    s.uniforms.lengthOf = { value: l };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float beat;\nuniform float lengthOf;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float back = clamp(position.z / lengthOf + 0.4, 0.0, 1.0);
transformed.x += sin(beat - back * 2.6) * back * back * lengthOf * 0.2;`,
      );
  };
  return m;
}

/** Only as much of it as is used goes to the graphics card. */
export const send = (a: InstancedBufferAttribute, n: number) => {
  a.clearUpdateRanges();
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
};

export class Shoals {
  private kinds = new Map<
    FishKind,
    { mesh: InstancedMesh; light: InstancedBufferAttribute; beat: InstancedBufferAttribute; n: number }
  >();
  private scene: Object3D;
  constructor(scene: Object3D) {
    this.scene = scene;
  }
  /** Made when first seen. */
  private of(kind: FishKind) {
    let k = this.kinds.get(kind);
    if (!k) {
      const max = kind === 'silver' || kind === 'anthias' ? 320 : 170;
      const g = weld(partsOf(kind));
      const mesh = new InstancedMesh(g, swimming(LOOKS[kind].l), max);
      const light = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
      const beat = new InstancedBufferAttribute(new Float32Array(max), 1);
      g.setAttribute('light', light);
      g.setAttribute('beat', beat);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      for (const a of [light, beat, mesh.instanceMatrix, mesh.instanceColor]) a.setUsage(DynamicDrawUsage);
      this.scene.add(mesh);
      this.kinds.set(kind, (k = { mesh, light, beat, n: 0 }));
    }
    return k;
  }
  begin() {
    for (const k of this.kinds.values()) k.n = 0;
  }
  /**
   * One fish at a place, its nose along the flat unit vector `hx`, `hz` and up by `climb`, leaning over by `roll`.
   * `beat` is where its tail is, and `shade` how bright it is beside the others.
   */
  add(
    kind: FishKind,
    x: number,
    y: number,
    z: number,
    hx: number,
    hz: number,
    climb: number,
    roll: number,
    size: number,
    beat: number,
    light: Float32Array,
    shade: number,
  ) {
    const k = this.of(kind);
    const i = k.n;
    const a = k.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    if (o + 16 > a.length) return;
    k.n++;
    const c = 1 / Math.sqrt(1 + climb * climb);
    const s = climb * c;
    const cr = Math.cos(roll) * size;
    const sr = Math.sin(roll) * size;
    const yx = -s * hx;
    const yz = -s * hz;
    a[o] = -hz * cr + yx * sr;
    a[o + 1] = c * sr;
    a[o + 2] = hx * cr + yz * sr;
    a[o + 4] = yx * cr + hz * sr;
    a[o + 5] = c * cr;
    a[o + 6] = yz * cr - hx * sr;
    a[o + 8] = -hx * c * size;
    a[o + 9] = -s * size;
    a[o + 10] = -hz * c * size;
    a[o + 12] = x;
    a[o + 13] = y;
    a[o + 14] = z;
    a[o + 15] = 1;
    const l = k.light.array as Float32Array;
    const q = i * 4;
    l[q] = light[0];
    l[q + 1] = light[1];
    l[q + 2] = light[2];
    l[q + 3] = light[3];
    (k.beat.array as Float32Array)[i] = beat % 6.28319;
    (k.mesh.instanceColor!.array as Float32Array).fill(shade, i * 3, i * 3 + 3);
  }
  end() {
    for (const k of this.kinds.values()) {
      k.mesh.count = k.n;
      k.mesh.visible = k.n > 0;
      if (!k.n) continue;
      send(k.mesh.instanceMatrix, k.n);
      send(k.mesh.instanceColor!, k.n);
      send(k.light, k.n);
      send(k.beat, k.n);
    }
  }
  get drawn() {
    let n = 0;
    for (const k of this.kinds.values()) n += k.n;
    return n;
  }
  dispose() {
    for (const { mesh } of this.kinds.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as MeshLambertMaterial).dispose();
      mesh.dispose();
    }
    this.kinds.clear();
  }
}

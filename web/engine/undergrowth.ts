// Grass, ferns, flowers, mushrooms, shells and pebbles, by what colour the ground is. Only drawn, and only near the
// eye, so it is nothing to download, nobody can hide in it and it makes no difference to play. A level says what grows
// where in its `undergrowth`.
import {
  BoxGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  Sphere,
  Vector3,
} from 'three';
import { rgb } from '../kit/three/color.ts';
import { Rig } from '../kit/three/rig.ts';
import { inside } from './bake/grid.ts';
import type { GroundTex } from './bake/model.ts';
import { hash } from './kit.ts';
import { lit, seen } from './shading.ts';
import { groundAt, waterAt, type World } from './world.ts';

export type Habitat =
  | 'meadow'
  | 'lush'
  | 'woods'
  | 'needles'
  | 'heath'
  | 'dune'
  | 'sand'
  | 'dry'
  | 'desert'
  | 'stones'
  | 'snow'
  | 'path'
  | 'pads'
  | 'bloom'
  | 'fallen'
  | 'frost';
/** How big a patch is planted at once, in metres, and the most boxes one may take. */
const CHUNK = 12;
const MOST = 900;
/** Patches planted a frame once the first are in, and how many are remembered. */
const PER_FRAME = 2;
const KEPT = 170;

/** From 0 to 1, in lumps `size` metres across, the same for everybody. */
export function lumps(x: number, z: number, size: number, seed: number) {
  const i = Math.floor(x / size);
  const k = Math.floor(z / size);
  const u = x / size - i;
  const v = z / size - k;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const p = hash(i, k, seed) * (1 - a) + hash(i + 1, k, seed) * a;
  const q = hash(i, k + 1, seed) * (1 - a) + hash(i + 1, k + 1, seed) * a;
  return p * (1 - b) + q * b;
}

type Roll = () => number;
const pick = <T>(l: readonly T[], r: number) => l[Math.floor(r * l.length) % l.length];
const GREENS = ['#5f9f35', '#79b843', '#8fce55', '#6cab3c'];
const DEEP = ['#3f7d3a', '#4f9142', '#66a64c', '#39703a'];
const PALE = ['#c9cf78', '#b4c065', '#dcd894', '#a7b45c'];
const STRAW = ['#d9bd6b', '#c8a654', '#e7d08a', '#b8944a'];
const blades = (r: Rig, f: Roll, n: number, h: number, cs: readonly string[], t = 0.055) => {
  for (let i = 0; i < n; i++) {
    const a = f() * 6.283;
    const l = h * (0.6 + 0.6 * f());
    const out = 0.03 + 0.13 * f();
    r.push()
      .move(Math.cos(a) * out, 0, Math.sin(a) * out)
      .ry(a)
      .rz(-0.1 - 0.45 * f())
      .up(t, l, t, pick(cs, f()))
      .pop();
  }
};
/** Stalks with heads of a colour, `size` across, and another in the middle. */
type Bloom = [head: string, eye: string, size?: number];
const flowers = (r: Rig, f: Roll, n: number, h: number, [head, eye, size = 0.13]: Bloom) => {
  for (let i = 0; i < n; i++) {
    const x = 0.44 * (f() - 0.5);
    const z = 0.44 * (f() - 0.5);
    const l = h * (0.65 + 0.55 * f());
    r.push()
      .move(x, 0, z)
      .ry(f() * 1.5)
      .up(0.03, l, 0.03, '#4f8f3a')
      .box(size, 0.05, size, head, 0, l, 0)
      .box(size * 0.45, 0.075, size * 0.45, eye, 0, l + 0.01, 0)
      .pop();
  }
};
const spikes = (r: Rig, f: Roll, n: number, h: number, c: string, tip: string) => {
  for (let i = 0; i < n; i++) {
    const l = h * (0.75 + 0.5 * f());
    r.push()
      .move(0.5 * (f() - 0.5), 0, 0.5 * (f() - 0.5))
      .up(0.03, l * 0.5, 0.03, '#4f8f3a')
      .up(0.1, l * 0.42, 0.1, c, 0, l * 0.42, 0)
      .up(0.06, l * 0.22, 0.06, tip, 0, l * 0.82, 0)
      .pop();
  }
};
const fern = (r: Rig, f: Roll, size: number) => {
  const n = 5 + Math.floor(3 * f());
  const a0 = f() * 6.283;
  const cs = ['#4b8f3f', '#5da24a', '#3f7f3c'];
  for (let i = 0; i < n; i++) {
    const l = size * (0.75 + 0.5 * f());
    const c = pick(cs, f());
    r.push()
      .ry(a0 + (i * 6.283) / n + 0.3 * f())
      .rz(0.75 + 0.2 * f())
      .box(l * 0.6, 0.03, 0.15, c, l * 0.32, 0.02, 0)
      .move(l * 0.6, 0.02, 0)
      .rz(-0.85)
      .box(l * 0.5, 0.028, 0.1, pick(cs, f()), l * 0.24, 0, 0)
      .pop();
  }
};
const mushrooms = (r: Rig, f: Roll, n: number, cap: string, dots: boolean) => {
  for (let i = 0; i < n; i++) {
    const k = 0.6 + 0.9 * f();
    const x = 0.5 * (f() - 0.5);
    const z = 0.5 * (f() - 0.5);
    r.push()
      .move(x, 0, z)
      .ry(f() * 1.5)
      .up(0.05 * k, 0.12 * k, 0.05 * k, '#f3ead6')
      .up(0.17 * k, 0.06 * k, 0.17 * k, cap, 0, 0.11 * k, 0)
      .up(0.1 * k, 0.04 * k, 0.1 * k, cap, 0, 0.17 * k, 0);
    if (dots)
      r.box(0.04 * k, 0.02 * k, 0.04 * k, '#fff7e8', 0.05 * k, 0.175 * k, 0.05 * k).box(
        0.03 * k,
        0.02 * k,
        0.03 * k,
        '#fff7e8',
        -0.05 * k,
        0.175 * k,
        -0.03 * k,
      );
    r.pop();
  }
};
const pebbles = (r: Rig, f: Roll, n: number, cs: readonly string[], size = 0.16) => {
  for (let i = 0; i < n; i++) {
    const k = size * (0.45 + 0.9 * f());
    r.push()
      .move(0.8 * (f() - 0.5), -0.01, 0.8 * (f() - 0.5))
      .ry(f() * 3)
      .up(k, k * 0.55, k * 0.8, pick(cs, f()))
      .pop();
  }
};
/** Leaves, needles or petals lying about. */
const litter = (r: Rig, f: Roll, n: number, cs: readonly string[], w = 0.13, l = 0.1) => {
  for (let i = 0; i < n; i++)
    r.push()
      .move(1.1 * (f() - 0.5), 0.012 + 0.01 * f(), 1.1 * (f() - 0.5))
      .ry(f() * 3)
      .rx(0.12 * (f() - 0.5))
      .box(w * (0.7 + 0.6 * f()), 0.016, l, pick(cs, f()))
      .pop();
};
const twig = (r: Rig, f: Roll, c: string) => {
  const l = 0.35 + 0.5 * f();
  r.push()
    .ry(f() * 6)
    .box(l, 0.045, 0.045, c, 0, 0.025, 0)
    .move(l * 0.2, 0.02, 0)
    .ry(0.8)
    .box(l * 0.4, 0.035, 0.035, c, l * 0.2, 0.01, 0)
    .pop();
};
const cone = (r: Rig, f: Roll) => {
  r.push()
    .ry(f() * 6)
    .box(0.16, 0.09, 0.09, '#7a5233', 0, 0.045, 0)
    .box(0.07, 0.07, 0.07, '#94683f', 0.1, 0.045, 0)
    .pop();
};
const clover = (r: Rig, f: Roll, c: string) => {
  for (let i = 0; i < 4; i++) {
    const h = 0.05 + 0.06 * f();
    r.push()
      .move(0.4 * (f() - 0.5), 0, 0.4 * (f() - 0.5))
      .ry(f() * 3)
      .box(0.17, 0.03, 0.17, c, 0, h, 0)
      .box(0.07, 0.034, 0.07, '#8fcf62', 0, h + 0.003, 0)
      .pop();
  }
};
const shell = (r: Rig, f: Roll) => {
  const c = pick(['#ffd9c9', '#f7b8a0', '#fff3e0', '#e8a0a8'], f());
  r.push()
    .ry(f() * 6)
    .rx(0.2);
  for (let i = -1; i < 2; i++)
    r.push()
      .ry(i * 0.42)
      .box(0.05, 0.035, 0.15, c, 0, 0.03, 0.06)
      .pop();
  r.box(0.06, 0.04, 0.05, '#fff', 0, 0.03, -0.02).pop();
};
const star = (r: Rig, f: Roll) => {
  const c = pick(['#f0733c', '#e9a13b', '#d8547a'], f());
  const a = f() * 6;
  for (let i = 0; i < 5; i++)
    r.push()
      .ry(a + i * 1.2566)
      .box(0.15, 0.04, 0.055, c, 0.09, 0.02, 0)
      .pop();
  r.box(0.08, 0.05, 0.08, c, 0, 0.025, 0);
};
const pads = (r: Rig, f: Roll) => {
  for (let i = 0, n = 2 + Math.floor(3 * f()); i < n; i++) {
    const k = 0.35 + 0.3 * f();
    r.push()
      .move(0.9 * (f() - 0.5), 0.02 + 0.006 * i, 0.9 * (f() - 0.5))
      .ry(f() * 6)
      .box(k, 0.025, k * 0.7, i % 2 ? '#4f9a4a' : '#62ad52')
      .box(k * 0.7, 0.027, k, i % 2 ? '#4f9a4a' : '#62ad52')
      .pop();
  }
  if (f() < 0.3) {
    const c = pick(['#ff9cc0', '#fff3f7', '#ffd76a'], f());
    r.push()
      .move(0.1, 0.06, 0)
      .ry(f())
      .box(0.22, 0.07, 0.22, c)
      .box(0.13, 0.12, 0.13, '#fff', 0, 0.03, 0)
      .box(0.06, 0.15, 0.06, '#ffc93c', 0, 0.03, 0)
      .pop();
  }
};
/** What a drift of flowers is, one kind to a part of a meadow. */
const DRIFTS: ((r: Rig, f: Roll) => void)[] = [
  (r, f) => flowers(r, f, 3, 0.3, ['#ffffff', '#ffcf3f']),
  (r, f) => flowers(r, f, 3, 0.36, ['#f0503c', '#4a2a2a', 0.15]),
  (r, f) => spikes(r, f, 3, 0.62, '#8f6be0', '#c5a8ff'),
  (r, f) => flowers(r, f, 4, 0.24, ['#ffd23c', '#ff9f2e', 0.1]),
  (r, f) => flowers(r, f, 3, 0.34, ['#5b8df0', '#fff', 0.12]),
  (r, f) => flowers(r, f, 3, 0.32, ['#ff8fb8', '#fff0c0']),
  (r, f) => spikes(r, f, 3, 0.55, '#ef5f8f', '#ffc0d4'),
];
/** The kind that grows in a part of a meadow, `size` metres across. */
const driftAt = (x: number, z: number, size: number, seed: number) =>
  DRIFTS[Math.floor(lumps(x, z, size, seed) * 1.6 * DRIFTS.length) % DRIFTS.length];
const GREY = ['#8c909a', '#a3a7ae', '#767b86', '#b8b9bb'];
const WARM = ['#c8663c', '#d9854f', '#e6ab78', '#a84a2c'];
const ROUND = ['#c9c2b4', '#aba59a', '#ddd6c6', '#8f8b84'];
const LEAF = ['#a8763f', '#c08a45', '#8a5c34', '#b86f38'];

/** Something for the metre of ground at x, z, or nothing. `f` rolls the same numbers there every time. */
const GROW: Record<Habitat, (r: Rig, f: Roll, x: number, z: number) => void> = {
  meadow(r, f, x, z) {
    const thick = lumps(x, z, 7, 201);
    const drift = lumps(x, z, 11, 203);
    const roll = f();
    if (drift > 0.6 && roll < (drift - 0.52) * 2.6) driftAt(x, z, 46, 205)(r, f);
    else if (roll < 0.35 + 0.65 * thick) blades(r, f, thick > 0.55 ? 6 : 4, 0.2 + 0.26 * thick, GREENS);
    else if (roll > 0.95) clover(r, f, '#5aa03e');
  },
  lush(r, f, x, z) {
    const thick = lumps(x, z, 6, 207);
    const roll = f();
    if (roll < 0.09) driftAt(x, z, 30, 209)(r, f);
    else if (roll < 0.2) clover(r, f, '#4f9a42');
    else if (roll < 0.6 + 0.4 * thick) blades(r, f, 6, 0.26 + 0.24 * thick, [...GREENS, '#4f9142']);
    else if (roll > 0.95) fern(r, f, 0.55);
  },
  woods(r, f, x, z) {
    const thick = lumps(x, z, 8, 211);
    const roll = f();
    if (roll < 0.05 + 0.4 * Math.max(0, thick - 0.4)) fern(r, f, 0.6 + 0.35 * f());
    else if (roll < 0.52) blades(r, f, 4, 0.18 + 0.2 * thick, DEEP);
    else if (roll < 0.64) litter(r, f, 4, LEAF);
    else if (roll < 0.7) twig(r, f, '#6d4a30');
    else if (roll < 0.75) clover(r, f, '#3f7d3a');
    else if (roll < 0.775)
      mushrooms(r, f, 3, lumps(x, z, 30, 213) > 0.5 ? '#d8432e' : '#c79257', lumps(x, z, 30, 213) > 0.5);
    else if (roll < 0.81) cone(r, f);
    else if (roll < 0.835) pebbles(r, f, 3, GREY, 0.22);
    else if (roll < 0.86) spikes(r, f, 2, 0.6, '#c95f9f', '#f5a9cf');
  },
  needles(r, f, x, z) {
    const thick = lumps(x, z, 7, 215);
    const roll = f();
    if (roll < 0.45) litter(r, f, 5, ['#a3672f', '#8a5228', '#b97b3c', '#7a4a28'], 0.17, 0.035);
    if (roll < 0.1 + 0.55 * Math.max(0, thick - 0.42)) fern(r, f, 0.8 + 0.4 * f());
    else if (roll > 0.94) mushrooms(r, f, 4, '#e0a04c', false);
    else if (roll > 0.88) twig(r, f, '#6a3a22');
    else if (roll > 0.84) cone(r, f);
    else if (roll > 0.72) clover(r, f, '#4b8f3f');
  },
  heath(r, f, x, z) {
    const roll = f();
    const t = lumps(x, z, 8, 217);
    if (roll < 0.35 * t) spikes(r, f, 4, 0.28, '#b56fb0', '#dba3d4');
    else if (roll < 0.62) blades(r, f, 5, 0.24, ['#93ab55', '#a9bb62', '#7f9a4a']);
    else if (roll > 0.94) pebbles(r, f, 3, GREY);
  },
  dune(r, f, x, z) {
    const roll = f();
    const t = lumps(x, z, 5, 219);
    if (roll < 0.25 + 0.6 * t) blades(r, f, 7, 0.34 + 0.2 * t, PALE, 0.045);
    else if (roll > 0.95) twig(r, f, '#d8cbb0');
  },
  sand(r, f) {
    const roll = f();
    if (roll < 0.045) shell(r, f);
    else if (roll < 0.055) star(r, f);
    else if (roll < 0.11) pebbles(r, f, 3, ROUND, 0.13);
    else if (roll < 0.13) twig(r, f, '#cdbb9a');
    else if (roll < 0.15) litter(r, f, 4, ['#5f7f3a', '#7a8f45'], 0.22, 0.05);
    else if (roll < 0.17) blades(r, f, 5, 0.3, PALE, 0.045);
  },
  dry(r, f, x, z) {
    const roll = f();
    const t = lumps(x, z, 8, 221);
    if (roll < 0.2 + 0.45 * t) blades(r, f, 6, 0.22 + 0.2 * t, STRAW, 0.045);
    else if (roll > 0.95) flowers(r, f, 3, 0.22, ['#ffd23c', '#c8862e', 0.09]);
    else if (roll > 0.89) pebbles(r, f, 3, WARM);
  },
  desert(r, f, x, z) {
    const roll = f();
    const t = lumps(x, z, 9, 223);
    if (roll < 0.14 * t) blades(r, f, 6, 0.24, STRAW, 0.045);
    else if (roll < 0.1 + 0.1 * t) pebbles(r, f, 4, WARM, 0.2);
    else if (roll > 0.982)
      r.push()
        .ry(f() * 3)
        .up(0.12, 0.22, 0.12, '#5f9a56')
        .up(0.07, 0.1, 0.07, '#5f9a56', 0.1, 0.1, 0)
        .up(0.06, 0.05, 0.06, '#ff6f9f', 0, 0.22, 0)
        .pop();
    else if (roll > 0.966) twig(r, f, '#c9b08a');
    else if (roll > 0.95) flowers(r, f, 3, 0.2, ['#ff7f4a', '#ffd23c', 0.09]);
  },
  stones(r, f) {
    const roll = f();
    if (roll < 0.3) pebbles(r, f, 4, GREY, 0.26);
    else if (roll < 0.36) blades(r, f, 5, 0.2, ['#93ab55', '#b4c065']);
    else if (roll < 0.4) flowers(r, f, 3, 0.13, ['#cfa8ff', '#fff', 0.08]);
    else if (roll < 0.46) litter(r, f, 3, ['#c9b23c', '#a9b56a', '#d98a3c'], 0.2, 0.16);
  },
  snow(r, f) {
    const roll = f();
    if (roll < 0.07) pebbles(r, f, 3, ['#ffffff', '#e8f1fa'], 0.34);
    else if (roll < 0.1) blades(r, f, 4, 0.2, ['#a99b6a', '#8f8458']);
    else if (roll < 0.115) twig(r, f, '#6d5a4a');
  },
  // The three after these are a meadow's in other seasons: in flower, under fallen leaves, and frozen.
  bloom(r, f, x, z) {
    const drift = lumps(x, z, 9, 203);
    const roll = f();
    if (roll < 0.16 + 0.5 * Math.max(0, drift - 0.35)) driftAt(x, z, 34, 205)(r, f);
    else if (roll < 0.3) flowers(r, f, 4, 0.16, ['#fffdf4', '#ffd84a', 0.08]);
    else if (roll < 0.4) litter(r, f, 5, ['#ffd0de', '#fff0f4', '#f9b4c8'], 0.09, 0.07);
    else if (roll < 0.9) blades(r, f, 5, 0.2 + 0.16 * drift, GREENS);
    else clover(r, f, '#6cb84a');
  },
  fallen(r, f, x, z) {
    const thick = lumps(x, z, 6, 227);
    const roll = f();
    const turned = ['#d9512a', '#e8842e', '#f0b43c', '#b8322a', '#c98a3a'];
    if (roll < 0.34 + 0.4 * thick) litter(r, f, 7, turned, 0.17, 0.13);
    else if (roll < 0.62 + 0.2 * thick) blades(r, f, 5, 0.22 + 0.22 * thick, ['#b5a24a', '#cbb65c', '#9c8f42']);
    else if (roll > 0.965) mushrooms(r, f, 3, '#d8432e', true);
    else if (roll > 0.94) twig(r, f, '#6d4a30');
    else if (roll > 0.925) cone(r, f);
  },
  frost(r, f, x, z) {
    const roll = f();
    const t = lumps(x, z, 7, 229);
    if (roll < 0.25 + 0.4 * t) blades(r, f, 5, 0.2 + 0.16 * t, ['#b9ac7e', '#cfc7a4', '#dfe6ea', '#a0946a'], 0.045);
    else if (roll > 0.95) twig(r, f, '#7a6858');
    else if (roll > 0.9) pebbles(r, f, 2, ['#ffffff', '#e8f1fa'], 0.24);
  },
  path(r, f) {
    const roll = f();
    if (roll < 0.16) pebbles(r, f, 3, ['#a88a5a', '#d9bd86', '#8f7850', '#c4b8a0'], 0.13);
    else if (roll < 0.2) blades(r, f, 3, 0.14, GREENS);
    else if (roll < 0.23) litter(r, f, 3, LEAF, 0.1, 0.08);
  },
  pads(r, f, x, z) {
    const t = lumps(x, z, 9, 225);
    if (t > 0.6 && f() < (t - 0.5) * 2) pads(r, f);
  },
};

type Patch = { mesh: InstancedMesh; used: number };
export class Undergrowth {
  private readonly patches = new Map<number, Patch>();
  private readonly mat: MeshLambertMaterial;
  private readonly geo = new BoxGeometry(1, 1, 1);
  readonly group = new Group();
  private readonly w: World;
  private readonly light: Uint8Array;
  private readonly far = { value: 30 };
  private readonly habitats = new Map<string, Habitat>();
  /** Columns with a floor, a rug or a rock laid on them. */
  private readonly laid: Uint8Array;
  private frame = 0;
  // Filled again for each patch.
  private n = 0;
  private foot = 0;
  private readonly m = new Float32Array(MOST * 16);
  private readonly c = new Float32Array(MOST * 3);
  private readonly at = new Float32Array(MOST);
  private readonly rig = new Rig((m, w, h, d, c) => {
    if (this.n >= MOST) return;
    const o = this.n * 16;
    const a = this.m;
    const q = rgb(this.w.heavens?.tint?.(c) ?? c);
    for (let i = 0; i < 3; i++) {
      a[o + i] = m[i] * w;
      a[o + 4 + i] = m[3 + i] * h;
      a[o + 8 + i] = m[6 + i] * d;
      a[o + 12 + i] = m[9 + i];
      this.c[this.n * 3 + i] = q[i];
    }
    a[o + 15] = 1;
    this.at[this.n++] = this.foot;
  });
  constructor(w: World, ground: GroundTex) {
    this.w = w;
    this.light = ground.lightData;
    this.laid = new Uint8Array(w.w * w.d);
    this.layFloors();
    for (const [c, h] of Object.entries(w.undergrowth ?? {})) {
      if (h in GROW) {
        for (const q of c ? [c] : w.backdrop.ground) this.habitats.set(q, h as Habitat);
      }
    }
    this.mat = this.material();
    // Nothing is planted yet, but whoever gets the field's materials ready goes by what is in it.
    const none = new InstancedMesh(this.geo, this.mat, 1);
    none.count = 0;
    none.visible = false;
    none.instanceColor = new InstancedBufferAttribute(new Float32Array(3), 3);
    this.group.add(none);
  }
  private layFloors() {
    const { boxes, terrain, w, d } = this.w;
    for (const [x, y, z, radius] of this.w.mown ?? []) {
      // A tuft can start anywhere in its metre of ground and lean over the next one.
      const r = radius + 0.75;
      for (let k = Math.max(0, Math.floor(z + d / 2 - r)); k < Math.min(d, z + d / 2 + r); k++) {
        for (let i = Math.max(0, Math.floor(x + w / 2 - r)); i < Math.min(w, x + w / 2 + r); i++) {
          if (Math.abs(terrain.h[k * w + i] - y) > 0.45) continue;
          if ((i + 0.5 - w / 2 - x) ** 2 + (k + 0.5 - d / 2 - z) ** 2 <= r * r) this.laid[k * w + i] = 1;
        }
      }
    }
    for (const b of boxes) {
      const turned = b.rx || b.ry || b.rz;
      if (b.veil || turned || b.x1 - b.x0 <= 0.9 || b.z1 - b.z0 <= 0.9) continue;
      for (let k = Math.max(0, Math.ceil(b.z0 + d / 2 - 0.55)); k < Math.min(d, b.z1 + d / 2 - 0.45); k++) {
        for (let i = Math.max(0, Math.ceil(b.x0 + w / 2 - 0.55)); i < Math.min(w, b.x1 + w / 2 - 0.45); i++) {
          const y = terrain.h[k * w + i];
          if (b.y0 < y + 0.4 && b.y1 > y) this.laid[k * w + i] = 1;
        }
      }
    }
  }
  private material() {
    const mat = lit(new MeshLambertMaterial());
    const was = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, gl) => {
      was.call(mat, s, gl);
      s.uniforms.drift = seen.drift;
      s.uniforms.breeze = seen.breeze;
      s.uniforms.growFar = this.far;
      // It bends more the higher off the ground it is, and comes up out of the ground as you come near.
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float foot;\nuniform float drift, breeze, growFar;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
{
  vec4 at = instanceMatrix * vec4(transformed, 1.0);
  float up = max(0.0, at.y - foot), far = distance(instanceMatrix[3].xz, cameraPosition.xz);
  // Sink the last few centimetres. Flattening a whole patch onto the ground makes it flicker.
  float fade = smoothstep(growFar * 0.72, growFar, far);
  at.y = mix(at.y, foot - 0.04, fade);
  float wave = dot(at.xz, vec2(0.23, 0.11)) - drift * 1.8;
  at.xz += vec2(0.115, 0.047) * (sin(wave) + 0.36 * sin(wave * 1.65 + drift)) * min(1.0, up * 1.6) * min(1.0, drift) * breeze;
  mvPosition = viewMatrix * at;
  gl_Position = far < growFar ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
}`,
        );
    };
    mat.customProgramCacheKey = () => 'undergrowth';
    mat.userData.ultra = { kind: 'undergrowth', far: this.far };
    return mat;
  }
  /** Plants what is near the eye and hides the rest. `reach` is how far it goes, 0 for none. */
  update(eye: { x: number; y: number; z: number }, reach: number) {
    this.frame++;
    this.far.value = Math.max(1, reach);
    const { w, d } = this.w;
    const i0 = Math.floor((eye.x - reach + w / 2) / CHUNK);
    const i1 = Math.floor((eye.x + reach + w / 2) / CHUNK);
    const k0 = Math.floor((eye.z - reach + d / 2) / CHUNK);
    const k1 = Math.floor((eye.z + reach + d / 2) / CHUNK);
    for (const p of this.patches.values()) p.mesh.visible = false;
    if (reach <= 0 || eye.y - groundAt(this.w, eye.x, eye.z) > reach + 30) return;
    const todo: [far: number, key: number][] = [];
    for (let k = Math.max(0, k0); k <= k1 && k * CHUNK < d; k++) {
      for (let i = Math.max(0, i0); i <= i1 && i * CHUNK < w; i++) {
        const x = i * CHUNK - w / 2;
        const z = k * CHUNK - d / 2;
        const far = Math.hypot(Math.max(x - eye.x, 0, eye.x - x - CHUNK), Math.max(z - eye.z, 0, eye.z - z - CHUNK));
        if (far > reach) continue;
        const key = k * 1000 + i;
        const p = this.patches.get(key);
        if (p) {
          p.used = this.frame;
          p.mesh.visible = p.mesh.count > 0 && Math.abs(p.mesh.boundingSphere!.center.y - eye.y) < reach + 24;
        } else {
          todo.push([far, key]);
        }
      }
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [, key] of this.frame === 1 ? todo : todo.slice(0, PER_FRAME)) this.plant(key);
    if (this.patches.size > KEPT) {
      for (const [key, p] of [...this.patches].sort((a, b) => a[1].used - b[1].used).slice(0, 30)) {
        if (p.used === this.frame) break;
        this.group.remove(p.mesh);
        p.mesh.dispose();
        p.mesh.geometry.dispose();
        this.patches.delete(key);
      }
    }
  }
  private plant(key: number) {
    const { w: world, rig } = this;
    const { w, d } = world;
    const { h, cap } = world.terrain;
    const i0 = (key % 1000) * CHUNK;
    const k0 = Math.floor(key / 1000) * CHUNK;
    const lights: number[] = [];
    let low = Infinity;
    let high = -Infinity;
    this.n = 0;
    for (let k = k0; k < Math.min(d, k0 + CHUNK); k++) {
      for (let i = i0; i < Math.min(w, i0 + CHUNK); i++) {
        const c = k * w + i;
        const habitat = this.habitats.get(cap[c]);
        if (!habitat || this.laid[c]) continue;
        const cx = i - w / 2 + 0.5;
        const cz = k - d / 2 + 0.5;
        const x = cx + 0.8 * (hash(i, k, 231) - 0.5);
        const z = cz + 0.8 * (hash(i, k, 232) - 0.5);
        let y = h[c];
        let s = 233;
        const over = waterAt(world, x, y + 0.01, z);
        if (over !== undefined) {
          if (habitat !== 'pads') continue;
          y = over;
        } else if (habitat === 'pads') continue;
        if (inside(world, x, y + 0.08, z) || inside(world, x, y + 0.5, z)) continue;
        const from = this.n;
        this.foot = y;
        rig.reset().move(x, y, z);
        GROW[habitat](rig, () => hash(i, k, s++), x, z);
        if (this.n === from) continue;
        low = Math.min(low, y);
        high = Math.max(high, y);
        const light = this.lightAt(i, k);
        for (let j = from; j < this.n; j++) lights.push(...light);
      }
    }
    const n = this.n;
    const geo = this.geo.clone();
    const mesh = new InstancedMesh(geo, this.mat, Math.max(1, n));
    mesh.count = n;
    mesh.instanceMatrix = new InstancedBufferAttribute(this.m.slice(0, Math.max(1, n) * 16), 16);
    mesh.instanceColor = new InstancedBufferAttribute(this.c.slice(0, Math.max(1, n) * 3), 3);
    geo.setAttribute('light', new InstancedBufferAttribute(Float32Array.from(n ? lights : [0, 0, 0, 1]), 4));
    geo.setAttribute('foot', new InstancedBufferAttribute(this.at.slice(0, Math.max(1, n)), 1));
    if (!n) low = high = 0;
    mesh.boundingSphere = new Sphere(
      new Vector3(i0 - w / 2 + CHUNK / 2, (low + high) / 2, k0 - d / 2 + CHUNK / 2),
      CHUNK * 0.71 + (high - low) / 2 + 1.2,
    );
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.visible = n > 0;
    this.group.add(mesh);
    this.patches.set(key, { mesh, used: this.frame });
  }
  /** The light on a metre of ground, which is baked already at its corners. */
  private lightAt(i: number, k: number) {
    const row = (this.w.w + 1) * 4;
    const l = k * row + i * 4;
    const q = this.light;
    return [0, 1, 2, 3].map(e => (q[l + e] + q[l + 4 + e] + q[l + row + e] + q[l + row + 4 + e]) / 1020);
  }
  dispose() {
    for (const { mesh } of this.patches.values()) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.patches.clear();
    this.geo.dispose();
    this.mat.dispose();
  }
}

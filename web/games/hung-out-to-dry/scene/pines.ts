// The woods: where each tree stands, and a pine that turns into a plainer one further off.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedMesh,
  Object3D,
  type DataTexture,
  type Scene,
  type Vector3,
} from 'three';
import * as land from '../land.ts';
import * as look from './look.ts';
import { painted, weather } from './paint.ts';
import type { Marks } from './grounds.ts';

/** Within this they are drawn with every branch. They are eased into their plainer selves before that. */
const LEAFY = 150;
/** Numbers to a tree: where it is, how big, which way round, how light, and a number of its own. */
const NUMBERS = 7;
const MOST = 11000;
const TRIES = 70000;

/** Where houses, poles and the ends of the bridge stand, and how far from each no tree grows. */
const cleared = () => [
  ...land.houses().map(h => ({ x: h.x, z: h.z, r: 6 })),
  ...land.stouts().map(s => ({ x: s.x, z: s.z, r: s.r + 5 })),
  ...land.strung().flatMap(s => [s.a, s.b].map(([x, , z]) => ({ x, z, r: 4 }))),
  ...[-1, 1].map(s => ({ x: land.BRIDGE.x + s * (land.BRIDGE.reach - 3), z: land.BRIDGE.z, r: 6 })),
];
/** Where the trees are. Says now and then how far it has got, from 0 to 1. */
export function* planted(marks: Marks): Generator<number, Float32Array> {
  const random = land.rng(31);
  const trees: number[] = [];
  const homes = cleared();
  const steep = (x: number, z: number, y: number) =>
    Math.abs(land.ground(x + 2, z) - y) + Math.abs(land.ground(x, z + 2) - y) > 3.6;
  const grows = (x: number, z: number, y: number) =>
    y >= 4 &&
    y <= 95 &&
    !steep(x, z, y) &&
    land.lumps(x * 0.02, (z - 560) * 0.02) >= 0.44 &&
    !marks.bare(x, z) &&
    !homes.some(h => Math.abs(h.x - x) < h.r && Math.abs(h.z - z) < h.r);
  for (let i = 0; i < TRIES && trees.length < MOST * NUMBERS; i++) {
    const x = (random() - 0.5) * 1100;
    const z = 450 - random() * 950;
    const y = land.ground(x, z);
    const size = 0.6 + random() * 0.8;
    const turn = random() * 6;
    const light = 0.75 + random() * 0.4;
    if (i % 8000 === 0) yield i / TRIES;
    if (grows(x, z, y)) trees.push(x, y, z, size, turn, light, i);
  }
  return new Float32Array(trees);
}

/**
 * Each skirt of branches: how wide, how tall, and how high its middle is. From far off there are only two, with three
 * corners each.
 */
const NEARBY = [
  [1.55, 4, 2.6],
  [1.2, 3.4, 4.3],
  [0.78, 2.9, 6],
];
const DISTANT = [
  [1.85, 4.7, 2.9],
  [1.3, 4.1, 5.4],
];
const THIRD = Math.PI / 3;
/** How far out a skirt with three corners is, that way. */
const threeSided = (angle: number) => 0.5 / Math.cos((angle % (THIRD * 2)) - THIRD);
/** A pine, and where each corner of it is from far off, so it can turn into that. */
class Pine {
  private spots: number[] = [];
  private normals: number[] = [];
  private far: number[] = [];
  /** How light it is there, or -1 for the trunk. */
  private deep: number[] = [];
  private index: number[] = [];
  private near: boolean;
  constructor(near: boolean) {
    this.near = near;
    (near ? NEARBY : DISTANT).forEach((_, n) => this.skirt(n));
    if (near) this.trunk();
  }
  geometry() {
    const g = new BufferGeometry();
    const set = (name: string, numbers: number[], size: number) =>
      g.setAttribute(name, new BufferAttribute(new Float32Array(numbers), size));
    set('position', this.spots, 3);
    set('normal', this.normals, 3);
    set('far', this.far, 3);
    set('deep', this.deep, 1);
    g.setIndex(this.index);
    return g;
  }
  /** The `n`th from the ground: a ring of corners, and a tip for each side of it. */
  private skirt(n: number) {
    const { near } = this;
    const [wide, tall, middle] = (near ? NEARBY : DISTANT)[n];
    const [farWide, farTall, farMiddle] = DISTANT[near ? n >> 1 : n];
    const sides = near ? 8 : 3;
    const from = this.spots.length / 3;
    const long = Math.hypot(tall, wide);
    const facing = (a: number) =>
      this.normals.push((Math.cos(a) * tall) / long, wide / long, (Math.sin(a) * tall) / long);
    for (let i = 0; i < sides; i++) {
      // Every other branch hangs lower and shorter.
      const a = (i / sides) * Math.PI * 2;
      const out = near ? wide * (i % 2 ? 0.86 : 1.05) : wide;
      const hang = near ? (i % 2 ? 0.28 : -0.12) : 0;
      const farOut = farWide * threeSided(a);
      this.spots.push(Math.cos(a) * out, middle - tall / 2 + hang, Math.sin(a) * out);
      facing(a);
      this.far.push(Math.cos(a) * farOut, farMiddle - farTall / 2, Math.sin(a) * farOut);
      this.deep.push(near ? 1.1 : 1);
    }
    for (let i = 0; i < sides; i++) {
      this.spots.push(0, middle + tall / 2, 0);
      facing(((i + 0.5) / sides) * Math.PI * 2);
      this.far.push(0, farMiddle + farTall / 2, 0);
      this.deep.push(near && n < 2 ? 0.62 : 1);
      this.index.push(from + i, from + sides + i, from + ((i + 1) % sides));
    }
  }
  /** Three sides, that shrink away into the branches from far off. */
  private trunk() {
    for (let side = 0; side < 3; side++) {
      const n = this.spots.length / 3;
      for (const y of [-0.8, 1.4]) {
        for (const corner of [side, side + 1]) {
          const a = (corner / 3) * Math.PI * 2;
          this.spots.push(Math.cos(a) * 0.22, y, Math.sin(a) * 0.22);
          this.normals.push(Math.cos(a), 0, Math.sin(a));
          this.far.push(0, 1, 0);
          this.deep.push(-1);
        }
      }
      this.index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    }
  }
}
/** Only the ones this near, or only the ones further. Near ones sway in the wind, and more under a plane. */
const leaves = (near: boolean) => ({
  head: `attribute vec3 far; attribute float deep; varying float vDeep; uniform float time; uniform vec4 gusts[4];`,
  vertex: `vec3 root = instanceMatrix[3].xyz; float off = distance(root, cameraPosition); vDeep = deep;
${
  near
    ? `if (off > ${LEAFY.toFixed(1)}) transformed = vec3(0.); else {
  float ease = smoothstep(${(LEAFY - 55).toFixed(1)}, ${(LEAFY - 5).toFixed(1)}, off); \
transformed = mix(transformed, far, ease); vDeep = mix(deep, 1., ease);
  float t = time * 1.3 + root.x * .06 + root.z * .045, up = position.y * position.y * .02; \
vec2 w = vec2(sin(t) + .5 * sin(t * 2.3 + root.x), .6 * cos(t * .8) + .3 * sin(t * 1.9)) * .16;
  for (int i = 0; i < 4; i++) { vec2 b = root.xz - gusts[i].xz; \
float g = exp(-dot(b, b) / 170.) * smoothstep(30., 8., gusts[i].y - root.y) * gusts[i].w; \
w += (normalize(b + .01) * 1.1 + vec2(sin(time * 17. + root.x), cos(time * 15. + root.z)) * .4) * g; }
  transformed += transpose(mat3(instanceMatrix)) * vec3(w.x, -dot(w, w) * .1, \
w.y) * up * (1. - ease) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz);
}`
    : `if (off < ${LEAFY.toFixed(1)}) transformed = vec3(0.);`
}`,
  pixel: 'varying float vDeep;',
  tint: 'diffuseColor.rgb = vDeep < 0. ? vec3(.2, .1, .07) : diffuseColor.rgb * vDeep;',
});

/** Which trees stand in each square, as where the numbers of each begin, with so many squares across the land. */
function bySquare(trees: Float32Array, across: number) {
  const squares = new Map<number, number[]>();
  const cell = (at: number) => Math.floor(((at + land.HALF) / land.SIZE) * across);
  for (let i = 0; i < trees.length; i += NUMBERS) {
    const square = cell(trees[i + 2]) * across + cell(trees[i]);
    const list = squares.get(square);
    if (list) list.push(i);
    else squares.set(square, [i]);
  }
  return squares.values();
}
const at = new Object3D();
const color = new Color();
/** Plants one of `mesh`. Some lean, some are thin and some are stout. */
function plant(mesh: InstancedMesh, i: number, tree: Float32Array) {
  const [x, y, z, size, turn, light, own] = tree;
  const odd = (n: number) => ((own * n) % 1) - 0.5;
  at.position.set(x, y, z);
  at.rotation.set(odd(0.618) * 0.16, turn, odd(0.414) * 0.16);
  const slim = 1 + odd(0.732) * 0.5;
  at.scale.set(size * slim, size * (1.12 - odd(0.732) * 0.4), size * slim);
  at.updateMatrix();
  mesh.setMatrixAt(i, at.matrix);
  mesh.setColorAt(i, color.set(look.TREES[own % 3]).multiplyScalar(light));
}
export class Woods {
  /** By the square they stand in: small squares for the near ones, and big for the far. */
  readonly all: InstancedMesh[] = [];
  private near: InstancedMesh[] = [];
  private trash: { dispose(): void }[] = [];
  constructor(scene: Scene, trees: Float32Array, shade: DataTexture, time: { value: number }) {
    for (const near of [true, false]) {
      const shape = new Pine(near).geometry();
      const paint = painted({
        shade: { value: shade },
        uniforms: { time, gusts: weather.gusts },
        ...leaves(near),
      });
      this.trash.push(shape, paint);
      for (const list of bySquare(trees, near ? 12 : 4)) {
        const mesh = new InstancedMesh(shape, paint, list.length);
        list.forEach((from, i) => plant(mesh, i, trees.subarray(from, from + NUMBERS)));
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        mesh.castShadow = !near;
        scene.add(mesh);
        this.all.push(mesh);
        if (near) this.near.push(mesh);
        this.trash.push(mesh);
      }
    }
  }
  update(eye: Vector3) {
    for (const mesh of this.near) {
      const { center, radius } = mesh.boundingSphere!;
      mesh.visible = center.distanceTo(eye) < radius + LEAFY;
    }
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}

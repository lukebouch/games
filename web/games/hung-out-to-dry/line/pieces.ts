// Every piece of laundry there is to see, wherever it hangs or flies. Filled again every frame.
import {
  Color,
  InstancedMesh,
  type BufferGeometry,
  type InstancedBufferAttribute,
  type Object3D,
  type Scene,
} from 'three';
import { swatch } from '../plane/craft.ts';
import { live, liveEach, send } from '../scene/many.ts';
import { LAUNDRY, nth } from './cloth.ts';
import { clothPaint } from './clothpaint.ts';

/** The most of it nearby and further off. Pieces further off than AWAY are drawn with fewer corners. */
const NEAR = 160;
const FAR = 700;
const AWAY = 42;

/** One piece. */
type Piece = {
  kind: number;
  /** Which way it is dyed, by any number. */
  way: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  size: number;
  /** How far into a flap it is, and how hard it flaps. */
  phase: number;
  flap: number;
  /** How far it swings to its own right, and toward its face. */
  right: number;
  forth: number;
  /** 1 when nothing holds it, or 0. */
  free: number;
  /** A number of its own, so that no two bend alike. */
  seed: number;
};
/** Those drawn with as many corners as each other. */
type Batch = {
  mesh: InstancedMesh;
  most: number;
  n: number;
  place: Float32Array;
  color: Float32Array;
  wave: Float32Array;
  dye: Float32Array;
  way: Float32Array;
  cut: Float32Array;
  all: InstancedBufferAttribute[];
};
/** What is to be known of each kind: every way to dye it, how far down its middle is, how wide it is and its pins. */
const KINDS = LAUNDRY.map(({ ways, sheets, pins }) => ({
  /** A color, the pattern's color, and the pattern. */
  dyes: ways.map(([print, base, other]) => {
    const a = new Color(base);
    const b = new Color(other);
    return [a.r, a.g, a.b, b.r, b.g, b.b, print];
  }),
  middle: Math.max(...sheets.map(s => s.left.at(-1)![1])) / 2 + 0.005,
  wide: Math.max(...sheets.flatMap(s => [...s.left, ...s.right].map(p => Math.abs(p[0])))) + 0.01,
  pins,
}));

export class Pieces {
  /** Fill it in, all of it, and `put` it. It is the same one every time, so that nothing is made. */
  readonly next: Piece = {
    kind: 0,
    way: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    size: 0,
    phase: 0,
    flap: 0,
    right: 0,
    forth: 0,
    free: 0,
    seed: 0,
  };
  private cloth = clothPaint();
  private near: Batch;
  private far: Batch;
  private cam: { x: number; y: number; z: number };
  private at: Object3D;
  /** `at` is for working out where each goes. */
  constructor(scene: Scene, cam: { x: number; y: number; z: number }, at: Object3D) {
    this.cam = cam;
    this.at = at;
    this.near = this.batch(scene, swatch(10, 11, true), NEAR);
    this.far = this.batch(scene, swatch(5, 6, false), FAR);
  }
  private batch(scene: Scene, shape: BufferGeometry, most: number): Batch {
    const mesh = new InstancedMesh(shape, this.cloth.paint, most);
    const each = {
      wave: liveEach(most, 4),
      dye: liveEach(most, 4),
      way: liveEach(most, 4),
      cut: liveEach(most, 2),
    };
    for (const [name, numbers] of Object.entries(each)) shape.setAttribute(name, numbers);
    mesh.instanceColor = liveEach(most, 3);
    live(mesh.instanceMatrix);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return {
      mesh,
      most,
      n: 0,
      place: mesh.instanceMatrix.array as Float32Array,
      color: mesh.instanceColor.array as Float32Array,
      wave: each.wave.array as Float32Array,
      dye: each.dye.array as Float32Array,
      way: each.way.array as Float32Array,
      cut: each.cut.array as Float32Array,
      all: [mesh.instanceMatrix, mesh.instanceColor, ...Object.values(each)],
    };
  }
  begin() {
    this.near.n = this.far.n = 0;
  }
  /** Draws `next`. */
  put() {
    const { next, cam, at } = this;
    const { x, y, z } = next;
    const close = (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 < AWAY * AWAY;
    const batch = this.near.n < NEAR && close ? this.near : this.far;
    if (batch.n >= batch.most) return;
    const n = batch.n++;
    const number = next.kind % KINDS.length;
    const kind = KINDS[number];
    const dye = kind.dyes[nth(next.way, kind.dyes.length)];
    at.position.set(x, y, z);
    at.rotation.set(next.pitch, next.yaw, next.roll, 'YXZ');
    at.scale.setScalar(next.size);
    at.updateMatrix();
    at.matrix.toArray(batch.place, n * 16);
    const i = n * 4;
    batch.color[n * 3] = dye[0];
    batch.color[n * 3 + 1] = dye[1];
    batch.color[n * 3 + 2] = dye[2];
    batch.dye[i] = dye[3];
    batch.dye[i + 1] = dye[4];
    batch.dye[i + 2] = dye[5];
    batch.dye[i + 3] = dye[6];
    batch.wave[i] = next.phase;
    batch.wave[i + 1] = next.flap;
    batch.wave[i + 2] = next.right;
    batch.wave[i + 3] = next.forth;
    batch.way[i] = number;
    batch.way[i + 1] = next.free;
    batch.way[i + 2] = next.seed % 7;
    batch.way[i + 3] = kind.middle;
    batch.cut[n * 2] = kind.wide;
    batch.cut[n * 2 + 1] = kind.pins;
  }
  end() {
    for (const { mesh, n, all } of [this.near, this.far]) {
      mesh.count = n;
      for (const numbers of all) send(numbers, n);
    }
  }
  get counted() {
    return [this.near.mesh, this.far.mesh];
  }
  dispose() {
    for (const mesh of this.counted) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.cloth.paint.dispose();
    this.cloth.picture.dispose();
  }
}

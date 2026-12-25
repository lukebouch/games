// Small bits of whatever was hit, that fall each in a way of its own.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  type InstancedBufferAttribute,
  type InstancedMesh,
  type Object3D,
  type Scene,
  type Vector3,
} from 'three';
import { pin } from '../line/shapes.ts';
import { Parts, V } from '../plane/parts.ts';
import { ONLY, several } from '../plane/several.ts';
import { liveEach, many } from '../scene/many.ts';
import { painted } from '../scene/paint.ts';
import { Pool, clearOf } from './specks.ts';

const MOST = 150;
/**
 * What there is, by number, and how each falls: how hard it drops, how much the air holds it, how it sways and how fast
 * it turns.
 */
export const PEG = 0;
export const FEATHER = 1;
export const LEAF = 2;
export const THREAD = 3;
export const DROP = 4;
export const SPLINTER = 5;
const FALLS = [
  { drop: 26, drag: 0.5, sway: 0, spin: 13 },
  { drop: 5, drag: 2.6, sway: 3.2, spin: 1.6 },
  { drop: 7, drag: 1.9, sway: 2.6, spin: 5 },
  { drop: 7, drag: 2.2, sway: 1.4, spin: 5 },
  { drop: 24, drag: 0.4, sway: 0, spin: 0 },
  { drop: 24, drag: 0.6, sway: 0, spin: 10 },
];

/** A leaf, or a feather, `steps` from end to end. */
function leaf(wide: number, long: number, bend: number, steps = 5) {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const half = wide * Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.94)) ** 0.8;
    const y = bend * (u - 0.5) ** 2 * 4;
    for (const side of [-1, 0, 1]) {
      position.push(side * half, y + Math.abs(side) * half * 0.35, (u - 0.5) * long);
      normal.push(-side * 0.3, 1, 0);
    }
    if (i === steps) break;
    for (const side of [0, 1]) {
      const a = i * 3 + side;
      index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  shape.setIndex(index);
  return shape;
}
/** All of them as one shape, in the order of their numbers. */
function shapes() {
  const make = (build: (p: Parts) => void) => {
    const parts = new Parts();
    build(parts);
    return parts.build();
  };
  const thread = [V(-0.9, 0, 0), V(-0.45, 0.3, 0.1), V(0, 0, 0.25), V(0.4, -0.25, 0), V(0.9, 0.1, -0.2)];
  return several([
    pin(),
    make(p => {
      p.add(leaf(0.26, 1.5, 0.3, 7), '#ffffff');
      p.box(0.04, 0.05, 0.6, '#d8c8b0', { z: 0.85, y: 0.32, rx: 0.4 });
    }),
    make(p => p.add(leaf(0.3, 0.9, 0.12), '#ffffff')),
    make(p => p.tube(thread, 0.045, '#ffffff', 8, 3)),
    make(p => p.ball(0.17, '#ffffff', { sy: 2.6 }, 0)),
    make(p => p.box(0.24, 0.1, 1.2, '#ffffff')),
  ]);
}

export class Scraps {
  readonly pool = new Pool(MOST);
  readonly mesh: InstancedMesh;
  private kinds: InstancedBufferAttribute;
  private put: Object3D;
  /** `put` is for working out where each goes. */
  constructor(scene: Scene, put: Object3D) {
    this.put = put;
    this.mesh = many(scene, shapes(), painted({ craft: true, vertexColors: true, side: DoubleSide, ...ONLY }), MOST);
    this.kinds = liveEach(MOST, 1);
    this.mesh.geometry.setAttribute('kind', this.kinds);
  }
  update(dt: number, cam: Vector3) {
    const { pool, mesh, kinds, put } = this;
    let n = 0;
    for (let i = pool.n - 1; i >= 0; i--) {
      const scrap = pool.all[i];
      const { drop, drag, sway, spin } = FALLS[scrap.kind];
      if ((scrap.age += dt) >= scrap.life) {
        pool.drop(i);
        continue;
      }
      const { age, seed, kind } = scrap;
      const hold = Math.exp(-drag * dt);
      scrap.vx *= hold;
      scrap.vz *= hold;
      scrap.vy = scrap.vy * hold - drop * dt;
      const { vx, vy, vz } = scrap;
      scrap.x += (vx + Math.sin(age * 3.1 + seed) * sway) * dt;
      scrap.y += vy * dt;
      scrap.z += (vz + Math.cos(age * 2.7 + seed * 2) * sway) * dt;
      const shown = clearOf(cam, scrap, 0) * Math.min(1, (scrap.life - age) * 4, age * 20);
      if (shown <= 0) continue;
      const turn = seed + spin * age;
      put.position.set(scrap.x, scrap.y, scrap.z);
      // A drop points the way it goes.
      if (kind === DROP) put.rotation.set(Math.atan2(Math.hypot(vx, vz), vy), Math.atan2(vx, vz), 0, 'YXZ');
      else put.rotation.set(turn, seed * 3 + turn * 0.4, sway ? Math.sin(age * 3 + seed) * 0.9 : turn * 0.7, 'XYZ');
      put.scale.setScalar(scrap.size * shown);
      put.updateMatrix();
      mesh.setMatrixAt(n, put.matrix);
      mesh.setColorAt(n, scrap.color);
      kinds.setX(n++, kind);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = kinds.needsUpdate = true;
  }
}

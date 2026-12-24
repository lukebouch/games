// The cars as they stand on the field: each is drawn once into boxes of its own and carried along whole, with the light it goes through on it, and its lamps shining out of it.
import { ConeGeometry, type InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Matrix4 } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { shapes } from '../../../kit/three/shapes-on.ts';
import { lit } from '../../paintball/shading.ts';
import type { Stage } from '../parts.ts';
import { CARS, FLOOR, ROOF, today, type Frame } from './cars.ts';
import { HEADLAMP, car } from './models.ts';

/** The most boxes in one of them, and seconds between looks at the light on one near by and one far off. */
const MOST = 620, OFTEN = 0.2, SELDOM = 1.5, NEAR = 70;
/** How far off each is taken to be when it is drawn, which says how finely its parts are (kit/three/shapes.ts): beside it, across a field, and further. */
const AWAY = [7, 26, 75] as const;
/** How far along each, from its middle, whoever is in it is under its roof, and where that begins on the engine. */
const INSIDE: Record<string, readonly [from: number, to: number]> = { engine: [1.25, 3.3], tender: [9, 9], coach: [-3.3, 3.3], wagon: [9, 9], freight: [-3.22, 3.22], caboose: [-2.9, 1.9] };
/** What its lamps give whatever is in there with them, and how much of the sky comes in at the windows. */
const LAMPLIT = [0.2, 0.15, 0.08] as const, SHADE = 0.6;

export class Cars {
  readonly boxes: readonly Boxes[] = CARS.map(() => new Boxes(MOST, lit(new MeshLambertMaterial())));
  /** For each car, the batches its boxes are in and what sort of light each of those gets: 1 under its roof, 2 a lamp. */
  private readonly parts: { mesh: InstancedMesh; inside: Uint8Array }[][] = this.boxes.map(({ mesh }) => [mesh, ...mesh.children as InstancedMesh[]].map(mesh => ({ mesh, inside: new Uint8Array(MOST) })));
  private readonly fine = CARS.map(() => -1);
  private readonly beam: Mesh<ConeGeometry, MeshBasicMaterial>;
  private readonly light = new Float32Array(4);
  private readonly next = CARS.map(() => 0);
  private seed = -1;
  private readonly field: Stage['field'];
  constructor(field: Stage['field']) {
    this.field = field;
    for (const { mesh } of this.boxes) { mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; }
    // A flat wedge of light with a hard edge, of which only the side toward whoever looks is drawn, for it to be one tint all over.
    const cone = new ConeGeometry(2.5, 17, 20, 1, true); cone.translate(0, -8.5, 0); cone.rotateX(Math.PI / 2);
    this.beam = new Mesh(cone, new MeshBasicMaterial({ color: '#ffe7a0', transparent: true, depthWrite: false, fog: false })); this.beam.matrixAutoUpdate = false; this.beam.renderOrder = 2; this.beam.frustumCulled = false;
    field.stage.add(...this.boxes.map(b => b.mesh), this.beam);
  }
  /** Draws one as it is today, as finely as it takes from as far off as it is. */
  private build(i: number, fine: number) {
    const { livery, load } = today(this.seed), b = this.boxes[i], eye = shapes.eye, [z0, z1] = INSIDE[CARS[i].kind];
    this.fine[i] = fine; this.next[i] = 0;
    shapes.eye = { x: AWAY[fine], y: 2, z: 0 }; b.begin(); car(b, i, livery, load, 1 + this.seed % 98); b.end(); shapes.eye = eye;
    for (const { mesh, inside } of this.parts[i]) {
      const at = mesh.instanceMatrix.array, l = mesh.geometry.getAttribute('light').array;
      for (let k = 0; k < mesh.count; k++) { const x = at[k * 16 + 12], y = at[k * 16 + 13], z = at[k * 16 + 14]; inside[k] = l[k * 4] > 0.3 ? 2 : Math.abs(x) < 1.12 && y > FLOOR - 0.1 && y < ROOF - 0.02 && z > z0 && z < z1 ? 1 : 0; }
    }
  }
  /** Puts one where it goes on the field: x to its right, y up, and z behind it. */
  static stand(m: Matrix4, f: Frame, x = 0, y = 0, z = 0) { m.set(-f.fz, 0, -f.fx, f.x - f.fz * x - f.fx * z, 0, 1, -f.up, f.y + y - f.up * z, f.fx, 0, -f.fz, f.z + f.fx * x - f.fz * z, 0, 0, 0, 1); }
  /** `dark` is how dark the day is and `lamp` how strongly its headlamp shows, both from 0 to 1. */
  draw(seed: number, frames: readonly Frame[], time: number, dark: number, lamp: number) {
    if (seed !== this.seed) { this.seed = seed; this.fine.fill(-1); }
    const { field, light } = this, eye = field.cam.position;
    for (let i = 0; i < CARS.length; i++) {
      const f = frames[i], { mesh } = this.boxes[i], off = Math.hypot(f.x - eye.x, f.z - eye.z); mesh.visible = field.inView(f.x, f.y + 1.8, f.z, CARS[i].half + 2); if (!mesh.visible) continue;
      Cars.stand(mesh.matrix, f); mesh.matrixWorldNeedsUpdate = true;
      // A little further before it is drawn more plainly than nearer before it is drawn finely again, so that it doesn't go to and fro.
      const was = this.fine[i], far = was === 2 ? 60 : 68, near = was === 0 ? 24 : 18, fine = off > far ? 2 : off > near ? 1 : 0;
      if (fine !== was) this.build(i, fine);
      if (time < this.next[i]) continue;
      this.next[i] = time + (off < NEAR ? OFTEN : SELDOM); field.light(f.x, f.y + 1.6, f.z, light);
      const glow = 0.3 + 0.7 * Math.max(dark, 1 - light[3]);
      for (const { mesh, inside } of this.parts[i]) {
        const a = mesh.geometry.getAttribute('light'), l = a.array as Float32Array;
        for (let k = 0; k < mesh.count; k++) { const o = k * 4, w = inside[k]; if (w === 2) continue; for (let j = 0; j < 3; j++) l[o + j] = light[j] + (w ? LAMPLIT[j] * glow : 0); l[o + 3] = light[3] * (w ? SHADE : 1); }
        a.needsUpdate = true;
      }
    }
    const f = frames[0]; this.beam.visible = lamp > 0.02; if (!this.beam.visible) return;
    this.beam.material.opacity = lamp * 0.3; Cars.stand(this.beam.matrix, f, HEADLAMP.x, HEADLAMP.y, HEADLAMP.z); this.beam.matrixWorldNeedsUpdate = true;
  }
  hide() { for (const b of this.boxes) b.mesh.visible = false; this.beam.visible = false; }
}

// The cars as they stand on the field: each is drawn once into boxes of its own and carried along whole, with the light
// it goes through on it, and its lamps shining out of it.
import {
  AdditiveBlending,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Matrix4,
} from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { lit } from '../../../engine/shading.ts';
import type { Stage } from '../parts.ts';
import { CARS, FLOOR, ROOF, today, type Frame } from './cars.ts';
import { HEADLAMP } from './engine-model.ts';
import { car } from './models.ts';

/** The most boxes in one of them, and seconds between looks at the light on one near by and one far off. */
const MOST = 620;
const OFTEN = 0.2;
const SELDOM = 1.5;
const NEAR = 70;
/** How far along each, from its middle, whoever is in it is under its roof, and where that begins on the engine. */
const INSIDE: Record<string, readonly [from: number, to: number]> = {
  engine: [1.25, 3.3],
  tender: [9, 9],
  coach: [-3.3, 3.3],
  wagon: [9, 9],
  freight: [-3.22, 3.22],
  caboose: [-2.9, 1.9],
};
/** What the light on one of its boxes goes by. */
const OUTDOORS = 0;
const INDOORS = 1;
const GLOWS = 2;
/** What its lamps give whatever is in there with them, and how much of the sky comes in at the windows. */
const LAMPLIT = [0.2, 0.15, 0.08] as const;
const SHADE = 0.6;
/** Light in the air has no edge to it: it fades to nothing where the cone is looked at along its side. */
function soft(m: MeshBasicMaterial) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSide, vTo;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvSide = normalMatrix * normal; vTo = mvPosition.xyz;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSide, vTo;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat edge = abs(dot(normalize(vSide), normalize(vTo))); diffuseColor.rgb *= edge * edge;',
      );
  };
}

export class Cars {
  readonly boxes: readonly Boxes[] = CARS.map(() => new Boxes(MOST, lit(new MeshLambertMaterial())));
  private readonly inside = CARS.map(() => new Uint8Array(MOST));
  private readonly beam: Mesh<ConeGeometry, MeshBasicMaterial>;
  private readonly light = new Float32Array(4);
  private readonly next = CARS.map(() => 0);
  private seed = -1;
  private readonly field: Stage['field'];
  constructor(field: Stage['field']) {
    this.field = field;
    for (const { mesh } of this.boxes) {
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
    }
    // Bright at the lamp and nothing at the far end.
    const cone = new ConeGeometry(4.4, 30, 24, 4, true);
    cone.translate(0, -15, 0);
    cone.rotateX(Math.PI / 2);
    const points = cone.getAttribute('position');
    const colours = new Float32Array(points.count * 3);
    for (let i = 0; i < points.count; i++) {
      const bright = Math.max(0, 1 + points.getZ(i) / 30) ** 2;
      colours[i * 3] = 0.3 * bright;
      colours[i * 3 + 1] = 0.265 * bright;
      colours[i * 3 + 2] = 0.17 * bright;
    }
    cone.setAttribute('color', new Float32BufferAttribute(colours, 3));
    this.beam = new Mesh(
      cone,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        fog: false,
        side: DoubleSide,
      }),
    );
    soft(this.beam.material);
    this.beam.matrixAutoUpdate = false;
    this.beam.renderOrder = 2;
    field.stage.add(...this.boxes.map(b => b.mesh), this.beam);
  }
  /** Draws them as they are today. */
  private build(seed: number) {
    this.seed = seed;
    const { livery, load } = today(seed);
    this.boxes.forEach((b, i) => {
      b.begin();
      car(b, i, livery, load, 1 + (seed % 98));
      b.end();
      this.next[i] = 0;
      const at = b.mesh.instanceMatrix.array;
      const l = b.mesh.geometry.getAttribute('light').array;
      const [z0, z1] = INSIDE[CARS[i].kind];
      for (let k = 0; k < b.count; k++) {
        const x = at[k * 16 + 12];
        const y = at[k * 16 + 13];
        const z = at[k * 16 + 14];
        const indoors = Math.abs(x) < 1.12 && y > FLOOR - 0.1 && y < ROOF - 0.02 && z > z0 && z < z1;
        if (l[k * 4] > 0.3) this.inside[i][k] = GLOWS;
        else this.inside[i][k] = indoors ? INDOORS : OUTDOORS;
      }
    });
  }
  /** Puts one where it goes on the field: x to its right, y up, and z behind it. */
  static stand(m: Matrix4, f: Frame, x = 0, y = 0, z = 0) {
    m.set(
      -f.fz,
      0,
      -f.fx,
      f.x - f.fz * x - f.fx * z,
      0,
      1,
      -f.up,
      f.y + y - f.up * z,
      f.fx,
      0,
      -f.fz,
      f.z + f.fx * x - f.fz * z,
      0,
      0,
      0,
      1,
    );
  }
  /** `dark` is how dark the day is and `lamp` how strongly its headlamp shows, both from 0 to 1. */
  draw(seed: number, frames: readonly Frame[], time: number, dark: number, lamp: number) {
    if (seed !== this.seed) this.build(seed);
    const { field, light } = this;
    const eye = field.cam.position;
    for (let i = 0; i < CARS.length; i++) {
      const f = frames[i];
      const b = this.boxes[i];
      const { mesh } = b;
      mesh.visible = field.inView(f.x, f.y + 1.8, f.z, CARS[i].half + 2);
      if (!mesh.visible) continue;
      Cars.stand(mesh.matrix, f);
      mesh.matrixWorldNeedsUpdate = true;
      if (time < this.next[i]) continue;
      this.next[i] = time + (Math.hypot(f.x - eye.x, f.z - eye.z) < NEAR ? OFTEN : SELDOM);
      field.light(f.x, f.y + 1.6, f.z, light);
      const a = mesh.geometry.getAttribute('light');
      const l = a.array as Float32Array;
      const on = this.inside[i];
      const glow = 0.3 + 0.7 * Math.max(dark, 1 - light[3]);
      for (let k = 0; k < b.count; k++) {
        const o = k * 4;
        const w = on[k];
        if (w === GLOWS) continue;
        for (let j = 0; j < 3; j++) l[o + j] = light[j] + (w ? LAMPLIT[j] * glow : 0);
        l[o + 3] = light[3] * (w ? SHADE : 1);
      }
      a.needsUpdate = true;
    }
    const f = frames[0];
    this.beam.visible = lamp > 0.02;
    if (!this.beam.visible) return;
    this.beam.material.opacity = lamp;
    Cars.stand(this.beam.matrix, f, HEADLAMP.x, HEADLAMP.y, HEADLAMP.z);
    this.beam.matrixWorldNeedsUpdate = true;
  }
}

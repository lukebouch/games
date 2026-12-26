// Many boxes in one draw call, placed with a Rig. Fill it again every frame. Imports three.js, so only load it with the
// rest of a 3D scene.
import { BoxGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type Material } from 'three';
import { rgb } from './color.ts';
import { Rig, type Frame } from './rig.ts';

/** Four numbers for every box, which a material may read as the attribute `light`. Three's own materials ignore it. */
export type Light = readonly [number, number, number, number] | Float32Array;

/** Sends the graphics card only the first `count` numbers. */
function upload(attribute: InstancedBufferAttribute, count: number) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count);
  attribute.needsUpdate = true;
}

export class Boxes {
  readonly mesh: InstancedMesh;
  readonly rig: Rig;
  /** Given to every box added while it is set. */
  light: Light = [0, 0, 0, 1];
  /** A colour for every box added while it is set, in place of their own. */
  shade: string | null = null;
  /** Nothing draws an outline, so this changes nothing. */
  edge = 0;
  private n = 0;
  private drawnBefore = -1;
  private readonly max: number;
  private readonly geometry = new BoxGeometry(1, 1, 1);
  private readonly lights: InstancedBufferAttribute;
  private readonly matrixArray: Float32Array;
  private readonly colorArray: Float32Array;
  private readonly lightArray: Float32Array;
  private lastColor = '';
  private lastRgb: readonly [number, number, number] = [0, 0, 0];

  constructor(max: number, material: Material) {
    this.max = max;
    this.mesh = new InstancedMesh(this.geometry, material, max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.lights = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.geometry.setAttribute('light', this.lights);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor, this.lights]) a.setUsage(DynamicDrawUsage);
    this.matrixArray = this.mesh.instanceMatrix.array as Float32Array;
    this.colorArray = this.mesh.instanceColor.array as Float32Array;
    this.lightArray = this.lights.array as Float32Array;
    this.rig = new Rig((m, w, h, d, c) => this.add(m, w, h, d, c));
  }
  /** How many have been added since `begin`. */
  get count() {
    return this.n;
  }
  add(m: Frame, w: number, h: number, d: number, c: string) {
    const n = this.n;
    if (n >= this.max) return;
    this.n = n + 1;

    const matrix = this.matrixArray;
    const o = n * 16;
    matrix[o] = m[0] * w;
    matrix[o + 1] = m[1] * w;
    matrix[o + 2] = m[2] * w;
    matrix[o + 4] = m[3] * h;
    matrix[o + 5] = m[4] * h;
    matrix[o + 6] = m[5] * h;
    matrix[o + 8] = m[6] * d;
    matrix[o + 9] = m[7] * d;
    matrix[o + 10] = m[8] * d;
    matrix[o + 12] = m[9];
    matrix[o + 13] = m[10];
    matrix[o + 14] = m[11];
    matrix[o + 15] = 1;

    const color = this.shade ?? c;
    if (color !== this.lastColor) {
      this.lastColor = color;
      this.lastRgb = rgb(color);
    }
    const colors = this.colorArray;
    const from = this.lastRgb;
    colors[n * 3] = from[0];
    colors[n * 3 + 1] = from[1];
    colors[n * 3 + 2] = from[2];

    const lights = this.lightArray;
    const light = this.light;
    lights[n * 4] = light[0];
    lights[n * 4 + 1] = light[1];
    lights[n * 4 + 2] = light[2];
    lights[n * 4 + 3] = light[3];
  }
  begin() {
    this.n = 0;
  }
  end() {
    this.mesh.count = this.n;
    if (this.n === 0 && this.drawnBefore === 0) return;
    this.drawnBefore = this.n;
    if (this.n === 0) return;
    upload(this.mesh.instanceMatrix, this.n * 16);
    upload(this.mesh.instanceColor!, this.n * 3);
    upload(this.lights, this.n * 4);
  }
  dispose() {
    this.geometry.dispose();
    (this.mesh.material as Material).dispose();
    this.mesh.dispose();
  }
}

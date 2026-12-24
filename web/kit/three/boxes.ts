// Many boxes in one draw call, placed with a Rig. Fill it again every frame. Imports three.js, so only load it with the rest of a 3D scene.
import { BoxGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type Material } from 'three';
import { rgb } from './color.ts';
import { Rig, type Frame } from './rig.ts';

/** Four numbers for every box, which a material may read as the attribute `light`. Three's own materials ignore it. */
export type Light = readonly [number, number, number, number] | Float32Array;

export class Boxes {
  readonly mesh: InstancedMesh;
  readonly rig: Rig;
  /** Given to every box added while it is set. */
  light: Light = [0, 0, 0, 1];
  /** A colour for every box added while it is set, in place of their own. */
  shade: string | null = null;
  private n = 0;
  private prevN = -1;
  private max: number;
  private lights: InstancedBufferAttribute;
  private geo = new BoxGeometry(1, 1, 1);
  private matArr: Float32Array;
  private colArr: Float32Array;
  private lightArr: Float32Array;
  private lastC = '';
  private lastRgb: readonly [number, number, number] = [0, 0, 0];
  constructor(max: number, mat: Material) {
    this.max = max;
    this.mesh = new InstancedMesh(this.geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.lights = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.geo.setAttribute('light', this.lights);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor, this.lights]) a.setUsage(DynamicDrawUsage);
    this.matArr = this.mesh.instanceMatrix.array as Float32Array;
    this.colArr = this.mesh.instanceColor.array as Float32Array;
    this.lightArr = this.lights.array as Float32Array;
    this.rig = new Rig((m, w, h, d, c) => this.add(m, w, h, d, c));
  }
  /** How many have been added since `begin`. */
  get count() { return this.n; }
  add(m: Frame, w: number, h: number, d: number, c: string) {
    const n = this.n;
    if (n >= this.max) return;
    const a = this.matArr, o = n * 16;
    a[o] = m[0] * w; a[o + 1] = m[1] * w; a[o + 2] = m[2] * w;
    a[o + 4] = m[3] * h; a[o + 5] = m[4] * h; a[o + 6] = m[5] * h;
    a[o + 8] = m[6] * d; a[o + 9] = m[7] * d; a[o + 10] = m[8] * d;
    a[o + 12] = m[9]; a[o + 13] = m[10]; a[o + 14] = m[11]; a[o + 15] = 1;
    const col = this.shade ?? c;
    let q = this.lastRgb;
    if (col !== this.lastC) { this.lastC = col; q = this.lastRgb = rgb(col); }
    const k = this.colArr, o3 = n * 3;
    k[o3] = q[0]; k[o3 + 1] = q[1]; k[o3 + 2] = q[2];
    const l = this.lightArr, src = this.light, o4 = n * 4;
    l[o4] = src[0]; l[o4 + 1] = src[1]; l[o4 + 2] = src[2]; l[o4 + 3] = src[3];
    this.n = n + 1;
  }
  begin() { this.n = 0; }
  end() {
    this.mesh.count = this.n;
    if (this.n === 0 && this.prevN === 0) return;
    this.prevN = this.n;
    if (this.n === 0) return;
    const m = this.mesh.instanceMatrix, c = this.mesh.instanceColor!, l = this.lights;
    m.clearUpdateRanges(); m.addUpdateRange(0, this.n * 16); m.needsUpdate = true;
    c.clearUpdateRanges(); c.addUpdateRange(0, this.n * 3); c.needsUpdate = true;
    l.clearUpdateRanges(); l.addUpdateRange(0, this.n * 4); l.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as Material).dispose(); this.mesh.dispose(); }
}

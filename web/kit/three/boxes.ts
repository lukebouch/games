// Many boxes in one draw call, placed with a Rig. Fill it again every frame. Imports three.js, so only load it with the
// rest of a 3D scene.
import {
  BoxGeometry,
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
} from 'three';
import { rgb } from './color.ts';
import { Rig, type Frame } from './rig.ts';
import { BOX, LAYERS, shapeGeometry, SOFT } from './shapes.ts';
import { shapes } from './shapes-on.ts';

/** Four numbers for every box, which a material may read as the attribute `light`. Three's own materials ignore it. */
export type Light = readonly [number, number, number, number] | Float32Array;

/**
 * How many steps each quarter turn is drawn in for what is big in the picture, for what is small and for what is hardly
 * there, and how many times its own size off each of the first two still is.
 */
const STEPS = [5, 3, 1] as const;
const OFF = { High: [20, 90], Medium: [9, 45], Low: [0, 22] } as const;
/**
 * The smooth ones that are small in the picture, drawn with fewer corners. It hangs from the mesh of the rest, so that
 * it goes where that goes.
 */
class Few {
  readonly mesh: InstancedMesh;
  n = 0;
  readonly geo: BufferGeometry;
  readonly mat: Float32Array;
  readonly col: Float32Array;
  readonly light: Float32Array;
  readonly form: Float32Array;
  readonly all: readonly (readonly [InstancedBufferAttribute, number])[];
  constructor(max: number, material: Material, steps: number) {
    this.geo = shapeGeometry(steps);
    this.mesh = new InstancedMesh(this.geo, material, max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    const own = (n: number) => new InstancedBufferAttribute(new Float32Array(max * n), n);
    const col = (this.mesh.instanceColor = own(3));
    const light = own(4);
    const form = own(4);
    this.geo.setAttribute('light', light);
    this.geo.setAttribute('form', form);
    this.all = [
      [this.mesh.instanceMatrix, 16],
      [col, 3],
      [light, 4],
      [form, 4],
    ];
    for (const [a] of this.all) a.setUsage(DynamicDrawUsage);
    this.mat = this.mesh.instanceMatrix.array as Float32Array;
    this.col = col.array as Float32Array;
    this.light = light.array as Float32Array;
    this.form = form.array as Float32Array;
  }
}
const send = (a: InstancedBufferAttribute, n: number) => {
  a.clearUpdateRanges();
  a.addUpdateRange(0, n);
  a.needsUpdate = true;
};

export class Boxes {
  readonly mesh: InstancedMesh;
  readonly rig: Rig;
  /** Given to every box added while it is set. */
  light: Light = [0, 0, 0, 1];
  /** A colour for every box added while it is set, in place of their own. */
  shade: string | null = null;
  /**
   * How thick a line goes round every box added while it is set, where they are smooth and something draws one
   * (`outline`).
   */
  edge = 0;
  /** Whether they are smooth shapes (shapes.ts). */
  readonly smooth: boolean;
  /** Whether all of them are drawn as finely as they can be, for what is right before the eye. */
  fine = false;
  private few?: readonly Few[];
  private forms?: InstancedBufferAttribute;
  private lines: InstancedMesh[] = [];
  private n = 0;
  private prevN = -1;
  private max: number;
  private lights: InstancedBufferAttribute;
  private geo: BufferGeometry;
  private matArr: Float32Array;
  private colArr: Float32Array;
  private lightArr: Float32Array;
  private lastC = '';
  private lastRgb: readonly [number, number, number] = [0, 0, 0];
  constructor(max: number, mat: Material) {
    this.max = max;
    // Only what is lit knows how to pull them into shape.
    this.smooth = shapes.on && !!mat.userData.shapes;
    this.geo = this.smooth ? shapeGeometry(STEPS[0]) : new BoxGeometry(1, 1, 1);
    if (this.smooth) mat.defines = { ...mat.defines, SHAPED: 1 };
    this.mesh = new InstancedMesh(this.geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.lights = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.geo.setAttribute('light', this.lights);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor, this.lights]) a.setUsage(DynamicDrawUsage);
    this.matArr = this.mesh.instanceMatrix.array as Float32Array;
    this.colArr = this.mesh.instanceColor.array as Float32Array;
    this.lightArr = this.lights.array as Float32Array;
    this.rig = new Rig((m, w, h, d, c, kind, round, taper) => this.add(m, w, h, d, c, kind, round, taper));
    this.rig.smooth = this.smooth;
    if (this.smooth) {
      this.forms = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
      this.forms.setUsage(DynamicDrawUsage);
      this.geo.setAttribute('form', this.forms);
      this.few = STEPS.slice(1).map(n => new Few(max, mat, n));
      for (const { mesh } of this.few) {
        this.mesh.add(mesh);
        for (const k of ['receiveShadow', 'castShadow'] as const)
          Object.defineProperty(mesh, k, { get: () => this.mesh[k], set() {} });
      }
    }
  }
  /** How many have been added since `begin`. */
  get count() {
    let n = this.n;
    if (this.few) {
      for (const f of this.few) n += f.n;
    }
    return n;
  }
  /**
   * Draws all of them again with another material, such as the line round them: it has the attributes `octant`, `form`,
   * `light` and three's own.
   */
  outline(mat: Material) {
    if (!this.few) return;
    for (const from of [this.mesh, ...this.few.map(f => f.mesh)]) {
      const m = new InstancedMesh(from.geometry, mat, 1);
      m.instanceMatrix = from.instanceMatrix;
      m.instanceColor = from.instanceColor;
      m.frustumCulled = false;
      m.count = 0;
      m.userData.of = from;
      this.mesh.add(m);
      this.lines.push(m);
    }
  }
  add(m: Frame, w: number, h: number, d: number, c: string, kind = BOX, round = SOFT, taper = 1) {
    let n = this.n;
    let a = this.matArr;
    let k = this.colArr;
    let l = this.lightArr;
    if (this.few) {
      const { eye } = shapes;
      const off = OFF[shapes.level];
      const x = m[9] - eye.x;
      const y = m[10] - eye.y;
      const z = m[11] - eye.z;
      const s = Math.max(w, h, d) * (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]) ** 0.5;
      let f = this.forms!.array as Float32Array;
      const far = x * x + y * y + z * z;
      const few =
        this.fine || far < (s * off[0]) ** 2 + (off[0] ? 1 : 0) ? null : this.few[far < (s * off[1]) ** 2 + 1 ? 0 : 1];
      if (few) {
        n = few.n;
        a = few.mat;
        k = few.col;
        l = few.light;
        f = few.form;
      }
      if (n >= this.max) return;
      f[n * 4] = kind + ((this.rig.nth++ % LAYERS) / LAYERS) * 0.499;
      f[n * 4 + 1] = round;
      f[n * 4 + 2] = taper;
      f[n * 4 + 3] = this.rig.edge || this.edge;
      if (few) few.n++;
      else this.n++;
    } else {
      if (n >= this.max) return;
      this.n = n + 1;
    }
    const o = n * 16;
    a[o] = m[0] * w;
    a[o + 1] = m[1] * w;
    a[o + 2] = m[2] * w;
    a[o + 4] = m[3] * h;
    a[o + 5] = m[4] * h;
    a[o + 6] = m[5] * h;
    a[o + 8] = m[6] * d;
    a[o + 9] = m[7] * d;
    a[o + 10] = m[8] * d;
    a[o + 12] = m[9];
    a[o + 13] = m[10];
    a[o + 14] = m[11];
    a[o + 15] = 1;
    const col = this.shade ?? c;
    let q = this.lastRgb;
    if (col !== this.lastC) {
      this.lastC = col;
      q = this.lastRgb = rgb(col);
    }
    const o3 = n * 3;
    k[o3] = q[0];
    k[o3 + 1] = q[1];
    k[o3 + 2] = q[2];
    const src = this.light;
    const o4 = n * 4;
    l[o4] = src[0];
    l[o4 + 1] = src[1];
    l[o4 + 2] = src[2];
    l[o4 + 3] = src[3];
  }
  begin() {
    this.n = 0;
    if (this.few) {
      for (const f of this.few) f.n = 0;
    }
  }
  end() {
    this.mesh.count = this.n;
    const { few } = this;
    if (few) {
      for (const f of few) {
        f.mesh.count = f.n;
        if (f.n) {
          for (const [a, size] of f.all) send(a, f.n * size);
        }
      }
      for (const m of this.lines) m.count = (m.userData.of as InstancedMesh).count;
    }
    if (this.n === 0 && this.prevN === 0) return;
    this.prevN = this.n;
    if (this.n === 0) return;
    send(this.mesh.instanceMatrix, this.n * 16);
    send(this.mesh.instanceColor!, this.n * 3);
    send(this.lights, this.n * 4);
    if (this.forms) send(this.forms, this.n * 4);
  }
  dispose() {
    if (this.few) {
      for (const f of this.few) {
        f.geo.dispose();
        f.mesh.dispose();
      }
      for (const m of this.lines) {
        (m.material as Material).dispose();
        m.dispose();
      }
    }
    this.geo.dispose();
    (this.mesh.material as Material).dispose();
    this.mesh.dispose();
  }
}

// The smallest things in the sea: bubbles going up, and what drifts in the water and glows where it is dark.
import {
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshLambertMaterial,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { lit } from '../../../engine/shading.ts';
import { send } from './life-fish.ts';

export class Motes {
  readonly mesh: InstancedMesh;
  private n = 0;
  private light: InstancedBufferAttribute;
  constructor(scene: Object3D, max: number, opacity: number, geo: BufferGeometry = new IcosahedronGeometry(0.5, 1)) {
    const m = lit(new MeshLambertMaterial({ transparent: true, opacity, depthWrite: false }));
    this.mesh = new InstancedMesh(geo, m, max);
    this.light = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    geo.setAttribute('light', this.light);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.frustumCulled = false;
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor, this.light]) a.setUsage(DynamicDrawUsage);
    scene.add(this.mesh);
  }
  begin() {
    this.n = 0;
  }
  /** `lamp` is how much it shines of itself, and `day` how much of the daylight falls on it. */
  add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number,
    lamp: number,
    day: number,
  ) {
    const i = this.n;
    const a = this.mesh.instanceMatrix.array as Float32Array;
    const o = i * 16;
    if (o + 16 > a.length) return;
    this.n++;
    a.fill(0, o, o + 16);
    a[o] = w;
    a[o + 5] = h;
    a[o + 10] = w;
    a[o + 12] = x;
    a[o + 13] = y;
    a[o + 14] = z;
    a[o + 15] = 1;
    const c = this.mesh.instanceColor!.array as Float32Array;
    const l = this.light.array as Float32Array;
    c[i * 3] = r;
    c[i * 3 + 1] = g;
    c[i * 3 + 2] = b;
    l[i * 4] = l[i * 4 + 1] = l[i * 4 + 2] = lamp;
    l[i * 4 + 3] = day;
  }
  end() {
    const { mesh, n } = this;
    mesh.count = n;
    mesh.visible = n > 0;
    if (!n) return;
    send(mesh.instanceMatrix, n);
    send(mesh.instanceColor!, n);
    send(this.light, n);
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshLambertMaterial).dispose();
    this.mesh.dispose();
  }
}

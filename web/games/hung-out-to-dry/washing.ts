// Everything that hangs, falls or is fired: laundry, the ropes it is on, and clothespins. Filled again every frame.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, type Material, type Scene } from 'three';
import * as C from './look.ts';
import * as L from './land.ts';
import { painted, weather } from './paint.ts';
import { cloth, pin } from './craft.ts';

/** The most of any one kind at once, and of pins. */
const CLOTHS = 620, PINS = 40;
export type Cloth = { kind: number; x: number; y: number; z: number; yaw: number; size: number; seed: number; blow: number; roll?: number };
export class Washing {
  private cloths: InstancedMesh[] = []; private clothN: number[] = Array(L.KINDS).fill(0); private seeds: InstancedBufferAttribute[] = [];
  private ropes: { geo: BufferGeometry; pos: Float32Array; nor: Float32Array; mesh: Mesh; n: number };
  private pins: InstancedMesh; private pinN = 0;
  private trash: { dispose(): void }[] = [];
  private d = new Object3D(); private tint = new Color();
  /** `mat` is what planes are painted with. */
  constructor(scene: Scene, mat: Material, time: { value: number }) {
    const cloth1 = painted({
      craft: true, vertexColors: true, side: DoubleSide, uniforms: { time, gusts: weather.gusts },
      head: 'attribute vec2 seed; uniform float time; uniform vec4 gusts[4];\n#define WAVE (u * 2.6 + position.x * 2. + seed.x - time * 7.)',
      normal: 'float u = -position.y; objectNormal = normalize(vec3(-cos(WAVE) * .2 * min(u, 1.2), cos(WAVE) * .24 * min(u, 1.2), 1.));',
      vertex: 'transformed.z += sin(WAVE) * .085 * u; transformed.x += u * u * seed.y * .16; if (seed.y > .1) for (int i = 0; i < 4; i++) { vec3 b = instanceMatrix[3].xyz - gusts[i].xyz; float g = exp(-dot(b, b) / 260.) * gusts[i].w; transformed.z += u * u * g * (.35 + .25 * sin(time * 21. + seed.x)) * sign(dot(b, instanceMatrix[2].xyz)); }',
    });
    for (let k = 0; k < L.KINDS; k++) {
      const g = cloth(k), seed = new InstancedBufferAttribute(new Float32Array(CLOTHS * 2), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute, m = new InstancedMesh(g, cloth1, CLOTHS);
      g.setAttribute('seed', seed); this.seeds.push(seed);
      m.instanceMatrix.setUsage(DynamicDrawUsage); m.setColorAt(0, new Color()); m.instanceColor!.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0;
      this.cloths.push(m); scene.add(m);
    }
    // Room for every line there can be: three sides to each length.
    const MAX = 9000, pos = new Float32Array(MAX * 3), nor = new Float32Array(MAX * 3), geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage)); geo.setAttribute('normal', new BufferAttribute(nor, 3).setUsage(DynamicDrawUsage));
    this.ropes = { geo, pos, nor, n: 0, mesh: new Mesh(geo, painted({ craft: true, color: C.ROPE, side: DoubleSide })) }; this.ropes.mesh.frustumCulled = false; scene.add(this.ropes.mesh);
    this.pins = new InstancedMesh(pin(), mat, PINS); this.pins.count = 0; this.pins.frustumCulled = false; this.pins.instanceMatrix.setUsage(DynamicDrawUsage); scene.add(this.pins);
    this.trash.push(cloth1, geo, this.ropes.mesh.material as Material, this.pins.geometry, ...this.cloths.map(m => m.geometry), ...this.cloths, this.pins);
  }
  begin() { this.clothN.fill(0); this.ropes.n = 0; this.pinN = 0; }
  laundry(c: Cloth) {
    const k = c.kind % L.KINDS, n = this.clothN[k];
    if (n >= CLOTHS) return;
    this.clothN[k]++;
    const { d } = this;
    d.position.set(c.x, c.y, c.z); d.rotation.set(0, c.yaw, c.roll ?? 0); d.scale.setScalar(c.size); d.updateMatrix();
    this.cloths[k].setMatrixAt(n, d.matrix); this.cloths[k].setColorAt(n, this.tint.set(C.CLOTH[c.seed % C.CLOTH.length])); this.seeds[k].setXY(n, c.seed * 1.7, c.blow);
  }
  /** A length of rope. */
  rope(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r = 0.05) {
    const { pos, nor } = this.ropes, l = Math.hypot(bx - ax, by - ay, bz - az);
    if (l < 1e-4 || this.ropes.n + 18 > pos.length / 3) return;
    const ux = (bx - ax) / l, uy = (by - ay) / l, uz = (bz - az) / l, f = Math.hypot(ux, uz) || 1, sx = -uz / f, sz = ux / f, tx = uy * sz, ty = uz * sx - ux * sz, tz = -uy * sx;
    let i = this.ropes.n * 3;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.0944, b = a + 2.0944, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const A = [sx * ca + tx * sa, ty * sa, sz * ca + tz * sa], B = [sx * cb + tx * sb, ty * sb, sz * cb + tz * sb];
      for (const [n, x, y, z] of [[A, ax, ay, az], [A, bx, by, bz], [B, bx, by, bz], [A, ax, ay, az], [B, bx, by, bz], [B, ax, ay, az]] as const) { pos[i] = x + n[0] * r; nor[i++] = n[0]; pos[i] = y + n[1] * r; nor[i++] = n[1]; pos[i] = z + n[2] * r; nor[i++] = n[2]; }
    }
    this.ropes.n += 18;
  }
  clothespin(x: number, y: number, z: number, yaw: number, pitch: number, spin: number) { if (this.pinN >= PINS) return; const { d } = this; d.position.set(x, y, z); d.rotation.set(pitch, yaw, spin); d.scale.setScalar(1.5); d.updateMatrix(); this.pins.setMatrixAt(this.pinN++, d.matrix); }
  /** Once everything is in, before it is drawn. */
  end() {
    this.cloths.forEach((m, k) => { m.count = this.clothN[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; this.seeds[k].needsUpdate = true; });
    this.pins.count = this.pinN; this.pins.instanceMatrix.needsUpdate = true;
    const { geo, n } = this.ropes;
    geo.setDrawRange(0, n);
    for (const k of ['position', 'normal'] as const) { const a = geo.attributes[k] as BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, n * 3); a.needsUpdate = true; }
  }
  /** Everything with a count, for drawing one of each beforehand. */
  get counted() { return [...this.cloths, this.pins]; }
  dispose() { for (const t of this.trash) t.dispose(); }
}

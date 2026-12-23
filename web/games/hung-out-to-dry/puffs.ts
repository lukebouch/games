// What flies off things: scraps of cloth and wood for now. It keeps its own time, so whoever makes some can forget about them.
import { Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Object3D, PlaneGeometry, type Material, type Scene, type Vector3 } from 'three';
import { painted } from './paint.ts';
import { still } from '../../kit/canvas/motion.ts';

type Scrap = { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; spin: number; t: number; life: number; c: string };
const MOST = 260;
export class Puffs {
  private scraps: Scrap[] = []; private mesh: InstancedMesh; private d = new Object3D(); private tint = new Color();
  constructor(scene: Scene) {
    const m = this.mesh = new InstancedMesh(new PlaneGeometry(1.5, 0.8, 2, 1), painted({ color: '#ffffff', side: DoubleSide, craft: true }), MOST);
    m.setColorAt(0, new Color()); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceColor!.setUsage(DynamicDrawUsage); scene.add(m);
  }
  /** `n` scraps of a color thrown out from a place, `r` across. */
  burst(p: readonly [number, number, number], n: number, c: string, speed: number, r: number) {
    const { scraps } = this;
    for (let i = 0; i < (still() ? Math.min(n, 4) : n) && scraps.length < 250; i++) scraps.push({ x: p[0], y: p[1], z: p[2], vx: (Math.random() - 0.5) * speed * 2, vy: (Math.random() - 0.2) * speed, vz: (Math.random() - 0.5) * speed * 2, r: r * (0.5 + Math.random()), spin: 4 + Math.random() * 9, t: 0, life: 0.5 + Math.random() * 0.7, c });
  }
  update(dt: number, cam: Vector3) {
    const { d, mesh } = this;
    let n = 0;
    this.scraps = this.scraps.filter(p => (p.t += dt) < p.life);
    for (const p of this.scraps) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 1.6 * dt; p.vz *= 1 - 1.6 * dt; p.vy -= 6 * dt;
      // None across the view.
      if (Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) <= 12 || n >= MOST) continue;
      const turn = p.spin * p.t;
      d.position.set(p.x, p.y, p.z); d.rotation.set(turn, turn * 1.7, turn * 0.6); d.scale.setScalar(p.r * Math.min(1, (p.life - p.t) * 4)); d.updateMatrix(); mesh.setMatrixAt(n, d.matrix); mesh.setColorAt(n++, this.tint.set(p.c));
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
  }
  get counted() { return [this.mesh]; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as Material).dispose(); this.mesh.dispose(); }
}

// What flies off things: smoke that curls away, soap bubbles that pop, and small bits of whatever was hit. It keeps its
// own time, so whoever makes some can forget about them.
import { Object3D, type Material, type Scene, type Vector3 } from 'three';
import { Scraps } from './scraps.ts';
import { Smoke } from './smoke.ts';
import { Soap } from './soap.ts';
import type { Start } from './specks.ts';
import { still } from '../../../kit/canvas/motion.ts';

/** Say where from, then how it goes, then what it is: `puffs.from(x, y, z).going(0, 2, 0).puff(1.1, 0.5, CREAM)`. */
export class Puffs {
  private smoke: Smoke;
  private scraps: Scraps;
  private soap: Soap;
  private start: Start = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  constructor(scene: Scene, time: { value: number }) {
    // One does for both. It also keeps the order that scraps last turned in, which smoke then turns in too.
    const put = new Object3D();
    this.smoke = new Smoke(scene, put);
    this.scraps = new Scraps(scene, put);
    this.soap = new Soap(scene, time);
  }
  /** Fewer for whoever has asked for less motion. */
  some(n: number) {
    return still() ? Math.ceil(n / 4) : n;
  }
  from(x: number, y: number, z: number) {
    const { start } = this;
    start.x = x;
    start.y = y;
    start.z = z;
    return this;
  }
  going(vx: number, vy: number, vz: number) {
    const { start } = this;
    start.vx = vx;
    start.vy = vy;
    start.vz = vz;
    return this;
  }
  /** One puff of smoke, `size` across at its biggest. */
  puff(size: number, life: number, color: string) {
    this.smoke.pool.add(this.start, size, life, color);
  }
  bubble(size: number, life: number, color = '#ffffff') {
    this.soap.pool.add(this.start, size, life, color);
  }
  /** One of the scraps, by number (scraps.ts). */
  bit(kind: number, size: number, life: number, color = '#ffffff') {
    this.scraps.pool.add(this.start, size, life, color, kind);
  }
  /**
   * A bubble that is only there for this frame, held round something. `pop` is how far gone it is, 0 to 1. Call after
   * `update`'s last frame and before the next.
   */
  held(size: number, seed: number, pop: number, wobble: number) {
    this.soap.hold(this.start, size, seed, pop, wobble);
  }
  update(dt: number, cam: Vector3) {
    this.smoke.update(dt, cam);
    this.scraps.update(dt, cam);
    this.soap.update(dt, cam);
  }
  /** Everything with a count, and everything hidden while there is none, for drawing one of each beforehand. */
  get counted() {
    return [this.smoke.mesh, this.scraps.mesh];
  }
  get hidden() {
    return [this.soap.mesh];
  }
  dispose() {
    for (const { mesh } of [this.smoke, this.scraps, this.soap]) {
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
    }
    this.smoke.mesh.dispose();
    this.scraps.mesh.dispose();
  }
}

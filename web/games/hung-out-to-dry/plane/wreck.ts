// What is left of a plane that has crashed: the pieces that bounce off, and the pilot, who floats down under a bed
// sheet.
import type { Material, Scene } from 'three';
import type { Puffs } from '../marks/puffs.ts';
import { Debris, type Crash, type Landed } from './debris.ts';
import { Floaters } from './floater.ts';

export class Wreck {
  private debris: Debris;
  private floaters: Floaters;
  constructor(scene: Scene, puffs: Puffs, time: { value: number }) {
    this.debris = new Debris(scene, puffs);
    this.floaters = new Floaters(scene, time);
  }
  set landed(told: Landed) {
    this.debris.landed = told;
  }
  crash(id: number, crash: Crash) {
    this.debris.crash(crash);
    this.floaters.crash(id, crash);
  }
  /** Where a pilot is who is floating down. */
  pilot(id: number) {
    return this.floaters.of(id);
  }
  /** They are back in a plane, or have left if it is `now`. */
  gone(id: number, now = false) {
    if (now) this.floaters.drop(id);
    else this.floaters.leave(id);
  }
  update(dt: number) {
    this.debris.update(dt);
    this.floaters.update(dt);
  }
  /** Everything with a count, for drawing one of each beforehand. */
  get counted() {
    return [this.debris.mesh, this.floaters.mesh];
  }
  dispose() {
    for (const mesh of this.counted) {
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
      mesh.dispose();
    }
  }
}

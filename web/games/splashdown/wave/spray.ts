// What the wave throws into the air: lumps of foam off the lip as it comes down and off the front as it runs, and
// sheets of it wherever it meets something it can't climb.
import { MeshLambertMaterial, type Vector3 } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { lit } from '../../../engine/shading.ts';
import type { Break } from './look.ts';

/**
 * How many lumps there may be at once, how many new ones a second at the very most, and how far from the eye any are
 * worth having, in metres.
 */
const MOST = 2200;
const NEW = 2000;
const FAR = 150;
const WHITES = ['#ffffff', '#eefaff', '#dff4fb', '#c9ecf6'];
/** Numbers kept for each: where it is, how it goes, its size, its age and how long it has. */
const OF = 9;

/** How much brighter than what falls on them they are at noon, with the light that comes through them. */
const GLOW = 0.75;

export class Lumps {
  private readonly white = lit(new MeshLambertMaterial({ emissive: '#8fb3c2', emissiveIntensity: GLOW }));
  private readonly boxes = new Boxes(MOST, this.white);
  private readonly at = new Float32Array(MOST * OF);
  private n = 0;
  private owed = 0;
  get mesh() {
    return this.boxes.mesh;
  }
  constructor() {
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.boxes.light = [0, 0, 0, 1];
  }
  /** `light` is how light it is, about 1.4 at noon. */
  by(light: number) {
    this.white.emissiveIntensity = GLOW * Math.min(1, light / 1.4);
  }
  /**
   * `level` is how high the water stands somewhere, or null where there is none. `much` is 1, or less for those who
   * asked for less.
   */
  move(
    dt: number,
    breaks: readonly Break[],
    eye: Vector3,
    sees: (x: number, y: number, z: number, r: number) => boolean,
    level: (x: number, z: number) => number | null,
    much: number,
  ) {
    const { at, boxes } = this;
    let all = 0;
    for (const b of breaks) all += this.worth(b, eye);
    if (all > 0 && much > 0) {
      this.owed = Math.min(90, this.owed + Math.min(NEW, all * 110) * much * dt);
      for (; this.owed >= 1; this.owed--) {
        let pick = Math.random() * all;
        const b = breaks.find(q => (pick -= this.worth(q, eye)) <= 0);
        if (b && this.n < MOST) this.add(b);
      }
    }
    boxes.begin();
    let n = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * OF;
      const age = (at[o + 7] += dt);
      const life = at[o + 8];
      if (age > life) continue;
      at[o + 4] -= 11 * dt;
      const drag = 1 - 0.5 * dt;
      at[o + 3] *= drag;
      at[o + 5] *= drag;
      const x = (at[o] += at[o + 3] * dt);
      const y = (at[o + 1] += at[o + 4] * dt);
      const z = (at[o + 2] += at[o + 5] * dt);
      const size = at[o + 6];
      // Back in the water, it is gone in it.
      if (at[o + 4] < 0) {
        const l = level(x, z);
        if (l !== null && y < l - size) continue;
      }
      if (sees(x, y, z, size)) {
        const s = size * Math.min(1, age * 9 + 0.3) * Math.min(1, (life - age) * 3.5);
        const a = at[o] * 0.7 + age * 2.1;
        boxes.rig
          .reset()
          .move(x, y, z)
          .ry(a)
          .rx(a * 0.6)
          .box(s, s, s, WHITES[i & 3]);
      }
      if (n !== i) at.copyWithin(n * OF, o, o + OF);
      n++;
    }
    this.n = n;
    boxes.end();
  }
  /** Nearer and harder ones get more. */
  private worth(b: Break, eye: Vector3) {
    const d = Math.hypot(b.x - eye.x, b.z - eye.z);
    return d > FAR ? 0 : b.hard * (1 - d / FAR) ** 2 * 3;
  }
  private add(b: Break) {
    const { at } = this;
    const o = this.n++ * OF;
    const r = Math.random;
    const speed = Math.hypot(b.vx, b.vz) || 1;
    const dx = b.vx / speed;
    const dz = b.vz / speed;
    const along = (r() - 0.5) * 4.6;
    const high = b.top - b.foot;
    // Off the lip most of it goes forward and up, and some hangs behind. Off a wall it goes straight up.
    const lip = !b.wall && r() < 0.7;
    const on = b.wall ? 1.6 : lip ? high * (0.55 + 0.4 * r()) : r() * 1.4;
    at[o] = b.x + dx * on - dz * along;
    at[o + 2] = b.z + dz * on + dx * along;
    at[o + 1] = b.wall ? b.foot + r() * 0.5 : lip ? b.top + high * 0.12 : b.foot + 0.2 + high * 0.2 * r();
    const go = b.wall ? -speed * 0.35 * r() : speed * (0.55 + 0.7 * r());
    const out = (r() - 0.5) * 2.6;
    at[o + 3] = dx * go - dz * out;
    at[o + 5] = dz * go + dx * out;
    at[o + 4] = b.wall ? speed * (0.7 + 1.1 * r()) : lip ? 1 + 4.2 * r() * r() * (0.6 + b.hard) : 1.5 + 2.5 * r();
    // Many small ones to each big one.
    at[o + 6] = 0.07 + 0.3 * r() ** 4 * (0.6 + 0.3 * Math.min(2, high / 2));
    at[o + 7] = 0;
    at[o + 8] = 0.7 + 1.1 * r();
  }
  dispose() {
    this.mesh.removeFromParent();
    this.boxes.dispose();
  }
}

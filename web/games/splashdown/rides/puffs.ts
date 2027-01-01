// Puffs of smoke, steam and dust.
import { lerp } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { Spot } from '../parts.ts';
import { CREAM } from './models.ts';
import { DAY } from './scene.ts';

const MOST = 300;
/**
 * How many numbers each has, and where each number is: where the puff is, how fast it goes, how old it is, how old it
 * gets, and the rest as in Puff.
 */
const SIZE = 11;
const VX = 3;
const VY = 4;
const VZ = 5;
const AGE = 6;
const LIFE = 7;
const ACROSS = 8;
const GROW = 9;
const LIFT = 10;
/** How soon the air has them. */
const DRAG = 1.7;

export type Puff = {
  at: readonly [x: number, y: number, z: number];
  /** Metres a second. */ go: readonly [x: number, y: number, z: number];
  /** Seconds it lasts. */ life: number;
  /** How big it is across to begin with, and how many times that at its end. */ size: number;
  grow: number;
  /** How hard it rises. */ lift: number;
  c?: string;
};
/** Up to `n` either way. */
export const spread = (n: number) => (Math.random() - 0.5) * 2 * n;

export class Puffs {
  private readonly all = new Float32Array(MOST * SIZE);
  private readonly colours = new Array<string>(MOST).fill(CREAM);
  private next = 0;
  add({ at, go, life, size, grow, lift, c = CREAM }: Puff) {
    this.all.set([...at, ...go, 0, life, size, grow, lift], this.next * SIZE);
    this.colours[this.next] = c;
    this.next = (this.next + 1) % MOST;
  }
  step(dt: number) {
    const { all } = this;
    for (let o = 0; o < MOST * SIZE; o += SIZE) {
      if (!all[o + LIFE]) continue;
      all[o + AGE] += dt;
      if (all[o + AGE] > all[o + LIFE]) {
        all[o + LIFE] = 0;
        continue;
      }
      const slow = Math.exp(-dt * DRAG);
      all[o + VX] *= slow;
      all[o + VY] = all[o + VY] * slow + all[o + LIFT] * dt;
      all[o + VZ] *= slow;
      for (let axis = 0; axis < 3; axis++) all[o + axis] += all[o + VX + axis] * dt;
    }
  }
  draw(boxes: Boxes, eye: Spot) {
    const { all } = this;
    boxes.light = DAY;
    for (let i = 0; i < MOST; i++) {
      const o = i * SIZE;
      const life = all[o + LIFE];
      if (!life) continue;
      const u = all[o + AGE] / life;
      const width = all[o + ACROSS] * lerp(1, all[o + GROW], Math.sqrt(u)) * Math.min(1, (1 - u) * 3);
      // Steam stays visible around a geyser without covering the view from inside it.
      const d2 = (all[o] - eye.x) ** 2 + (all[o + 1] - eye.y) ** 2 + (all[o + 2] - eye.z) ** 2;
      if (d2 < 1) continue;
      const s = Math.min(width, 0.025 * (d2 - 1));
      boxes.rig
        .reset()
        .move(all[o], all[o + 1], all[o + 2])
        .ry(i * 1.3 + u * 0.6)
        .rz(i * 0.7)
        .box(s, s * 0.86, s, this.colours[i]);
    }
  }
}

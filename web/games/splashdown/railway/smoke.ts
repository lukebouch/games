// Smoke and steam: puffs that are thrown out with the train's own speed, lose it to the air, and go off with the wind.
import { lerp } from '../../../kit/math.ts';
import type { Boxes, Light } from '../../../kit/three/boxes.ts';
import { DOWNWIND } from '../skies/today.ts';

const MOST = 220;
/**
 * How many numbers each has, and where each number is: where the puff is, how fast it goes, how old it is and gets, how
 * big it is at first and at last, how fast it rises, and how high it may.
 */
const SIZE = 12;
const VX = 3;
const VY = 4;
const VZ = 5;
const AGE = 6;
const LIFE = 7;
const FROM = 8;
const TO = 9;
const LIFT = 10;
const ROOF = 11;
export const STEAM = ['#ffffff', '#f3f6f7'];
const FILL = 0.3;
const SPARK: Light = [0.95, 0.6, 0.2, 0];
/** How soon the air has them, as a share each second, and how fast a breeze is, in metres a second. */
const DRAG = 1.5;
const BREEZE = 0.85;

export type Puff = {
  at: readonly [x: number, y: number, z: number];
  /** Metres a second. */ go: readonly [x: number, y: number, z: number];
  /** Seconds it lasts. */ life: number;
  /** How big it is at first and at last. */ from: number;
  to: number;
  /** How fast it rises. */ lift: number;
  c: string;
  /** What it can't rise over, in a tunnel. */ roof?: number;
  /** It gives its own light. */ glows?: boolean;
};

export class Smoke {
  private readonly all = new Float32Array(MOST * SIZE);
  private readonly colours = new Array<string>(MOST).fill('#fff');
  private readonly glows = new Uint8Array(MOST);
  private next = 0;
  puff({ at, go, life, from, to, lift, c, roof = Infinity, glows = false }: Puff) {
    this.all.set([...at, ...go, 0, life, from, to, lift, roof], this.next * SIZE);
    this.colours[this.next] = c;
    this.glows[this.next] = glows ? 1 : 0;
    this.next = (this.next + 1) % MOST;
  }
  step(dt: number, wind: number) {
    const { all } = this;
    const share = 1 - Math.exp(-dt * DRAG);
    const wx = DOWNWIND[0] * wind * BREEZE;
    const wz = DOWNWIND[1] * wind * BREEZE;
    for (let o = 0; o < MOST * SIZE; o += SIZE) {
      if (!all[o + LIFE]) continue;
      all[o + AGE] += dt;
      if (all[o + AGE] >= all[o + LIFE]) {
        all[o + LIFE] = 0;
        continue;
      }
      const outside = all[o + ROOF] === Infinity;
      all[o + VX] += ((outside ? wx : 0) - all[o + VX]) * share;
      all[o + VY] += (all[o + LIFT] - all[o + VY]) * share;
      all[o + VZ] += ((outside ? wz : 0) - all[o + VZ]) * share;
      all[o] += all[o + VX] * dt;
      all[o + 1] = Math.min(all[o + ROOF], all[o + 1] + all[o + VY] * dt);
      all[o + 2] += all[o + VZ] * dt;
    }
  }
  private readonly light = new Float32Array([0, 0, 0, 1]);
  /** `dark` is how dark the day is, 0 to 1. Some of the sun goes right through it, so it has no black side. */
  draw(boxes: Boxes, dark: number) {
    const { all, light } = this;
    const fill = FILL * (1 - dark);
    light[0] = fill;
    light[1] = fill * 0.98;
    light[2] = fill * 0.95;
    for (let i = 0; i < MOST; i++) {
      const o = i * SIZE;
      if (!all[o + LIFE]) continue;
      const u = all[o + AGE] / all[o + LIFE];
      const s = lerp(all[o + FROM], all[o + TO], Math.sqrt(u)) * Math.min(1, (1 - u) * 2.6, 0.45 + u * 9);
      const c = this.colours[i];
      const glows = !!this.glows[i];
      boxes.light = glows ? SPARK : light;
      const rig = boxes.rig
        .reset()
        .move(all[o], all[o + 1], all[o + 2])
        .ry(i * 1.3 + u * 0.8)
        .rz(i * 0.7)
        .box(s, s * 0.66, s * 0.72, c);
      if (glows) continue;
      rig.box(s * 0.7, s * 0.92, s * 0.62, c, s * 0.06, s * 0.05, 0);
      rig.box(s * 0.6, s * 0.56, s * 0.96, c, -s * 0.05, -s * 0.03, s * 0.04);
    }
  }
}

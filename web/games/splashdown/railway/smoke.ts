// Smoke and steam: puffs that are thrown out with the train's own speed, lose it to the air, and go off with the wind.
import { lerp } from '../../../kit/math.ts';
import type { Boxes, Light } from '../../../kit/three/boxes.ts';
import { DOWNWIND } from '../skies/today.ts';

const MOST = 220;
const N = 12;
const FILL = 0.3;
const SPARK: Light = [0.95, 0.6, 0.2, 0];
/** How soon the air has them, as a share each second, and how fast a breeze is, in metres a second. */
const DRAG = 1.5;
const BREEZE = 0.85;

export class Smoke {
  /**
   * Where each is, how fast it goes, how old it is and gets, how big it is at first and at last, how fast it rises, and
   * how high it may.
   */
  private readonly all = new Float32Array(MOST * N);
  private readonly c = new Array<string>(MOST).fill('#fff');
  private readonly glows = new Uint8Array(MOST);
  private next = 0;
  /** `roof` is what it can't rise over, in a tunnel. */
  puff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    from: number,
    to: number,
    lift: number,
    c: string,
    roof = Infinity,
    glows = false,
  ) {
    const o = this.next * N;
    const a = this.all;
    a[o] = x;
    a[o + 1] = y;
    a[o + 2] = z;
    a[o + 3] = vx;
    a[o + 4] = vy;
    a[o + 5] = vz;
    a[o + 6] = 0;
    a[o + 7] = life;
    a[o + 8] = from;
    a[o + 9] = to;
    a[o + 10] = lift;
    a[o + 11] = roof;
    this.c[this.next] = c;
    this.glows[this.next] = glows ? 1 : 0;
    this.next = (this.next + 1) % MOST;
  }
  tick(dt: number, wind: number) {
    const a = this.all;
    const k = 1 - Math.exp(-dt * DRAG);
    const wx = DOWNWIND[0] * wind * BREEZE;
    const wz = DOWNWIND[1] * wind * BREEZE;
    for (let o = 0; o < MOST * N; o += N) {
      if (!a[o + 7]) continue;
      a[o + 6] += dt;
      if (a[o + 6] >= a[o + 7]) {
        a[o + 7] = 0;
        continue;
      }
      const free = a[o + 11] === Infinity;
      a[o + 3] += ((free ? wx : 0) - a[o + 3]) * k;
      a[o + 4] += (a[o + 10] - a[o + 4]) * k;
      a[o + 5] += ((free ? wz : 0) - a[o + 5]) * k;
      a[o] += a[o + 3] * dt;
      a[o + 1] = Math.min(a[o + 11], a[o + 1] + a[o + 4] * dt);
      a[o + 2] += a[o + 5] * dt;
    }
  }
  private readonly light = new Float32Array([0, 0, 0, 1]);
  /** `dark` is how dark the day is, 0 to 1. Some of the sun goes right through it, so it has no black side. */
  draw(b: Boxes, dark: number) {
    const a = this.all;
    const r = b.rig;
    const fill = FILL * (1 - dark);
    this.light[0] = fill;
    this.light[1] = fill * 0.98;
    this.light[2] = fill * 0.95;
    for (let i = 0; i < MOST; i++) {
      const o = i * N;
      if (!a[o + 7]) continue;
      const u = a[o + 6] / a[o + 7];
      const s = lerp(a[o + 8], a[o + 9], Math.sqrt(u)) * Math.min(1, (1 - u) * 2.6, 0.45 + u * 9);
      b.light = this.glows[i] ? SPARK : this.light;
      r.reset()
        .move(a[o], a[o + 1], a[o + 2])
        .ry(i * 1.3 + u * 0.8)
        .rz(i * 0.7)
        .box(s, s * 0.66, s * 0.72, this.c[i]);
      if (!this.glows[i])
        r.box(s * 0.7, s * 0.92, s * 0.62, this.c[i], s * 0.06, s * 0.05, 0).box(
          s * 0.6,
          s * 0.56,
          s * 0.96,
          this.c[i],
          -s * 0.05,
          -s * 0.03,
          s * 0.04,
        );
    }
  }
}

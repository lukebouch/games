// Specks in the water all about you. By day they only show how you move, and where it is dark they shine.
import { hash } from '../../../engine/kit.ts';
import type { World } from '../../../engine/world.ts';
import type { Now } from './life-dwellers.ts';
import { depthAt } from './life-paths.ts';

const { sin, min, max, hypot } = Math;
const SPECKS = 150;
/** How wide the box about you is that they are in, in metres. What leaves it on one side comes in on the other. */
const WIDE = 14;
/** Seconds between looks at how dark it is. */
const EVERY = 0.3;

export class Specks {
  private readonly w: World;
  private readonly light = new Float32Array(4);
  private readonly top = { y: 0 };
  /** How dark it is where you are, 0 to 1, and when to look again. */
  private dark = 0;
  private look = 0;

  constructor(w: World) {
    this.w = w;
  }

  draw(n: Now) {
    if ((this.look -= n.dt) <= 0) {
      this.look = EVERY;
      n.light(n.x, n.y, n.z, this.light);
      this.dark = max(0, 1 - this.light[3] * 1.5);
    }
    const { top } = this;
    if (!depthAt(this.w, n.x, n.z, top)) return;
    const { t } = n;
    const glow = max(this.dark, min(1, max(0, (top.y - n.y - 7) / 8)) * 0.7);
    for (let i = 0; i < SPECKS; i++) {
      const x = around(hash(i, 1, 431) * WIDE + t * 0.12, n.x);
      const y = around(hash(i, 2, 431) * WIDE + 0.3 * sin(t * 0.3 + i), n.y);
      const z = around(hash(i, 3, 431) * WIDE + 0.4 * sin(t * 0.1 + i), n.z);
      const d = hypot(x - n.x, y - n.y, z - n.z);
      if (d < 0.7 || y > top.y - 0.1) continue;
      const blink = 0.55 + 0.45 * sin(t * (0.8 + hash(i, 4, 431)) + i);
      const s = (0.022 + 0.03 * glow * blink) * min(1, (WIDE / 2 - d) * 0.6, d * 0.3) * (0.6 + hash(i, 5, 431));
      if (s > 0.004) n.motes.add(x, y, z, s, s, i % 3 ? 0.45 : 0.75, 1, i % 3 ? 1 : 0.8, 0.5 * glow, 1 - glow);
    }
  }
}
/** `a`, by as many whole boxes as bring it into the one about `b`. */
const around = (a: number, b: number) => b + ((((a - b + WIDE / 2) % WIDE) + WIDE) % WIDE) - WIDE / 2;

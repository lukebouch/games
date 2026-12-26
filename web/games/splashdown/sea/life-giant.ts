// Now and then a whale goes by, as far off as can be seen, and keeps its distance.
import { hash } from '../../../engine/kit.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { TAU, type Now } from './life-dwellers.ts';
import { whale } from './life-models.ts';
import { depthAt } from './life-paths.ts';
import { song } from './life-sounds.ts';

const { sin, cos, min, max } = Math;
/** How far off it is seen at most, in metres, and at what shares of that it goes by and lets nobody any nearer. */
const FAR = 74;
const PASSES = 0.8;
const SHY = 0.74;
/** How fast it swims, and draws away from whoever comes after it, in metres a second, and for how long it is there. */
const PACE = 2.3;
const FLEES = 9;
const STAYS = 30;
/** How deep the water has to be along its way, in metres, and where it leaves again. */
const DEEP = 9;
const SHALLOW = 6;
/** Seconds after a place turns out not to be deep enough that it tries another, and after which it comes again. */
const AGAIN = 4;
const RESTS = 60;
/** The light on it: a little less than all the daylight. */
const DIM = new Float32Array([0, 0, 0, 0.7]);

export class Giant {
  private readonly w: World;
  private readonly stage: Stage;
  /** Seconds until it next goes by, and for how many more it is there. */
  private wait = 25;
  private left = 0;
  /** Where it is, and which way it goes. */
  private x = 0;
  private y = 0;
  private z = 0;
  private dx = 0;
  private dz = 0;
  /** How many times it has set out. */
  private count = 0;

  constructor(w: World, stage: Stage) {
    this.w = w;
    this.stage = stage;
  }

  /** `see` is how far can be seen. True as it comes, when it is heard. */
  draw(n: Now, see: number): boolean {
    const far = min(FAR, see);
    this.wait -= n.dt;
    let comes = false;
    if (this.left <= 0) {
      if (this.wait > 0) return false;
      comes = this.come(n, far);
      if (!comes) return false;
    }
    this.swim(n, far);
    if (depthAt(this.w, this.x, this.z) < SHALLOW) this.left = 0;
    else this.drawWhale(n);
    return comes;
  }
  /** Sets it on a straight course across the view, if that is deep all along. */
  private come(n: Now, far: number): boolean {
    const { w } = this;
    this.wait = AGAIN;
    const a = hash(++this.count, 1, 441) * TAU;
    const off = far * PASSES;
    const dx = -sin(a);
    const dz = cos(a);
    const mx = n.x + cos(a) * off;
    const mz = n.z + sin(a) * off;
    const top = { y: 0 };
    for (let i = -2; i <= 2; i++) {
      if (depthAt(w, mx + dx * i * 11, mz + dz * i * 11, top) < DEEP) return false;
    }
    this.x = mx - dx * 34;
    this.y = max(top.y - 7, groundAt(w, mx, mz) + 2.6);
    this.z = mz - dz * 34;
    this.dx = dx;
    this.dz = dz;
    this.left = STAYS;
    this.wait = RESTS + 60 * hash(this.count, 2, 441);
    this.stage.tell(song, max(-1, min(1, sin(a))), 0.6);
    return true;
  }
  private swim(n: Now, far: number) {
    if (this.stage.now() > 0) {
      this.left -= n.dt;
      this.x += this.dx * PACE * n.dt;
      this.z += this.dz * PACE * n.dt;
    } else {
      this.left = 0;
    }
    // Go after it and it draws away.
    const x = this.x - n.x;
    const z = this.z - n.z;
    const d = Math.hypot(x, z) || 1;
    if (d >= far * SHY) return;
    const k = min(FLEES * n.dt, far * SHY - d);
    this.x += (x / d) * k;
    this.z += (z / d) * k;
  }
  private drawWhale(n: Now) {
    n.solid.light = DIM;
    const r = n.solid.rig
      .reset()
      .move(this.x, this.y + 0.5 * sin(n.t * 0.3), this.z)
      .ry(Math.atan2(-this.dx, -this.dz))
      .scale(min(1, this.left / 3, (STAYS - this.left) / 3));
    whale(r, '#1d3a54', '#39607c', n.t);
  }
}

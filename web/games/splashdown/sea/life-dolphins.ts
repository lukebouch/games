// Two or three dolphins that come up beside anyone going fast over deep water, and leap for as long as they do.
import type { World } from '../../../engine/world.ts';
import type { Spot, Stage } from '../parts.ts';
import type { Now } from './life-dwellers.ts';
import { dolphin } from './life-models.ts';
import { depthAt } from './life-paths.ts';

const { sin, cos, min, max, hypot } = Math;
const POD = 3;
/** How fast anyone has to go, in metres a second, over water how deep, and for how many seconds, before they come. */
const FAST = 8.5;
const DEEP = 4;
const FOLLOWED = 1.4;
/** Faster than this and they have been put somewhere else, in metres a second. */
const JUMPED = 60;
/**
 * Seconds from one leap to the next, how much of that is in the air and in the water, and how high and how deep they go,
 * in metres.
 */
const ROUND = 2.3;
const LEAP = 0.42;
const SWIM = 0.58;
const HIGH = 1.7;
const LOW = 1.3;
/** Where the first is beside them, ahead and to the side, and how much further each after it is, in metres. */
const AHEAD = 3;
const ASIDE = 5;
const NEXT_AHEAD = 3.5;
const NEXT_ASIDE = 1.1;

export class Dolphins {
  private readonly w: World;
  private readonly stage: Stage;
  private readonly light = new Float32Array(4);
  private readonly top = { y: 0 };
  /** How fast whoever they follow goes, eased, and where they were a frame ago, if anywhere. */
  private vx = 0;
  private vz = 0;
  private lx = NaN;
  private lz = NaN;
  /** Seconds for which they have gone fast, how far the dolphins have caught up, 0 to 1, and how long they have been. */
  private fast = 0;
  private up = 0;
  private t = 0;
  /** Whether each was in the air a frame ago, or in the water, or neither. */
  private readonly was: ('air' | 'water' | null)[] = Array.from({ length: POD }, () => null);

  constructor(w: World, stage: Stage) {
    this.w = w;
    this.stage = stage;
  }

  /**
   * They keep to `me`, not to where it is seen from, which may be from behind or from the side. `under` is whether that
   * is under water.
   */
  draw(n: Now, me: Spot | undefined, under: boolean) {
    const { x, y, z } = me ?? n;
    const dt = max(n.dt, 1e-3);
    this.follow(x, z, dt);
    const { top } = this;
    top.y = 0;
    const deep = depthAt(this.w, x, z, top);
    const v = hypot(this.vx, this.vz);
    const fast = v > FAST && deep > DEEP && y > top.y - 1 && y < top.y + 7 && this.stage.now() > 0;
    this.fast = fast ? min(4, this.fast + dt) : max(0, this.fast - dt * 2);
    this.up += ((this.fast > FOLLOWED ? 1 : 0) - this.up) * min(1, dt * 0.9);
    if (this.up < 0.02) {
      if (!this.fast) this.t = 0;
      return;
    }
    this.t += dt;
    this.stage.field.light(x, y, z, this.light);
    n.solid.light = this.light;
    for (let i = 0; i < POD; i++) this.drawOne(n, i, x, z, v, under);
  }
  /** Works out how fast they go from where they are now. */
  private follow(x: number, z: number, dt: number) {
    if (!Number.isNaN(this.lx)) {
      const vx = (x - this.lx) / dt;
      const vz = (z - this.lz) / dt;
      if (hypot(vx, vz) < JUMPED) {
        this.vx += (vx - this.vx) * min(1, dt * 3);
        this.vz += (vz - this.vz) * min(1, dt * 3);
      }
    }
    this.lx = x;
    this.lz = z;
  }
  /** The `i`th of them, beside whoever is at `x`, `z` and goes `v` metres a second. */
  private drawOne(n: Now, i: number, x: number, z: number, v: number, under: boolean) {
    const { was, stage } = this;
    const { y: top } = this.top;
    const ux = this.vx / (v || 1);
    const uz = this.vz / (v || 1);
    const side = i === 1 ? -1 : 1;
    const ahead = (1 - this.up) * -26 + AHEAD + NEXT_AHEAD * i;
    const X = x + ux * ahead - uz * side * (ASIDE + i * NEXT_ASIDE);
    const Z = z + uz * ahead + ux * side * (ASIDE + i * NEXT_ASIDE);
    if (depthAt(this.w, X, Z) < 2.2) {
      was[i] = null;
      return;
    }
    // Over and under by turns, each half of a wave.
    const u = (this.t / ROUND + i * 0.37) % 1;
    const air = u < LEAP;
    const a = air ? u / LEAP : (u - LEAP) / SWIM;
    const h = air ? HIGH * sin(a * Math.PI) : -LOW * sin(a * Math.PI);
    const climb = ((air ? HIGH / LEAP : -LOW / SWIM) * cos(a * Math.PI) * Math.PI) / ROUND;
    if (was[i] && (was[i] === 'air') !== air) stage.splash(X, top, Z, air ? 0.45 : 0.75);
    was[i] = air ? 'air' : 'water';
    if (h <= -0.9 && !under) return;
    const r = n.solid.rig
      .reset()
      .move(X, top + h - 0.2, Z)
      .ry(Math.atan2(-ux, -uz))
      .rx(Math.atan2(climb, max(5, v)) * 1.5)
      .scale(0.92 + 0.1 * i);
    dolphin(r, this.t + i, -Math.sign(h) * sin(a * Math.PI) * 1.6);
  }
}

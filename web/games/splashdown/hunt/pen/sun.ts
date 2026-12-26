// The light on a sketch, and the shade of whatever stands in it.
import { groundAt, type World } from '../../../../engine/world.ts';
import type { Eye } from './eye.ts';
import { Raster, SKY } from './raster.ts';

/** How wide and high the shade of things is worked out, in dots, and how far it reaches, in metres. */
const DOTS = 900;
const REACH = 75;
/** How high the light comes in, as a share of straight down. */
const HIGH = 0.72;
/** How far from the middle of what is in shade anything may be and still throw some there, in metres. */
const CASTS = REACH * 1.3;

export class Sun {
  /** The way to it. It comes over the left shoulder of whoever draws, wherever they look, as it should in a drawing. */
  readonly x: number;
  readonly y = HIGH;
  readonly z: number;
  /** Whether there is any shade to work out. */
  readonly casts: boolean;
  /** The middle of what is in shade, some way in front of the eye. */
  readonly cx: number;
  readonly cz: number;
  private readonly cy: number;
  /** Across and down the shade as the sun sees it. */
  private readonly ax: number;
  private readonly az: number;
  private readonly bx: number;
  private readonly by: number;
  private readonly bz: number;
  private readonly shade: Raster;
  constructor(world: World, eye: Eye, casts: boolean) {
    const from = eye.aim.yaw + 0.95;
    const flat = Math.sqrt(1 - HIGH * HIGH);
    this.x = Math.sin(from) * flat;
    this.z = Math.cos(from) * flat;
    this.casts = casts;
    this.cx = eye.x + eye.fx * REACH * 0.62;
    this.cz = eye.z + eye.fz * REACH * 0.62;
    this.cy = groundAt(world, this.cx, this.cz);
    this.ax = this.z / flat;
    this.az = -this.x / flat;
    this.bx = HIGH * this.az;
    this.by = this.z * this.ax - this.x * this.az;
    this.bz = -HIGH * this.ax;
    this.shade = new Raster(casts ? DOTS : 0, casts ? DOTS : 0, false);
    this.shade.near.fill(-1e9);
  }
  /** Whether something `r` metres round could throw a shade that matters from there. */
  isNear(x: number, z: number, r = 0) {
    return this.casts && Math.hypot(x - this.cx, z - this.cz) < CASTS + r;
  }
  /** The most of a row of ground, west to east, that could throw one, or null. */
  reachAlong(z: number): readonly [from: number, to: number] | null {
    return this.casts && Math.abs(z - this.cz) < CASTS ? [this.cx - CASTS, this.cx + CASTS] : null;
  }
  /** Sets a corner of the side about to throw its shade. */
  corner(i: number, x: number, y: number, z: number) {
    const a = x - this.cx;
    const b = y - this.cy;
    const c = z - this.cz;
    this.shade.px[i] = (((a * this.ax + c * this.az) / REACH + 1) * DOTS) / 2;
    this.shade.py[i] = (((a * this.bx + b * this.by + c * this.bz) / REACH + 1) * DOTS) / 2;
    this.shade.pz[i] = a * this.x + b * this.y + c * this.z;
  }
  cast() {
    this.shade.fill(4, 0, 0, SKY, 0);
  }
  /** Whether it gets to a place. */
  lights(x: number, y: number, z: number): boolean {
    const a = x - this.cx;
    const b = y - this.cy;
    const c = z - this.cz;
    const i = Math.floor((((a * this.ax + c * this.az) / REACH + 1) * DOTS) / 2);
    const j = Math.floor((((a * this.bx + b * this.by + c * this.bz) / REACH + 1) * DOTS) / 2);
    if (i < 1 || j < 1 || i >= DOTS - 1 || j >= DOTS - 1) return true;
    return this.shade.near[j * DOTS + i] <= a * this.x + b * this.y + c * this.z + 0.25;
  }
}

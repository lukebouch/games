// What the crosshair is on, and who can see whom. Both halves use this.
import {
  BOXES,
  CAR,
  CROP,
  CROPS,
  FURNACES,
  NPCS,
  NPC_BOXES,
  ORE,
  ORES,
  blocks,
  type Box,
  type Kind,
  type Spot,
} from './level.ts';
import { GUARD, REACH, WARDEN, type Guard } from './rules.ts';

export type Target = { kind: 'ore' | 'crop' | 'npc' | 'furnace' | 'guard' | 'car'; i: number; dist: number };
/** How high an inmate's eyes are. */
export const EYES = 1.62;
/** Looking from (x, y) at height `h` along `yaw` (as `face`) and `pitch` (down is positive). */
export type Eye = Spot & { h: number; yaw: number; pitch: number };
/** A guard as the ray sees it. */
type Shape = Spot & { r: number; tall: number };
/** What can change of what there is to look at: which ore blocks are there, who can be hit, and which doors are open. */
export type Sight = { ores: readonly boolean[]; guards: readonly (Shape | null)[]; level: number };

export function guardShape({ x, y, warden, state }: Pick<Guard, 'x' | 'y' | 'warden' | 'state'>): Shape | null {
  if (state === 'down') return null;
  return { x, y, r: warden ? WARDEN.r : GUARD.r, tall: warden ? 2.9 : 1.9 };
}

/** Too nearly level with a side to divide by. */
const FLAT = 1e-9;

class Ray {
  private eye: Eye;
  private reach: number;
  private dx: number;
  private dh: number;
  private dy: number;
  /** The stretch of the ray that is inside the box being tried. */
  private from = 0;
  private to = 0;
  constructor(eye: Eye, reach: number) {
    this.eye = eye;
    this.reach = reach;
    this.dx = Math.sin(eye.yaw) * Math.cos(eye.pitch);
    this.dh = -Math.sin(eye.pitch);
    this.dy = Math.cos(eye.yaw) * Math.cos(eye.pitch);
  }
  /** How far it goes before it is in a box standing on the floor, or Infinity. */
  meets(q: Pick<Box, 'x0' | 'y0' | 'x1' | 'y1' | 'h'>) {
    this.from = 0;
    this.to = this.reach;
    const { eye } = this;
    const inside =
      this.cut(eye.x, this.dx, q.x0, q.x1) && this.cut(eye.h, this.dh, 0, q.h) && this.cut(eye.y, this.dy, q.y0, q.y1);
    return inside ? this.from : Infinity;
  }
  /** Keeps only what is between two sides of the box. Says whether anything is left. */
  private cut(at: number, along: number, low: number, high: number) {
    if (Math.abs(along) < FLAT) return at >= low && at <= high;
    const a = (low - at) / along;
    const b = (high - at) / along;
    this.from = Math.max(this.from, Math.min(a, b));
    this.to = Math.min(this.to, Math.max(a, b));
    return this.from <= this.to;
  }
}

/** A box `half` to each side of a spot, `h` tall. */
const around = ({ x, y }: Spot, half: number, h: number) => ({
  x0: x - half,
  x1: x + half,
  y0: y - half,
  y1: y + half,
  h,
});
const CROP_BOXES = CROPS.map(c => around(c, CROP / 2, 0.45));
const ORE_BOXES = ORES.map(o => around(o, ORE / 2, ORE));
const KEEPER_BOXES = NPCS.map(n => around(n, 0.4, 1.9));
const FURNACE_BOXES = FURNACES.map(f => ({ x0: f - 0.7, x1: f + 0.7, y0: 18.6, y1: 19.9, h: 1.5 }));
const CAR_BOX = { ...CAR, h: 1.4 };
/** Things to use, which don't hide themselves. */
const USED: readonly Kind[] = ['furnace', 'ore', 'car'];

/** What the crosshair is on, within `reach`. Walls stop it. */
export function aim(eye: Eye, { ores, guards, level }: Sight, reach = REACH): Target | null {
  const ray = new Ray(eye, reach);
  let best: Target | null = null;
  let near = reach;
  const consider = (kind: Target['kind'], i: number, dist: number) => {
    if (dist < near) {
      near = dist;
      best = { kind, i, dist };
    }
  };
  CROP_BOXES.forEach((q, i) => consider('crop', i, ray.meets(q)));
  ORE_BOXES.forEach((q, i) => {
    if (ores[i]) consider('ore', i, ray.meets(q));
  });
  KEEPER_BOXES.forEach((q, i) => consider('npc', i, ray.meets(q)));
  FURNACE_BOXES.forEach((q, i) => consider('furnace', i, ray.meets(q)));
  consider('car', 0, ray.meets(CAR_BOX));
  guards.forEach((g, i) => {
    if (g) consider('guard', i, ray.meets(around(g, g.r, g.tall)));
  });
  const hidden = blocks(level).some(q => !USED.includes(q.k) && !NPC_BOXES.includes(q) && ray.meets(q) < near);
  return hidden ? null : best;
}

/** Whether nothing tall stands between two spots. Fences are see-through. */
export const sees = (a: Spot, b: Spot) => !BOXES.some(q => q.h > 1.2 && q.k !== 'fence' && crosses(a, b, q));

/** Whether the way from one spot to another goes through a box, rather than along its side. */
function crosses(a: Spot, b: Spot, q: Box) {
  let from = 0;
  let to = 1;
  for (const [at, along, low, high] of [
    [a.x, b.x - a.x, q.x0, q.x1],
    [a.y, b.y - a.y, q.y0, q.y1],
  ]) {
    if (Math.abs(along) < FLAT) {
      if (at <= low || at >= high) return false;
      continue;
    }
    const t0 = (low - at) / along;
    const t1 = (high - at) / along;
    from = Math.max(from, Math.min(t0, t1));
    to = Math.min(to, Math.max(t0, t1));
  }
  return from < to;
}

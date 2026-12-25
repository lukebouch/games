// What the server does alike for everything big that stands and goes about, driven (fleet.ts) or ridden
// (steeds/steeds.ts): finding whoever gets off somewhere to stand, keeping robots from walking into it, and noting where
// it was.
import { AFLOAT, cast, segment } from '../../../engine/world.ts';
import { block, type Guide } from '../../../engine/nav.ts';
import * as P from '../fight/guns.ts';
import { REWIND } from '../fight/players.ts';
import { jumper, type Host, type Spot } from '../parts.ts';
import type { Tide } from '../sea/surface.ts';
import { meet, waterAt } from './solid.ts';

/** How near the middle of a robot may come to its side, in metres: a little over half its own width. */
const ROUND = 0.36;
/** How tall anyone is, and half as wide. */
export const PERSON = 1.8;
export const HALF = 0.3;
/** How much higher or lower than what they get off they may stand and still have stepped off it. */
const STEPS_OFF = 1.35;

/** The great wave is the same for everyone. */
export function tideOf(host: Host): Tide | undefined {
  for (const p of host.players) {
    const tide = p.alive && jumper(p).tide;
    if (tide) return tide;
  }
  return undefined;
}

/**
 * Whether anyone could stand at `x`, `z`, or swim there, having got off something at `from`, and how high: in sight of
 * it `eye` metres over its foot, and with room. `dry` is only on their feet, and about level with it.
 */
export function standAt(
  host: Host,
  from: Spot,
  eye: number,
  x: number,
  z: number,
  dry: boolean,
): (Spot & { afloat: boolean }) | null {
  const w = host.world;
  const sea = waterAt(w, x, z, tideOf(host));
  const down = cast(w, x, from.y + 1.3, z, 0, -1, 0, 40);
  const floor = down ? down.y : from.y - 40;
  const afloat = !!sea && sea.y - floor > AFLOAT;
  let y = floor + 0.01;
  if (afloat) y = Math.min(sea.y - AFLOAT - 0.1, Math.max(y, from.y - 0.6));
  if (dry && (afloat || Math.abs(y - from.y) > STEPS_OFF)) return null;
  if (!P.fits(w, x, y, z) || segment(w, from.x, from.y + eye, from.z, x, y + 1.2, z)) return null;
  return { x, y, z, afloat };
}

type Shape = { wide: number; long: number; high: number; low?: number };
/** Has robots walk round something while it `stands` there, and lets them through again when it has gone. */
export class Hindrance {
  private free: (() => void) | null = null;

  update(guide: Guide | null, stands: boolean, at: Spot & { yaw: number }, { wide, long, high, low = 0 }: Shape) {
    if (stands === !!this.free) return;
    if (this.free) {
      this.free();
      this.free = null;
    } else if (guide) {
      this.free = keepOut(guide, at, Math.hypot(wide, long) + ROUND, { wide, long, high, low });
    }
  }
}
/** Keeps robots out of something for good, or until what it gives is called. `far` is how far about it that matters. */
export function keepOut(
  guide: Guide,
  { x, y, z, yaw }: Spot & { yaw: number },
  far: number,
  { wide, long, high, low }: Required<Shape>,
): () => void {
  return block(
    guide,
    x - far,
    z - far,
    x + far,
    z + far,
    (px, py, pz) => py < y + high && py + PERSON > y + low && meet(px, pz, 0, ROUND, ROUND, x, z, yaw, wide, long) > 0,
  );
}

/** Notes where something is, `trail` being where it was the last few ticks, oldest first. */
export function leaveTrail<T>(trail: T[], at: T) {
  trail.push(at);
  if (trail.length > REWIND + 1) trail.shift();
}

/** Whether two lists of what is near somebody are the same, so that nothing new need be told. */
export function sameList(a: readonly number[] | undefined, b: readonly number[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

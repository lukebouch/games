// Bubbles off whoever swims, falls in or burns a jetpack under water: as soft and light as those that come up from the
// vents.
import { clamp } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { Motes } from './life-motes.ts';

type Bubble = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  at: number;
  top: number;
};
/** Seconds that one lasts at most, on its way up from however deep. */
const LIFE = 9;
/**
 * Nearer the camera than the first of these there are none, and from there to the second they grow to their size, so
 * that nobody has one in their face.
 */
const FACE = 0.55;
const CLEAR = 2.2;
/**
 * How much of the water behind them they hide: less than those of a vent, which are further off and deeper down. And
 * from what size they have a glint on them.
 */
const SOLID = 0.4;
const GLINT = 0.07;

/** `most` is all there ever are at once, the oldest used again first. */
export function bubbler({ field, world }: Pick<Stage, 'field' | 'world'>, most: number) {
  const all: Bubble[] = Array.from({ length: most }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s: 0,
    at: LIFE,
    top: 0,
  }));
  let next = 0;
  let motes: Motes | null = null;
  let of: World | null = null;
  return {
    /** One that goes up as far as `top`, `s` metres across. */
    add(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, top: number) {
      const f = all[next];
      next = (next + 1) % most;
      f.x = x;
      f.y = y;
      f.z = z;
      f.vx = vx;
      f.vy = vy;
      f.vz = vz;
      f.s = s;
      f.at = 0;
      f.top = top;
    },
    draw(dt: number) {
      const w = world();
      const c = field.cam.position;
      if (w !== of) {
        of = w;
        motes?.mesh.removeFromParent();
        motes?.dispose();
        motes = w?.deeps ? new Motes(field.stage, most * 2, SOLID) : null;
        if (motes) motes.mesh.renderOrder = 2;
      }
      if (!motes) return;
      motes.begin();
      for (const f of all) {
        if (f.at >= LIFE) continue;
        f.at += dt;
        // The bigger they are the faster they rise, each swaying on its own way.
        const e = Math.min(1, dt * 3);
        f.vx += (Math.sin(f.at * 7 + f.s * 400) * 0.35 - f.vx) * e;
        f.vz += (Math.cos(f.at * 6 + f.s * 300) * 0.35 - f.vz) * e;
        f.vy += (0.9 + f.s * 6 - f.vy) * e;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        if (f.y > f.top - 0.03) {
          f.at = LIFE;
          continue;
        }
        const d = Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z);
        const s = f.s * Math.min(1, f.at * 5) * clamp((d - FACE) / (CLEAR - FACE), 0, 1);
        if (s < 0.004 || !field.inView(f.x, f.y, f.z, 0.3)) continue;
        motes.add(f.x, f.y, f.z, s * (1.08 + 0.1 * Math.sin(f.at * 9 + f.s * 90)), s, 0.66, 0.93, 1, 0.24, 0.62);
        if (s > GLINT) {
          const g = (s * 0.4) / d;
          motes.add(
            f.x + (c.x - f.x) * g,
            f.y + (c.y - f.y) * g + s * 0.22,
            f.z + (c.z - f.z) * g,
            s * 0.32,
            s * 0.26,
            1,
            1,
            1,
            0.8,
            1,
          );
        }
      }
      motes.end();
    },
  };
}

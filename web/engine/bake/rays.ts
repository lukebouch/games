// The rays each face sends out to see how much light comes in, for each of the six ways a box's side can look.
import { Ray } from './casts.ts';
import { DOWN, NX, NY, NZ, UP } from './sides.ts';

/** How far rays look for the open sky, and for something to throw sunlight back. */
export const FAR = 9;
export const BOUNCE_FAR = 6;
export const QUICK_FAR = 5;

export type FaceRay = {
  ray: Ray;
  /** How squarely it leaves the face, which is how much it counts. */
  weight: number;
  /** Whether it looks for the sky, and not only for something near. */
  sky: boolean;
};
export type RaySet = { rays: FaceRay[]; skyRays: number };

/** A ray leaving side `f` by `out`, and `a` and `b` along the face. */
function leaving(f: number, a: number, b: number, out: number) {
  if (f < 2) return new Ray().along(NX[f] * out, a, b, 0);
  if (f < 4) return new Ray().along(a, NY[f] * out, b, 0);
  return new Ray().along(a, b, NZ[f] * out, 0);
}
const setOf = (rays: FaceRay[]): RaySet => ({ rays, skyRays: rays.filter(r => r.sky).length });

/**
 * Two rings of four rays, turned half a step so none run parallel to a wall. Spread as a face takes in light, so each
 * counts the same.
 */
export const FINE_RAYS = Array.from({ length: 6 }, (_, f) =>
  setOf(
    Array.from({ length: 8 }, (_, i) => {
      const angle = ((i + 0.5) * Math.PI) / 4;
      const radius = i % 2 ? 0.88 : 0.5;
      const weight = Math.sqrt(1 - radius * radius);
      const ray = leaving(f, Math.cos(angle) * radius, Math.sin(angle) * radius, weight);
      const sky = f === UP || (f === DOWN ? i % 2 === 1 : ray.dy > 0.12);
      ray.max = sky ? FAR : BOUNCE_FAR;
      return { ray, weight, sky };
    }),
  ),
);

/**
 * Two rays a face, for baking while somebody waits. Level faces send them opposite ways, slanting so that all four
 * walls round them count alike. Upright ones look up to either side, and the shader works out the ground below them.
 */
export const QUICK_RAYS = Array.from({ length: 6 }, (_, f) => {
  const level = f === UP || f === DOWN;
  const radius = f === DOWN ? 0.85 : 0.72;
  const weight = Math.sqrt(1 - radius * radius);
  return setOf(
    (level ? [0.73, 0.73 + Math.PI] : [Math.PI / 4, (Math.PI * 3) / 4]).map(angle => {
      const across = Math.cos(angle) * radius;
      const up = Math.sin(angle) * radius;
      const ray = f < 2 ? leaving(f, up, across, weight) : leaving(f, across, up, weight);
      ray.max = QUICK_FAR;
      return { ray, weight, sky: level || ray.dy > 0.12 };
    }),
  );
});

/** Straight up, a ring half way down and a ring near the horizon, for a point in the open air. */
export const AIR_RAYS = [new Ray().along(0, 1, 0, FAR)];
for (let i = 0; i < 4; i++) {
  const angle = (i * Math.PI) / 2 + 0.3;
  AIR_RAYS.push(new Ray().along(Math.cos(angle) * Math.SQRT1_2, Math.SQRT1_2, Math.sin(angle) * Math.SQRT1_2, FAR));
}
for (let i = 0; i < 4; i++) {
  const angle = (i * Math.PI) / 2 + 0.785;
  AIR_RAYS.push(new Ray().along(Math.cos(angle) * 0.98, 0.199, Math.sin(angle) * 0.98, FAR));
}

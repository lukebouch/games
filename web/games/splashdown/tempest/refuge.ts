// Where robots run to from a great event of nature: the places they could go, which of them is nearest, and how soon
// each of them notices. The server's.
import type { Spot } from '../parts.ts';
import { CLEARINGS, LOOT } from '../places.ts';

/** Everywhere there is to run to: where things lie, and open ground. */
export const HAVENS: readonly (readonly [x: number, y: number, z: number])[] = [...LOOT, ...CLEARINGS];

/** How slow a robot is to notice beside the others, from 0 to 1: the same for one every time. */
export const slowness = (id: number) => (((id * 0.618) % 1) + 1) % 1;

export type Search = {
  from: Spot;
  rnd(): number;
  /** Anywhere nearer than this is no better than where they are, in metres. */
  least: number;
  /** How far a place counts as, for being as far off as it is or so much higher up. */
  effort(flat: number, up: number): number;
  /** A place's effort counts for this much of itself, and up to so much more by chance, so that not all go to one. */
  chance: readonly [least: number, more: number];
  safe(x: number, y: number, z: number): boolean;
};
/** The safe place that is the least effort to get to, and how much that is, or null if there is none. */
export function nearestHaven({ from, rnd, least, effort, chance, safe }: Search): { to: Spot; far: number } | null {
  let to: Spot | null = null;
  let near = Infinity;
  for (const [x, y, z] of HAVENS) {
    const d = effort(Math.hypot(x - from.x, z - from.z), y - from.y);
    if (d < least || d > near || !safe(x, y, z)) continue;
    const far = d * (chance[0] + chance[1] * rnd());
    if (far < near) {
      near = far;
      to = { x, y, z };
    }
  }
  return to && { to, far: near };
}

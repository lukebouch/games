// What a judge of levels finds wrong, and the words for places on a map.
import type { Patch } from '../../../engine/nav.ts';
import { lieAt, type Spawn, type World } from '../../../engine/world.ts';

/** Which check found a problem, in the order they run. */
export type Check =
  | 'written'
  | 'builds'
  | 'spawns'
  | 'sight'
  | 'reach'
  | 'trap'
  | 'ladder'
  | 'hill'
  | 'flags'
  | 'storeys'
  | 'walker';
export type Spot = { x: number; y: number; z: number };
/** One thing wrong, and where on the map when there is somewhere. */
export type Problem = { check: Check; text: string; at?: Spot };
/** What it says is said with a capital and to a tenth of a metre. */
export type Say = (check: Check, text: string, at?: Spot) => void;

export const SIDE = ['red', 'blue'];
export const metres = (v: number) => +v.toFixed(1);
export const where = (p: { x: number; z: number }) => `${metres(p.x)}, ${metres(p.z)}`;
export const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
export const nameOf = (s: Spawn) => `the ${SIDE[s.side]} spawn at ${where(s)}`;
export function around(w: World, p: Patch) {
  const up = p.y - lieAt(w, p.x, p.z);
  if (up < -1.3) return `around ${where(p)} underground`;
  return up > 1.3 ? `around ${where(p)} ${metres(up)} m up` : `around ${where(p)}`;
}
/** How long a way is that starts at `from`, in metres. */
export function lengthOf(from: Spot, way: Iterable<Spot>) {
  let sum = 0;
  let at = from;
  for (const next of way) {
    sum += Math.hypot(next.x - at.x, next.y - at.y, next.z - at.z);
    at = next;
  }
  return sum;
}

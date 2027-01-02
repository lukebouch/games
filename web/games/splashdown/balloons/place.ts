// Where balloons are tied down for a match: open, level, dry ground with nothing over it, that can be walked to. The
// island is looked over once, and each match picks among what was found.
import { finish } from '../../../kit/steps.ts';
import { groundAt, overlaps, waterAt, type World } from '../../../engine/world.ts';
import { chartOf } from '../chart.ts';
import { onTrack } from '../railway/line.ts';
import { strungOver } from '../rides/lines.ts';
import { isRoad, starts, walkable } from '../toys/place.ts';
import { GROUNDS } from '../visitors/grounds.ts';
import { BASKET, REACH } from './shape.ts';

export type Berth = { x: number; y: number; z: number; /** One of the island's own balloon fields. */ field?: true };
/** How far round it is clear on the ground, and higher up, where the cloth is, and how far up. */
const FOOT = 2;
const WIDE = REACH + 0.6;
const HIGH = 46;
/**
 * How far apart the spots looked at are, how far beyond a place on the map they may be, and how far from somewhere
 * people are known to get to.
 */
const STEP = 4;
const ROUND = 26;
const WALK = 34;

/** Whether one could stand there and go straight up. */
function opens(w: World, x: number, z: number): boolean {
  if (Math.abs(x) > w.w / 2 - 40 || Math.abs(z) > w.d / 2 - 40) return false;
  const y = groundAt(w, x, z);
  if (y < 0 || waterAt(w, x, y + 0.02, z) !== undefined || isRoad(w, x, z) || onTrack(w, x, y, z, WIDE)) return false;
  for (let a = Math.floor(x - FOOT); a <= x + FOOT; a++) {
    for (let b = Math.floor(z - FOOT); b <= z + FOOT; b++) {
      if (groundAt(w, a + 0.5, b + 0.5) !== y) return false;
    }
  }
  return (
    !overlaps(w, x - FOOT, y + 0.05, z - FOOT, x + FOOT, y + 4, z + FOOT) &&
    !overlaps(w, x - WIDE, y + 3, z - WIDE, x + WIDE, y + HIGH, z + WIDE) &&
    strungOver(w, x, z, WIDE) === -Infinity
  );
}
const known = new WeakMap<object, Berth[]>();
/** Every such spot on an island, more or less. */
export const survey = (w: World): Berth[] => known.get(w.terrain) ?? finish(surveyInSteps(w));
/** The same, a little at a time. */
export function* surveyInSteps(w: World): Generator<void, Berth[]> {
  const at = known.get(w.terrain);
  if (at) return at;
  const all: Berth[] = [];
  const feet = starts(w);
  const seen = new Set<number>();
  for (const m of w.marks ?? []) {
    if (m.kind === 'craft' && m.is === 'balloon') all.push({ x: m.x, y: m.y, z: m.z, field: true });
  }
  const { ashore, home } = chartOf(w);
  for (const p of [...ashore, ...(home ? GROUNDS : []).map(g => ({ x: g.x, z: g.z, r: 0 }))]) {
    for (let x = Math.round((p.x - p.r - ROUND) / STEP) * STEP; x < p.x + p.r + ROUND; x += STEP) {
      yield;
      for (let z = Math.round((p.z - p.r - ROUND) / STEP) * STEP; z < p.z + p.r + ROUND; z += STEP) {
        const n = x * 4096 + z;
        if (seen.has(n) || (x - p.x) ** 2 + (z - p.z) ** 2 > (p.r + ROUND) ** 2) continue;
        seen.add(n);
        if (all.some(b => (b.x - x) ** 2 + (b.z - z) ** 2 < 64) || !opens(w, x, z)) continue;
        if (feet.some(f => (f.x - x) ** 2 + (f.z - z) ** 2 < WALK * WALK && walkable(w, f, x, z)))
          all.push({ x, y: groundAt(w, x, z), z });
      }
    }
  }
  known.set(w.terrain, all);
  return all;
}
/** Any one of those spots, for something that could be anywhere, or null if none of those tried is `clear`. */
export function anywhere(w: World, rnd: () => number, clear: (x: number, z: number) => boolean): Berth | null {
  const all = survey(w);
  for (let i = 0; all.length && i < 200; i++) {
    const b = all[Math.floor(rnd() * all.length)];
    if (!b.field && clear(b.x, b.z) && opens(w, b.x, b.z)) return b;
  }
  return null;
}
/** How far apart two are tied down, in metres, and how likely one is to be on a field made for it. */
const APART = 105;
const FIELD = 0.65;
/** How far from the balloon meet one may be tied down to be of it, in metres. */
const OF_IT = 80;
/**
 * `n` of them for a match, as far as there is room. `clear` says whether nothing of the match's own is in the way, and
 * `meet` is where the balloon meet is on the days there is one, which has one of them beside it.
 */
export function berths(
  w: World,
  n: number,
  rnd: () => number,
  clear: (x: number, z: number, room: number) => boolean,
  meet?: { x: number; z: number },
): Berth[] {
  const all = survey(w);
  const fields = all.filter(b => b.field);
  const out: Berth[] = [];
  const good = (b: Berth) =>
    out.every(o => (o.x - b.x) ** 2 + (o.z - b.z) ** 2 > APART * APART) &&
    clear(b.x, b.z, BASKET.half + 2.4) &&
    (b.field || opens(w, b.x, b.z));
  const far = (b: Berth) => (b.x - meet!.x) ** 2 + (b.z - meet!.z) ** 2;
  const by =
    meet &&
    all
      .filter(b => far(b) < OF_IT ** 2)
      .sort((a, b) => far(a) - far(b))
      .find(good);
  if (by) out.push(by);
  if (out.length < n && fields.length && rnd() < FIELD) {
    const b = fields[Math.floor(rnd() * fields.length)];
    if (good(b)) out.push(b);
  }
  for (let i = 0; out.length < n && all.length && i < 200; i++) {
    const b = all[Math.floor(rnd() * all.length)];
    if (good(b)) out.push(b);
  }
  return out;
}

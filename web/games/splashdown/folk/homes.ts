// Finds each of the island's people somewhere to be this match: where they stand at what they do, a crate beside them
// with what they have to give, a bed, and a way to leave by.
import { shuffle } from '../../../kit/math.ts';
import { cast, groundAt, waterAt, type World } from '../../../engine/world.ts';
import { castable, floats, level } from '../parklife/ground.ts';
import type { Spot } from '../parts.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import { isRoad } from '../toys/place.ts';
import { landOf } from '../wildlife/land.ts';
import { CASTS, open, patch, stand } from './ground.ts';
import type { Exit, Home, Person } from './people.ts';

export type Place = Spot & { yaw: number };
/** Room that something else takes up, and nobody is to settle in. */
export type Busy = { x: number; z: number; r: number };
export type Site = {
  work: Place;
  crate: Place;
  bed: Place;
  /**
   * How they leave, and where from: where the balloon stands, the cellar's door is, or the boat lies on the water,
   * facing out. `quay` is where they stand to get in.
   */
  how: Exit;
  out: Place;
  quay: Spot;
  /** Every metre they may walk about on at home, nearest their work first. */
  yard: Spot[];
};
/**
 * How far round where they work they go, how much of it there has to be, in metres, and how many places are tried in
 * one home.
 */
const YARD = 15;
const LEAST = 70;
const TRIES = 5;
const EIGHT = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
const SIXTEEN = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const off = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const ahead = (p: { x: number; z: number }, yaw: number, d: number) => ({
  x: p.x - Math.sin(yaw) * d,
  z: p.z - Math.cos(yaw) * d,
});

/**
 * Whether they would be in among something tall there, such as corn, where nobody would see them. One such thing is
 * only a post.
 */
export function overgrown(w: World, p: Spot, r: number): boolean {
  const { thick } = landOf(w);
  const x0 = Math.floor(p.x - r + w.w / 2);
  const x1 = Math.floor(p.x + r + w.w / 2);
  const z0 = Math.floor(p.z - r + w.d / 2);
  const z1 = Math.floor(p.z + r + w.d / 2);
  let n = 0;
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    for (let x = x0 - 1; x <= x1 + 1; x++) n += thick[z * w.w + x] ?? 0;
  }
  return n > 3;
}
/** The way there is most to be seen from there, over whatever is right in front of them. */
function view(w: World, p: Spot): number {
  let best = 0;
  let far = -1;
  for (const a of SIXTEEN) {
    const h = cast(w, p.x, p.y + 1.7, p.z, -Math.sin(a), -0.05, -Math.cos(a), 70);
    const d = h ? h.dist : 70;
    // The first few metres have to be clear whatever there is behind them.
    if (d > far) {
      far = d;
      best = a;
    }
  }
  return best;
}
/** Where a boat can lie next to somebody standing there, with open water ahead of it for as long as it is in sight. */
function mooring(w: World, p: Spot): Place | null {
  for (const yaw of EIGHT) {
    const at = ahead(p, yaw, 2);
    const top = waterAt(w, at.x, groundAt(w, at.x, at.z) + 0.02, at.z);
    if (top === undefined || p.y - top > 1.6 || p.y < top - 0.2) continue;
    let clear = !cast(w, at.x, top + 0.7, at.z, -Math.sin(yaw), 0, -Math.cos(yaw), 44);
    for (let d = 0; clear && d <= 44; d += 2) {
      for (const side of [-0.8, 0.8]) {
        const q = ahead(at, yaw, d);
        const x = q.x + Math.cos(yaw) * side;
        const z = q.z - Math.sin(yaw) * side;
        const bed = groundAt(w, x, z);
        if (Math.abs(x) > w.w / 2 - 2 || Math.abs(z) > w.d / 2 - 2) break;
        if (bed > top - 0.25 || waterAt(w, x, bed + 0.02, z) !== top) {
          clear = false;
          break;
        }
      }
    }
    if (clear) return { ...at, y: top, yaw };
  }
  return null;
}

/** Somewhere for one of them in one of their homes, or null if there is none that is clear of everything else. */
export function settle(w: World, k: Person, [hx, hz, hr]: Home, busy: readonly Busy[], rnd: () => number): Site | null {
  const from = shuffle(
    [...LOOT, ...CLEARINGS].filter(([x, , z]) => (x - hx) ** 2 + (z - hz) ** 2 < hr * hr),
    rnd,
  ).slice(0, k.water ? TRIES * 2 : TRIES);
  // Only what is anywhere near is asked after, as this is asked of thousands of spots while the server stands still.
  const far = hr + YARD * 2 + 12;
  const about = busy.filter(b => Math.abs(b.x - hx) < far + b.r && Math.abs(b.z - hz) < far + b.r);
  const loot = LOOT.filter(l => Math.abs(l[0] - hx) < far && Math.abs(l[2] - hz) < far);
  const free = (p: Spot, r: number) =>
    about.every(b => off(b, p) > b.r + r) &&
    loot.every(l => Math.abs(l[1] - p.y) > 2 || Math.abs(l[0] - p.x) > r + 0.5 || Math.abs(l[2] - p.z) > r + 0.5) &&
    !isRoad(w, p.x, p.z) &&
    !overgrown(w, p, r);
  for (const [x, y, z] of from) {
    const near = patch(w, { x, y, z }, YARD + 6);
    if (near.length < LEAST) continue;
    let work: Place | null = null;
    if (k.water) {
      for (const p of shuffle([...near], rnd)) {
        if (!free(p, 1.2) || !open(w, p, 14, 0.6)) continue;
        const yaw = EIGHT.find(a => {
          const c = { ...p, yaw: a, out: CASTS };
          return floats(w, c) && castable(w, c);
        });
        if (yaw !== undefined) {
          work = { ...p, yaw };
          break;
        }
      }
    } else {
      for (const p of shuffle([...near], rnd).slice(0, 160)) {
        if (free(p, 2) && level(w, p, 1.9) && open(w, p, 30)) {
          work = { ...p, yaw: view(w, p) };
          break;
        }
      }
    }
    if (!work) continue;
    const at: Place = work;
    const yard = patch(w, at, YARD);
    const taken: Busy[] = [{ x: at.x, z: at.z, r: 0.9 }];
    const face = (p: Spot) => Math.atan2(p.x - at.x, p.z - at.z);
    if (yard.length < LEAST) continue;
    const clear = (p: Spot, r: number) => free(p, r * 0.6) && taken.every(t => off(t, p) > t.r + r);
    /** The first of those that will do, nearest first. */
    const find = (r: number, least: number, more: (p: Spot) => boolean = () => true): Spot | null => {
      for (const p of yard) {
        if (off(p, at) >= least && clear(p, r) && level(w, p, r) && more(p)) {
          taken.push({ x: p.x, z: p.z, r });
          return p;
        }
      }
      return null;
    };
    // Beside them or behind, never between them and what they look at, or whoever comes that way to look at them.
    const past = (p: Spot) => -Math.sin(at.yaw) * (p.x - at.x) - Math.cos(at.yaw) * (p.z - at.z) < 0.6;
    const high = (p: Spot) => open(w, p, 45, 2.6);
    const crate = find(0.7, 1.5, past);
    if (!crate) continue;
    let how = k.leaves;
    let out: Place | null = null;
    let quay: Spot | null = null;
    if (how === 'boat') {
      for (const p of yard) {
        if (off(p, at) > 3.5 && clear(p, 0.6) && (out = mooring(w, p))) {
          quay = p;
          taken.push({ x: p.x, z: p.z, r: 1 });
          break;
        }
      }
    }
    if (!out) {
      // Without water there is always the sky, and without sky there is always down.
      const up = how === 'cellar' ? null : (find(1.3, 4.5, p => past(p) && high(p)) ?? find(1.3, 4.5, high));
      const spot = up ?? find(1.1, 4, past) ?? find(1.1, 4);
      if (!spot) continue;
      how = up ? 'balloon' : 'cellar';
      out = { ...spot, yaw: face(spot) };
      quay = spot;
    }
    const bed = find(1.25, 2.6, past) ?? find(1.25, 2.6);
    if (!bed) continue;
    // All of it faces the way they do, so that from in front it is all to be seen.
    return {
      work: at,
      crate: { ...crate, yaw: at.yaw },
      bed: { ...bed, yaw: at.yaw },
      how,
      out,
      quay: quay!,
      yard: yard.filter(p => stand(w, p.x, p.z, p.y) !== null && taken.every(t => t.r === 0.9 || off(t, p) > t.r)),
    };
  }
  return null;
}

// Where things grow this match. The server looks the land over once, then picks somewhere for each patch from the
// match's own seed. Browsers are sent only the patches, and work out from those where each plant stands.
import { rgb } from '../../../kit/three/color.ts';
import { hash } from '../../../engine/kit.ts';
import { overlaps, type World } from '../../../engine/world.ts';
import type { Season } from '../skies/days.ts';
import { LOOT, PLACES } from '../places.ts';
import { inTheWay } from '../railway/line.ts';
import { DESERT, GRASS, OTHER, ROCK, SAND, SNOW, WOODS, cellAt, depthAt, landOf, type Land } from '../wildlife/land.ts';
import { PATCH, PLANTS, SEASONS, SLOTS, plantOf, type Haunt, type Plant } from './plants.ts';

export type Spot = { x: number; y: number; z: number };
/** One plant of a patch. `n` is its number over the whole island. */
export type Grown = Spot & {
  n: number;
  kind: number;
  ripe: boolean;
  /** Which way it is turned, in radians. */ yaw: number;
  /** Its own number from 0 to 1, for whatever about it differs from its neighbours. */ roll: number;
};

/** Metres kept between two patches, and between two of the same kind. */
const APART = 16;
const SAME = 48;
/** How much room is left round whatever lies about to be picked up, in metres. */
const LEFT = 1.7;
/** How wide a stretch round an animal is looked in for somewhere to grow what it likes, in metres. */
const SMELLS = 56;
/** Spots looked at for each patch. */
const TRIES = 260;
/**
 * How far from every place with a name, and from anything to pick up, a berry has to be that nobody has got round to
 * naming.
 */
const WILD = 14;
const LONELY = 17;
/**
 * The floors of caves that are nobody's way through: roads and the bed of the sea are left out by colour, as nothing
 * else tells them apart.
 */
const PAVED = new Set([
  '#666b76',
  '#f0c94a',
  '#8b8580',
  '#6d7480',
  '#7f8790',
  '#cdbb8a',
  '#b0a585',
  '#5d6872',
  '#6b7780',
]);
/** Needles under pines, still water's bed, and grass on dunes. */
const NEEDLES = '#8f6b45';
const STILL = '#a8a67c';
const DUNE = '#b9c572';

/**
 * Where each place in a patch is, in units of how far apart its plants stand, one round the next like the seeds of a
 * sunflower.
 */
const ROUND: readonly (readonly [number, number])[] = Array.from({ length: SLOTS }, (_, i) => {
  const r = 0.62 * Math.sqrt(i + 0.35);
  const a = i * 2.399963;
  return [Math.round(Math.cos(a) * r * 1000) / 1000, Math.round(Math.sin(a) * r * 1000) / 1000];
});
/** The four sides of a trunk. */
const SIDES = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;

/** Where the plant at one place of a patch stands, whether or not one does. */
export function spotOf(l: Land, kind: number, x: number, z: number, seed: number, slot: number): Spot {
  const p = plantOf(kind);
  if (p.haunt === 'trunk') return { x, y: floor(l, p, x + SIDES[seed & 3][0] * 0.4, z + SIDES[seed & 3][1] * 0.4), z };
  // Turned and mirrored by its seed, and each a little out of place.
  const [u, v] = ROUND[slot];
  const a = (seed & 1 ? u : v) * (seed & 2 ? 1 : -1);
  const b = (seed & 1 ? v : u) * (seed & 4 ? 1 : -1);
  const off = p.apart * 0.42;
  const sx = Math.round((x + a * p.apart + (hash(seed, slot, 31) - 0.5) * off) * 20) / 20;
  const sz = Math.round((z + b * p.apart + (hash(seed, slot, 32) - 0.5) * off) * 20) / 20;
  return { x: sx, y: floor(l, p, sx, sz), z: sz };
}
function floor(l: Land, p: Plant, x: number, z: number) {
  const c = cellAt(l, x, z);
  return c < 0 ? 0 : p.haunt === 'pond' ? Math.max(l.y[c], l.water[c]) : l.y[c];
}

/** Every plant there is, from what was sent. */
export function grown(l: Land, forage: readonly number[]): Grown[] {
  const all: Grown[] = [];
  for (let i = 0; i < forage.length; i += PATCH) {
    const [kind, x, z, seed, up, ripe] = forage.slice(i, i + PATCH);
    for (let s = 0; s < SLOTS; s++) {
      if ((up >> s) & 1) {
        const trunk = plantOf(kind).haunt === 'trunk';
        const [sx, sz] = SIDES[seed & 3];
        all.push({
          ...spotOf(l, kind, x / 20, z / 20, seed, s),
          n: (i / PATCH) * SLOTS + s,
          kind,
          ripe: !!((ripe >> s) & 1),
          yaw: trunk ? Math.atan2(sx, sz) : hash(seed, s, 33) * 6.283,
          roll: hash(seed, s, 34),
        });
      }
    }
  }
  return all;
}

// ---- The land, looked over once
type Survey = {
  /** Every metre each haunt would do for, every one that can be got to, and every one with something flat on it. */ at: Record<
    Haunt,
    Int32Array
  >;
  seen: Uint8Array;
  laid: Uint8Array;
  trunks: readonly (readonly [x: number, z: number, side: number])[];
};
const known = new WeakMap<Land, Survey>();
/** Nothing lies on it, nobody has planted anything there, and no train goes over it. */
const bare = (w: World, l: Land, c: number) =>
  !l.thick[c] &&
  l.head[c] >= 19 &&
  Math.abs(l.y[c] - w.terrain.h[c]) <= 0.01 &&
  !inTheWay((c % l.w) + 0.5 - l.w / 2, l.y[c], Math.floor(c / l.w) + 0.5 - l.d / 2);
/** Whether a metre of ground would do for one that likes such a place. */
function suits(w: World, l: Land, h: Haunt, c: number): boolean {
  const cap = w.terrain.cap[c];
  const of = l.of[c];
  const deep = depthAt(l, c);
  const open = l.head[c] === 255;
  if (!bare(w, l, c)) return false;
  if (h === 'seabed') return open && deep > 1.7 && deep < 4.6 && l.water[c] < 0.3 && l.wide[c] >= 1;
  if (h === 'pond')
    return (
      deep > 0.1 &&
      deep < 1.05 &&
      l.water[c] > 0.3 &&
      (cap === STILL || of === WOODS || of === GRASS) &&
      l.head[c] >= 21
    );
  if (deep > 0) return false;
  switch (h) {
    case 'cave':
      return (
        l.y[c] > -1 &&
        l.head[c] < 110 &&
        !PAVED.has(cap) &&
        w.terrain.lie !== undefined &&
        w.terrain.lie[c] - l.y[c] > 2.2 &&
        l.wide[c] <= 2
      );
    case 'desert':
      return of === DESERT && open && l.wide[c] >= 1;
    case 'meadow':
      return of === GRASS && open && l.wide[c] >= 2;
    case 'wood':
      return of === WOODS && cap !== NEEDLES && l.wide[c] >= 1;
    case 'pines':
      return (cap === NEEDLES || (of === WOODS && l.y[c] > 9)) && l.wide[c] >= 1;
    case 'glade':
      return (of === GRASS || of === WOODS) && l.wide[c] >= 1 && near(l, c, of === GRASS ? WOODS : GRASS, 4);
    case 'snow':
      return of === SNOW && open && l.wide[c] >= 1;
    case 'hedge':
      return of === GRASS && l.wide[c] <= 1 && l.head[c] >= 21;
    case 'dune':
      return (
        (of === SAND || cap === DUNE) &&
        open &&
        l.wide[c] >= 1 &&
        l.y[c] > 0.2 &&
        l.y[c] < 9 &&
        (cap === DUNE || near(l, c, GRASS, 4))
      );
    case 'nowhere':
      return (
        (of === GRASS || of === WOODS || of === ROCK || of === SAND || of === DESERT || of === SNOW) &&
        open &&
        l.wide[c] >= 2
      );
  }
  return false;
}
/** Whether there is any of another sort of ground so many metres off. */
function near(l: Land, c: number, of: number, r: number): boolean {
  for (const [x, z] of [
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ]) {
    if (l.of[c + x + z * l.w] === of) return true;
  }
  return false;
}
/** Every metre that can be walked, waded or swum to, a jump up at a time. */
function reached(w: World, l: Land): Uint8Array {
  const seen = new Uint8Array(l.y.length);
  const todo: number[] = [];
  const add = (c: number) => {
    if (c >= 0 && !seen[c]) {
      seen[c] = 1;
      todo.push(c);
    }
  };
  for (const s of w.scattered) {
    const c = cellAt(l, s.x, s.z);
    if (Math.abs(s.y - l.y[c]) < 0.7) add(c);
  }
  while (todo.length) {
    const c = todo.pop()!;
    const x = c % l.w;
    const up = Math.max(l.y[c], l.water[c] - 0.4) + 1.05;
    if (x > 0 && l.head[c - 1] >= 18 && l.y[c - 1] <= up) add(c - 1);
    if (x < l.w - 1 && l.head[c + 1] >= 18 && l.y[c + 1] <= up) add(c + 1);
    if (c >= l.w && l.head[c - l.w] >= 18 && l.y[c - l.w] <= up) add(c - l.w);
    if (c + l.w < l.y.length && l.head[c + l.w] >= 18 && l.y[c + l.w] <= up) add(c + l.w);
  }
  return seen;
}
/** Marks cells covered by flat boxes from `from` onward in `w.boxes`. */
function markCovered(w: World, l: Land, laid: Uint8Array, from = 0): void {
  for (let idx = from; idx < w.boxes.length; idx++) {
    const b = w.boxes[idx];
    if (Math.max(b.x1 - b.x0, b.z1 - b.z0) < 1 || b.y1 - b.y0 > 0.6) continue;
    const c = cellAt(l, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
    if (c < 0 || b.y0 > l.y[c] + 0.15 || b.y1 < l.y[c] || b.y1 > l.y[c] + 0.35) continue;
    // One that is turned is taken to be as wide as it is long.
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    const r = b.ry ? Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 : 0;
    const wx = Math.max(r, (b.x1 - b.x0) / 2) + 0.4;
    const wz = Math.max(r, (b.z1 - b.z0) / 2) + 0.4;
    for (let k = Math.floor(z - wz); k <= z + wz; k++) {
      for (let i = Math.floor(x - wx); i <= x + wx; i++) {
        const cell = cellAt(l, i + 0.5, k + 0.5);
        if (cell >= 0) laid[cell] = 1;
      }
    }
  }
}
/**
 * Where something lies flat on the ground that can be walked over, as rails and their sleepers, mats and painted lines
 * do.
 */
function covered(w: World, l: Land): Uint8Array {
  const laid = new Uint8Array(l.y.length);
  markCovered(w, l, laid, 0);
  return laid;
}
/**
 * The bark of something with room for a comb on it, out of all that is as thick and as brown as a trunk and has
 * something over it.
 */
function trunks(w: World, l: Land, seen: Uint8Array): Survey['trunks'] {
  const all: [number, number, number][] = [];
  for (const b of w.boxes) {
    const wx = b.x1 - b.x0;
    const wz = b.z1 - b.z0;
    if (
      b.deco ||
      b.hide ||
      b.rx ||
      b.ry ||
      b.rz ||
      wx < 0.5 ||
      wz < 0.5 ||
      wx > 2.6 ||
      wz > 2.6 ||
      Math.abs(wx - wz) > 0.3 ||
      b.y1 - b.y0 < 3 ||
      b.y1 - b.y0 > 26
    )
      continue;
    const [r, g, bl] = rgb(b.c);
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    if (!(r > g * 1.25 && g > bl * 1.1 && r < 0.45)) continue;
    SIDES.forEach(([dx, dz], side) => {
      const c = cellAt(l, x + dx * (wx / 2 + 0.7), z + dz * (wz / 2 + 0.7));
      if (
        c < 0 ||
        !seen[c] ||
        (l.of[c] !== WOODS && l.of[c] !== GRASS) ||
        l.head[c] < 24 ||
        l.head[c] === 255 ||
        depthAt(l, c) > 0 ||
        b.y0 > l.y[c] + 0.4 ||
        b.y1 < l.y[c] + 3
      )
        return;
      all.push([Math.round((x + (dx * wx) / 2) * 20) / 20, Math.round((z + (dz * wz) / 2) * 20) / 20, side]);
    });
  }
  return all;
}
function surveyBase(w: World): Survey {
  const l = landOf(w);
  let s = known.get(l);
  if (s) return s;
  const seen = reached(w, l);
  const laid = covered(w, l);
  const at = {} as Record<Haunt, Int32Array>;
  const some: number[] = [];
  for (let k = 14; k < l.d - 14; k++) {
    for (let i = 14; i < l.w - 14; i++) {
      const c = k * l.w + i;
      if (seen[c] && !laid[c] && bare(w, l, c)) some.push(c);
    }
  }
  for (const h of new Set(PLANTS.map(p => p.haunt))) {
    if (h === 'trunk') {
      at[h] = new Int32Array();
      continue;
    }
    const all: number[] = [];
    const any = h === 'nowhere' || h === 'cave' || h === 'seabed' || h === 'pond';
    for (const c of some) {
      if ((any || l.of[c] !== OTHER) && suits(w, l, h, c)) all.push(c);
    }
    at[h] = Int32Array.from(all);
  }
  known.set(l, (s = { at, seen, laid, trunks: trunks(w, l, seen) }));
  return s;
}
function survey(w: World): Survey {
  if (!w.under || w.under === w) return surveyBase(w);
  const l = landOf(w);
  let s = known.get(l);
  if (s) return s;
  const base = surveyBase(w.under);
  const laid = base.laid.slice();
  markCovered(w, l, laid, w.under.boxes.length);
  known.set(l, (s = { at: base.at, seen: base.seen, laid, trunks: base.trunks }));
  return s;
}

// ---- This match's
/** What else has been put about the island for the match, to be kept clear of: where, and how much room it takes. */
export type Taken = { x: number; z: number; room: number };
/** Somewhere a kind had better be near, if it can: animals live there that have a taste for it. */
export type Lure = (id: string) => readonly { x: number; z: number }[];
/** What grows this match, `PATCH` numbers for each patch: see plants.ts. */
export function sow(
  w: World,
  season: Season,
  rnd: () => number,
  taken: readonly Taken[] = [],
  lure: Lure = () => [],
  only?: readonly string[],
): number[] {
  const l = landOf(w);
  const s = survey(w);
  const when = SEASONS.indexOf(season);
  const out: number[] = [];
  const patches: { kind: number; x: number; z: number }[] = [];
  const clear = (x: number, z: number) =>
    LOOT.every(q => Math.abs(q[0] - x) > LEFT || Math.abs(q[2] - z) > LEFT) &&
    taken.every(t => Math.hypot(t.x - x, t.z - z) > t.room + 0.4);
  // The rarest places are asked for first, as those have the least room to give.
  const order = PLANTS.map((p, kind) => ({ p: p as Plant, kind }))
    .filter(({ p }) => !only || only.includes(p.id))
    .sort((a, b) => room(s, a.p) - room(s, b.p));
  for (const { p, kind } of order) {
    // A kind that has a few patches may have one fewer or one more.
    const usual = p.patches[when];
    const n = usual < 2 || only ? usual || (only ? 1 : 0) : usual + Math.floor(rnd() * 3) - 1;
    const wanted = lure(p.id);
    for (let i = 0; i < n; i++) {
      let best: { x: number; z: number; seed: number; up: number } | null = null;
      let least = Infinity;
      let found = 0;
      for (let t = 0; t < TRIES && found < (i || !wanted.length ? 1 : 4); t++) {
        const seed = Math.floor(rnd() * 65536);
        let x: number;
        let z: number;
        let up = 1;
        let side = seed;
        if (p.haunt === 'trunk') {
          if (!s.trunks.length) break;
          [x, z, side] = s.trunks[Math.floor(rnd() * s.trunks.length)];
          side += (seed >> 2) * 4;
        } else {
          const all = s.at[p.haunt];
          if (!all.length) break;
          let c = all[Math.floor(rnd() * all.length)];
          // The first of them is within smelling distance of whoever likes it, if there is anywhere.
          if (!i && wanted.length && t < TRIES * 0.7) {
            const q = wanted[Math.floor(rnd() * wanted.length)];
            c = cellAt(l, q.x + (rnd() - 0.5) * SMELLS, q.z + (rnd() - 0.5) * SMELLS);
            if (c < 0 || !s.seen[c] || !suits(w, l, p.haunt, c)) continue;
          }
          x = (c % l.w) - l.w / 2 + 0.5;
          z = Math.floor(c / l.w) - l.d / 2 + 0.5;
        }
        if (patches.some(q => Math.hypot(q.x - x, q.z - z) < (q.kind === kind ? SAME : APART))) continue;
        if (
          p.haunt === 'nowhere' &&
          (PLACES.some(q => !q.sea && Math.hypot(q.x - x, q.z - z) < q.r + WILD) ||
            LOOT.some(q => Math.hypot(q[0] - x, q[2] - z) < LONELY))
        )
          continue;
        if (p.haunt !== 'trunk') {
          const many = p.many[0] + Math.floor(rnd() * (p.many[1] - p.many[0] + 1));
          let has = 0;
          up = 0;
          for (let k = 0; k < SLOTS && has < many; k++) {
            const q = spotOf(l, kind, x, z, side, k);
            const c = cellAt(l, q.x, q.z);
            if (
              c < 0 ||
              s.laid[c] ||
              !suits(w, l, p.haunt, c) ||
              !clear(q.x, q.z) ||
              overlaps(w, q.x - 0.12, q.y + 0.05, q.z - 0.12, q.x + 0.12, q.y + 0.6, q.z + 0.12)
            )
              continue;
            up |= 1 << k;
            has++;
          }
          if (has < p.many[0]) continue;
        } else if (!clear(x, z)) continue;
        found++;
        const far = wanted.length ? Math.min(...wanted.map(q => Math.hypot(q.x - x, q.z - z))) : 0;
        if (far < least) {
          least = far;
          best = { x, z, seed: side, up };
        }
      }
      if (!best) continue;
      patches.push({ kind, x: best.x, z: best.z });
      let ripe = 0;
      let some = false;
      for (let k = 0; k < SLOTS; k++) {
        if ((best.up >> k) & 1 && rnd() < (only ? Math.max(0.7, p.ripe[when]) : p.ripe[when])) {
          ripe |= 1 << k;
          some = true;
        }
      }
      // There is always one, where any are.
      if (!some && p.ripe[when]) ripe = best.up & -best.up;
      out.push(kind, Math.round(best.x * 20), Math.round(best.z * 20), best.seed, best.up, ripe);
    }
  }
  return out;
}
const room = (s: Survey, p: Plant) => (p.haunt === 'trunk' ? s.trunks.length : s.at[p.haunt].length);

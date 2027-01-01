// Where things grow this match. The server looks the land over once, then picks somewhere for each patch from the
// match's own seed. Browsers are sent only the patches, and work out from those where each plant stands.
import { hash } from '../../../engine/kit.ts';
import { overlaps, type World } from '../../../engine/world.ts';
import { chartOf } from '../chart.ts';
import type { Season } from '../skies/days.ts';
import { cellAt, landOf, type Land } from '../wildlife/land.ts';
import { SIDES, suits, survey, surveyInSteps, type Survey } from './haunts.ts';
import { PATCH, PLANTS, SEASONS, SHADOW, SLOTS, plantOf, type Plant } from './plants.ts';

type Spot = { x: number; y: number; z: number };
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
 * Where each place in a patch is, in units of how far apart its plants stand, one round the next like the seeds of a
 * sunflower.
 */
const ROUND: readonly (readonly [number, number])[] = Array.from({ length: SLOTS }, (_, i) => {
  const r = 0.62 * Math.sqrt(i + 0.35);
  const a = i * 2.399963;
  return [Math.round(Math.cos(a) * r * 1000) / 1000, Math.round(Math.sin(a) * r * 1000) / 1000];
});
/** Leave room for the roots and the shadow. Sea grapes and frogbit have no shadow. */
export const rootRadius = (kind: number) => (SHADOW[PLANTS[kind].id] ?? 0.72) / 2;

/** Does the entire base rest on the same surface? A plant can straddle a step even with its stem in the clear. */
function level(l: Land, surface: ArrayLike<number>, { x, y, z }: Spot, r: number) {
  for (let j = Math.floor(z - r + 1e-6); j < z + r - 1e-6; j++) {
    for (let i = Math.floor(x - r + 1e-6); i < x + r - 1e-6; i++) {
      const c = cellAt(l, i + 0.5, j + 0.5);
      if (c < 0 || Math.abs(surface[c] - y) > 0.01) return false;
    }
  }
  return true;
}

/** Where the plant at one place of a patch stands, whether or not one does. */
function spotOf(l: Land, kind: number, x: number, z: number, seed: number, slot: number): Spot {
  const p = plantOf(kind);
  if (p.haunt === 'trunk') return { x, y: floor(l, p, x + SIDES[seed & 3][0] * 0.4, z + SIDES[seed & 3][1] * 0.4), z };
  // Turned and mirrored by its seed, and each a little out of place.
  const [u, v] = ROUND[slot];
  const a = (seed & 1 ? u : v) * (seed & 2 ? 1 : -1);
  const b = (seed & 1 ? v : u) * (seed & 4 ? 1 : -1);
  const off = p.apart * 0.42;
  const sx = Math.round((x + a * p.apart + (hash(seed, slot, 31) - 0.5) * off) * 20) / 20;
  const sz = Math.round((z + b * p.apart + (hash(seed, slot, 32) - 0.5) * off) * 20) / 20;
  const spot = { x: sx, y: floor(l, p, sx, sz), z: sz };
  // Tuck small plants back onto their own step. Both ends of the game reconstruct the same position from the patch.
  const r = rootRadius(kind);
  if (r <= 0.5 && !level(l, p.haunt === 'pond' ? l.water : l.y, spot, r)) {
    const inside = (v: number) => Math.max(Math.floor(v) + r, Math.min(Math.floor(v) + 1 - r, v));
    spot.x = inside(sx);
    spot.z = inside(sz);
  }
  return spot;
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

// ---- This match's
/** What else has been put about the island for the match, to be kept clear of: where, and how much room it takes. */
export type Taken = { x: number; z: number; room: number };
/** Somewhere a kind had better be near, if it can: animals live there that have a taste for it. */
export type Lure = (id: string) => readonly { x: number; z: number }[];
/** What grows this match, `PATCH` numbers for each patch: see plants.ts. A step for each kind. */
export function* sow(
  w: World,
  season: Season,
  rnd: () => number,
  taken: readonly Taken[] = [],
  lure: Lure = () => [],
  only?: readonly string[],
): Generator<void, number[]> {
  yield* surveyInSteps(w);
  return yield* new Sower(w, rnd, taken).sow(SEASONS.indexOf(season), lure, only);
}
/** Somewhere for a patch, and by bits which of its places something grows at. */
type Bed = { x: number; z: number; seed: number; up: number };
class Sower {
  private readonly w: World;
  private readonly land: Land;
  private readonly survey: Survey;
  private readonly rnd: () => number;
  private readonly taken: readonly Taken[];
  private readonly patches: { kind: number; x: number; z: number }[] = [];
  constructor(w: World, rnd: () => number, taken: readonly Taken[]) {
    this.w = w;
    this.land = landOf(w);
    this.survey = survey(w);
    this.rnd = rnd;
    this.taken = taken;
  }
  private below(n: number) {
    return Math.floor(this.rnd() * n);
  }
  /** How many places there are that one likes. */
  private room({ haunt }: Plant) {
    return haunt === 'trunk' ? this.survey.trunks.length : this.survey.at[haunt].length;
  }

  *sow(when: number, lure: Lure, only?: readonly string[]): Generator<void, number[]> {
    const out: number[] = [];
    // The rarest places are asked for first, as those have the least room to give.
    const order = PLANTS.map((p, kind) => ({ p: p as Plant, kind }))
      .filter(({ p }) => !only || only.includes(p.id))
      .sort((a, b) => this.room(a.p) - this.room(b.p));
    for (const { p, kind } of order) {
      yield;
      const wanted = lure(p.id);
      const share = only ? Math.max(0.7, p.ripe[when]) : p.ripe[when];
      const patches = this.patchesOf(p.patches[when], !!only);
      for (let i = 0; i < patches; i++) {
        const bed = yield* this.find(p, kind, wanted, !i);
        if (!bed) continue;
        this.patches.push({ kind, x: bed.x, z: bed.z });
        let ripe = this.ripen(bed.up, share);
        // There is always one, where any are.
        if (!ripe && p.ripe[when]) ripe = bed.up & -bed.up;
        out.push(kind, Math.round(bed.x * 20), Math.round(bed.z * 20), bed.seed, bed.up, ripe);
      }
    }
    return out;
  }
  /** A kind that has a few patches may have one fewer or one more. One that is asked for has one at the least. */
  private patchesOf(usual: number, asked: boolean) {
    if (asked) return usual || 1;
    return usual < 2 ? usual : usual + this.below(3) - 1;
  }
  private ripen(up: number, share: number) {
    let ripe = 0;
    for (let k = 0; k < SLOTS; k++) {
      if ((up >> k) & 1 && this.rnd() < share) ripe |= 1 << k;
    }
    return ripe;
  }

  /** Somewhere for a patch, as near as can be to whoever likes it: the best of four for its first, if anyone does. */
  private *find(p: Plant, kind: number, wanted: ReturnType<Lure>, first: boolean): Generator<void, Bed | null> {
    const enough = first && wanted.length ? 4 : 1;
    let best: Bed | null = null;
    let least = Infinity;
    for (let t = 0, found = 0; t < TRIES && found < enough; t++) {
      if (t % 16 === 15) yield;
      const seed = this.below(65536);
      if (!this.room(p)) break;
      // The first of them is within smelling distance of whoever likes it, if there is anywhere.
      const smelt = first && t < TRIES * 0.7 ? wanted : [];
      const at = p.haunt === 'trunk' ? this.onTrunk(seed) : this.onGround(p, seed, smelt);
      if (!at || this.isCrowded(kind, at.x, at.z) || (p.haunt === 'nowhere' && !isLonely(this.w, at.x, at.z))) continue;
      const up = p.haunt === 'trunk' ? Number(this.isClear(at.x, at.z)) : this.fill(p, kind, at);
      if (!up) continue;
      found++;
      const far = wanted.length ? Math.min(...wanted.map(q => Math.hypot(q.x - at.x, q.z - at.z))) : 0;
      if (far < least) {
        least = far;
        best = { ...at, up };
      }
    }
    return best;
  }
  private onTrunk(seed: number) {
    const { trunks } = this.survey;
    const [x, z, side] = trunks[this.below(trunks.length)];
    return { x, z, seed: side + (seed >> 2) * 4 };
  }
  private onGround(p: Plant, seed: number, smelt: ReturnType<Lure>) {
    const { land: l, survey: s } = this;
    const all = s.at[p.haunt as Exclude<Plant['haunt'], 'trunk'>];
    let c = all[this.below(all.length)];
    if (smelt.length) {
      const q = smelt[this.below(smelt.length)];
      c = cellAt(l, q.x + (this.rnd() - 0.5) * SMELLS, q.z + (this.rnd() - 0.5) * SMELLS);
      if (c < 0 || !s.seen[c] || !suits(this.w, l, p.haunt, c)) return null;
    }
    // Vary the centre within the metre, especially on narrow cave floors with few suitable cells.
    // Use the same five-centimetre steps that go out to browsers.
    const shift = (i: number) => Math.round((hash(seed, i, 34) - 0.5) * 8) / 20;
    return { x: (c % l.w) - l.w / 2 + 0.5 + shift(0), z: Math.floor(c / l.w) - l.d / 2 + 0.5 + shift(1), seed };
  }
  /** Whether another patch is too near, more so if it is of the same kind. */
  private isCrowded(kind: number, x: number, z: number) {
    return this.patches.some(q => Math.hypot(q.x - x, q.z - z) < (q.kind === kind ? SAME : APART));
  }
  /** Whether nothing else has a use for a place, or lies there. */
  private isClear(x: number, z: number, room = 0.4) {
    return (
      chartOf(this.w).loot.every(q => Math.abs(q[0] - x) > LEFT || Math.abs(q[2] - z) > LEFT) &&
      this.taken.every(t => Math.hypot(t.x - x, t.z - z) > t.room + room)
    );
  }
  /** Which places of a patch something grows at, or 0 if there is no room for enough of it. */
  private fill(p: Plant, kind: number, at: { x: number; z: number; seed: number }) {
    const { w, land: l } = this;
    const many = p.many[0] + this.below(p.many[1] - p.many[0] + 1);
    const r = rootRadius(kind);
    // A deck could be level with the bank beside it. Roots still belong in the soil.
    const surface = p.haunt === 'pond' ? l.water : w.terrain.h;
    const placed: Spot[] = [];
    let up = 0;
    for (let k = 0; k < SLOTS && placed.length < many; k++) {
      const q = spotOf(l, kind, at.x, at.z, at.seed, k);
      const c = cellAt(l, q.x, q.z);
      if (c < 0 || this.survey.laid[c] || !suits(w, l, p.haunt, c) || !this.isClear(q.x, q.z, Math.max(0.4, r)))
        continue;
      if (!level(l, surface, q, r) || overlaps(w, q.x - r, q.y + 0.05, q.z - r, q.x + r, q.y + 0.6, q.z + r)) continue;
      if (placed.some(b => Math.hypot(b.x - q.x, b.z - q.z) < p.apart * 0.55)) continue;
      up |= 1 << k;
      placed.push(q);
    }
    return placed.length < p.many[0] ? 0 : up;
  }
}
/** Whether it is as far as can be from every place with a name, and from anything to pick up. */
const isLonely = (w: World, x: number, z: number) =>
  !chartOf(w).places.some(q => !q.sea && Math.hypot(q.x - x, q.z - z) < q.r + WILD) &&
  !chartOf(w).loot.some(q => Math.hypot(q[0] - x, q[2] - z) < LONELY);

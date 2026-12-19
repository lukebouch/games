// How a hit bends a car: where the metal goes in, what breaks or comes off, and how much of the engine it costs.
// Physics works out how hard each car was hit and where; this decides what that does. Same rules as physics.ts: nothing but
// what it is given, so every screen bends every car the same way.
import { BINS, DETACH, LOOSE, MASS, MOST_CRUSH, OUTLINE, PART, PARTS, PART_AT, binAngle, crushAt, zoneAt, type Car, type Zone } from './car.ts';
import { clamp } from '../../kit/math.ts';

/** How readily each part of the body gives, against what hit it. The car that gives more takes more of the hit's energy. */
const GIVE: Record<Zone, number> = { front: 0.7, frontCorner: 0.85, side: 1, rearCorner: 1.05, rear: 1.2 };
/** How much each kind of thing a car can hit gives. Tyres and hay soak a hit up; concrete doesn't. */
export const WALL_GIVE = { concrete: 0.4, fence: 0.8, tyres: 1.3, pole: 0.35, island: 0.5, bale: 4 } as const;
/** Engine percent for each kJ a zone soaks up. The nose is a reinforced ram, the doors are the driver's lap. */
const ENGINE: Record<Zone, number> = { front: 0.15, frontCorner: 0.55, side: 0.85, rearCorner: 0.32, rear: 0.22 };
/** kJ to push the metal in a metre, where it is hit. Doors are thin, the nose has the frame rails behind it. */
const STIFF: Record<Zone, number> = { front: 250, frontCorner: 190, side: 115, rearCorner: 150, rear: 165 };
/** How much each kJ costs the radiator, which sits right behind the nose. */
const RADIATOR: Partial<Record<Zone, number>> = { front: 0.0055, frontCorner: 0.003 };
/** How quickly each part goes, per kJ near it, and how far round from the hit it still feels it (metres). */
const WEAR: Record<string, number> = { bumper: 0.006, hood: 0.0045, trunk: 0.0075, door: 0.014, wheel: 0.011, glass: 0.016, light: 0.06 };
/** What each part that comes off weighs. */
const WEIGHT: Record<string, number> = { bumper: 35, hood: 25, trunk: 20, door: 28, wheel: 25 };
const kindOf = (name: string) => name.replace(/(F|R|FL|FR|RL|RR|L|Rt)$/, '');
const KIND = PARTS.map(kindOf);
/** Hits softer than this, in kJ for one car, are a nudge and do nothing. */
export const NUDGE = 1.2;
/** Below this much engine, every hit takes up to 1 + FRAIL_MORE times as much. */
const FRAIL = 0.15, FRAIL_MORE = 1.5;
/** How much engine a kilojoule takes, all round. */
const HARD = 1.45;

/** What a car weighs, less whatever has fallen off it. */
export function massOf(c: Car) {
  let m = MASS;
  for (const p of DETACH) if (c.parts[p] <= 0) m -= WEIGHT[KIND[p]];
  return m;
}
/** How readily a car gives where it is hit, from a point in its own frame. */
export const giveAt = (lx: number, ly: number) => GIVE[zoneAt(Math.atan2(ly, lx))];

/** Crush near the nose, as the deepest of its five middle bins. Past about half a metre, front hits reach the engine. */
export function noseCrush(c: Car) { let m = 0; for (const i of [BINS - 2, BINS - 1, 0, 1, 2]) m = Math.max(m, c.crush[i]); return m; }

export type Broke = { e: 'part' | 'glass'; part: number; lx: number; ly: number; lz: number; push: number };
/**
 * Hits a car with `kj` of energy at a point in its own frame (lx, ly). `narrow` is a corner or post rather than something flat.
 * Bends the body, wears parts, and takes engine. Gives back the engine percent taken, and what broke or came off.
 */
export function impact(c: Car, lx: number, ly: number, kj: number, narrow: boolean, scale: number): { n: number; broke: Broke[] } {
  const broke: Broke[] = [];
  kj *= scale;
  if (kj < NUDGE) return { n: 0, broke };
  const at = Math.atan2(ly, lx), zone = zoneAt(at);
  // ---- the metal goes in ----
  const f = (at / (2 * Math.PI) * BINS + BINS) % BINS, sigma = narrow ? 0.95 : 2.1, before = crushAt(c.crush, at), cap = MOST_CRUSH(Math.round(f) % BINS);
  // A narrow hit puts all of it in one place; a broad one spreads the same work over more metal, so it goes in less deep.
  const depth = kj / STIFF[zone] * (narrow ? 1.35 : 0.85);
  for (let i = 0; i < BINS; i++) {
    let d = Math.abs(i - f); d = Math.min(d, BINS - d);
    if (d > sigma * 3.5) continue;
    const most = MOST_CRUSH(i), room = 1 - c.crush[i] / most;
    // Metal already crumpled is stiffer: what's left to push in shrinks as it nears the most it can go.
    c.crush[i] = Math.min(most, c.crush[i] + depth * Math.exp(-d * d / (2 * sigma * sigma)) * Math.pow(Math.max(0, room), 1.4));
  }
  // ---- the engine ----
  // Once the nose has folded up, or the metal where it lands has no more give, the hit goes on into the engine.
  const full = clamp(before / cap, 0, 1);
  let rate = ENGINE[zone] + 0.55 * full * full;
  if (zone === 'front' || zone === 'frontCorner') rate += 1 * clamp((noseCrush(c) - 0.5) / 0.4, 0, 1);
  // An engine on its last legs gives up more easily.
  rate *= 1 + FRAIL_MORE * clamp((FRAIL - c.engine) / FRAIL, 0, 1);
  const n = Math.min(c.engine * 100, kj * rate * HARD);
  c.engine = Math.max(0, c.engine - n / 100);
  const rad = RADIATOR[zone];
  if (rad) c.radiator = Math.max(0, c.radiator - kj * rad);
  // ---- the parts near it ----
  const reach = narrow ? 0.9 : 1.35;
  for (let p = 0; p < PARTS.length; p++) {
    if (c.parts[p] <= 0) continue;
    const kind = KIND[p], [px, py, pz] = PART_AT[PARTS[p]];
    // Bumper-high hits reach glass less.
    const d2 = (px - lx) ** 2 + (py - ly) ** 2 + (kind === 'glass' ? 0.35 : 0) + (kind === 'hood' || kind === 'trunk' ? 0.15 : 0);
    let wear = kj * WEAR[kind] * Math.exp(-d2 / (2 * reach * reach));
    // Glass goes when the body round it is pushed in far enough to twist the frame.
    if (kind === 'glass') { const a = Math.atan2(py, px), bent = crushAt(c.crush, a) / MOST_CRUSH(Math.round(a / (2 * Math.PI) * BINS + BINS) % BINS); if (bent > 0.55) wear += 1; }
    if (wear < 0.004) continue;
    const was = c.parts[p];
    c.parts[p] = Math.max(0, was - wear);
    if (c.parts[p] <= 0.02) {
      c.parts[p] = 0;
      broke.push({ e: DETACH.includes(p) ? 'part' : 'glass', part: p, lx: px, ly: py, lz: pz, push: Math.sqrt(kj) * 0.45 });
    }
  }
  return { n, broke };
}

/** A hard landing: wheels and the roof take it. Gives back the engine percent taken. */
export function landing(c: Car, speed: number, scale: number): number {
  const hard = (speed - 5.5) * scale;
  if (hard <= 0) return 0;
  for (const p of [PART.wheelFL, PART.wheelFR, PART.wheelRL, PART.wheelRR]) if (c.parts[p] > 0) c.parts[p] = Math.max(0.03, c.parts[p] - hard * 0.045);
  c.roof = Math.min(1, c.roof + Math.max(0, hard - 2) * 0.05);
  const n = Math.min(c.engine * 100, hard * 1.6);
  c.engine = Math.max(0, c.engine - n / 100);
  return n;
}

/** How bent a part is: 0 as new, 1 gone. A part below LOOSE hangs. */
export const bent = (c: Car, p: number) => 1 - c.parts[p];
export const hanging = (c: Car, p: number) => c.parts[p] > 0 && c.parts[p] < LOOSE;
/** Which way round the body a bin faces, for drawing. */
export const binFacing = (i: number) => ({ a: binAngle(i), ...OUTLINE[i] });

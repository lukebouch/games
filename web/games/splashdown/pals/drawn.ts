// One pal as it is drawn, whichever kind it is: how it holds itself, and the paint it wears.
import type { Rig } from '../../../kit/three/rig.ts';
import { body, type Look } from './body.ts';
import { BUILDS, TRIMS } from './coats.ts';
import type { Pal } from './go.ts';
import { coatOf, trimOf } from './kinds.ts';
import { moves, newMoves, type About, type Moves } from './moves.ts';
import { fusses, newWee, wee, type Wee } from './wee.ts';

export type Drawn = { m: Moves; w: Wee; /** The paint on it, and which of that is on its shoulders and which behind. */ coat: readonly number[]; was: readonly number[]; front: number[]; back: number[] };
export const newDrawn = (): Drawn => ({ m: newMoves(), w: newWee(), coat: [], was: [], front: [], back: [] });
const kindIn = (look: number) => BUILDS[look & 7], buildOf = (look: number) => { const all = kindIn(look); return all ? all[Math.min(coatOf(look), all.length - 1)] : null; };
/** Eases it toward whatever it is doing, `dt` seconds on. */
export function settlePal(d: Drawn, p: Pal, about: About, dt: number, look: number) {
  const b = buildOf(look);
  if (b) moves(d.m, p, about, dt, b.hip, b.out); else fusses(d.w, p, about, dt);
  if (d.coat !== d.was) {
    // Where along it each splat is: 8 of them to its shoulders, and 8 to its hips. What hit it in front or behind goes at that end.
    d.was = d.coat; d.front = []; d.back = [];
    for (const n of d.coat) { const side = n >> 5 & 7, u = n >> 8 & 15, first = side === 4 || side !== 3 && u < 8; (first ? d.front : d.back).push(side > 2 ? n : n & ~(15 << 8) | (first ? u * 2 : (u - 8) * 2 & 15) << 8); }
  }
}
const LOOK: Look = { n: 0, t: 0, far: 0, front: [], back: [], paint: () => '#fff', trim: '#fff', hark: null };
/** Draws it with the rig where its chest is, on the ground, facing north. `hark` is the way its ears are turned, from that way, and `brings` draws what is in its mouth. */
export function drawPal(r: Rig, d: Drawn, p: Pal, about: About, look: number, far: number, t: number, paint: (c: number) => string, hark: number | null, brings: ((r: Rig) => void) | null) {
  const b = buildOf(look);
  LOOK.n = p.n; LOOK.t = t; LOOK.far = far; LOOK.front = d.front; LOOK.back = d.back; LOOK.paint = paint; LOOK.trim = TRIMS[trimOf(look) % TRIMS.length]; LOOK.hark = hark; LOOK.brings = brings ?? undefined;
  if (b) body(r, d.m, p, LOOK, b); else wee(r, d.w, p, LOOK, about, coatOf(look));
}

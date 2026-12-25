// One pal as it is drawn, whichever kind it is, and how dark its coat is once it is wet.
import type { Put, Rig } from '../../../kit/three/rig.ts';
import { GLINT } from '../wildlife/bones.ts';
import { body, type Look } from './body.ts';
import { BUILDS, TRIMS } from './coats.ts';
import type { Pal } from './pal.ts';
import { coatOf, trimOf } from './kinds.ts';
import { moves, newMoves, type About, type Moves } from './moves.ts';
import { fusses, newWee, wee, type Wee } from './wee.ts';

export type Drawn = { moves: Moves; wee: Wee };
export const newDrawn = (): Drawn => ({ moves: newMoves(), wee: newWee() });
const buildOf = (look: number) => {
  const all = BUILDS[look & 7];
  return all ? all[Math.min(coatOf(look), all.length - 1)] : null;
};
/** Eases it toward whatever it is doing, `dt` seconds on. */
export function settlePal(d: Drawn, p: Pal, about: About, dt: number, look: number) {
  const b = buildOf(look);
  if (b) moves(d.moves, p, about, dt, b.hip, b.out);
  else fusses(d.wee, p, about, dt);
}
/** Every colour there is on one, a little wet and more so, worked out once each. */
const DAMP = [new Map<string, string>(), new Map<string, string>(), new Map<string, string>()];
function soggy(c: string, how: number): string {
  if (c === GLINT) return c;
  let to = DAMP[how].get(c);
  if (to === undefined) {
    const n = parseInt(c.slice(1).length === 3 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16);
    const k = 1 - 0.14 * (how + 1);
    const mean = ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 3;
    const part = (v: number) => Math.round((v * 0.9 + mean * 0.1) * k);
    DAMP[how].set(
      c,
      (to =
        '#' +
        ((1 << 24) | (part(n >> 16) << 16) | (part((n >> 8) & 255) << 8) | Math.min(255, part(n & 255) + 5 * (how + 1)))
          .toString(16)
          .slice(1)),
    );
  }
  return to;
}
/** How the rig puts a box, while it is made to do so in colours that are wet through. */
let put: Put;
const WET: readonly Put[] = [0, 1, 2].map(how => (m, w, h, d, c) => put(m, w, h, d, soggy(c, how)));
/**
 * Draws it with the rig where its chest is, on the ground, facing north. `code` is how it looks (kinds.ts lookOf), and
 * the rest of `look` is filled in by whoever draws it.
 */
export function drawPal(r: Rig, d: Drawn, p: Pal, about: About, code: number, look: Look) {
  const build = buildOf(code);
  const how = Math.ceil(p.damp * 3 - 0.15) - 1;
  look.n = p.n;
  look.t = about.t;
  look.damp = p.damp;
  look.trim = TRIMS[trimOf(code) % TRIMS.length];
  put = r.put;
  if (how >= 0) r.put = WET[Math.min(2, how)];
  if (build) body(r, d.moves, p, look, build);
  else wee(r, d.wee, p, look, about, coatOf(code));
  r.put = put;
}
/**
 * What a raccoon brings, held in its teeth: a bundle in a spotted cloth, as nobody is to know what it is until it is
 * put down.
 */
export const bundle = (r: Rig) => {
  r.push()
    .move(0, -0.09, -0.27)
    .rz(0.1)
    .box(0.2, 0.17, 0.18, '#e2473f')
    .box(0.09, 0.07, 0.08, '#c93a33', 0, 0.11, 0)
    .box(0.204, 0.045, 0.05, '#fff6e6', 0, 0.02, 0.03)
    .box(0.05, 0.045, 0.184, '#fff6e6', -0.04, -0.04, 0)
    .pop();
};

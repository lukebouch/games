// A pirate's chest that opens, and the golden key, A chest's front is to the south (+z), its hinge along the back.
import type { Rig } from '../../../kit/three/rig.ts';
import { hoop } from '../round.ts';

type Look = { boards: readonly [string, string, string]; band: string; lit: string; stud: string; lining: string; foot: string };
const WOOD: Look = { boards: ['#8a5238', '#9c6244', '#7a4630'], band: '#5f6878', lit: '#8d97a8', stud: '#e0b04a', lining: '#4b2c22', foot: '#3b4152' };
const GILT: Look = { boards: ['#a3243a', '#b83148', '#8c1c30'], band: '#ffc21a', lit: '#ffe07a', stud: '#fff2b8', lining: '#5c1424', foot: '#d9930f' };
const GEMS = ['#38c6f4', '#4fd06a', '#ff5a7a'], COIN = '#ffc93c', PALE = '#ffe79a', DARK = '#1f1613';
/** How high its sides are, and how far out from the wood its iron stands. */
const SIDE = 0.5, W = 1.3, D = 0.8;
/** How far back the lid leans once it is open, in radians. */
export const WIDE = 1.85;

function body(r: Rig, l: Look, gilded: boolean, near: boolean) {
  // Front, back and ends of one dark board and one lighter, round a hollow.
  for (const [y, h, c] of [[0.04, 0.25, l.boards[0]], [0.27, 0.22, l.boards[1]]] as const) {
    r.up(W - 0.04, h, 0.07, c, 0, y, D / 2 - 0.045).up(W - 0.04, h, 0.07, c, 0, y, -D / 2 + 0.045);
    for (const s of [-1, 1]) r.up(0.07, h, D - 0.1, c, s * (W / 2 - 0.045), y, 0);
  }
  r.up(W - 0.12, 0.06, D - 0.12, l.lining, 0, 0.03, 0);
  // A rim along the top, bands up the front, and irons at the corners.
  for (const s of [-1, 1]) {
    r.up(W + 0.02, 0.07, 0.09, l.band, 0, SIDE - 0.06, s * (D / 2 - 0.035)).up(0.09, 0.07, D - 0.1, l.band, s * (W / 2 - 0.035), SIDE - 0.06, 0);
    r.up(0.14, SIDE, 0.04, l.band, s * 0.38, 0.02, D / 2).up(0.14, SIDE, 0.04, l.band, s * 0.38, 0.02, -D / 2);
    for (const e of [-1, 1]) r.push().move(s * (W / 2 - 0.06), 0.06, e * (D / 2 - 0.06)).ball(0.19, 0.16, 0.19, l.foot).pop().pill(0.11, SIDE, 0.11, l.band, s * (W / 2 - 0.045), 0.02 + SIDE / 2, e * (D / 2 - 0.045));
    if (!near) continue;
    for (const y of [0.14, 0.34]) r.ball(0.07, 0.07, 0.05, l.stud, s * 0.38, y, D / 2 + 0.02);
    // A ring to lift it by at each end.
    r.pill(0.05, 0.06, 0.26, l.lit, s * (W / 2 + 0.03), 0.27, 0);
    if (gilded) r.ball(0.13, 0.13, 0.07, GEMS[s > 0 ? 0 : 1], s * 0.55, 0.25, D / 2 + 0.005);
  }
}
/** The lid from its hinge, reaching south, up to a round top. */
function lid(r: Rig, l: Look, gilded: boolean, near: boolean, open: boolean) {
  r.push().move(0, 0.15, D / 2).soft(W, 0.32, D, l.boards[1], 0, 0, 0, 1, 0.82);
  for (const s of [-1, 1]) r.soft(0.14, 0.35, D + 0.04, l.band, s * 0.38, 0, 0, 1, 0.84).soft(0.1, 0.33, D + 0.02, l.band, s * (W / 2 - 0.05), -0.01, 0, 1, 0.84);
  r.pop().up(W + 0.02, 0.07, D + 0.02, l.band, 0, 0, D / 2);
  if (open) r.box(W - 0.16, 0.02, D - 0.16, l.lining, 0, -0.005, D / 2);
  if (gilded) r.can(0.26, 0.07, 0.26, l.lit, 0, 0.32, D / 2).ball(0.18, 0.18, 0.18, GEMS[2], 0, 0.38, D / 2);
  // The hasp that comes down over the lock.
  r.soft(0.2, 0.18, 0.06, l.lit, 0, 0.02, D + 0.02, 0.8);
}
/** Coins heaped in it, `full` of the way up. */
function coins(r: Rig, full: number) {
  const h = 0.06 + 0.26 * full;
  r.soft(W - 0.18, h + 0.08, D - 0.18, COIN, 0, 0.06 + h / 2, 0, 0.9);
  for (let i = 0; i < 7; i++) { const x = ((i * 0.37) % 1 - 0.5) * (W - 0.4), z = ((i * 0.61) % 1 - 0.5) * (D - 0.36); r.push().move(x, 0.1 + h + 0.015, z).ry(i).rx(0.4 * (i % 3 - 1)).can(0.2, 0.05, 0.2, i % 3 ? '#e8a92a' : PALE).pop(); }
}
/** Standing at the rig. `open` is how far its lid is, 0 to 1 and a little over, and `full` how much is still in it. */
export function chest(r: Rig, gilded: boolean, open: number, full: number, near: boolean) {
  const l = gilded ? GILT : WOOD;
  body(r, l, gilded, near);
  if (open > 0.02 && near) coins(r, full);
  // The lock, with a keyhole big enough to say what it wants.
  const k = gilded ? 1.35 : 1;
  r.soft(0.26 * k, 0.27 * k, 0.06, gilded ? l.lit : l.band, 0, 0.34, D / 2 + 0.025, 0.8);
  if (near) r.ball(0.09 * k, 0.09 * k, 0.03, DARK, 0, 0.37, D / 2 + 0.05).box(0.045 * k, 0.13 * k, 0.03, DARK, 0, 0.32, D / 2 + 0.048);
  r.push().move(0, SIDE, -D / 2).rx(-open * WIDE); lid(r, l, gilded, near, open > 0.02); r.pop();
}
/** The key by the middle of its shaft, standing on its teeth, `k` times as big as one that goes in a lock. */
export function key(r: Rig, k = 1) {
  const gold = '#ffc21a', pale = '#ffe88a', deep = '#d9930f';
  r.push().scale(k);
  // A round bow with a ruby in it, a shaft, and two teeth.
  r.push().move(0, 0.35, 0).push(); hoop(r, 0.4, 0.11, gold, 10).pop().ball(0.2, 0.2, 0.12, '#ff4d6d').pop();
  r.pill(0.2, 0.09, 0.16, pale, 0, 0.11, 0).pill(0.11, 0.68, 0.11, gold, 0, -0.21, 0);
  r.soft(0.22, 0.1, 0.08, gold, 0.12, -0.45, 0, 0.7).soft(0.16, 0.1, 0.08, deep, 0.1, -0.28, 0, 0.7);
  r.pop();
}

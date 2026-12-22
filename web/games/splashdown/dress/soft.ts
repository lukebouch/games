// What throws people up at the places that are different today, by what its `bounce` mark says it is, for rides/ to draw as it is pressed down: its top at the rig, and `q` how far down it is.
import type { Rig } from '../../../kit/three/rig.ts';
import { CREAM, GOLD, RED, both } from '../visitors/models/parts.ts';

/** Rounds one on another, by how far out and how high each is, from the bottom up, squashed by `q`. */
function squashed(r: Rig, q: number, down: number, rounds: readonly (readonly [r: number, h: number, c: string])[]) {
  const wide = 1 + 0.22 * q, tall = 1 - 0.6 * q; let y = 0;
  r.push().move(0, -down, 0);
  for (const [R, h, c] of rounds) { const w = R * wide, d = h * tall; r.up(w * 1.5, d, w * 1.5, c, 0, y, 0).up(w * 2, d * 0.99, w * 0.84, c, 0, y, 0).up(w * 0.84, d * 0.98, w * 2, c, 0, y, 0); y += d; }
  r.pop();
}
const jelly = (c: string, dark: string, light: string) => (r: Rig, q: number) => {
  squashed(r, q, 0.95, [[1.02, 0.3, dark], [0.96, 0.24, c], [0.84, 0.2, c], [0.62, 0.12, light], [0.2, 0.09, CREAM]]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r.push().move(0, -0.95, 0).ry(a).up(0.24, 0.42 * (1 - 0.6 * q), 0.18, light, 0, 0.06, 0.96 * (1 + 0.22 * q)).pop(); }
};
/** A pat of butter on a slope of its own making. */
function butter(r: Rig, q: number) { squashed(r, q, 0.75, [[1.7, 0.12, '#f7c948'], [1.35, 0.3, '#ffdf6b'], [1.28, 0.3, '#ffe88f']]); }
/** A ring that blew off a beach, striped. */
function ring(r: Rig, q: number) {
  const n = 12, R = 1.75 * (1 + 0.06 * q), l = 2 * R * Math.tan(Math.PI / n) + 0.12;
  r.push().move(0, -0.6, 0);
  for (let i = 0; i < n; i++) r.push().ry(i * 2 * Math.PI / n).move(0, 0, R).box(l, 0.5, 0.74, i % 2 ? RED : CREAM, 0, 0.3, 0).box(l - 0.05, 0.62 - 0.16 * q, 0.46, i % 2 ? RED : CREAM, 0, 0.31, 0).pop();
  squashed(r, q, -0.14, [[1.5, 0.12, '#bfe8f5'], [1.1, 0.06, '#dff5fb']]);
  r.pop();
}
/** A duck for the bath, as big as a cart. It sits lower when it is sat on. */
function duck(r: Rig, q: number) {
  const t = 1 - 0.4 * q, w = 1 + 0.12 * q, Y = '#ffd02e', Y2 = '#f7b91a';
  r.push().move(0, -0.95, 0).up(2 * w, 0.9 * t, 2.6 * w, Y, 0, 0, 0).up(2.4 * w, 0.6 * t, 2.1 * w, Y2, 0, 0.05, 0).up(1.5 * w, 0.95 * t, 1.6 * w, Y, 0, 0, -0.1).up(0.9, 0.5 * t, 0.5, Y, 0, 0.75 * t, -1.35);
  r.move(0, 0.8 * t, 1.05).up(1.15, 1, 1.05, Y, 0, 0, 0).up(0.62, 0.2, 0.5, '#ff8a2e', 0, 0.36, 0.7).up(0.5, 0.1, 0.36, '#e4701a', 0, 0.28, 0.64);
  for (const s of both) r.up(0.06, 0.24, 0.24, '#2d3142', s * 0.57, 0.56, 0.2).up(0.07, 0.09, 0.09, CREAM, s * 0.58, 0.68, 0.24);
  r.pop();
}
/** What was left in the corn draws itself, and doesn't give. */
const disc = () => {};
/** What somebody's head goes on, much larger. */
function cushion(r: Rig, q: number) {
  const t = 1 - 0.55 * q, w = 1 + 0.12 * q;
  r.push().move(0, -0.8, 0).up(2.5 * w, 0.62 * t, 2.5 * w, '#c94f7c', 0, 0.04, 0).up(2.1 * w, 0.78 * t, 2.1 * w, '#de6a93', 0, 0, 0).up(1.2 * w, 0.8 * t, 1.2 * w, '#ee86aa', 0, 0, 0);
  for (const a of both) for (const b of both) r.up(0.34, 0.34, 0.34, GOLD, a * 1.3 * w, 0.12, b * 1.3 * w);
  r.pop();
}
export const SOFT: Readonly<Record<string, (r: Rig, q: number) => void>> = { strawberry: jelly('#e8465a', '#c22f45', '#f47b88'), lime: jelly('#7fc93c', '#5fa526', '#a9e26a'), orange: jelly('#ff9a2e', '#e07a12', '#ffbf6e'), butter, ring, cushion, duck, disc };

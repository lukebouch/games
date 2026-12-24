// What throws people up at the places that are different today, by what its `bounce` mark says it is, for rides/ to draw as it is pressed down: its top at the rig, and `q` how far down it is.
import type { Rig } from '../../../kit/three/rig.ts';
import { CREAM, RED, both } from '../visitors/models/parts.ts';

/** Rounds one on another, by how far out and how high each is, from the bottom up, squashed by `q`. */
function squashed(r: Rig, q: number, down: number, rounds: readonly (readonly [r: number, h: number, c: string])[]) {
  const wide = 1 + 0.22 * q, tall = 1 - 0.6 * q; let y = 0;
  r.push().move(0, -down, 0);
  for (const [R, h, c] of rounds) { const w = R * wide, d = h * tall; r.can(w * 2, d, w * 2, c, 0, y + d / 2, 0, 0.92, 0.6); y += d; }
  r.pop();
}
const jelly = (c: string, dark: string, light: string) => (r: Rig, q: number) => {
  squashed(r, q, 0.95, [[1.02, 0.3, dark], [0.96, 0.24, c], [0.84, 0.2, c], [0.62, 0.12, light], [0.2, 0.09, CREAM]]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r.push().move(0, -0.95, 0).ry(a).pill(0.28, 0.46 * (1 - 0.6 * q), 0.22, light, 0, 0.28 * (1 - 0.6 * q), 0.95 * (1 + 0.22 * q)).pop(); }
};
/** A ring that blew off a beach, striped. */
function ring(r: Rig, q: number) {
  const n = 12, R = 1.75 * (1 + 0.06 * q), l = 2 * R * Math.tan(Math.PI / n) + 0.12;
  r.push().move(0, -0.6, 0);
  for (let i = 0; i < n; i++) r.push().ry(i * 2 * Math.PI / n).move(0, 0, R).soft(l, 0.62 - 0.14 * q, 0.78, i % 2 ? RED : CREAM, 0, 0.31, 0, 0.85).pop();
  squashed(r, q, -0.14, [[1.5, 0.12, '#bfe8f5'], [1.1, 0.06, '#dff5fb']]);
  r.pop();
}
/** A duck for the bath, as big as a cart. It sits lower when it is sat on. */
function duck(r: Rig, q: number) {
  const t = 1 - 0.4 * q, w = 1 + 0.12 * q, Y = '#ffd02e', Y2 = '#f7b91a';
  r.push().move(0, -0.95, 0).ball(2.4 * w, 1.15 * t, 2.8 * w, Y, 0, 0.5 * t, 0).ball(2.55 * w, 0.6 * t, 1.5 * w, Y2, 0, 0.5 * t, -0.15).push().move(0, 0.85 * t, -1.2).rx(0.7).soft(0.9, 0.9 * t, 0.4, Y, 0, 0, 0, 1, 0.5).pop();
  r.move(0, 0.8 * t, 1.05).ball(1.2, 1.15, 1.15, Y, 0, 0.5, 0).soft(0.66, 0.2, 0.6, '#ff8a2e', 0, 0.46, 0.66, 1).soft(0.5, 0.12, 0.44, '#e4701a', 0, 0.34, 0.6, 1);
  for (const s of both) r.ball(0.16, 0.28, 0.24, '#2d3142', s * 0.47, 0.68, 0.33).ball(0.08, 0.1, 0.09, CREAM, s * 0.52, 0.75, 0.41);
  r.pop();
}
/** What was left in the corn draws itself, and doesn't give. */
const disc = () => {};
export const SOFT: Readonly<Record<string, (r: Rig, q: number) => void>> = { strawberry: jelly('#e8465a', '#c22f45', '#f47b88'), lime: jelly('#7fc93c', '#5fa526', '#a9e26a'), orange: jelly('#ff9a2e', '#e07a12', '#ffbf6e'), ring, duck, disc };

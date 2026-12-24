import type { Rig } from '../../../kit/three/rig.ts';

const TRAY = '#e8333f', STRIPE = '#fff7e8', FRY = '#ffcf4a', CRISP = '#f0a52e';
/** Each fry: where it stands in its tray, how it leans, and how long it is. */
const FRIES = Array.from({ length: 9 }, (_, i) => ({ x: ((i * 7) % 9 - 4) * 0.05, z: ((i * 5) % 9 - 4) * 0.03, a: ((i * 11) % 7 - 3) * 0.13, b: ((i * 3) % 5 - 2) * 0.12, l: 0.3 + (i * 5 % 4) * 0.045, c: i % 3 ? FRY : CRISP }));
/** Somebody's lunch, left where a gull can get at it, bigger than it would be so as to be seen from the air. It turns with `t`. */
export function fries(r: Rig, t: number) {
  r.ry(t * 0.9).move(0, 0.12 + 0.06 * Math.sin(t * 2.2), 0).scale(2.1);
  r.soft(0.5, 0.26, 0.32, TRAY, 0, 0.13, 0, 0.3, 1.15);
  for (const s of [-1, 1]) r.push().move(s * 0.13, 0.14, 0).soft(0.09, 0.24, 0.345, STRIPE, 0, 0, 0, 0.3, 1.1).pop();
  for (const f of FRIES) r.push().move(f.x, 0.1, f.z).rz(f.a).rx(f.b).pill(0.062, f.l * 1.1, 0.062, f.c, 0, f.l * 0.55, 0).pop();
}
/** A bandana of their own colour, for a gull that was somebody, round the neck of a bird as roost.ts draws it. */
export function bandana(r: Rig, c: string, spread: number) {
  r.push().move(0, 0.25 - 0.03 * spread, -0.15 - 0.04 * spread).ball(0.29, 0.12 + 0.12 * spread, 0.2, c).pop();
  // Its corner lies down the back, where whoever is flying it sees it.
  r.move(0, 0.312, -0.03).rx(Math.PI / 2).can(0.25, 0.3, 0.045, c, 0, 0.05, 0, 0.12, 0.7);
}
/** What a gull lets go of: mostly white, with some of what it had for lunch in it. */
export const POOP = '#f8f5e6';
const SHADE = '#d9d5bd', LUNCH = '#6f6a3a', DARK = '#4d4a2c';
/** One on its way down, with its tail behind it. */
export const drip = (r: Rig) => r.ball(0.24, 0.26, 0.24, POOP).can(0.15, 0.32, 0.15, POOP, 0, 0.2, 0, 0.12, 0.8).ball(0.15, 0.12, 0.15, LUNCH, 0, -0.085, 0);
/** Where one landed, no two quite alike, with the rig's y the way that what it is on faces. */
export function mess(r: Rig, id: number) {
  r.ry(id * 2.4).can(0.52, 0.03, 0.44, POOP, 0, 0.015, 0).ball(0.26, 0.12, 0.24, SHADE, 0.02, 0.02, 0.02).ball(0.17, 0.12, 0.15, LUNCH, 0.02, 0.045, 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + id % 7 * 0.2, d = 0.34 + (i * 5 + id) % 4 * 0.05, s = 0.06 + (i * 3 + id) % 3 * 0.025; r.can(s * 1.3, 0.024, s * 1.3, i % 3 ? POOP : SHADE, Math.cos(a) * d, 0.012, Math.sin(a) * d); }
}
/** On somebody's head, hat and all, and running down it. The rig is at the bottom of their head (models.ts HEAD). */
export function onHead(r: Rig) {
  r.ball(0.54, 0.24, 0.54, POOP, 0.01, 0.55, 0.01).ball(0.31, 0.16, 0.29, SHADE, 0.02, 0.63, 0.01).ball(0.19, 0.12, 0.18, LUNCH, 0.03, 0.7, 0);
  // Down its front, back and sides, thick enough to show past a hat and still touch a bare head.
  for (const [x, z, l] of [[-0.13, -0.23, 0.26], [0.09, -0.23, 0.13], [0.14, 0.23, 0.3], [-0.08, 0.23, 0.16], [-0.23, 0.06, 0.24], [0.23, -0.08, 0.17]] as const) {
    const side = Math.abs(x) > 0.2, w = side ? 0.1 : 0.09, d = side ? 0.09 : 0.1;
    r.pill(w, l + 0.06, d, POOP, x, 0.57 - l / 2, z).ball(w + 0.035, 0.1, d + 0.035, POOP, x, 0.57 - l, z);
  }
}
/** The same on your own screen, as an SVG: in from the top, in round-ended drips, with the middle left clear to see by. */
export function smear(): string {
  const at = (x: number, y: number, w: number, h: number, c: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${c}"/>`;
  // Each drip: where it is, how wide, and how far down it has got.
  const drips = [[4, 5, 9], [10, 4, 16], [15, 7, 11], [23, 4, 7], [31, 3, 5], [56, 4, 5], [64, 6, 9], [71, 5, 18], [77, 8, 12], [86, 4, 8]];
  return `<svg viewBox="0 0 100 24" preserveAspectRatio="none">${drips.map(([x, w, h]) => at(x, -4, w, h + 4, POOP) + at(x - 0.8, h - 3, w + 1.6, 5, POOP)).join('')}${at(1, -4, 36, 9, POOP)}${at(53, -4, 40, 9, POOP)}${at(13, 3, 7, 4, LUNCH)}${at(15, 4, 3, 2, DARK)}${at(74, 4, 8, 4, LUNCH)}${at(77, 5, 3, 2, DARK)}</svg>`;
}

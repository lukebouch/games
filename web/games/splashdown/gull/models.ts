import type { Rig } from '../../../kit/three/rig.ts';

const TRAY = '#e8333f';
const STRIPE = '#fff7e8';
const FRY = '#ffcf4a';
const CRISP = '#f0a52e';
/** Each fry: where it stands in its tray, how it leans, and how long it is. */
const FRIES = Array.from({ length: 13 }, (_, i) => ({
  x: (((i * 7) % 13) - 6) * 0.036,
  z: (((i * 5) % 9) - 4) * 0.03,
  a: (((i * 11) % 7) - 3) * 0.13,
  b: (((i * 3) % 5) - 2) * 0.12,
  l: 0.3 + ((i * 5) % 4) * 0.045,
  c: i % 3 ? FRY : CRISP,
}));
/**
 * Somebody's lunch, left where a gull can get at it, bigger than it would be so as to be seen from the air. It turns
 * with `t`.
 */
export function fries(r: Rig, t: number) {
  r.ry(t * 0.9)
    .move(0, 0.12 + 0.06 * Math.sin(t * 2.2), 0)
    .scale(2.1);
  r.up(0.5, 0.05, 0.32, TRAY);
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) r.up(0.1, 0.24, 0.03, i % 2 ? STRIPE : TRAY, i * 0.1, 0.03, s * 0.155);
    r.up(0.03, 0.2, 0.31, s > 0 ? STRIPE : TRAY, s * 0.24, 0.03, 0);
  }
  for (const f of FRIES) r.push().move(f.x, 0.1, f.z).rz(f.a).rx(f.b).up(0.042, f.l, 0.042, f.c).pop();
}
/** A bandana of their own colour, for a gull that was somebody, round the neck of a bird as roost.ts draws it. */
export function bandana(r: Rig, c: string, spread: number) {
  r.push()
    .move(0, 0.25 - 0.03 * spread, -0.15 - 0.04 * spread)
    .box(0.275, 0.08 + 0.13 * spread, 0.17, c)
    .box(0.1, 0.12, 0.03, c, 0, -0.07, -0.09)
    .pop();
  // Its corner lies down the back, where whoever is flying it sees it.
  r.move(0, 0.312, -0.03).box(0.24, 0.035, 0.18, c).box(0.13, 0.034, 0.12, c, 0, 0, 0.13);
}
/** What a gull lets go of: mostly white, with some of what it had for lunch in it. */
export const POOP = '#f8f5e6';
const SHADE = '#d9d5bd';
const LUNCH = '#6f6a3a';
const DARK = '#4d4a2c';
/** One on its way down, with its tail behind it. */
export const drip = (r: Rig) =>
  r
    .box(0.2, 0.24, 0.2, POOP)
    .box(0.13, 0.14, 0.13, LUNCH, 0, -0.08, 0)
    .box(0.11, 0.18, 0.11, POOP, 0, 0.19, 0)
    .box(0.05, 0.12, 0.05, SHADE, 0, 0.32, 0);
/** Where one landed, no two quite alike, with the rig's y the way that what it is on faces. */
export function mess(r: Rig, id: number) {
  r.ry(id * 2.4)
    .up(0.5, 0.025, 0.36, POOP)
    .up(0.34, 0.03, 0.5, POOP)
    .up(0.24, 0.055, 0.22, SHADE, 0.02, 0, 0.02)
    .up(0.15, 0.075, 0.13, LUNCH, 0.02, 0, 0)
    .up(0.06, 0.09, 0.06, DARK, 0.04, 0, 0.02);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + (id % 7) * 0.2;
    const d = 0.34 + ((i * 5 + id) % 4) * 0.05;
    const s = 0.06 + ((i * 3 + id) % 3) * 0.025;
    r.up(s, 0.022, s, i % 3 ? POOP : SHADE, Math.cos(a) * d, 0, Math.sin(a) * d);
  }
}
/** On somebody's head, hat and all, and running down it. The rig is at the bottom of their head (models.ts HEAD). */
export function onHead(r: Rig) {
  r.up(0.5, 0.08, 0.36, POOP, 0.01, 0.52, 0.01)
    .up(0.36, 0.09, 0.5, POOP, 0.01, 0.52, 0.01)
    .up(0.27, 0.08, 0.25, SHADE, 0.02, 0.6, 0.01)
    .up(0.17, 0.06, 0.16, LUNCH, 0.03, 0.67, 0)
    .up(0.07, 0.04, 0.07, DARK, 0.04, 0.72, 0.01);
  // Down its front, back and sides, thick enough to show past a hat and still touch a bare head.
  for (const [x, z, l] of [
    [-0.13, -0.23, 0.26],
    [0.09, -0.23, 0.13],
    [0.14, 0.23, 0.3],
    [-0.08, 0.23, 0.16],
    [-0.23, 0.06, 0.24],
    [0.23, -0.08, 0.17],
  ] as const) {
    const side = Math.abs(x) > 0.2;
    const w = side ? 0.1 : 0.09;
    const d = side ? 0.09 : 0.1;
    r.up(w, l, d, POOP, x, 0.57 - l, z).box(w + 0.02, 0.07, d + 0.02, SHADE, x, 0.57 - l, z);
  }
}
/** The same on your own screen, as an SVG: in from the top, in square drips, with the middle left clear to see by. */
export function smear(): string {
  const at = (x: number, y: number, w: number, h: number, c: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  // Each drip: where it is, how wide, and how far down it has got.
  const drips = [
    [4, 5, 9],
    [10, 4, 16],
    [15, 7, 11],
    [23, 4, 7],
    [31, 3, 5],
    [56, 4, 5],
    [64, 6, 9],
    [71, 5, 18],
    [77, 8, 12],
    [86, 4, 8],
  ];
  return `<svg viewBox="0 0 100 24" preserveAspectRatio="none" shape-rendering="crispEdges">${drips.map(([x, w, h]) => at(x, 0, w, h, POOP) + at(x - 1, h - 2, w + 2, 3, POOP) + at(x, h, w, 1, SHADE)).join('')}${at(2, 0, 34, 4, POOP)}${at(54, 0, 38, 4, POOP)}${at(13, 3, 7, 4, LUNCH)}${at(15, 4, 3, 2, DARK)}${at(74, 4, 8, 4, LUNCH)}${at(77, 5, 3, 2, DARK)}</svg>`;
}

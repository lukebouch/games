// Whoever odd is along for the ride, out of boxes: in the back of the basket, looking about.
import type { Rig } from '../../../kit/three/rig.ts';
import type { GUESTS } from './designs.ts';
import { BASKET } from './shape.ts';

export type Guest = Exclude<(typeof GUESTS)[number], ''>;
/** How they hold their head: how far round they look, and how far down. `hop` is how far their wings are out, 0 to 1. */
type Mood = { look: number; nod: number; hop: number };
const WHITE = '#fffdf6';
const INK = '#26282f';
const GOLD = '#ffc93c';
const RED = '#e2413a';
const ORANGE = '#f58a2c';
const LEATHER = '#5f3b22';
const DARK = '#7d5529';
const SACK = '#d3b67e';
const both = [-1, 1] as const;
const { high, floor } = BASKET;

/** Sitting up, all wool. */
function sheep(r: Rig, { look, nod }: Mood) {
  r.up(0.46, 0.78, 0.42, '#e9e2d0', 0, 0.2);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const y = 0.24 + (i % 5) * 0.16;
    r.box(0.21, 0.19, 0.21, i % 3 ? '#f7f2e6' : '#ded5bf', Math.sin(a) * 0.23, y, Math.cos(a) * 0.2);
  }
  for (const s of both) {
    r.up(0.1, 0.22, 0.1, INK, s * 0.14, 0);
    r.box(0.1, 0.3, 0.1, INK, s * 0.2, 0.7, -0.26);
  }
  r.move(0, 1.12, -0.06).ry(look).rx(nod);
  r.box(0.26, 0.28, 0.32, INK, 0, 0, -0.1);
  r.box(0.22, 0.16, 0.1, '#3d3f47', 0, -0.07, -0.28);
  r.box(0.32, 0.14, 0.26, '#f7f2e6', 0, 0.18, 0);
  r.box(0.2, 0.1, 0.18, '#ded5bf', 0.02, 0.26, -0.02);
  for (const s of both) {
    r.box(0.15, 0.06, 0.1, INK, s * 0.2, 0.06, 0);
    r.box(0.09, 0.09, 0.03, '#9fd4ea', s * 0.075, 0.05, -0.265);
    r.box(0.035, 0.05, 0.035, INK, s * 0.075, 0.045, -0.27);
  }
  // Goggles. She has done this before.
  r.box(0.275, 0.045, 0.335, LEATHER, 0, 0.05, -0.095);
}
function gnome(r: Rig, { look }: Mood) {
  r.move(0, 0.5, 0);
  r.up(0.42, 0.5, 0.34, '#3a7bd5');
  r.up(0.44, 0.07, 0.36, LEATHER, 0, 0.12);
  for (const s of both) r.box(0.12, 0.36, 0.14, '#3a7bd5', s * 0.27, 0.3, -0.04);
  r.move(0, 0.66, 0).ry(look);
  r.box(0.32, 0.28, 0.3, '#f0b98d');
  r.box(0.34, 0.34, 0.14, WHITE, 0, -0.15, -0.14);
  r.box(0.1, 0.09, 0.1, '#e08a6a', 0, 0, -0.18);
  for (const s of both) r.box(0.05, 0.05, 0.02, INK, s * 0.08, 0.06, -0.155);
  r.up(0.38, 0.14, 0.36, RED, 0, 0.12);
  r.up(0.28, 0.16, 0.26, RED, 0, 0.26, 0.02);
  r.up(0.16, 0.18, 0.16, RED, 0, 0.42, 0.05);
}
/** On the rim, thinking of flying, and thinking better of it. */
function goose(r: Rig, { look, nod, hop }: Mood) {
  r.ry(look * 0.5);
  r.up(0.34, 0.32, 0.6, WHITE, 0, 0.12);
  r.up(0.2, 0.16, 0.2, '#e9e4d6', 0, 0.22, 0.36);
  for (const s of both) {
    r.push()
      .move(s * 0.18, 0.36, 0.04)
      .rz(s * hop * 1.5)
      .box(0.06 + hop * 0.5, 0.24 - hop * 0.18, 0.46, '#e9e4d6', s * (0.02 + hop * 0.24), 0, 0)
      .pop();
    r.up(0.05, 0.13, 0.05, ORANGE, s * 0.08, 0);
  }
  r.move(0, 0.4, -0.26).rx(nod);
  r.up(0.13, 0.42, 0.13, WHITE);
  r.move(0, 0.48, -0.03).ry(look);
  r.box(0.18, 0.17, 0.22, WHITE);
  r.box(0.1, 0.07, 0.15, ORANGE, 0, -0.02, -0.17);
  for (const s of both) r.box(0.02, 0.04, 0.04, INK, s * 0.095, 0.03, -0.04);
}
function scarecrow(r: Rig, { look, nod }: Mood) {
  r.box(0.08, 1.5, 0.08, DARK, 0, 0.75);
  r.box(1.36, 0.07, 0.07, DARK, 0, 1.12);
  r.up(0.44, 0.6, 0.26, '#6a86c9', 0, 0.62);
  r.box(0.12, 0.12, 0.02, GOLD, 0.1, 0.95, -0.14);
  for (const s of both) {
    r.box(0.42, 0.15, 0.17, '#6a86c9', s * 0.42, 1.12);
    r.box(0.14, 0.1, 0.12, GOLD, s * 0.68, 1.12);
  }
  r.move(0, 1.5, 0)
    .ry(look * 0.4)
    .rz(nod);
  r.box(0.32, 0.32, 0.3, SACK);
  r.box(0.2, 0.03, 0.02, INK, 0, -0.08, -0.155);
  r.box(0.06, 0.06, 0.1, ORANGE, 0, 0, -0.18);
  for (const s of both) r.box(0.06, 0.06, 0.02, INK, s * 0.08, 0.06, -0.155);
  r.box(0.62, 0.05, 0.6, DARK, 0, 0.18);
  r.up(0.34, 0.2, 0.32, DARK, 0, 0.2);
  r.box(0.36, 0.05, 0.34, RED, 0, 0.23);
}
function raccoon(r: Rig, { look, nod }: Mood) {
  r.up(0.4, 0.62, 0.36, '#8b8f98', 0, 0.42);
  r.up(0.26, 0.4, 0.05, '#c9ccd2', 0, 0.48, -0.17);
  for (let i = 0; i < 4; i++) r.box(0.16, 0.16, 0.16, i % 2 ? INK : '#8b8f98', 0.2 + i * 0.06, 0.5 + i * 0.13, 0.2);
  r.move(0, 1.18, -0.02).ry(look).rx(nod);
  r.box(0.38, 0.28, 0.3, '#9a9ea7');
  r.box(0.4, 0.1, 0.24, INK, 0, 0.02, -0.05);
  r.box(0.16, 0.12, 0.14, WHITE, 0, -0.06, -0.19);
  r.box(0.06, 0.05, 0.05, INK, 0, -0.03, -0.27);
  for (const s of both) {
    r.box(0.05, 0.05, 0.02, WHITE, s * 0.1, 0.02, -0.175);
    r.up(0.1, 0.12, 0.06, '#8b8f98', s * 0.14, 0.13);
  }
  // Its paws are on the rim. It would like to know what the red handle does.
  for (const s of both) r.box(0.07, 0.07, 0.2, INK, s * 0.16, -0.16, -0.24);
}
const DRAW: Record<Guest, (r: Rig, mood: Mood) => void> = { sheep, gnome, goose, scarecrow, raccoon };

/**
 * `t` runs on, `n` is which balloon it is, so that no two do the same, and `low` is how far it has made itself small, 0
 * to 1, for people who want to see out.
 */
export function guest(r: Rig, who: Guest, t: number, n: number, low: number) {
  r.push().move(0, floor, 0.62);
  if (who === 'goose') r.move(0, high - floor + 0.02, 0.44);
  r.scale(1 - 0.42 * low);
  DRAW[who](r, {
    look: Math.sin(t * 0.37 + n * 2) * 0.9 + Math.sin(t * 0.13 + n) * 0.5,
    nod: Math.sin(t * 0.61 + n) * 0.12,
    hop: Math.max(0, Math.sin(t * 0.7 + n)) ** 8,
  });
  r.pop();
}

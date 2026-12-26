// What a fighter wears: the parts any outfit has, a side's badge, and the hoodie that goes with every game.
import type { Rig } from '../../../kit/three/rig.ts';
import { C, tint } from '../../look.ts';

const { ink, cream, skin, pants, lens } = C;
const HAIR = '#5a3b28';
/** How much darker the trimmings are than what they are on. */
const TRIM = 0.72;

/** The two sides, by the number of each one's team. */
const SQUARE = 0;
const BARS = 1;
/** A side's badge, so the two differ by more than colour: a square for one, two bars for the other. */
export function badge(r: Rig, team: number, w: number, x: number, y: number, z: number, d = 0.04) {
  if (team === SQUARE) r.box(w, w, d, cream, x, y, z);
  else if (team === BARS) {
    for (const i of [-1, 1]) r.box(w * 1.25, w * 0.34, d, cream, x, y + i * w * 0.36, z);
  }
}

/**
 * An arm's thickness, and the colours of its upper half, its lower half, the pad at its elbow and the hand. `bands` is
 * how many yellow ones are round it: the first round the upper half, the second round the lower.
 */
export type Sleeve = { t: number; up: string; fore: string; pad?: string; glove: string; bands?: number };
export type Outfit = {
  /** Each is drawn about its own joint: hip, knee and ankle. */
  thigh(r: Rig, c: string, s: number): void;
  shin(r: Rig, c: string, s: number): void;
  foot(r: Rig, c: string, s: number): void;
  /** From the belt up to the shoulders, at 0.62. */
  torso(r: Rig, c: string, team: number): void;
  sleeve(c: string): Sleeve;
  /** From the bottom of the neck. */
  head(r: Rig, c: string, team: number): void;
  /** How high its eyes are. */
  eyes: number;
  /** How far forward its chest and its face reach, for a hit to show on, where that isn't as far as usual. */
  chest?: number;
  face?: number;
};

/** Out of the back garden: a hoodie, shorts and trainers, a cap on backwards, goggles and a bandana, and a rucksack. */
export const HOODIE: Outfit = {
  eyes: 0.25,
  thigh(r) {
    r.box(0.18, 0.4, 0.18, skin, 0, -0.16, 0).box(0.22, 0.3, 0.22, pants, 0, -0.1, 0);
  },
  shin(r) {
    r.box(0.16, 0.36, 0.16, skin, 0, -0.14, 0).box(0.17, 0.12, 0.17, cream, 0, -0.25, 0);
  },
  foot(r, c) {
    r.box(0.23, 0.12, 0.33, c, 0, -0.31, -0.05).box(0.24, 0.05, 0.34, cream, 0, -0.375, -0.05);
  },
  torso(r, c, team) {
    const trim = tint(c, TRIM);
    r.up(0.5, 0.1, 0.3, pants).up(0.66, 0.07, 0.36, trim, 0, 0.08, 0).up(0.64, 0.56, 0.35, c, 0, 0.14, 0);
    r.box(0.38, 0.16, 0.03, trim, 0, 0.26, -0.18).box(0.44, 0.14, 0.2, trim, 0, 0.7, 0.14);
    for (const s of [-1, 1]) r.box(0.02, 0.14, 0.02, cream, s * 0.06, 0.6, -0.185);
    badge(r, team, 0.17, 0, 0.48, -0.167);
    r.box(0.4, 0.36, 0.14, ink, 0, 0.42, 0.24).box(0.3, 0.14, 0.05, pants, 0, 0.34, 0.33);
    badge(r, team, 0.14, 0, 0.52, 0.292, 0.04);
    for (const s of [-1, 1]) r.box(0.07, 0.3, 0.38, ink, s * 0.2, 0.53, 0);
  },
  sleeve: c => ({ t: 0.17, up: c, fore: c, glove: skin }),
  head(r, c, team) {
    const trim = tint(c, TRIM);
    r.up(0.2, 0.1, 0.2, skin, 0, -0.05, 0).up(0.42, 0.4, 0.42, skin, 0, 0.03, 0);
    r.box(0.44, 0.17, 0.3, trim, 0, 0.105, -0.08).box(0.12, 0.12, 0.06, trim, 0.06, 0.1, 0.23);
    r.box(0.44, 0.07, 0.44, ink, 0, 0.26, 0)
      .box(0.42, 0.15, 0.08, ink, 0, 0.26, -0.2)
      .box(0.16, 0.1, 0.03, lens, -0.1, 0.26, -0.245)
      .box(0.16, 0.1, 0.03, lens, 0.1, 0.26, -0.245);
    r.box(0.3, 0.05, 0.04, HAIR, 0, 0.37, -0.2).box(0.44, 0.1, 0.2, HAIR, 0, 0.36, 0.12);
    r.up(0.46, 0.13, 0.46, c, 0, 0.4, 0)
      .up(0.4, 0.035, 0.2, c, 0, 0.4, 0.31)
      .box(0.2, 0.07, 0.02, cream, 0, 0.45, -0.235);
    badge(r, team, 0.08, 0, 0.45, 0.236, 0.02);
  },
};

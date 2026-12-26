// A toy that belongs at a fair, by a road or out at sea: a billboard that turns over.
import type { Rig } from '../../../../../kit/three/rig.ts';
import { BLUE, GREEN, INK, ORANGE, PURPLE, RED, spring, STEEL, STONE, WHITE, YELLOW } from '../../craft.ts';
import * as sounds from '../../sounds.ts';
import type { Kind } from '../../toy.ts';
import { POSTERS } from './posters.ts';

/** What each letter of a poster is printed in. */
const PAPER: Record<string, string> = {
  '.': WHITE,
  r: RED,
  b: BLUE,
  g: '#3f8a45',
  p: PURPLE,
  s: '#8fd0f2',
  y: YELLOW,
  k: INK,
  o: ORANGE,
  d: '#e0a52c',
  w: '#ffffff',
  t: STONE,
  n: '#c9b27a',
  c: '#f4e2b0',
  l: GREEN,
  h: '#7a4a2e',
};

/** How wide a dot of a poster is, in metres, and how many slats it is on. */
const DOT = 0.365;
const SLATS = 12;

/** One slat of a poster, two dots wide, as it faces. */
function slat(r: Rig, of: readonly string[], i: number) {
  for (const c of [0, 1]) {
    for (let j = 0, e; j < 10; j = e) {
      const at = of[j][i * 2 + c];
      for (e = j + 1; e < 10 && of[e][i * 2 + c] === at; e++);
      r.box(DOT + 0.002, (e - j) * DOT, 0.05, PAPER[at] ?? WHITE, (c - 0.5) * DOT, (4.5 - (j + e - 1) / 2) * DOT, 0);
    }
  }
}

/**
 * The big ones by the road are made of slats. A splat turns them over one by one, to what is on the back, and then to
 * what is on the back of that.
 */
export const billboard: Kind = {
  name: 'billboard',
  where: [{ n: 9, on: 'road-billboard', room: 0, tall: 0, ways: 60 }],
  holds: [[0, 5.2, 0.15, 9, 4, 0.5]],
  rest: 2.4,
  size: 5,
  seen: 190,
  shade: 0,
  clean: true,
  look(r, s) {
    if (!s.n) return;
    const of = (n: number) => (n % 3 === 0 ? null : POSTERS[n % 3 === 1 ? s.is % 6 : 6 + (s.i % 6)]);
    const now = of(s.n);
    const was = of(s.n - 1);
    for (let i = 0; i < SLATS; i++) {
      const a = spring(s.age, 1.4, 6, i * 0.11) * Math.PI;
      const over = a > Math.PI / 2;
      const p = over ? now : was;
      if (!p && (over ? a > 2.9 : a < 0.05)) continue;
      r.push()
        .move((i - (SLATS - 1) / 2) * DOT * 2, 5.2, 0.5)
        .ry(over ? a - Math.PI : a);
      if (p) slat(r, p, i);
      else r.box(0.05, DOT * 10, 0.5, STEEL);
      r.pop();
    }
  },
  hear: (_, fx) =>
    fx.play(
      sounds.after(
        [0, sounds.thud],
        ...Array.from({ length: SLATS }, (_, i) => [0.12 + i * 0.11, sounds.tick] as const),
        [1.5, sounds.clunk],
      ),
      1.3,
      90,
    ),
};

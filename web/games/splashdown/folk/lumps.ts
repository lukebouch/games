// What of theirs is in the way: huts, barrows, beds and crates, each as good as round, for people to go round and paint
// to stop at. The server and browsers both work it out from what browsers are told (told.ts).
import type { Post } from '../../../engine/world.ts';
import { DOLLY, FINCHES, FOLK, GUS, HETTY, NELL, NORMAN, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK } from './people.ts';
import { EXITS, WHO } from './told.ts';

/**
 * From wherever it is measured from, to its right and behind it, then how wide it is to either side and how tall, in
 * metres.
 */
type Lump = readonly [right: number, back: number, r: number, tall: number];
/**
 * By where they work, as props/work.ts has it standing there, and what they have pitched (props/camps.ts). Whatever is thin
 * or low is left out.
 */
const AT_WORK: Readonly<Record<number, readonly Lump[]>> = {
  [PLUM]: [[1.05, -1.4, 0.36, 0.84]],
  [WICK]: [[0.1, -1.04, 0.2, 1.7]],
  [DOLLY]: [
    [-0.5, -1.2, 0.5, 1],
    [0.5, -1.2, 0.5, 1],
  ],
  [FINCHES]: [[0.5, -1.45, 0.16, 1.5]],
  [OTTOLINE]: [[0.62, -0.86, 0.36, 1.9]],
  [GUS]: [
    [0.95, -1.65, 0.42, 0.52],
    [-0.95, -1.55, 0.14, 1.25],
  ],
  [NORMAN]: [
    [1.05, -1.45, 0.12, 2.2],
    [-0.85, 0.1, 0.26, 1.15],
  ],
  [OOMPAH]: [[0, -1.15, 0.2, 1.1]],
};
const PITCHED: Readonly<Record<number, readonly Lump[]>> = {
  [PLUM]: [[0, 0.2, 0.8, 2.3]],
  [WICK]: [[0, 0, 0.72, 1.8]],
  [DOLLY]: [[0, 0, 0.76, 1.5]],
  [OTTOLINE]: [
    [-0.6, 0.12, 0.34, 1.2],
    [0, 0.12, 0.34, 1.2],
    [0.6, 0.12, 0.34, 1.2],
  ],
  [NELL]: [
    [-0.42, 0.3, 0.45, 1],
    [0.35, 0.33, 0.45, 1],
  ],
  [GUS]: [
    [-0.15, 0.35, 0.75, 1.3],
    [0.75, -0.75, 0.36, 0.62],
  ],
  [NORMAN]: [[0, 0.1, 0.62, 1.4]],
  [OTTERS]: [
    [0, -0.1, 0.8, 1.35],
    [0, 0.6, 0.8, 1.35],
  ],
  [HETTY]: [[0, 0.15, 0.72, 1.9]],
  [OOMPAH]: [
    [-0.75, 0.1, 0.24, 0.9],
    [-0.03, 0.35, 0.24, 0.9],
    [0.69, 0.1, 0.24, 0.9],
  ],
};
const BED: readonly Lump[] = [
  [0, 0.5, 0.6, 0.95],
  [0, -0.5, 0.6, 0.95],
];
const DOUBLE: readonly Lump[] = [
  [0, 0.5, 0.6, 0.95],
  [0, -0.5, 0.6, 0.95],
  [0.84, 0.5, 0.6, 0.95],
  [0.84, -0.5, 0.6, 0.95],
];
const CRATE: readonly Lump[] = [[0, 0, 0.42, 0.56]];
const BASKET: readonly Lump[] = [[0, 0, 0.66, 1]];

/** All of it, by Told.who. `gone` is whether that one of them has left, and taken the balloon. */
export function lumpsOf(who: readonly number[], night: boolean, gone: (i: number) => boolean): Post[] {
  const all: Post[] = [];
  /** Four of the numbers they are told by from `n` on, x, y, z and yaw, and what stands there. */
  const add = (n: number, lumps: readonly Lump[] = []) => {
    const x = who[n] / 10;
    const y = who[n + 1] / 10;
    const z = who[n + 2] / 10;
    const s = Math.sin(who[n + 3] / 100);
    const c = Math.cos(who[n + 3] / 100);
    for (const [right, back, r, tall] of lumps)
      all.push({ x: x + right * c + back * s, z: z - right * s + back * c, r, y0: y, y1: y + tall });
  };
  for (let i = 0; i * WHO < who.length; i++) {
    const n = i * WHO;
    const p = who[n];
    const k = FOLK[p];
    add(n + 1, AT_WORK[p]);
    add(n + 5, CRATE);
    add(n + 9, night && k.night === 'bed' ? (k.beside ? DOUBLE : BED) : PITCHED[p]);
    if (EXITS[who[n + 13]] === 'balloon' && !gone(i)) add(n + 14, BASKET);
  }
  return all;
}
/** How far along a ball's way, whose radius is `ball`, it first meets one of them, or null. */
export function strikes(
  all: readonly Post[],
  ball: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let near: number | null = null;
  for (const l of all) {
    const x = ox - l.x;
    const z = oz - l.z;
    if (Math.abs(x) > 12 || Math.abs(z) > 12) continue;
    const r = l.r + ball;
    const a = dx * dx + dz * dz;
    const c = x * x + z * z - r * r;
    const m = x * dx + z * dz;
    let f = 0;
    if (c > 0) {
      const s = m * m - a * c;
      if (m >= 0 || s < 0) continue;
      f = (-m - Math.sqrt(s)) / a;
    }
    // Down onto the top of it, if it was over that when it came to its side.
    if (oy + dy * f > l.y1 + ball && dy < 0) {
      const down = (l.y1 + ball - oy) / dy;
      const ex = x + dx * down;
      const ez = z + dz * down;
      if (ex * ex + ez * ez > r * r) continue;
      f = down;
    }
    const y = oy + dy * f;
    if (f <= 1 && y > l.y0 - ball && y <= l.y1 + ball + 1e-6 && (near === null || f < near)) near = f;
  }
  return near;
}

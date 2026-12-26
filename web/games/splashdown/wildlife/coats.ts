// The coats an animal hardly ever has. A few are dealt each match by its own numbers, so that everyone in it sees the
// same, and the browser dyes them as it draws them.
import type { Light } from '../../../kit/three/boxes.ts';
import type { Put, Rig } from '../../../kit/three/rig.ts';
import { hash } from '../../../engine/kit.ts';
import { rgb } from '../../../kit/three/color.ts';
import { COLORS } from '../../../shared/protocol.ts';
import { TEAM_COLORS } from '../fight/numbers.ts';
import { GLINT, INK } from './bones.ts';
import { YOUNG, kindOf, type Name } from './kinds.ts';

/**
 * `c` is the colour it goes, and `k` how far toward it. A second pair is for whatever of it was dark, and `keep` is
 * what is no part of its coat: a comb, a collar.
 */
type Dye = { c: string; k: number; dark?: readonly [c: string, k: number]; keep?: readonly string[] };
/** By whose they are and what they are called. */
export const DYES = {
  'bison/white': { c: '#fffaf0', k: 0.88, dark: ['#fcf4e6', 0.93] },
  'moose/ghost': { c: '#fffaf2', k: 0.88, dark: ['#fbf6ec', 0.93] },
  'bear/spirit': { c: '#fbeccb', k: 0.8, dark: ['#ecd6a8', 0.82] },
  'deer/white': { c: '#fffdf6', k: 0.9, dark: ['#fbf7ef', 0.92] },
  'goat/black': { c: '#33323c', k: 0.92 },
  'cow/roan': { c: '#8fa3bd', k: 0.7, dark: ['#6d80a0', 0.55], keep: ['#d9503c', '#f5a9a4', '#e98d8a', '#f5b3aa'] },
  'marmot/black': { c: '#2c2a33', k: 0.86 },
  'raccoon/blond': { c: '#f3d79a', k: 0.72, dark: ['#d09a55', 0.68] },
  'armadillo/pink': { c: '#ffa9b8', k: 0.72, dark: ['#e8809a', 0.6] },
  'hen/blue': { c: '#7f97b8', k: 0.86, dark: ['#5d7396', 0.8], keep: ['#e2352f', '#ffc23f', '#f2a63a'] },
  'crab/gold': { c: '#ffc726', k: 0.8, dark: ['#e39a12', 0.7] },
  'crow/white': { c: '#fffaf0', k: 0.93, dark: ['#f8f2e6', 0.94] },
  'pelican/rosy': { c: '#ff9ec0', k: 0.6, dark: ['#e0668f', 0.5] },
  'macaw/hyacinth': { c: '#2f55e0', k: 0.93, dark: ['#26349c', 0.85], keep: ['#fff1c9'] },
  'eagle/gold': { c: '#ffc62e', k: 0.74, dark: ['#e8a317', 0.76] },
  'bat/white': { c: '#fffaf0', k: 0.9, dark: ['#f6eee0', 0.92] },
  'fox/winter': { c: '#fbfdff', k: 0.87, dark: ['#d5dfeb', 0.72] },
} satisfies Record<string, Dye>;
export type Coat = keyof typeof DYES;
/** Not dealt, but had by one of them every winter. */
const WINTER: Coat = 'fox/winter';
/** How many are dealt a match. */
export const DEALT = 3;

/** Eyes, and the paint on it, are nobody's coat. */
const KEEP = new Set<string>([INK, GLINT, '#fff8ea', '#ffffff', ...COLORS, ...TEAM_COLORS]);
const dyed = new Map<Coat, Map<string, string>>();
const hex = (n: number) =>
  Math.round(Math.max(0, Math.min(1, n)) ** (1 / 2.2) * 255)
    .toString(16)
    .padStart(2, '0');
/** What a colour goes in a coat, worked out once. The light and shade of it stays. */
export function dye(coat: Coat, c: string): string {
  if (KEEP.has(c)) return c;
  let all = dyed.get(coat);
  if (!all) dyed.set(coat, (all = new Map()));
  let to = all.get(c);
  if (to === undefined) {
    const { c: main, k: far, dark, keep } = DYES[coat] as Dye;
    const a = rgb(c);
    const light = a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1;
    const [t, k] = dark && light < 0.12 ? dark : [main, far];
    const b = rgb(t);
    const shade = 0.93 + Math.min(0.2, light * 0.3);
    to = keep?.includes(c)
      ? c
      : '#' + [0, 1, 2].map(i => hex((a[i] + (b[i] - a[i]) * k) * (k > 0.5 ? shade : 1))).join('');
    all.set(c, to);
  }
  return to;
}

// ---- Drawing in one
let plain: Put | null = null;
let coat: Coat = 'bison/white';
const through: Put = (m, w, h, d, c) => plain!(m, w, h, d, dye(coat, c));
/** Everything drawn from here to `bare` is in that coat. */
export function wear(r: Rig, which: Coat) {
  plain = r.put;
  coat = which;
  r.put = through;
}
export function bare(r: Rig) {
  if (plain) r.put = plain;
  plain = null;
}

/**
 * What eyes are after dark, for whoever is looked at by them. They are the only dark boxes so thin: noses are wider.
 */
export const SHINE = '#d8ff9a';
const EYE = 0.05;
/** The light that is put on them, which needs none from anywhere else, and whose it is to put. */
const LIT = [0.9, 0.9, 0.9, 0] as const;
let lamp: { light: Light } | null = null;
const shining: Put = (m, w, h, d, c) => {
  if (c !== INK || w >= EYE) {
    plain!(m, w, h, d, c);
    return;
  }
  const was = lamp?.light;
  if (lamp) lamp.light = LIT;
  plain!(m, w, h, d, SHINE);
  if (lamp) lamp.light = was!;
};
/** Everything drawn from here to `dull` has its eyes alight. */
export function shine(r: Rig, by: { light: Light } | null = null) {
  plain = r.put;
  lamp = by;
  r.put = shining;
}
export const dull = bare;

// ---- Dealing them
/**
 * Which animal has which, by its place among `kinds`, each of those being as `wild.kinds` has it. `seed` is any number
 * that is the match's own.
 */
export function deal(kinds: readonly number[], seed: number, winter: boolean): Map<number, Coat> {
  const out = new Map<number, Coat>();
  const grown = (name: string) =>
    kinds.flatMap((n, i) => (kindOf(n >> 2)?.name === name && (n & 3) !== YOUNG ? [i] : []));
  const n = Math.round(seed * 10);
  const give = (c: Coat, i: number) => {
    const all = grown(c.split('/')[0] satisfies string as Name);
    if (all.length) out.set(all[Math.floor(hash(i, n, 621) * all.length)], c);
    return all.length > 0;
  };
  if (winter) give(WINTER, 99);
  // In an order of the match's own, those that aren't about this time being passed over.
  const order = (Object.keys(DYES) as Coat[])
    .filter(c => c !== WINTER)
    .map((c, i) => ({ c, i, u: hash(i, n, 622) }))
    .sort((a, b) => a.u - b.u);
  let left = DEALT;
  for (const { c, i } of order) {
    if (left && give(c, i)) left--;
  }
  return out;
}

// What a day makes of what grows: which leaves turn, which blossom, and which stand bare or white with frost.
import { LEAVES } from '../../../engine/lamps.ts';
import { lumps } from '../../../engine/undergrowth.ts';
import type { Heavens } from '../../../engine/heavens.ts';
import type { Box } from '../../../engine/world.ts';
import { RIME, SNOW, blend, hex, hue, ramp, rgb, shaded } from './colours.ts';
import { guiseOf, type Day, type Guise } from './days.ts';

/** Firs, pines, cypresses, palms and the like, which are green all year. */
export const EVER = new Set([
  '#2a5f45',
  '#2f6b46',
  '#387a4c',
  '#43875a',
  '#42855a',
  '#195f50',
  '#206a4a',
  '#287951',
  '#308759',
  '#549c56',
  '#477a45',
  '#2d5638',
  '#35633f',
  '#3d6b3e',
  '#328154',
  '#6aaa48',
  '#6aa056',
  '#2a5035',
  '#8db85e',
  '#21915c',
  '#59ba48',
  '#308b47',
  '#80c742',
  '#9fb08a',
  '#b4c49c',
  '#8a9c78',
]);
/** Trees that turn in a way of their own, unlike the other ones that shed their leaves. */
const BIRCH = new Set(['#97cc58', '#b4de72', '#7fb84a', '#b5cc5a', '#c9d86a', '#dbe37c']);
const LARCH = new Set([
  '#93c050',
  '#a3cb5a',
  '#b2d465',
  '#c0dc72',
  '#cfe582',
  '#acce68',
  '#b7d66f',
  '#c2dc77',
  '#cbe280',
  '#d6e88b',
]);
const MAPLE = new Set(['#55a14c', '#74bb58', '#3f8a45', '#d3472f', '#b5342a', '#e9683f', '#e5822c', '#cf6420']);
/** Ivy, moss and clipped hedges, which grow on what is hard and don't stir. */
const IVY = new Set(['#6aa84a', '#4f8f3c', '#3f7a3a', '#7fb552', '#4f8f3f', '#5fa24a', '#3f7d3a']);
const MOSS = new Set(['#6f9a45', '#5f8a3f', '#7fae4e', '#6f9a4f', '#659136', '#7cc267', '#5fa84a']);
const HEDGE = new Set(['#5aa953', '#5fb158', '#65bc45', '#36965a', '#378544', '#3c7a3e']);
const CHERRY = new Set(['#f6b3c6', '#f9c8d6', '#fde4ec', '#ee93b0']);
/** Cloth that stirs in the wind as leaves do. */
const CLOTH = new Set([
  '#3fa7a0',
  '#7fb069',
  '#e4572e',
  '#e44236',
  '#3f63d8',
  '#fbf6ea',
  '#e6a13e',
  '#a4d4ee',
  '#28263e',
  '#604671',
  '#905292',
  '#c9a23f',
  '#fff06b',
  '#e9fbff',
  '#e8f8ff',
  '#9a7ed6',
  '#f4fdff',
]);

/** Autumn from its reddest to its greenest. */
const TURNED = [
  '#a82a26',
  '#c23a26',
  '#d9512a',
  '#e56d2b',
  '#ee8a30',
  '#f3a437',
  '#f3bb42',
  '#eccb4e',
  '#cdbf4c',
  '#a9b04a',
];
/** What bushes and ferns turn to in autumn. */
const RUSTY = ['#a5502a', '#bf7432', '#c99a40', '#b3a548'];
/** Leaves as they come out, and blossom, pink and white. */
const NEW = ['#8fd350', '#a6e066', '#7cc64a'];
const BLOOM = ['#f7a8c4', '#fbc4d6', '#ffdde8', '#fff0f4'];
const WHITE = '#ffffff';
/** Bare branches. */
const TWIGS = '#a08a86';

/**
 * Colours made up here for leaves have the finish of leaves: a glow from behind and a soft edge. In steps, as each is
 * kept for good.
 */
const leaf = (c: string) => {
  const [r, g, b] = rgb(c);
  const s = (v: number) => Math.round(v * 24) / 24;
  const q = hex(s(r), s(g), s(b));
  LEAVES.add(q);
  return q;
};
/** Which way a tree has gone, 0 to 1: the same all over one, and much the same in the ones next to it. */
const goes = (x: number, z: number) => 0.62 * lumps(x, z, 21, 401) + 0.38 * lumps(x, z, 9, 402);
/** The leaves of birches and larches are paler than others to begin with. */
const isPale = (c: string) => BIRCH.has(c) || LARCH.has(c);

/** In summer everything keeps its colour, unless the grass has dried out. */
type Changed = Exclude<Guise, 'summer'>;
/** What becomes of a colour that says what it grows on, or null if it says nothing. `white` is as in Day. */
type Turn = (c: string, x: number, z: number, white: number) => string | null;
const KNOWN: Record<Changed, Turn> = {
  spring(c, x, z) {
    if (CHERRY.has(c)) return c;
    if (!LEAVES.has(c)) return null;
    const t = goes(x, z);
    if (MAPLE.has(c)) {
      if (t > 0.56) return leaf(shaded(WHITE, c, 0.56, 0.12));
    } else if (!isPale(c) && t > 0.36) {
      return leaf(shaded(ramp(BLOOM, (t - 0.36) * 1.9), c, 0.52, 0.14));
    }
    return leaf(shaded(NEW[Math.floor(t * 9) % 3], c, isPale(c) ? 0.74 : 0.5));
  },
  parched: c => (LEAVES.has(c) ? leaf(blend(c, '#a8a848', 0.3)) : null),
  autumn(c, x, z) {
    if (LARCH.has(c)) return leaf(shaded('#eeb93e', c, 0.75));
    if (LEAVES.has(c)) return leaf(shaded(ramp(TURNED, turnedBy(c, goes(x, z))), c, BIRCH.has(c) ? 0.72 : 0.5));
    if (IVY.has(c)) return shaded(ramp(TURNED, 0.75 * goes(x, z)), c, 0.48);
    if (MOSS.has(c)) return blend(c, '#8a7a3c', 0.5);
    return null;
  },
  winter(c, x, z, white) {
    if (LEAVES.has(c)) {
      const bare = blend(TWIGS, RIME, 0.42 * white + 0.25 * goes(x, z));
      return leaf(shaded(bare, c, isPale(c) ? 0.74 : 0.5, 0.2));
    }
    if (CHERRY.has(c)) return blend(RIME, SNOW, goes(x, z));
    if (IVY.has(c) || HEDGE.has(c)) return blend(c, '#4c5f50', 0.5);
    if (MOSS.has(c)) return blend(c, '#7c8078', 0.6);
    return null;
  },
};
/** Where along TURNED a tree of that colour is: birches go yellow, maples red, and the rest anything. */
function turnedBy(c: string, t: number): number {
  if (BIRCH.has(c)) return 0.58 + 0.3 * t;
  return MAPLE.has(c) ? 0.02 + 0.6 * t : 0.1 + 0.95 * t;
}
/** What becomes of anything green that stirs in the wind and that KNOWN says nothing of. */
const GREEN: Record<Changed, (c: string, x: number, z: number, white: number) => string> = {
  spring: c => shaded('#82cc4c', c, 0.55),
  parched: c => shaded('#c9ab58', c, 0.55),
  autumn: (c, x, z) => shaded(ramp(RUSTY, goes(x, z)), c, 0.55),
  winter: (c, _x, _z, white) => shaded(blend('#a8976c', RIME, 0.55 * white), c, 0.55),
};

/** What a day makes of what grows, by where it stands: the colour of a box. */
export function plants(day: Day): (b: Box, x: number, z: number) => string {
  const { white = 0 } = day;
  const guise = guiseOf(day);
  if (guise === 'summer') return b => b.c;
  const winter = guise === 'winter';
  const known = KNOWN[guise];
  const green = GREEN[guise];
  return (b, x, z) => {
    const { c } = b;
    if (EVER.has(c)) return winter ? frosted(c, white) : c;
    const to = known(c, x, z, white);
    if (to !== null) return to;
    if (!b.breeze || b.glow || CLOTH.has(c)) return c;
    const { h, s } = hue(c);
    if (h > 58 && h < 165 && s > 0.2) return green(c, x, z, white);
    // Flowers are over by then.
    return winter && s > 0.4 ? blend(c, RIME, 0.62) : c;
  };
}
const frosted = (c: string, white: number) =>
  LEAVES.has(c) ? leaf(blend(c, '#24463f', 0.35)) : blend(c, RIME, 0.3 * white);

/** Colours that depend on no place: undergrowth, and all there is beyond the shore. */
export function tintOf(day: Day): Heavens['tint'] {
  const { white = 0 } = day;
  const guise = guiseOf(day);
  if (guise === 'summer') return undefined;
  const known = new Map<string, string>();
  return c => {
    let t = known.get(c);
    if (t === undefined) known.set(c, (t = tinted(guise, c, white)));
    return t;
  };
}
function tinted(guise: Changed, c: string, white: number): string {
  const { h, s } = hue(c);
  const plant = h > 52 && h < 165 && s > 0.2;
  if (guise === 'winter') {
    if (!plant) return s > 0.45 ? blend(c, RIME, 0.6) : c;
    return EVER.has(c) ? blend(c, '#dfe9f2', 0.25 * white) : shaded(blend('#b0a27c', RIME, 0.45 * white), c, 0.5);
  }
  if (!plant || EVER.has(c)) return c;
  if (guise === 'parched') return shaded('#cdb45c', c, 0.55);
  return guise === 'spring' ? shaded('#7fcb48', c, 0.5) : shaded('#c69a44', c, 0.55);
}

// The palette: painted ink at sunset. docs/hung-out-to-dry/style.png is what it should all look like.
export const SUN = [-0.6, 0.36, -0.42] as const;
export const LIGHT = {
  sun: '#ffb870',
  strength: 4.8,
  ambient: 3.1,
  sky: '#b4aee8',
  ground: '#93707a',
  haze: '#ffc488',
  rose: '#e58f86',
  top: '#4b62ab',
  exposure: 0.8,
};
export const CLOUD = { lit: '#ffe2b4', shade: '#c795a8' };
export const WATER = { deep: '#1b5a8c', shallow: '#4fb3ac', foam: '#fff0da' };
/** Sand, two grasses, rock and snow. */
export const LAND = ['#e8c88e', '#7c9a3e', '#b8b04a', '#957a78', '#fff0e2'];
export const TREES = ['#2d6446', '#4c763e', '#25544a'];
export const HOUSES = ['#c8402f', '#fff3dc', '#eab04a', '#3f7fae'];
export const ROOF = '#504a58';
export const BRIDGE = '#c4452f';
export const ROPE = '#fff3dc';
export const WOOD = '#6b4a30';
export const CREAM = '#fff0d2';
/** Drawn lines, and whatever has to be read on something pale. */
export const INK = '#2b1a30';
/**
 * By the number of a player's color: the body, then the wings and what is painted on them. Each has a pattern of its
 * own in livery.ts, and as many wings are dark as pale, so nobody has to tell them apart by color.
 */
const PAINTS: [body: string, wings: string, pattern: string][] = [
  ['#c93a2a', CREAM, '#c93a2a'],
  ['#265f9a', '#f4d58a', '#265f9a'],
  ['#e0a02c', '#edb63e', '#33222f'],
  ['#7d4fa8', '#6d469c', '#fbe3c4'],
  ['#d9668f', '#fff0e6', '#de6f97'],
  ['#4f8f3c', '#3f7a3a', '#fbeec2'],
  ['#efe4cc', '#7d3f52', CREAM],
  ['#d9691e', CREAM, '#dd6a1c'],
];
export const paintOf = (color: number) => PAINTS[color] ?? PAINTS[0];
/** What laundry is dyed with. */
export const CLOTH = {
  white: '#ffffff',
  cream: '#fff0d2',
  red: '#e04a38',
  blue: '#3f84c8',
  denim: '#4a6fa8',
  navy: '#2b3f73',
  yellow: '#f6c544',
  pink: '#f0a0b8',
  mint: '#7fcfae',
  teal: '#2f9c98',
  lilac: '#b79be0',
  moss: '#5f8a4a',
  brown: '#9a6238',
};
export const FOG = [350, 2300] as const;

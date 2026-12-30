// What lies out at sea round the island that land.mjs draws, past where anyone can go: other islands, and whatever else
// there is to see from the shore, the peaks and the plane.
// Everything here is in the same metres as the pieces, the island's own coast lying within 306 of the middle east and
// west and 264 north and south. See games/paintball/surroundings.ts for what there can be, and
// games/splashdown/horizon/ for the ships, birds, trains and weather that move among it.
/** By the way it lies from the middle of the island, in degrees clockwise from north, and how far off. */
const at = (kind, bearing, away, rest) => ({
  kind,
  x: Math.round(Math.sin((bearing * Math.PI) / 180) * away),
  z: Math.round(-Math.cos((bearing * Math.PI) / 180) * away),
  ...rest,
});
/**
 * Each way round has one thing you'd know at a glance, something nearer to lead out to it and something fainter behind,
 * with open sea before the next.
 */
const SEEN = [
  // North: the cold.
  at('snow', 3, 1900, { r: 400, h: 250, turn: 0.3 }),
  at('berg', 347, 680, { r: 44, h: 30, turn: 0.5 }),
  at('berg', 13, 860, { r: 74, h: 52, arch: true, turn: -0.2 }),
  at('berg', 24, 600, { r: 22, h: 15, turn: 1 }),
  at('berg', 353, 1080, { r: 60, h: 24, turn: 0.1 }),
  // North-east: the abbey, with mountains past it.
  at('abbey', 40, 1040, { k: 1, turn: -0.15 }),
  at('range', 38, 5600, { l: 2300, h: 420, turn: 0.1 }),
  // East-north-east: the volcano.
  at('volcano', 69, 2350, { r: 800, h: 385, turn: 0.85 }),
  at('isle', 58, 1580, { r: 46, h: 34, tree: 'palm' }),
  // East: a lighthouse to answer the island's own.
  at('stack', 96, 610, { h: 30 }),
  at('range', 101, 6200, { l: 1500, h: 260 }),
  // South-east, under the sun: a railway over the sea.
  at('viaduct', 124, 1500, { l: 520, h: 46, turn: 0.35 }),
  at('range', 134, 5200, { l: 1700, h: 300 }),
  // South-south-east: somebody asleep, against the light.
  at('giant', 161, 3000, { l: 980, h: 165 }),
  at('isle', 153, 1250, { r: 44, h: 30, tree: 'palm' }),
  // South: stone pillars, and what hangs over them.
  at('karst', 189, 1000, { r: 150, h: 120, n: 11, turn: 0.4 }),
  at('floating', 183, 1750, { r: 130, y: 250, turn: -0.2 }),
  at('floating', 197, 2500, { r: 110, y: 420, turn: 0.15 }),
  at('castaway', 200, 452, {}),
  // Beyond Cinder Peak, west of its summit so its rim is clear against the sky.
  at('jungle', 246, 2490, { l: 1040, w: 460, h: 260, turn: -0.6 }),
  at('range', 214, 5400, { l: 1500, h: 330 }),
  // West: the atoll, and sand beyond it.
  at('atoll', 256, 650, { r: 110 }),
  at('desert', 274, 1750, { l: 720, h: 155, turn: 0.6 }),
  // West-north-west: the colossus.
  at('statue', 296, 860, { k: 1 }),
  // North-west: the city, with the sun on it.
  at('city', 318, 3000, { l: 900, tall: 350, turn: 0.1 }),
  at('range', 330, 5800, { l: 1900, h: 380 }),
  at('isle', 333, 1350, { r: 62, h: 48, tree: 'pine' }),
];
/** @param {number} sea how high the sea stands */
export const horizon = sea => ({
  base: 'coast',
  island: true,
  seed: 82,
  water: sea,
  mist: 0.03,
  floor: '#56a96b',
  grass: ['#56ac51', '#398e4c', '#89c654', '#34814a'],
  shore: '#e9cf98',
  rock: '#8e929c',
  rock2: '#787d89',
  wild: 'pine',
  thick: 0.44,
  fence: { post: 0.01, thick: 0.01, rails: [], c: '#2f9fcb', wood: '#2f9fcb' },
  features: [],
  far: { clear: 2900, seen: SEEN },
});

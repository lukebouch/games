// What stands on Cinder Peak, and the places on its map. The ground is levelled under each site unless `pad` is false,
// and `to` is where a ride goes: an x, a z, and how high the floor there is if it isn't the ground.
import { NOTCHES, RIM, crest, round } from './land.mjs';

const S = (piece, x, z, turn = 0, set, more = {}) => ({ piece, x, z, turn, ...(set ? { set } : {}), ...more });
const house = (x, z, turn, w, d, storeys, walls, sign = 'none', inside = 'home', more = {}) =>
  S('ember-house', x, z, turn, { w, d, storeys, walls, sign, inside }, { floor: 1.5, ...more });
/** Where a zip line comes down. */
const mat = (x, z, turn = 0) => S('zip-landing', x, z, turn, undefined, { pad: [5, 7] });

const HONEY = '#f6c667';
const ROSE = '#e98fa0';
const MINT = '#8fd0c8';
const PEACH = '#f4a27c';
const CREAM = '#f7ecd2';
const LILAC = '#b9a3e0';

const PORT = [
  house(-3, 96, 0, 12, 9, 3, HONEY, 'INN'),
  house(15, 98, 0, 10, 8, 2, ROSE, 'NOODLES', 'shop'),
  house(31, 98, 0, 8, 7, 1, MINT),
  house(47, 101, 0, 9, 8, 2, PEACH, 'MASKS', 'shop'),
  house(-34, 100, 0, 9, 7, 2, LILAC),
  house(11, 124, 2, 12, 8, 1, MINT, 'BOATS', 'store'),
  house(-9, 124, 2, 8, 8, 2, CREAM, 'TEA', 'shop'),
  house(29, 126, 2, 9, 7, 1, HONEY, 'none', 'store'),
  S('golf-cart-stand', -40, 129, 1, { n: 2, c: 'red' }),
  S('circus-cannon', -26, 124, 1, undefined, { to: [0, -52], pad: [7, 7] }),
  S('cable-station', -46, 104, 0, { h: 10 }, { to: [-34, 20, 88], pad: [11, 10] }),
  S('lantern-line', -14, 107, 3, { l: 12 }, { pad: false }),
  S('lantern-line', 6, 110.5, 1, { l: 13 }, { pad: false }),
  S('lantern-line', 23, 110, 1, { l: 10 }, { pad: false }),
  S('fire-gate', 66, 113, 1, { w: 8 }, { pad: false }),
  S('fire-gate', -52, 117, 1, { w: 6 }, { pad: false }),
  S('boat-dock', -8, 143, 0, { l: 20, boats: 'mixed' }, { deck: 0, pad: false }),
  S('boat-dock', 20, 146, 0, { l: 20, boats: 'speedboat' }, { deck: 0, pad: false }),
  S('outrigger', -27, 136, 0, { seed: 1 }, { pad: false }),
  S('outrigger', 3, 132, 0, { seed: 2 }, { pad: false }),
  S('food-cart', -20, 118, 2, undefined, { pad: false }),
  S('castle-well', 22, 118, 0, undefined, { pad: false }),
  S('stunt-ramp', 60, 137, 1, { w: 6, h: 2 }, { pad: [7, 40, 0, -8] }),
  mat(38, 131),
];
const ASHEN = [
  S('log-pile', 65.5, 68, 1),
  S('ashen-house', 67, 82, 0, { look: 'hall', seed: 1 }),
  S('ashen-house', 68, 98, 3, { look: 'corner', seed: 5 }),
  S('ashen-house', 102, 80, 1, { look: 'stair', seed: 3, chest: true }),
  S('ashen-house', 100, 92, 0, { look: 'hall', seed: 7 }),
  S('ashen-house', 72, 66, 2, { look: 'stair', seed: 9 }),
  S('ashen-house', 99, 64, 1, { look: 'corner', seed: 11 }),
  S('broken-tower', 54, 88, 0, { h: 8 }),
  S('buggy-shed', 98, 114, 0, { c: 'red' }),
  S('glowing-crack', 82, 74, 1, { l: 9, seed: 4 }, { pad: false }),
  S('glowing-crack', 60, 72, 0, { l: 12, seed: 8 }, { pad: false }),
  S('glowing-crack', 112, 86, 1, { l: 10, seed: 12 }, { pad: false }),
];
const BLACKSAND = [
  house(128, 84, 3, 9, 7, 1, PEACH),
  house(130, 106, 3, 11, 8, 2, MINT, 'NOODLES', 'shop'),
  house(128, 121, 2, 8, 7, 1, ROSE, 'none', 'store'),
  house(132, 70, 3, 8, 7, 2, HONEY),
  S('stilt-house', 174, 118, 2, { look: 'fish', c: '#e98fa0' }, { deck: 0.4, pad: false }),
  S('stilt-house', 176, 84, 2, { look: 'store', c: '#8fd0c8' }, { deck: 0.4, pad: false }),
  S(
    'plank-walk',
    163,
    116,
    0,
    {
      keys: [
        [-3, 0],
        [6.5, 0],
      ],
      w: 2,
    },
    { deck: 0.4, pad: false },
  ),
  S(
    'plank-walk',
    165,
    82,
    0,
    {
      keys: [
        [-3, 0],
        [6.5, 0],
      ],
      w: 2,
    },
    { deck: 0.4, pad: false },
  ),
  S('boat-dock', 169, 100, 3, { l: 20, boats: 'jetskis' }, { deck: 0, pad: false }),
  S('stunt-ramp', 153, 112, 0, { w: 6, h: 2 }, { pad: [7, 40, 0, -8] }),
  S('outrigger', 152, 124, 1, { seed: 3 }, { pad: false }),
  S('outrigger', 157, 72, 1, { seed: 4 }, { pad: false }),
  S('lantern-line', 139, 99, 1, { l: 9, c: '#ff5a3a' }, { pad: false }),
  S('circus-cannon', 118, 73, 3, undefined, { to: [121, -74], pad: [7, 7] }),
  mat(140, 49),
];
const GLASS = [
  S('glass-hall', 117, -22, 0, undefined, { floor: 2 }),
  S('bottle-kiln', 101, -23, 0, { h: 11, chest: true }, { floor: 1 }),
  S('bottle-kiln', 134, -22, 0, { h: 13 }, { floor: 1 }),
  S('bottle-kiln', 116, 3, 0, { h: 12 }, { floor: 1 }),
  S('glass-garden', 126, 1, 0, { look: 'tree', seed: 3 }, { pad: [4, 4] }),
  S('glass-garden', 105, 0, 0, { look: 'orbs', seed: 5 }, { pad: false }),
  S('glass-garden', 126, -33, 0, { look: 'reeds', seed: 2 }, { pad: [5, 3] }),
  S('glass-garden', 142, -6, 0, { look: 'orbs', seed: 9 }, { pad: false }),
  S('glass-garden', 96, -2, 0, { look: 'reeds', seed: 6 }, { pad: [5, 3] }),
  house(136, 6, 0, 8, 7, 1, LILAC, 'GLASS', 'shop'),
];
const RUMBLE = [
  S('rumble-station', 112, -88, 0, undefined, { floor: 2 }),
  S('listening-post', 131, -78, 0, { turned: 1 }, { pad: false }),
  S('listening-post', 122, -103, 0, { turned: 2 }, { pad: false }),
  S('listening-post', 98, -76, 0, { turned: 0 }, { pad: false }),
  S('buggy-shed', 136, -62, 0, { c: 'blue' }),
  S('canvas-tent', 104, -68, 1, { c: '#1fae9f' }),
  S('canvas-tent', 96, -90, 1, { c: '#f6c667' }),
  S('camper-trailer', 124, -62, 0, { c: '#ee5a3a' }, { pad: [7, 4] }),
  S('zip-tower', 147, -104, 2, { h: 9 }, { to: [158, -124], mat: 0.3, pad: [6, 6] }),
];
const BEACON = [
  S('great-beacon', 139, -147, 0, { storeys: 4 }, { floor: 1.5 }),
  house(126, -148, 3, 8, 7, 1, HONEY, 'none', 'store'),
  S('obsidian-shards', 130, -134, 0, { h: 5, seed: 2 }, { pad: false }),
  mat(158, -124),
];
const STEPS = [
  S('bath-house', 25, -121, 0, undefined, { floor: 1 }),
  house(8, -124, 3, 8, 7, 1, MINT, 'TEA', 'shop'),
  S('launch-geyser', 22, -102, 0, { up: 55 }, { pad: [7, 7] }),
  S('launch-geyser', 108, -102, 0, { up: 45 }, { pad: [7, 7] }),
  S('fumarole', 34, -103, 0, { seed: 3 }, { pad: false }),
  S('fumarole', 100, -94, 0, { seed: 6 }, { pad: false }),
  S('fumarole', 56, -118, 0, { seed: 9 }, { pad: false }),
  S('fumarole', 92, -124, 0, { seed: 12 }, { pad: false }),
  S('boat-dock', 62, -165, 2, { l: 20, boats: 'mixed' }, { deck: 0, pad: false }),
];
const ORGAN = [
  S('gun-battery', -52, -146, 1, { paint: '#4a4752' }),
  house(-10, -146, 0, 8, 7, 1, PEACH, 'TEA', 'shop'),
  S('obsidian-shards', -32, -147, 0, { h: 4, seed: 7 }, { pad: false }),
  S('circus-cannon', 14, -147, 2, undefined, { to: [118, -128], pad: [7, 7] }),
  mat(-24, -128, 2),
];
const FACE = [
  S('moltenmouth', -103, -84, 1, undefined, { pad: [27, 23, 0, 9], at: 25, skirt: 6 }),
  S('fire-gate', -126, -85, 1, { w: 6 }, { pad: false }),
  S('obsidian-shards', -114, -70, 0, { h: 6, seed: 3 }, { pad: false }),
  S('obsidian-shards', -112, -101, 0, { h: 4, seed: 5 }, { pad: false }),
  S('hollow-log', -138, -96, 1, { l: 11, seed: 3 }),
];
const TERRACES = [
  house(-150, 24, 1, 10, 8, 2, HONEY, 'TEA', 'shop'),
  house(-150, 2, 1, 9, 7, 1, ROSE),
  house(-151, -22, 1, 10, 8, 2, MINT, 'INN'),
  house(-119, -18, 1, 8, 7, 1, PEACH, 'none', 'store'),
  house(-118, 22, 1, 9, 7, 1, LILAC),
  house(-168, 14, 1, 8, 7, 1, CREAM, 'none', 'store'),
  S('golf-cart-stand', -152, 50, 0, { n: 2, c: 'green' }),
  S('scarecrow', -162, -6, 1, undefined, { pad: false }),
  S('scarecrow', -127, 40, 1, undefined, { pad: false }),
  S('vegetable-patch', -164, 30, 0, { look: 'pumpkins' }, { pad: [5, 4] }),
  S('vegetable-patch', -164, -14, 0, { look: 'greens' }, { pad: [5, 4] }),
  S('vegetable-patch', -124, 6, 0, { look: 'greens' }, { pad: [5, 4] }),
  S('lantern-line', -136, 24, 0, { l: 12 }, { pad: false }),
  S('lantern-line', -134, -6, 0, { l: 12 }, { pad: false }),
  mat(-160, 44, 1),
];
const HOLLOW = [
  S(
    'canopy-walk',
    -102,
    58,
    0,
    {
      keys: [
        [0, 0],
        [0, 20],
        [18, 20],
        [18, 36],
      ],
      ladders: [
        [0, 0],
        [18, 36],
      ],
    },
    { y: 7, pad: false },
  ),
  // The last tree stands down the slope. Keep its lowest branches above the walk and ladder.
  ...[
    [-102, 58, 22],
    [-102, 78, 25],
    [-84, 78, 22],
    [-84, 94, 29],
  ].map(([x, z, h], i) => S('sequoia', x, z, i, { h }, { pad: false })),
  S('bounce-mushroom', -92, 48, 0, { up: 14, seed: 1 }, { pad: [5, 5] }),
  S('bounce-mushroom', -76, 74, 0, { up: 12, seed: 2 }, { pad: [5, 5] }),
  S('bounce-mushroom', -108, 86, 0, { up: 10, seed: 3 }, { pad: [5, 5] }),
  S('swing-tree', -67.5, 73, 1, undefined, { pad: [8, 4, 1.5, 0.5] }),
  S('giant-mushrooms', -84, 86, 0, { c: 'red', h: 5, seed: 2 }, { pad: false }),
  S('giant-mushrooms', -112, 66, 0, { c: 'gold', h: 4, seed: 5 }, { pad: false }),
  S('hidden-shrine', -70, 88, 0, { look: 'jungle' }),
  S('hollow-log', -84, 70, 0, { l: 10, seed: 1 }),
  house(-110, 46, 0, 8, 7, 1, MINT),
];
const TURTLE = [
  S('stone-turtle', -152, 119, 0, undefined, { deck: 0.2, pad: false }),
  S(
    'plank-walk',
    -153,
    136,
    0,
    {
      keys: [
        [0, 7],
        [0, -7.2],
      ],
      w: 2,
      rail: 'none',
    },
    { deck: 0.4, pad: false },
  ),
  S('boat-dock', -133, 109, 0, { l: 14, boats: 'pedalos' }, { deck: 0, pad: false }),
  S('boat-dock', -193, 74, 1, { l: 22, boats: 'sub' }, { deck: 0, pad: false }),
  house(-134, 92, 0, 9, 7, 1, ROSE, 'BOATS', 'store'),
  S('beach-huts', -176, 92, 1, { n: 4, seed: 2 }, { pad: [11, 4] }),
  S('stilt-house', -134, 141, 0, { look: 'home', ladder: 'e', c: '#f4a27c' }, { deck: 2.25, pad: false }),
  S('castaway-camp', -179, 108, 0, { seed: 4 }, { pad: [11, 8] }),
  S('lifeguard-tower', -182, 122, 1, undefined, { pad: [4, 4] }),
];
/** On the rim, in the crater, and on the way up. */
const HEIGHTS = [
  S('skyforge', -66, -3, 3, undefined, { pad: false }),
  S('ember-gantry', -74, 18, 1, { h: 7 }, { to: [-160, 44], mat: 0.3, pad: false }),
  S('ember-gantry', 37, 8, 0, { h: 7.5 }, { to: [140, 49], mat: 0.3, pad: false }),
  S('ember-gantry', -27, -87, 2, { h: 3 }, { to: [-24, -128], mat: 0.3, pad: false }),
  S('ember-gantry', 12, 26, 0, { h: 3 }, { to: [38, 131], mat: 0.3, pad: false }),
  S('cable-station', -34, 21, 0, { h: 1 }, { to: [-46, 104, 18], pad: false }),
  // The southern notch already carries the road's basalt bridge.
  ...NOTCHES.filter(([at]) => at !== 180).map(([at, half]) => {
    const [x, z] = round(at, RIM);
    const off = Math.abs(((at - 50 + 540) % 360) - 180);
    return S('rim-bridge', Math.round(x), Math.round(z), 0, { l: half * 2 + 5, w: 3 }, { pad: false, on: crest(off) });
  }),
  S('launch-geyser', -14, -26, 0, { up: 70 }, { pad: false }),
  S('buggy-shed', -20, -58, 0, { c: 'green' }),
  house(16, -20, 1, 8, 7, 1, HONEY, 'TEA', 'shop'),
  S('prospector-tent', 6, 0, 0, { c: '#f6c667' }, { pad: [4, 4] }),
  S('wagon', 10, -7, 1, { load: 'ore' }, { pad: false }),
  S('glowing-crack', -30, -4, 1, { l: 10, seed: 3 }, { pad: false }),
  S('fumarole', -37, -18, 0, { seed: 2 }, { pad: false }),
  S('fumarole', 22, -34, 0, { seed: 5 }, { pad: false }),
  S('balloon-field', -58, 66, 0, undefined, { pad: [16, 14] }),
  S('canvas-tent', -42, 60, 1, { c: '#ee5a3a' }),
  S('canvas-tent', -44, 47, 1, { c: '#f6c667' }),
  S('campfire', -38, 54, 0, { bright: 6 }, { pad: false }),
];
export const SITES = [
  ...HEIGHTS,
  ...PORT,
  ...ASHEN,
  ...BLACKSAND,
  ...GLASS,
  ...RUMBLE,
  ...BEACON,
  ...STEPS,
  ...ORGAN,
  ...FACE,
  ...TERRACES,
  ...HOLLOW,
  ...TURTLE,
];
/** The tunnel from the mouth up to the crater's floor: x, how high, z, how wide and how high it is. */
export const TUBE = [
  [-101, 25, -84, 5, 5],
  [-92, 25.5, -84, 5, 5],
  [-81, 29, -76, 5, 4.5],
  [-70, 33, -62, 16, 9],
  [-72, 38, -46, 5, 4.5],
  [-62, 43, -33, 5, 4.5],
  [-49, 47, -30, 5, 4.5],
  [-37, 50.5, -35, 5, 5],
];

/** The places on the map. `like` is the place on Splashdown Island most like it. */
export const PLACES = [
  {
    name: 'Kettle Lake',
    x: -10,
    z: -32,
    r: 36,
    like: 'Geyser Basin',
    n: 16,
    for: 'the lake in the crater, its geyser and the road out',
  },
  {
    name: 'Skyforge',
    x: -63,
    z: 0,
    r: 25,
    like: 'Thunder Peaks',
    n: 13,
    for: 'the giants’ forge under a broken ring, the best view of all',
  },
  {
    name: 'Hissing Steps',
    x: 56,
    z: -104,
    r: 36,
    like: 'Geyser Basin',
    n: 15,
    for: 'five hot pools, a bath house and two launch geysers',
  },
  {
    name: 'Organ Point',
    x: -22,
    z: -144,
    r: 30,
    like: 'Sea Fort',
    n: 13,
    for: 'cliffs of basalt columns and an old gun battery',
  },
  {
    name: 'Moltenmouth',
    x: -112,
    z: -84,
    r: 28,
    like: 'Lost Temple',
    n: 13,
    for: 'the great stone face, and the lava tube behind it',
  },
  {
    name: 'Lantern Terraces',
    x: -142,
    z: 8,
    r: 38,
    like: 'Harvest Farm',
    n: 16,
    for: 'a farming village on steps, with golf carts',
  },
  {
    name: 'Fern Hollow',
    x: -92,
    z: 70,
    r: 28,
    like: 'Giant Grove',
    n: 14,
    for: 'rope bridges in the trees and bouncing mushrooms',
  },
  {
    name: 'Turtle Lagoon',
    x: -152,
    z: 118,
    r: 36,
    like: 'Mirror Lake',
    n: 14,
    for: 'a giant stone turtle, pedalos and a submarine',
  },
  {
    name: 'Port Ember',
    x: 6,
    z: 112,
    r: 40,
    like: 'Boardwalk Park',
    n: 20,
    for: 'the biggest town: harbour, cable car, cannon and carts',
  },
  {
    name: 'Ashen Row',
    x: 84,
    z: 86,
    r: 30,
    like: 'Dry Gulch',
    n: 14,
    for: 'streets the ash came down on, and a stunt buggy',
  },
  {
    name: 'Blacksand Bay',
    x: 146,
    z: 98,
    r: 34,
    like: 'Stilt Town',
    n: 15,
    for: 'black beach, jet skis, a ramp and a cannon',
  },
  {
    name: 'Glassworks',
    x: 118,
    z: -12,
    r: 28,
    like: 'Maple Mill',
    n: 14,
    for: 'bottle kilns and glass trees beside the lava',
  },
  {
    name: 'Rumble Station',
    x: 118,
    z: -80,
    r: 28,
    like: 'Granite Valley',
    n: 14,
    for: 'the dome where they listen to the volcano',
  },
  {
    name: 'Beacon Stacks',
    x: 144,
    z: -144,
    r: 27,
    like: 'Lighthouse Point',
    n: 12,
    for: 'a tower of fire facing Splashdown Island',
  },
  {
    name: 'The Drowned Crater',
    x: -198,
    z: -176,
    r: 26,
    sea: true,
    like: 'The Blue Hole',
    n: 12,
    for: 'a ring of reef round ruins on the bottom',
  },
  { name: 'The Cinder Queen', x: 208, z: 182, r: 24, sea: true, like: 'Sunken City', n: 12, for: 'a sunken galleon' },
];

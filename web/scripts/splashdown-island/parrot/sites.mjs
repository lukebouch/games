// What stands on Parrot Keys, and what goes between its islands. Metres from the middle, x east and z south. A `pad` is
// level ground made for it: half its size each way, how high it is, how far round it that eases off, how far the land
// is made to go on beyond it, and how far it is from the piece's own middle.
import { ofShell } from './plan.mjs';
import { LIP } from './pools.mjs';

const pad = (a, b, y, skirt = 6, land = 0, ox = 0, oz = 0) => ({ a, b, y, skirt, land, ox, oz });
const S = (piece, x, z, more = {}) => ({ piece, x, z, turn: 0, ...more });
const on = (at, off) => ofShell(at, off).map(Math.round);
const HEAD = on(57, 0);
const PEAK = on(-2, -1);

export const SITES = [
  // ---- Macaw Rock, and the camp of whoever came to look at it
  S('macaw-rock', -164, -126, { floor: [9, 8, 'gold', 'path2'], pad: pad(25, 13, 9, 9, 0, 11) }),
  S('castaway-camp', -116, -108, { pad: pad(7, 6, 1.5, 6) }),
  S('giant-nest', -190, -101, { set: { r: 4.5, eggs: 4 }, pad: pad(6, 6, 8, 6) }),
  S('hidden-shrine', -188, -146, { set: { look: 'jungle' }, pad: pad(6, 6, 10, 7) }),
  S('thatch-hut', -131, -153, { set: { look: 'open', w: 8, d: 6 }, pad: pad(5, 4.5, 7.5, 6) }),
  // ---- Banyan Town
  S('banyan-town', -32, -152, { floor: [6, 6, 'path2', 'path'], pad: pad(13, 13, 5, 8) }),
  S('thatch-hut', -54, -126, { set: { look: 'shop', c: '#e4573d' }, pad: pad(5, 5, 3, 6) }),
  S('thatch-hut', -12, -124, { set: { look: 'bar', c: '#f2a23a' }, turn: 0, pad: pad(5, 5, 2.5, 6) }),
  S('thatch-hut', 6, -172, { set: { look: 'home', c: '#8b5fbf' }, turn: 1, pad: pad(5, 5, 8, 7) }),
  // ---- Over the channel by the Keyhole
  S('keyhole-arch', 42, -147, { set: { l: 48, gap: 24, sea: 12, deep: 10 }, y: 12, sea: true }),
  // ---- Seven Pools and the Conch Light
  S('conch-light', 190, -164, { floor: [12, 12, 'coralsand', 'pave'], pad: pad(13, 13, 13, 8) }),
  S('waterfall', LIP.x, LIP.z, { set: { h: 12, w: 4, mist: false }, y: 11.4, free: true }),
  S('thatch-hut', 158, -116, { set: { look: 'home', c: '#5fae4f' }, turn: 1, pad: pad(5, 5, 7, 7) }),
  S('thatch-hut', 100, -72, { set: { look: 'bar', c: '#2f9fb8' }, pad: pad(5, 5, 2, 6) }),
  S('swing-tree', 143, -92, {}),
  // ---- Moon Gate
  S('moon-gate', 186, -6, { floor: [21, 10, 'pave', 'pave2'], pad: pad(23, 13, 6, 9) }),
  S('thatch-hut', 161, 24, { set: { look: 'shop', c: '#8b5fbf' }, turn: 1, pad: pad(4.5, 5, 2, 5) }),
  // ---- Keelhaul Hall, and the ships that did not get away
  S('keelhaul-hall', 132, 126, { floor: [7, 20, 'path', 'path2'], pad: pad(9, 23, 2.5, 6) }),
  S('pirate-wreck', 104, 114, { pad: pad(8, 15, 0.5, 6, 0, 0, 1) }),
  S('skull-rock', 206, 126, { turn: 1, pad: pad(6, 11, 11, 6) }),
  S('thatch-hut', 166, 146, { set: { look: 'home', c: '#e4573d' }, pad: pad(5, 5, 6, 7) }),
  // ---- Lantern Quay
  S('thatch-hut', 22, 181, { set: { look: 'bar', c: '#e4573d', w: 9 }, turn: 2, pad: pad(6, 5, 2, 5) }),
  S('thatch-hut', 46, 182, { set: { look: 'shop', c: '#f2a23a', w: 9 }, turn: 2, pad: pad(6, 5, 2, 5) }),
  S('fish-auction', 36, 169, { pad: pad(7, 5, 2, 5) }),
  // ---- Shellback
  S('shellback-head', HEAD[0], HEAD[1], { set: { heading: -38 }, pad: pad(9, 9, 1.5, 4) }),
  S('thatch-hut', PEAK[0], PEAK[1], { set: { look: 'open', w: 6, d: 6 }, pad: pad(5, 5, 16, 5) }),
  S('giant-nest', -103, 158, { set: { r: 3, eggs: 3 }, pad: pad(4, 4, 3.5, 3) }),
  // ---- Coconut Works
  S('coconut-works', -196, 120, { floor: [9, 8, 'path', 'path2', -8, 0], pad: pad(22, 10, 3.5, 7, 0, 4) }),
  S('thatch-hut', -178, 90, { set: { look: 'home', c: '#f2c14a' }, turn: 3, pad: pad(5, 5, 2.5, 6) }),
  S('balloon-field', -196, 153, { pad: pad(8, 8, 4, 6) }),
  S('thatch-hut', -178, 169, { set: { look: 'bar', c: '#5fae4f' }, turn: 2, pad: pad(5, 5, 1.5, 5) }),
  // ---- Hush Cove
  // Keep the apron south of the bar, leaving a half-metre step onto the sand at the mouth of Hush Grotto.
  S('thatch-hut', -172, 4, { set: { look: 'bar', c: '#2f9fb8', w: 6 }, turn: 1, pad: pad(4, 5, 1, 3, 0, 1) }),
  S('tiki-head', -213, -6, { set: { h: 7, c: '#8b8f94' }, turn: 3, pad: pad(3, 3, 17, 4) }),
  S('tiki-head', -196, -27, { set: { h: 6, c: '#8b8f94' }, turn: 0, pad: pad(3, 3, 17, 4) }),
  S('tiki-head', -151, -15, { set: { h: 5.5, c: '#8b8f94' }, turn: 1, pad: pad(3, 3, 10, 4) }),
  S('tiki-head', -162, 27, { set: { h: 6, c: '#8b8f94' }, turn: 1, pad: pad(3, 3, 12, 4) }),
  // ---- Star Cay
  S('hill-zone', -20, 4, { set: { w: 6, d: 4 }, pad: pad(6, 6, 1.5, 6) }),
  S('beach-huts', -10, 20, { set: { n: 4, seed: 2 }, turn: 2 }),
  S('lifeguard-tower', -38, -2, { turn: 1 }),
  S('beach-umbrella', -4, -3, {}),
  S('beach-umbrella', -30, 16, { set: { c: '#2f9fb8' } }),
  S('beach-umbrella', -30, -3, { set: { c: '#f2c14a' } }),
  // ---- Tangle Key, on stilts
  S('stilt-house', 66, 21, { set: { look: 'home', ladder: 's', c: '#5fb7b0' }, y: 1.5, free: true }),
  S('stilt-house', 90, 44, { set: { look: 'fish', ladder: 's', c: '#e8a35a' }, y: 1.5, free: true }),
  // ---- The rocks between
  S('tiki-head', -88, -36, { set: { h: 9, c: '#8b8f94' }, turn: 2, pad: pad(4, 4, 2, 4) }),
  S('giant-nest', 92, -14, { set: { r: 3.5, eggs: 2 }, pad: pad(5, 5, 1, 3) }),
];

/** Bridges and walks: how they look and the points they go by, with level ground under each end. */
const W = (look, keys, more = {}) => ({ look, keys, ...more });
export const WALKS = [
  W(
    'rope',
    [
      [-114, 7, -148],
      [-91, 7, -153],
    ],
    { w: 2.4, dip: 0.9 },
  ),
  W(
    'rope',
    [
      [-85, 7, -154],
      [-68, 7, -156],
    ],
    { w: 2.4, dip: 0.7 },
  ),
  W(
    'ribs',
    [
      [176, 5, -71],
      [176, 5, -44],
    ],
    { w: 3.4 },
  ),
  W(
    'rope',
    [
      [188, 7, 44],
      [188, 7, 82],
    ],
    { w: 2.6, dip: 1.2 },
  ),
  W(
    'rope',
    [
      [-198, 7, 83],
      [-190, 8, 50],
    ],
    { w: 2.4, dip: 1.1 },
  ),
  W(
    'rope',
    [
      [-169, 12, -36],
      [-169, 9, -82],
    ],
    { w: 2.4, dip: 1.6 },
  ),
  W(
    'quay',
    [
      [147, 1.5, 10],
      [138, 1.5, 15.5],
      [130, 4.2, 20.5],
      [125, 4.2, 23.5],
      [117, 1.5, 28.5],
      [105, 1.5, 33],
      [90, 1.5, 36],
      [78, 1.5, 31],
      [62, 1.5, 30],
      [50, 1.5, 33],
      [42, 1.5, 30],
      [35, 4.2, 28],
      [30, 4.2, 27],
      [21, 1.5, 27],
      [-2, 1.5, 27],
    ],
    { w: 2.8 },
  ),
  W(
    'quay',
    [
      [102, 1.5, 152],
      [94, 1.5, 155],
      [87, 4.2, 158],
      [81, 4.2, 160.5],
      [73, 1.5, 164],
      [62, 1.5, 169],
    ],
    { w: 3 },
  ),
  W(
    'quay',
    [
      [8, 1.5, 175],
      [-4, 1.5, 171],
      [-11, 4.2, 168.5],
      [-16, 4.2, 167],
      [-24, 1.5, 164],
      [-37, 1.5, 159],
    ],
    { w: 3 },
  ),
  W(
    'quay',
    [
      [-138, 1.5, 164],
      [-145, 1.5, 162],
      [-152, 4.2, 159.5],
      [-155, 4.2, 158.4],
      [-162, 1.5, 155],
      [-168, 1.5, 152],
    ],
    { w: 2.8 },
  ),
  W(
    'quay',
    [
      [-24, 1.5, -32],
      [-26, 1.5, -52],
      [-26, 4.2, -61],
      [-27, 4.2, -67],
      [-27, 1.5, -76],
      [-29, 1.5, -116],
    ],
    { w: 3 },
  ),
  W(
    'quay',
    [
      [-66, 1, 48.5],
      [-73, 3.4, 54],
      [-79, 3.4, 58.5],
      [-87, 1, 64],
    ],
    { w: 2.8 },
  ),
];
/** The ground at the ends of those: x, z, half its size, how high, how far it eases off and how far the land goes on. */
export const ENDS = [
  [-48, -143.5, 5, 2, 5, 4, 3], // Foot of the stairs west of the banyan.
  [-116, -147, 4, 4, 7, 7, 5],
  [-88, -154, 4, 3.6, 7, 3, 3],
  [-65, -156, 4, 4, 7, 8, 5],
  [15, -147, 5, 4, 12, 10, 5],
  [69, -147, 5, 4, 12, 10, 5],
  [176, -74, 4, 4, 5, 7, 4],
  [176, -41, 4, 4, 5, 6, 4],
  [188, 41, 4, 4, 7, 7, 4],
  [188, 85, 4, 4, 7, 7, 4],
  [-198, 86, 4, 4, 7, 7, 4],
  [-190, 47, 4, 4, 8, 7, 4],
  [-169, -33, 4, 4, 12, 7, 4],
  [-169, -85, 4, 4, 9, 7, 4],
  [150, 9, 4, 3, 1.5, 6, 3],
  [-3, 27, 3, 3, 1.5, 5, 3],
  [105, 152, 4, 3, 1.5, 6, 3],
  [59, 170, 4, 3, 1.5, 6, 3],
  [11, 176, 4, 3, 1.5, 6, 3],
  [-39, 158, 3, 3, 1.5, 6, 3],
  [-136, 165, 3, 3, 1.5, 6, 3],
  [-170, 151, 3, 3, 1.5, 6, 3],
  [-24, -30, 3, 3, 1.5, 6, 3],
  [-29, -116, 3, 3, 1.5, 6, 3],
  [-64, 47, 3, 3, 1, 5, 3],
  [-89, 65, 3, 3, 1, 5, 3],
  // The bank of the spring over the great fall, and where two of the lines come down.
  [112, -167, 5, 3, 24, 9, 0],
  [196, -32, 4, 4, 8, 6, 0],
  [-208, 90, 4, 4, 7, 4, 0],
  [73, 13, 4, 4, 1.5, 4, 0],
  [64, 181, 5, 3.5, 2, 4, 0],
  [-45, -7, 5, 4, 1.5, 4, 0],
];

/** Docks, from somewhere on the beach out over the water: turn, how long, and what is tied up at it. */
export const DOCKS = [
  { x: -106, z: -112, dir: [1, 0], l: 18, boats: 'mixed' },
  { x: -46, z: -122, dir: [0, 1], l: 18, boats: 'speedboat' },
  { x: 128, z: -66, dir: [0, 1], l: 18, boats: 'jetskis' },
  { x: 152, z: -12, dir: [-1, 0], l: 18, boats: 'mixed' },
  { x: 124, z: 96, dir: [0, -1], l: 18, boats: 'mixed' },
  { x: 34, z: 168, dir: [0, -1], l: 20, boats: 'speedboat' },
  { x: -176, z: 112, dir: [1, 0], l: 18, boats: 'jetskis' },
  { x: -7, z: -1, dir: [1, 0], l: 20, boats: 'sub' },
  { x: -49, z: -5, dir: [0, 1], l: 14, boats: 'pedalos' },
];

/** Wheels, and what throws people about. */
export const RIDES = [
  S('golf-cart-stand', -134, -100, { set: { n: 2, c: 'red' }, turn: 1, pad: pad(5, 8, 4.5, 6, 0, 0, 5) }),
  S('buggy-shed', 178, 108, { set: { c: 'red' }, turn: 1, pad: pad(5, 6, 4.5, 6) }),
  S('golf-cart-stand', 168, -90, { set: { n: 2, c: 'blue' }, turn: 0, pad: pad(5, 4, 5, 5) }),
  S('buggy-shed', -170, 134, { set: { c: 'green' }, turn: 3, pad: pad(5, 6, 2, 5) }),
  S('bounce-mushroom', 99, -136, { set: { up: 16, seed: 1 }, pad: pad(3, 3, 12, 3) }),
  S('bounce-mushroom', -146, 0, { set: { up: 13, seed: 2 }, pad: pad(3, 3, 3, 4) }),
  S('bounce-mushroom', -101, 172, { set: { up: 12, seed: 3 }, pad: pad(3, 3, 1.5, 3) }),
  S('launch-geyser', 150, -177, { set: { up: 45 }, pad: pad(4, 4, 9, 6) }),
  S('launch-geyser', -142, -110, { set: { up: 40 }, pad: pad(4, 4, 6, 5) }),
  S('circus-cannon', 56, 186, { turn: 1, to: [PEAK[0] + 8, PEAK[1] - 2, 16], pad: pad(4, 5, 2, 5) }),
  S('circus-cannon', -184, -160, { turn: 3, to: [0, -5], pad: pad(4, 4, 10, 6) }),
  S('zip-tower', 170, -143, { set: { h: 12 }, turn: 0, to: [196, -32], pad: pad(4, 4, 10, 6) }),
  S('zip-tower', -138, -140, { set: { h: 14 }, turn: 3, bare: true, to: [-45, -9], pad: pad(4, 4, 8, 6) }),
  S('zip-tower', 201, 152, { set: { h: 9 }, turn: 1, to: [63, 181], pad: pad(4, 4, 11, 6) }),
  S('zip-tower', -208, 24, { set: { h: 8 }, turn: 0, to: [-208, 90], pad: pad(4, 4, 15, 6) }),
  S('zip-tower', 98, -170, { set: { h: 15 }, turn: 0, to: [73, 13], pad: pad(4, 4, 17, 6) }),
  S('stunt-ramp', 0, 128, { set: { w: 7, h: 4 }, turn: 1, y: -2, sea: true, room: 22 }),
  S('stunt-ramp', -128, -56, { set: { w: 7, h: 4 }, turn: 3, y: -2, sea: true, room: 22 }),
  S('stunt-ramp', 62, -36, { set: { w: 7, h: 4 }, turn: 1, y: -2, sea: true, room: 22 }),
  S('stunt-ramp', -120, 24, { set: { w: 7, h: 4 }, turn: 0, y: -2, sea: true, room: 22 }),
];

/** On the bed of the sea: how deep it is laid there, and how much room it is given. */
export const DEEP = [
  S('coral-garden', 58, -8, { set: { r: 11, look: 'bright', seed: 3 }, bed: [12, 12, -5.5] }),
  S('coral-garden', 34, -30, { set: { r: 8, look: 'pale', seed: 8 }, bed: [9, 9, -5] }),
  S('giant-clam', 46, -20, { set: { seed: 4 }, bed: [3, 3, -6] }),
  S('sea-arch', 72, -24, { set: { w: 14, h: 5, seed: 2 }, turn: 1, bed: [4, 9, -7] }),
  S('sunken-galleon', 28, 92, { turn: 1, bed: [11, 19, -11] }),
  S('steamer-wreck', -14, 104, { turn: 1, bed: [6, 18, -8] }),
  S('drowned-ruins', 6, 68, { set: { r: 9, seed: 5 }, bed: [11, 11, -7] }),
  S('sea-vents', 8, 90, { set: { seed: 6 }, bed: [5, 5, -11] }),
  S('whale-fall', -218, -62, { set: { l: 22 }, turn: 1, bed: [6, 13, -14] }),
  S('sea-vents', -204, -62, { set: { seed: 2 }, bed: [5, 5, -14] }),
  S('kelp-forest', -96, 14, { set: { w: 16, d: 14, h: 5, seed: 7 }, bed: [9, 8, -6.5] }),
  S('giant-clam', -72, -68, { set: { seed: 9 }, bed: [3, 3, -6] }),
  S('fallen-colossus', -84, -92, { bed: [11, 8, -8] }),
  S('drowned-ruins', 58, 66, { set: { r: 6, seed: 11 }, bed: [8, 8, -5.5] }),
];

/** Water kept deep enough for boats: the ways in and out of the lagoon. */
export const CHANNELS = [
  [
    [44, -212],
    [42, -147],
    [40, -108],
    [30, -70],
  ],
  [
    [232, -56],
    [200, -58],
    [176, -57],
    [130, -36],
    [100, -36],
  ],
  [
    [236, 64],
    [200, 64],
    [176, 64],
    [136, 60],
    [127.5, 22],
    [120, -20],
  ],
  [
    [82, 210],
    [84, 159],
    [72, 128],
    [66, 78],
    [32, 60],
  ],
  [
    [-13.5, 210],
    [-13.5, 168],
    [-20, 130],
    [-30, 90],
  ],
  [
    [-153, 208],
    [-153.5, 159],
    [-148, 124],
    [-146, 100],
    [-138, 60],
  ],
  [
    [-236, 64],
    [-194, 66],
    [-150, 72],
    [-126, 56],
    [-112, 20],
  ],
  [
    [-236, -60],
    [-200, -60],
    [-169, -62],
    [-124, -67],
    [-60, -62],
    [-26.5, -64],
    [30, -66],
  ],
  [
    [-76, 56],
    [-66, 74],
  ],
  [
    [-76, 56],
    [-88, 40],
  ],
  [
    [32.5, 24],
    [36, 2],
  ],
  [
    [32.5, 24],
    [30, 46],
  ],
];

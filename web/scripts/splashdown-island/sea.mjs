// The sea round the island that land.mjs draws: the islets in it, how its bed lies, and what stands on that. Heights
// are in metres like everything else, the sea's own being SEA.
// A diver should always see the next thing from the last: a shelf in the light by every shore, a drop-off beyond it,
// and something at the foot of that.
import { clamp, curve, fbm, hash, lerp, near, noise, smooth } from './sums.mjs';

const SEA = -0.6;
/**
 * Land to swim or drive to, each with one thing on it that is worth the trip: its middle, half its size each way, how
 * rocky it is and how much it rises in the middle.
 */
export const ISLETS = [
  { name: 'Treasure island', x: -299, z: -241, a: 13, b: 14, r: 0.1, up: 1.5 },
  { name: 'Castaway', x: 116, z: -254, a: 20, b: 13.5, r: 0.1, up: 0.8 },
  { name: 'Shrine rock', x: -298, z: 113, a: 14, b: 13, r: 0.2, up: 1 },
  { name: 'Sandbar', x: 300, z: 150, a: 6.5, b: 13, r: 0, up: 0 },
  { name: 'Lone palm', x: 206, z: 264, a: 5, b: 4.6, r: 0, up: 0.4 },
];

// ---- What is put on the bed, which is levelled under it: how big it is each way as it stands, and how high its floor
// is, or else as the bed lies there
/**
 * How high each kind stands, so that the bed can be let down until it is all under water. The galleon's mast, the rig
 * and the first of the lamps are meant to show.
 */
const TALL = {
  'coral-garden': s => (s.r > 5 ? 5.8 : 3),
  'sea-arch': s => s.h + 2,
  'giant-clam': () => 1.9,
  'sea-vents': () => 7, // With room for its smoke.
  'whale-fall': s => s.l * 0.245,
};
const sunk = (piece, x, z, turn, set, w, d, y, skirt = 5) => ({
  piece,
  x,
  z,
  turn,
  ...(set ? { set } : {}),
  w,
  d,
  y,
  skirt,
});
const ruins = (x, z, r, seed, y) => sunk('drowned-ruins', x, z, 0, { r, seed }, r * 2, r * 2, y, 6);
const coral = (x, z, r, look, seed, y) => sunk('coral-garden', x, z, 0, { r, look, seed }, r * 1.5, r * 1.5, y, 4);
const clam = (x, z, turn, seed) => sunk('giant-clam', x, z, turn, { seed }, 4, 4, undefined, 2);
const arch = (x, z, turn, w, h, seed) =>
  sunk('sea-arch', x, z, turn, { w, h, seed }, turn % 2 ? 4 : w, turn % 2 ? w : 4, undefined, 3);
const vents = (x, z, turn, seed) => sunk('sea-vents', x, z, turn, { seed }, 7, 7, undefined, 3);
const kelp = (x, z, w, d, h, seed) => sunk('kelp-forest', x, z, 0, { w, d, h, seed }, w, d, undefined, 7);
/** The street down the middle of the Sunken City, from the temple's steps to the giant, and the one across it. */
const CITY = { x: 174, z: 26, a: 40, b: 60, y: -13 };
const STREETS = [
  [
    [174, 10],
    [174, 66],
  ],
  [
    [140, 40],
    [207, 40],
  ],
  [
    [174, -26],
    [174, -44],
  ],
];
/** How low the trench goes, and the ground each side of it that is let alone. */
const ABYSS = -22;
const TRENCH = curve([
  [197, -60, 4],
  [205, -42, 6],
  [212, -20, 6.5],
  [215, 4, 6],
  [222, 24, 7],
  [236, 40, 6],
  [256, 55, 6.5],
  [280, 66, 8],
  [304, 74, 6],
  [318, 78, 4],
]);
/** The round hole in the shelf at the island's northeast corner. */
export const HOLE = { x: 284, z: -231, r: 13, shelf: 31, y: ABYSS };
/** Street lamps, still lit, from the bar by the wreck down to the lab. */
const LAMPS = [
  [-256, 203],
  [-259, 211],
  [-263, 218],
  [-268, 225],
  [-263, 232],
];
export const SUNK = [
  // ---- The Sunken City, in the middle of the bay, where the pier's cafe looks down on it
  sunk('drowned-temple', 174, -8, 0, undefined, 26, 34, CITY.y),
  ruins(156, 27, 12, 3, CITY.y),
  ruins(191, 27, 11, 8, CITY.y),
  ruins(158, 54, 11, 21, CITY.y),
  ruins(191, 54, 11, 34, CITY.y),
  ruins(152, -5, 7, 47, CITY.y),
  ruins(174, -46, 9, 55, CITY.y),
  sunk('fallen-colossus', 174, 73, 0, undefined, 18, 9, CITY.y),
  vents(140, 40, 1, 2),
  vents(203, 14, 3, 6),
  coral(183, 40, 4, 'bright', 101),
  coral(166, 66, 4, 'bright', 102),
  coral(164, 14, 3, 'pale', 103),
  coral(181, 64, 3, 'bright', 104),
  // The galleon on a ledge of the slope under the west beach, and coral on the shelf over it
  sunk('sunken-galleon', 135, 4, 1, undefined, 12, 35, -9.5, 4),
  coral(113, -25, 5, 'bright', 1),
  coral(123, -22, 5, 'pale', 2),
  coral(116, -12, 4, 'bright', 4),
  coral(121, 27, 8, 'bright', 14),
  coral(116, 65, 4, 'pale', 8),
  coral(125, 68, 7, 'bright', 5),
  coral(119, 77, 5, 'bright', 9),
  clam(127, -34, 1, 3),
  clam(130, 52, 2, 9),
  // The submarine, on the edge of the deep, and what is down there: arches over the way, and warm vents to breathe at
  sunk('sunken-submarine', 200, -14, 1, undefined, 12, 33, -14, 2),
  vents(203, -46, 0, 11),
  vents(211, -25, 0, 12),
  vents(215, -4, 1, 13),
  vents(218, 15, 0, 14),
  vents(229, 33, 0, 15),
  vents(247, 49, 0, 16),
  vents(269, 61, 0, 17),
  vents(291, 70, 0, 18),
  vents(310, 77, 0, 20),
  arch(213, -13, 0, 13, 9, 4),
  arch(236, 40, 1, 14, 9, 7),
  clam(222, 25, 0, 22),
  clam(281, 67, 1, 26),
  // Sea mounts with gardens on them, up in the light
  coral(143, -58, 5, 'bright', 27),
  coral(149, -65, 5, 'bright', 28),
  coral(147, 82, 8, 'pale', 31),
  coral(204, 89, 5, 'bright', 33),
  coral(212, 94, 5, 'pale', 34),
  coral(230, 0, 7, 'pale', 36, -9),
  kelp(190, -72, 20, 12, 4, 6),
  arch(240, 14, 1, 12, 4.5, 12),
  clam(160, 100, 0, 41),
  // ---- The west cove: the kelp, with an air vent in a glade of it
  kelp(-268, 121, 20, 30, 6, 11),
  kelp(-236, 114, 34, 26, 10, 3),
  kelp(-203, 118, 22, 24, 9, 17),
  vents(-216, 134, 0, 19),
  clam(-222, 93, 2, 44),
  arch(-184, 116, 0, 14, 7, 21),
  coral(-201, 143, 5, 'bright', 45),
  coral(-193, 149, 4, 'pale', 46),
  sunk('boat', -248, 96, 1, { l: 8, c: '#7d8a78' }, 4, 9),
  // ---- The northeast corner: the blue hole, a bomber off the guns that were meant for it, and coral round the rim
  vents(HOLE.x + 5, HOLE.z + 4, 0, 23),
  vents(HOLE.x - 5.5, HOLE.z - 6, 2, 25),
  coral(250, -221, 8, 'bright', 51),
  coral(263, -264, 8, 'bright', 53),
  coral(300, -201, 7, 'pale', 57),
  coral(306, -264, 7, 'bright', 59),
  clam(266, -254, 1, 58),
  sunk('sunken-bomber', 206, -226, 1, undefined, 20, 24, undefined, 6),
  coral(222, -200, 8, 'deep', 61),
  vents(226, -240, 0, 24),
  arch(170, -222, 0, 14, 8, 28),
  // ---- The southeast corner, under the rig
  { ...sunk('sea-rig', 284, 240, 1, undefined, 26, 30, -15.5, 6), deck: 8.4, to: [232, 199] },
  vents(302, 252, 0, 31),
  vents(264, 226, 0, 32),
  vents(284, 238, 0, 34),
  sunk('freight', 276, 256, 0, undefined, 8, 4),
  sunk('freight', 296, 222, 1, undefined, 4, 8),
  coral(250, 250, 8, 'deep', 63),
  clam(268, 262, 1, 64),
  // ---- The southwest corner, a long way from anywhere: the lab, and a street of lamps that leads to it off the end of
  // the bar
  sunk('sea-lab', -287, 241, 0, undefined, 36, 30, -18.5, 6),
  ...LAMPS.map(([x, z]) => sunk('street-lamp', x, z, 0, undefined, 2, 2, undefined, 1)),
  sunk('bench', -260.5, 207, 1, undefined, 2, 3, undefined, 1),
  vents(-258, 236, 0, 37),
  vents(-291, 263, 1, 38),
  coral(-251, 262, 8, 'pale', 67),
  clam(-262, 258, 3, 68),
  // ---- Elsewhere round the coast
  sunk('whale-fall', 298, 88, 0, { l: 24 }, 26, 10, -8.5, 5),
  coral(289, 107, 5, 'bright', 71),
  clam(288, 188, 0, 72),
  arch(299, 207, 0, 14, 8, 73),
  coral(66, 266, 8, 'bright', 74),
  kelp(12, 268, 26, 16, 4, 75),
  clam(38, 270, 1, 76),
  arch(-58, 264, 0, 14, 6, 77),
  coral(-128, 268, 9, 'bright', 78),
  kelp(-172, 268, 30, 16, 4, 79),
  clam(-196, 270, 2, 80),
  coral(-14, -254, 9, 'bright', 81),
  arch(-18, -240, 0, 12, 4, 82),
  clam(8, -260, 1, 83),
  coral(140, -222, 8, 'deep', 84),
  kelp(84, -226, 18, 20, 6, 85),
  clam(60, -262, 0, 86),
  arch(-126, -262, 0, 14, 6, 87),
  coral(-160, -262, 9, 'bright', 88),
  clam(-302, -204, 1, 89),
  coral(-306, -172, 5, 'pale', 90),
  clam(-310, -110, 0, 91),
  kelp(-306, 52, 18, 26, 8, 92),
  clam(-306, -36, 1, 93),
  vents(-190, -272, 0, 94),
  coral(309, -32, 5, 'bright', 95),
  coral(313, -1, 5, 'pale', 98),
  clam(308, -140, 1, 96),
  vents(248, -188, 0, 97),
];
/** Things nobody would think to find down there, each somewhere of its own. */
SUNK.push(
  sunk('feast-table', 251, 14, 1, { l: 3 }, 4, 6, undefined, 3),
  sunk('lantern', 251, 17, 0, undefined, 2, 2, undefined, 1),
  sunk('station-wagon', 243, 5, 1, { c: '#e8c25a' }, 5, 4, undefined, 2),
  sunk('phone-box', 254, 51, 2, undefined, 3, 3, undefined, 2),
  sunk('piano', HOLE.x + 2, HOLE.z + 11.3, 2, undefined, 1, 1, -11, 0),
  sunk('street-lamp', HOLE.x + 4.5, HOLE.z + 10.6, 0, undefined, 1, 1, -11, 0),
);
/** Rocks that come up out of the deep: their middle, how far they reach and how high they stand. */
const MOUNTS = [
  [146, -34, 13, -4],
  [148, 74, 12, -4.5],
  [146, -62, 11, -4],
  [228, -12, 11, -5],
  [208, 92, 12, -4],
  [262, -196, 12, -5],
  [216, -262, 14, -4],
  [172, -238, 12, -5],
  [128, -226, 11, -5.5],
  [290, 218, 9, -7],
  [240, 270, 12, -5],
  [-250, 264, 12, -5],
  [-222, 98, 9, -5.5],
  [-176, 104, 9, -5],
  [304, 178, 11, -4.5],
  [-306, -76, 11, -4],
  [-112, 268, 9, -5],
  [28, -262, 11, -4.5],
  [306, -64, 10, -4.5],
  [-306, 226, 9, -8],
  [262, 80, 7, -3.5],
];
/** Where the sea stays shallow however far out: about Stilt Town, and the bar to the wreck. */
const SHALLOWS = [
  [-98, 218, 50],
  [-266, 178, 34],
];
/** Where boats lie: deep enough to float them, half this far each way round the point. */
const DREDGED = [
  [-139, -241, 7, 7, -4],
  [-60, 228, 7, 6, -2.5],
];

/**
 * How the bed lies, given how far each metre is from land (`inland`, below 0 at sea) and how rocky the coast nearest
 * is.
 */
export function seaBed(inland, rocky, cellOf) {
  /** Before anything is put in it: a beach to wade from, a shelf in the light, a drop-off, and the open bed. */
  const wild = (x, z) => {
    let c = cellOf(x, z);
    const rock = smooth(0.42, 0.58, rocky[c]);
    // Rock breaks off in blocks, as the cliffs over it do.
    if (rock > 0.5) c = cellOf(Math.floor(x / 2) * 2 + 1, Math.floor(z / 2) * 2 + 1);
    const d = Math.max(0, -inland[c]);
    const wade = clamp(0.7 + d * lerp(0.045, 0.12, rock) + 0.25 * fbm(x, z, 18, 101), 0.7, 1.4);
    const wide = noise(x / 34, z / 34, 301);
    const sand = (o =>
      Math.min(o * 0.3, 4) + clamp(o - 13, 0, 8 + 12 * wide) * 0.06 + Math.max(0, o - 21 - 12 * wide) * 0.62)(
      Math.max(0, d - 9),
    );
    const cliff = ((o, at) => Math.min(o * 0.95, at) + Math.max(0, o - at / 0.95 - 3 - 10 * wide) * 0.95)(
      Math.max(0, d - 2),
      2.6 + 3 * noise(x / 20, z / 20, 303),
    );
    let deep = Math.min(lerp(sand, cliff, rock), 11 + 2 * fbm(x, z, 52, 102) + 0.7 * fbm(x, z, 15, 104));
    for (const [a, b, r] of SHALLOWS) deep *= smooth(r * 0.7, r, Math.hypot(x - a, z - b));
    // Ripples on the open sand, and rocks standing in it.
    if (
      deep > 7 &&
      Math.sin((x * 0.5 + z * 0.8) * 0.9 + 2.4 * fbm(x, z, 22, 305)) > 0.45 &&
      noise(x / 30, z / 30, 307) > 0.5
    )
      deep -= 0.5;
    const bx = Math.floor(x / 2);
    const bz = Math.floor(z / 2);
    const crag = fbm(bx * 2, bz * 2, 15, 309, 2) - 0.5;
    if (crag > 0 && deep > 3.5) deep = Math.max(3, deep - Math.min(5, 1 + crag * 16 + 1.5 * hash(bx, bz, 311)));
    return SEA - wade - Math.max(0, deep);
  };
  const flats = SUNK.map(s => {
    let y = s.y;
    if (y === undefined) {
      const all = [];
      for (let i = -2; i <= 2; i++) {
        for (let k = -2; k <= 2; k++) all.push(lies(s.x + (i * s.w) / 4, s.z + (k * s.d) / 4));
      }
      all.sort((a, b) => a - b);
      y = Math.round(all[12] * 2) / 2;
    }
    const tall = TALL[s.piece]?.(s.set);
    if (tall) y = Math.min(y, Math.floor((SEA - 0.8 - tall) * 2) / 2);
    // Kelp grows to just under the top of the water, however deep it stands.
    return {
      ...s,
      y,
      ...(s.piece === 'kelp-forest' ? { set: { ...s.set, h: clamp(Math.floor((SEA - 0.4 - y) * 2) / 2, 2, 14) } } : {}),
    };
  });
  function shaped(x, z) {
    let y = wild(x, z);
    const bx = Math.floor(x / 2) * 2 + 1;
    const bz = Math.floor(z / 2) * 2 + 1;
    {
      const q = Math.hypot((x - CITY.x) / CITY.a, (z - CITY.z) / CITY.b) + 0.08 * fbm(x, z, 14, 313);
      if (q < 1.2) y = lerp(CITY.y, y, smooth(0.8, 1.2, q));
    }
    for (const [a, b, r, top] of MOUNTS) {
      const q = Math.hypot(bx - a, bz - b) / r + 0.32 * fbm(bx, bz, 9, 315);
      if (q < 1.3) y = Math.max(y, top - 9 * smooth(0.3, 1.3, q) - 0.8 * hash(bx, bz, 317));
    }
    if (x > 180) {
      const n = near(TRENCH, x, z);
      const half = lerp(n.p[2], n.q[2], n.u);
      const q = near(TRENCH, bx, bz).off - half - 1.6 * fbm(bx, bz, 8, 319);
      if (q < 5)
        y = Math.min(
          y,
          lerp(ABYSS + 0.6 * fbm(x, z, 9, 321) + (4 - Math.min(4, half)) * 3, y, clamp(q / 5, 0, 1) ** 1.6),
        );
    }
    {
      // The hole: its shelf of white sand, the lip that shows from the air, and a wall straight down with one ledge
      // half way.
      const l = Math.hypot(x - HOLE.x, z - HOLE.z);
      const a = Math.atan2(z - HOLE.z, x - HOLE.x);
      const q = l + 2.5 * fbm(x, z, 16, 323);
      if (q < HOLE.shelf + 12)
        y = lerp(q < HOLE.r + 6 ? -2 : -2.8 - 0.4 * fbm(x, z, 12, 325), y, smooth(HOLE.shelf - 6, HOLE.shelf + 12, q));
      const rim = Math.hypot(bx - HOLE.x, bz - HOLE.z) + 0.9 * hash(bx, bz, 327);
      if (rim < HOLE.r) y = rim > HOLE.r - 3.4 && a > 0.6 && a < 2.4 ? -11 : HOLE.y;
    }
    return y;
  }
  /** The same, but whatever is out there, nobody wades off the end of a beach. */
  function lies(x, z) {
    const c = cellOf(x, z);
    return rocky[c] < 0.45 ? Math.max(shaped(x, z), SEA - 1.4 - Math.max(0, -inland[c] - 9) * 0.36) : shaped(x, z);
  }
  /** How high it is there. */
  const at = (x, z) => {
    let y = lies(x, z);
    const c = cellOf(x, z);
    const d = -inland[c];
    for (const s of flats) {
      const q = Math.hypot(
        Math.max(0, Math.abs(x - s.x) - s.w / 2 - 0.5),
        Math.max(0, Math.abs(z - s.z) - s.d / 2 - 0.5),
      );
      if (q < s.skirt) y = lerp(s.y, y, smooth(0, s.skirt, q));
    }
    for (const [a, b, p, q, to] of DREDGED) {
      if (Math.abs(x - a) < p && Math.abs(z - b) < q) y = Math.min(y, to);
    }
    y = Math.min(y, SEA - 0.4);
    // Wet sand, then half a metre at a time, so that anyone can walk in and out again.
    return rocky[c] < 0.6 && d < 5.4 ? Math.max(y, d < 1.5 ? -0.5 : d < 3.4 ? -1 : -3) : y;
  };
  return { at, flats };
}

const inHole = (x, z) => Math.hypot(x - HOLE.x, z - HOLE.z);
/**
 * What the bed is covered with, by the names of land.mjs's colours. `step` is how high the biggest step beside it is.
 */
export function bedCover(x, z, y, step, rock) {
  const ragged = fbm(x, z, 21, 331) * 0.6 + fbm(x, z, 6, 333) * 0.5;
  for (const [i, [a, b]] of STREETS.entries()) {
    if (
      Math.abs(y - CITY.y) < 1.1 &&
      x > Math.min(a[0], b[0]) - 3 &&
      x < Math.max(a[0], b[0]) + 3 &&
      z > Math.min(a[1], b[1]) - 3 &&
      z < Math.max(a[1], b[1]) + 3 &&
      ragged < 0.42
    )
      return (Math.floor(x / 2) + Math.floor(z / 2) + i) & 1 ? 'street' : 'street2';
  }
  if (step >= 1.5) return hash(Math.floor(x / 2), Math.floor(z / 2), 335) < 0.5 ? 'searock' : 'searock2';
  const l = inHole(x, z);
  if (l < HOLE.shelf + 3 * ragged && y > -4) return 'coralsand';
  if (y < -17) return ragged > 0.2 ? 'abyss2' : 'abyss';
  if (rock > 0.6 && y > -4) return ragged > 0.1 ? 'scree2' : 'searock';
  if (y > -9 && y < -2.4 && ragged > 0.34) return 'weed';
  return y > -5 + 2 * ragged ? 'bed' : y > -10 + 3 * ragged ? 'sand3' : ragged > 0.3 ? 'ooze' : 'deepsand';
}

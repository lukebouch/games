// The sea round Cinder Peak: how its bed lies, and what stands on it.
import { clamp, fbm, hash, lerp, noise, smooth } from '../sums.mjs';
import { SEA } from './land.mjs';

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
const coral = (x, z, r, look, seed, y) => sunk('coral-garden', x, z, 0, { r, look, seed }, r * 1.5, r * 1.5, y, 4);
const vents = (x, z, turn, seed, y) => sunk('sea-vents', x, z, turn, { seed }, 7, 7, y, 3);
const clam = (x, z, turn, seed) => sunk('giant-clam', x, z, turn, { seed }, 4, 4, undefined, 2);
const arch = (x, z, turn, w, h, seed) =>
  sunk('sea-arch', x, z, turn, { w, h, seed }, turn % 2 ? 4 : w, turn % 2 ? w : 4, undefined, 3);
const kelp = (x, z, w, d, h, seed) => sunk('kelp-forest', x, z, 0, { w, d, h, seed }, w, d, undefined, 7);

/** A crater like the one on the island that the sea has filled: its middle, and how far out its rim is. */
export const DROWNED = { x: -198, z: -176, r: 19, y: -13 };
/** Where the steamer lies. */
export const WRECK = { x: 208, z: 182, y: -13 };
export const SUNK = [
  sunk('drowned-ruins', DROWNED.x, DROWNED.z, 0, { r: 9, seed: 61 }, 18, 18, DROWNED.y, 4),
  vents(DROWNED.x + 11, DROWNED.z - 4, 0, 62, DROWNED.y),
  vents(DROWNED.x - 11, DROWNED.z + 5, 1, 63, DROWNED.y),
  coral(-172, -196, 6, 'bright', 1),
  coral(-222, -152, 6, 'bright', 2),
  arch(-172, -168, 1, 14, 7, 3),
  clam(-180, -204, 1, 4),
  sunk('sunken-galleon', WRECK.x, WRECK.z, 0, undefined, 35, 12, WRECK.y, 5),
  vents(224, 168, 0, 11),
  vents(190, 194, 1, 12),
  coral(184, 180, 5, 'bright', 13),
  coral(222, 200, 6, 'pale', 14),
  clam(204, 164, 0, 15),
  // Coral on the shelves by the beaches, and kelp in the lee.
  coral(186, 108, 5, 'bright', 21),
  coral(64, 178, 6, 'bright', 22),
  coral(10, 164, 6, 'bright', 23),
  coral(-14, 172, 5, 'pale', 24),
  coral(-166, 176, 6, 'bright', 25),
  coral(-208, 118, 6, 'bright', 26),
  coral(60, -184, 6, 'bright', 27),
  coral(212, -72, 6, 'pale', 28),
  kelp(-206, 176, 26, 24, 8, 31),
  kelp(-218, 12, 18, 30, 7, 32),
  arch(-124, 200, 0, 14, 7, 33),
  arch(212, -118, 1, 14, 7, 34),
  arch(96, -198, 0, 14, 7, 35),
  vents(222, 34, 0, 36),
  vents(222, 8, 1, 37),
  vents(-100, -178, 0, 38),
  vents(120, 194, 0, 39),
  clam(210, 66, 0, 41),
  clam(-218, -60, 1, 42),
  clam(40, 196, 0, 43),
  clam(200, -150, 2, 44),
];
const TALL = {
  'coral-garden': s => (s.r > 5 ? 5.8 : 3),
  'sea-arch': s => s.h + 2,
  'giant-clam': () => 1.9,
  'sea-vents': () => 7,
};
/** Rocks that come up out of the deep. */
const MOUNTS = [
  [-222, -196, 10, -4],
  [226, -186, 11, -5],
  [178, -200, 9, -4],
  [226, 126, 9, -5],
  [-60, 202, 9, -5],
  [-226, 70, 8, -4.5],
  [-152, -186, 8, -5],
  [16, 196, 8, -5],
];
/** Dredged for boats: middle, half its size each way, and how deep. */
export const DREDGED = [];

export function seaBed(inland, rocky, cellOf) {
  const wild = (x, z) => {
    let c = cellOf(x, z);
    const rock = smooth(0.42, 0.58, rocky[c]);
    if (rock > 0.5) c = cellOf(Math.floor(x / 2) * 2 + 1, Math.floor(z / 2) * 2 + 1);
    const d = Math.max(0, -inland[c]);
    const wade = clamp(0.7 + d * lerp(0.05, 0.12, rock) + 0.2 * fbm(x, z, 18, 1201), 0.7, 1.4);
    const wide = noise(x / 34, z / 34, 1203);
    const o = Math.max(0, d - 8);
    const sand = Math.min(o * 0.34, 4) + Math.max(0, o - 14 - 6 * wide) * 0.6;
    const off = Math.max(0, d - 2);
    const at = 2.6 + 3 * noise(x / 20, z / 20, 1205);
    const cliff = Math.min(off * 0.95, at) + Math.max(0, off - at / 0.95 - 3 - 7 * wide) * 0.95;
    let deep = Math.min(lerp(sand, cliff, rock), 12 + 2 * fbm(x, z, 50, 1207) + 0.7 * fbm(x, z, 15, 1209));
    const bx = Math.floor(x / 2);
    const bz = Math.floor(z / 2);
    const crag = fbm(bx * 2, bz * 2, 15, 1211, 2) - 0.5;
    if (crag > 0 && deep > 3.5) deep = Math.max(3, deep - Math.min(5, 1 + crag * 16 + 1.5 * hash(bx, bz, 1213)));
    return SEA - wade - Math.max(0, deep);
  };
  const shaped = (x, z) => {
    let y = wild(x, z);
    const bx = Math.floor(x / 2) * 2 + 1;
    const bz = Math.floor(z / 2) * 2 + 1;
    for (const [a, b, r, top] of MOUNTS) {
      const q = Math.hypot(bx - a, bz - b) / r + 0.32 * fbm(bx, bz, 9, 1215);
      if (q < 1.3) y = Math.max(y, top - 9 * smooth(0.3, 1.3, q) - 0.8 * hash(bx, bz, 1217));
    }
    // The drowned crater: a ring of rock near the light, with a gap in it, and a floor well below.
    const l = Math.hypot(bx - DROWNED.x, bz - DROWNED.z) + 1.6 * fbm(bx, bz, 8, 1219);
    if (l < DROWNED.r + 13) {
      const gap = Math.hypot(bx - DROWNED.x - 17, bz - DROWNED.z - 14) < 7;
      const ring = 1 - Math.abs(l - DROWNED.r - 3) / 10;
      if (l < DROWNED.r - 1) y = DROWNED.y;
      else if (!gap) y = Math.max(y, -15 + 12.4 * clamp(ring * 1.4, 0, 1) - 1.6 * hash(bx, bz, 1221));
      else y = Math.min(y, -10);
    }
    return y;
  };
  // Whatever is out there, nobody wades off the end of a beach.
  const lies = (x, z) => {
    const c = cellOf(x, z);
    return rocky[c] < 0.45 ? Math.max(shaped(x, z), SEA - 1.4 - Math.max(0, -inland[c] - 8) * 0.38) : shaped(x, z);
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
    const h = clamp(Math.floor((SEA - 0.4 - y) * 2) / 2, 2, 14);
    return { ...s, y, ...(s.piece === 'kelp-forest' ? { set: { ...s.set, h } } : {}) };
  });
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
    return rocky[c] < 0.6 && d < 5.4 ? Math.max(y, d < 1.5 ? -1 : d < 3.4 ? -1.5 : -3) : y;
  };
  return { at, flats };
}

/** What the bed is covered with. `step` is the biggest step beside it. */
export function bedCover(x, z, y, step, rock) {
  const ragged = fbm(x, z, 21, 1231) * 0.6 + fbm(x, z, 6, 1233) * 0.5;
  if (step >= 1.5) return hash(Math.floor(x / 2), Math.floor(z / 2), 1235) < 0.5 ? 'searock' : 'searock2';
  if (Math.hypot(x - DROWNED.x, z - DROWNED.z) < DROWNED.r + 1) return ragged > 0.1 ? 'coralsand' : 'sand3';
  if (y < -17) return ragged > 0.2 ? 'abyss2' : 'abyss';
  if (rock > 0.6 && y > -4) return ragged > 0.1 ? 'searock2' : 'searock';
  if (y > -9 && y < -2.4 && ragged > 0.34) return 'weed';
  return y > -5 + 2 * ragged ? 'bed' : y > -10 + 3 * ragged ? 'sand3' : ragged > 0.3 ? 'ooze' : 'deepsand';
}

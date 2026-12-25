// The far islands that somebody built: a statue, an abbey, a city, a viaduct, a lighthouse, and a very small one with
// somebody on it.
import { hash } from '../kit.ts';
import { fbm, noise } from '../land.ts';
import type { Sight } from '../surroundings.ts';
import { ease } from './isles.ts';
import { grow } from './plants.ts';
import { GLASS, GLOW, PLAIN, pick, type Sheet } from './sheet.ts';

type Of<K extends Sight['kind']> = Sight & { kind: K };
const { cos, hypot, sin } = Math;

/**
 * A colossus up to its shins in the sea, one arm up, greeting whoever flies in. Whoever flew in last left some paint on
 * it.
 */
export function statue(s: Sheet, f: Of<'statue'>) {
  const r = s.rig;
  const A = '#b9c0b2';
  const B = '#a7afa3';
  const D = '#8d968c';
  const L = '#cbd0c1';
  const moss = '#6f9a58';
  const dark = '#6d766e';
  const gold = '#c9a44a';
  r.push().scale(f.k);
  // Rocks and fallen columns round its feet.
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + 0.2;
    const q = 34 + 12 * hash(i, 1, 201);
    const k = 5 + 8 * hash(i, 2, 201);
    const x = sin(a) * q * 1.3;
    const z = cos(a) * q;
    r.push()
      .move(x, -2, z)
      .ry(a * 3);
    if (i % 3) {
      r.up(k * 1.5, k * 0.9, k * 1.2, D).up(k * 0.8, k * 0.6, k * 0.7, B, k * 0.2, k * 0.9);
    } else {
      r.up(8, 6, 8, D).up(5, 14 + 16 * hash(i, 3, 201), 5, L, 0, 6);
    }
    r.pop();
  }
  // Its legs under a long robe, one knee forward.
  r.up(17, 34, 17, B, -9, -8, 1).up(16, 34, 18, A, 9, -8, 4).up(22, 6, 24, D, -9, -4, 2).up(21, 6, 25, D, 9, -4, 5);
  r.up(41, 16, 28, B, 0, 20).up(38, 16, 26, A, 0, 33).up(34, 14, 24, B, 0, 46).box(12, 26, 9, L, 9, 34, 13);
  for (let i = 0; i < 6; i++)
    r.up(3.2, 30 + (i % 3) * 4, 4, i % 2 ? L : D, -16.5 + i * 6.6, 19 + (i % 2) * 3, 13.6 - Math.abs(i - 2.5));
  r.up(36, 5, 25.6, gold, 0, 58).box(9, 9, 4, '#dcb85c', 0, 60, 13.4);
  // Chest and shoulders, with a cloak hanging down the back.
  r.up(31, 16, 21, A, 0, 62)
    .up(38, 14, 23, B, 0, 76)
    .up(47, 9, 21, A, 0, 86)
    .up(40, 62, 6, D, 0, 32, -14)
    .up(30, 12, 5, L, -2, 72, 11.6);
  r.up(15, 3, 18, moss, 17, 94.6).up(11, 7, 3, moss, 20, 88, 10.6).up(9, 3, 15, moss, -15, 94.4);
  // The head: a beard, a long nose, and a diver's goggles pushed up over the brow.
  r.up(12, 8, 12, B, 0, 94)
    .up(18, 20, 18, A, 0, 100)
    .up(13, 9, 5, D, 0, 96, 9.6)
    .up(9, 6, 4, D, 0, 91, 9)
    .up(3.6, 8, 5, L, 0, 106, 10.6)
    .up(20, 6, 20, B, 0, 119)
    .up(15, 4, 15, D, 0, 125);
  for (const i of [-1, 1])
    r.up(4.6, 3, 2, dark, i * 4.6, 109.4, 9)
      .up(5.8, 2, 4, L, i * 4.8, 112.6, 9.8)
      .up(3, 7, 6, B, i * 10, 106, -1)
      .up(7.6, 6, 4, '#3f7f8c', i * 4.6, 116.4, 10.6);
  r.up(21.4, 2, 21.4, '#5a4a3c', 0, 117.6);
  // One arm down on an oar as long as itself, the other up with a bowl a tree has seeded itself in.
  r.limb(21, 91, 0, 30, 69, 3, 10, A)
    .limb(30, 69, 3, 31, 58, 15, 8.6, B)
    .box(9, 8, 8, L, 31, 57, 18)
    .up(4, 90, 4, '#8a7a62', 31, -8, 20)
    .up(12, 30, 4.6, '#7d6e58', 31, 78, 20)
    .up(9, 5, 4.4, '#6d604d', 32, 108, 20);
  r.limb(-21, 90, 0, -33, 108, 2, 10.5, A)
    .limb(-33, 108, 2, -29, 131, 4, 9, B)
    .box(10, 9, 9, L, -29, 135, 4)
    .up(7, 4, 7, D, -29, 139, 4)
    .up(15, 3, 15, gold, -29, 143, 4)
    .up(21, 6, 21, '#dcb85c', -29, 146, 4)
    .up(19, 2, 19, '#5d7f46', -29, 151, 4);
  r.up(3, 11, 3, '#7a5a3c', -28, 152, 4)
    .up(17, 8, 16, '#57a550', -28, 161, 4)
    .up(11, 6, 11, '#74bf60', -29, 169, 5)
    .up(4, 17, 2.4, moss, -37, 131, 14.4)
    .up(3, 11, 2.4, moss, -24, 135, 14.6);
  // Old paint: somebody was a good shot.
  for (const [x, y, z, k, c] of [
    [-7, 82, 15, 9, '#e8609a'],
    [12, 49, 18.6, 7, '#4fb9d8'],
    [32, 95, 23.4, 6, '#ffb52e'],
  ] as const)
    r.box(k, k * 0.66, 1.6, c, x, y, z)
      .box(k * 0.6, k, 1.8, c, x + k * 0.1, y - k * 0.12, z)
      .up(k * 0.18, k * 0.9, 1.4, c, x - k * 0.25, y - k * 1.1, z);
  r.pop();
}

const WALL = ['#eee3cb', '#e4d3b4', '#d9c7ab', '#f3ead6'];
const SLATE = ['#55708c', '#4b637e', '#617d98'];
type Ground = ReturnType<Sheet['land']>;
/** How much further out the abbey's rock goes at an angle. */
const turns = (a: number) => 1 + 0.12 * noise(sin(a) * 2 + 5, cos(a) * 2 + 5, 211);
/** An abbey that has grown up a rock, and the causeway out to it. */
export function abbey(s: Sheet, f: Of<'abbey'>) {
  const r = s.rig;
  r.push().scale(f.k);
  const q = (x: number, z: number) => hypot(x, z) / (96 * turns(Math.atan2(x, z)));
  const ground = s.land({
    w: 220,
    d: 220,
    s: 5,
    step: 2.5,
    band: 8,
    high: (x, z) => {
      const d = q(x, z);
      return d >= 1 ? 0 : d > 0.86 ? 4 : 9 + 42 * ease(0.84, 0.26, d) + 5 * noise(x / 13, z / 13, 212);
    },
    top: (x, z, y, drop) =>
      y < 6
        ? '#cdbb95'
        : drop > 7
          ? pick(x, z, 1, '#9b9488', '#8b857d')
          : pick(x, z, 2, '#5da353', '#4d9349', '#6fb25c'),
    side: (x, z, y) => pick(x + z, y, 3, '#a39b8d', '#8f887e', '#b3ab9b', '#7f7a74'),
  });
  abbeyWalls(s);
  abbeyHouses(s, ground);
  church(s);
  causeway(s);
  r.pop();
}
/** Towers and all. */
function abbeyWalls(s: Sheet) {
  const r = s.rig;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283;
    const d = 87 * turns(a);
    r.push()
      .move(sin(a) * d, 0, cos(a) * d)
      .ry(a);
    if (i % 4 === 1)
      r.up(12, 25, 12, '#cfc4ad')
        .up(14, 3, 14, '#b9ad95', 0, 25)
        .up(9, 5, 9, pick(i, 1, 4, ...SLATE), 0, 28)
        .up(5, 5, 5, pick(i, 1, 4, ...SLATE), 0, 33);
    else r.up(22, 16, 5, '#c4b89f').up(4, 3, 5, '#d5cab3', -6, 16).up(4, 3, 5, '#d5cab3', 6, 16);
    r.pop();
  }
}
/** Three rings of houses, crowding up behind the walls. */
function abbeyHouses(s: Sheet, ground: Ground) {
  const r = s.rig;
  for (let ring = 0; ring < 3; ring++) {
    for (let i = 0; i < 17 - ring * 4; i++) {
      const a = ((i + ring * 0.5) / (17 - ring * 4)) * 6.283;
      const d = 72 - ring * 14;
      const x = sin(a) * d;
      const z = cos(a) * d;
      const y = ground(x, z);
      const h = 11 + 8 * hash(i, ring, 213);
      const w = 9 + 4 * hash(i, ring, 214);
      r.push()
        .move(x, y - 4, z)
        .ry(a + (hash(i, ring, 215) - 0.5) * 0.5);
      r.up(w, h, 9, pick(i, ring, 5, ...WALL));
      const c = pick(i, ring, 6, ...SLATE, '#b8604a');
      r.up(w + 2, 3, 8.4, c, 0, h)
        .up(w + 2, 3, 5, c, 0, h + 3)
        .up(w + 1.6, 2, 2, c, 0, h + 6);
      if (hash(i, ring, 216) > 0.45) {
        s.kind = GLOW;
        r.up(2.4, 3, 1.6, '#ffd890', (hash(i, ring, 217) - 0.5) * 5, h * 0.56, 5);
        s.kind = PLAIN;
      }
      r.pop();
    }
  }
}
/** On top of it all. */
function church(s: Sheet) {
  const r = s.rig;
  r.push().move(0, 46, -4).ry(0.5);
  r.up(66, 12, 44, '#b8ad97')
    .up(56, 25, 20, '#efe5cf', 0, 12)
    .up(24, 25, 42, '#e9dec6', -8, 12)
    .up(58, 5, 15, SLATE[0], 0, 37)
    .up(58, 5, 9, SLATE[1], 0, 42)
    .up(58, 3, 3, SLATE[2], 0, 47)
    .up(17, 5, 44, SLATE[1], -8, 37)
    .up(10, 5, 44, SLATE[0], -8, 42);
  for (let i = 0; i < 6; i++) {
    for (const t of [-1, 1]) {
      if (i !== 2 && i !== 1)
        r.up(3, 20, 7, '#d3c7ad', -24 + i * 10.4, 12, t * 13).up(2.4, 5, 2.4, '#efe5cf', -24 + i * 10.4, 32, t * 14.6);
    }
  }
  s.kind = GLOW;
  for (let i = 3; i < 6; i++) r.up(4, 13, 1.6, '#ffd07a', -18.8 + i * 10.4, 17, 10.2);
  r.up(1.6, 13, 9, '#ff9f7a', 28.2, 18);
  s.kind = PLAIN;
  r.up(19, 60, 19, '#f3ead6', -8, 12).up(22, 3, 22, '#cfc4ad', -8, 72);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) r.up(4, 14, 4, '#e4d8bf', -8 + i * 8.6, 75, j * 8.6);
  }
  for (let i = 0; i < 7; i++) r.up(14 - i * 1.9, 9, 14 - i * 1.9, SLATE[i % 2], -8, 75 + i * 9);
  s.kind = GLOW;
  r.up(3, 9, 3, '#ffd23c', -8, 138).up(8, 2, 2.4, '#ffd23c', -8, 143);
  s.kind = PLAIN;
  r.pop();
}
/** Off to a gatehouse on an islet of its own. */
function causeway(s: Sheet) {
  const r = s.rig;
  const from = 88;
  const to = 392;
  const y = 9;
  r.push().ry(0.42);
  for (let x = from; x < to; x += 19)
    r.up(6, y + 6, 11, '#a89d88', x, -6)
      .up(19.02, 2.4, 9, '#cbbfa6', x + 9.5, y - 2.4)
      .up(4, 2, 9.4, '#b5aa94', x + 5, y - 4.4)
      .up(4, 2, 9.4, '#b5aa94', x + 14, y - 4.4)
      .up(19.02, 1.8, 1.6, '#d9ceb6', x + 9.5, y, 4)
      .up(19.02, 1.8, 1.6, '#d9ceb6', x + 9.5, y, -4);
  r.move(to + 30, 0, 0);
  const isle = s.land({
    w: 100,
    d: 90,
    s: 5,
    step: 2.5,
    high: (x, z) => {
      const m = 1 - hypot(x / 44, z / 36) + (fbm(x / 20, z / 20, 218, 2) - 0.5) * 0.5;
      return m <= 0 ? 0 : 4 + 9 * ease(0, 0.7, m);
    },
    top: (x, z, y) => (y < 6 ? '#efdba6' : pick(x, z, 7, '#5da353', '#6fb25c')),
    side: () => '#a39b8d',
  });
  for (const t of [-1, 1])
    r.up(10, 32, 10, '#d9ceb6', -24, 4, t * 9)
      .up(12, 3, 12, '#b9ad95', -24, 36, t * 9)
      .up(8, 6, 8, SLATE[0], -24, 39, t * 9)
      .up(4, 5, 4, SLATE[1], -24, 45, t * 9);
  r.up(8, 9, 10, '#cbbfa6', -24, 24);
  for (let i = 0; i < 7; i++) {
    const x = hash(i, 1, 219) * 40 - 8;
    const z = hash(i, 2, 219) * 44 - 22;
    const g = isle(x, z);
    if (g > 5) grow(s, i % 2 ? 'pine' : 'leafy', x, g - 1, z, 17);
  }
  r.pop();
}

const STONE = ['#c9d2da', '#aebccb', '#d9d3c6', '#8fa3b8', '#b7c7cf', '#d3b9a0', '#93b3b4', '#e4e6e4'];
/** A whole city beyond the horizon's edge, tallest in its middle, `l` along the shore. */
export function city(s: Sheet, f: Of<'city'>) {
  const { l } = f;
  const d = l * 0.3;
  const ground = s.land({
    w: l * 1.3,
    d: d * 1.9,
    s: l / 60,
    step: 3,
    high: (x, z) => {
      const m = 1 - hypot(x / (l * 0.6), z / (d * 0.85)) + (fbm(x / 160, z / 160, 221, 3) - 0.5) * 0.35;
      return m <= 0 ? 0 : 6 + 18 * ease(0.1, 0.8, m);
    },
    top: (x, z, y) => (y < 9 ? '#c9c4b8' : pick(x, z, 1, '#7fae6a', '#a9ada6', '#b8bab2')),
    side: () => '#a7a9a8',
  });
  const lot = l / 17;
  skyline(s, ground, f, lot);
  landmarks(s, ground, f, lot);
  townBridge(s, l, lot);
}
type Tower = { x: number; z: number; w: number; d: number; h: number; c: string; tiers: number };
/** Glass in tiers, each narrower than the one under it. Says how high its roof is. */
function tower(s: Sheet, ground: Ground, { x, z, w, d, h, c, tiers }: Tower) {
  const foot = ground(x, z) - 3;
  let y = foot;
  let k = 1;
  for (let i = 0; i < tiers; i++) {
    const tier = i === tiers - 1 ? h - (y - foot) : h * (i ? 0.24 : 0.56);
    s.kind = GLASS;
    s.rig.up(w * k, tier, d * k, c, x, y, z);
    s.kind = PLAIN;
    y += tier;
    s.rig.up(w * k * 0.92, 5, d * k * 0.92, '#8b96a3', x, y, z);
    k *= 0.72;
  }
  return y;
}
/** How many tiers a tower has that is so much of the height of the tallest. */
function tiers(share: number) {
  if (share > 0.4) return 3;
  return share > 0.22 ? 2 : 1;
}
/** Five streets of ordinary towers, tallest in two places. */
function skyline(s: Sheet, ground: Ground, { l, tall }: Of<'city'>, lot: number) {
  for (let j = -2; j <= 2; j++) {
    for (let i = -8; i <= 8; i++) {
      const n = i * 7 + j * 131;
      const x = (i + (hash(n, 1, 222) - 0.5) * 0.4) * lot;
      const z = (j + (hash(n, 2, 222) - 0.5) * 0.3) * lot * 1.25;
      if (!ground(x, z) || hash(n, 3, 222) < 0.1) continue;
      const mid =
        Math.exp(-(((x - l * 0.04) / (l * 0.2)) ** 2)) * 0.8 + Math.exp(-(((x + l * 0.33) / (l * 0.09)) ** 2)) * 0.36;
      const h = tall * (0.09 + mid * (0.34 + 0.5 * hash(n, 4, 222) ** 1.4)) * (1 - 0.1 * Math.abs(j));
      const w = lot * (0.5 + 0.22 * hash(n, 5, 222));
      const d = lot * (0.5 + 0.22 * hash(n, 6, 222));
      tower(s, ground, { x, z, w, d, h, c: pick(n, 7, 2, ...STONE), tiers: tiers(h / tall) });
    }
  }
}
/** The ones you would know it by: a spire, a pair joined by a bridge, a needle with a room at the top, and a sail. */
function landmarks(s: Sheet, ground: Ground, { l, tall }: Of<'city'>, lot: number) {
  const r = s.rig;
  const spire = tower(s, ground, {
    x: l * 0.05,
    z: lot * 0.7,
    w: lot * 0.82,
    d: lot * 0.82,
    h: tall * 0.84,
    c: '#9fc0d6',
    tiers: 4,
  });
  r.up(7, tall * 0.1, 7, '#dfe6ec', l * 0.05, spire + 4, lot * 0.7).up(
    3.4,
    tall * 0.1,
    3.4,
    '#f4f7fa',
    l * 0.05,
    spire + tall * 0.1,
    lot * 0.7,
  );
  for (const i of [-1, 1])
    tower(s, ground, {
      x: -l * 0.14 + i * lot * 0.42,
      z: lot * 1.1,
      w: lot * 0.44,
      d: lot * 0.5,
      h: tall * 0.62,
      c: '#e2d9c2',
      tiers: 1,
    });
  r.up(lot * 0.5, 13, 16, '#e9e2cf', -l * 0.14, tall * 0.4, lot * 1.1);
  const nx = l * 0.27;
  const nz = lot * 1.5;
  const g = ground(nx, nz);
  r.up(26, 26, 26, '#dfe3e6', nx, g - 3, nz)
    .up(13, tall * 0.56, 13, '#eceff1', nx, g + 20, nz)
    .up(56, 9, 56, '#d8dde2', nx, g + tall * 0.5, nz)
    .up(40, 9, 40, '#eceff1', nx, g + tall * 0.5 + 15, nz)
    .up(20, 8, 20, '#e4604c', nx, g + tall * 0.5 + 24, nz)
    .up(5, tall * 0.13, 5, '#f4f7fa', nx, g + tall * 0.5 + 32, nz);
  s.kind = GLASS;
  r.up(66, 6, 66, '#bcd6e4', nx, g + tall * 0.5 + 9, nz);
  for (let i = 0; i < 7; i++)
    r.up(
      lot * 0.3,
      tall * 0.075 + 0.02,
      lot * (0.92 - i * i * 0.017),
      '#f0f4f4',
      -l * 0.4,
      6 + i * tall * 0.075,
      lot * 1.2 - i * i * lot * 0.0085,
    );
  s.kind = PLAIN;
}
/** How high the cable is, so far along a bridge hung from two towers. */
function cableAt(t: number) {
  if (t < 0.24) return 88 - 56 * (1 - t / 0.24);
  if (t > 0.76) return 88 - 56 * ((t - 0.76) / 0.24);
  const u = Math.abs(t - 0.5) / 0.26;
  return 34 + 54 * u * u;
}
/** On out of town, hung from two towers. */
function townBridge(s: Sheet, l: number, lot: number) {
  const r = s.rig;
  r.push()
    .move(l * 0.56, 0, lot * 0.6)
    .ry(-0.32);
  const span = l * 0.34;
  r.up(span, 5, 14, '#c2584a', span / 2 - 20, 27);
  for (const t of [0.24, 0.76])
    r.up(9, 96, 16, '#d1614f', span * t - 20, -4).up(9, 7, 24, '#d1614f', span * t - 20, 84);
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) / 26;
    const y = cableAt(t);
    r.up(span / 26 + 1, 5, 5, '#d1614f', span * t - 20, y, 0);
    if (i % 2) r.up(1.8, y - 30, 1.8, '#d98a7a', span * t - 20, 31, 0);
  }
  r.pop();
}

/** A railway over the sea on arches, from one wooded island to another. */
export function viaduct(s: Sheet, f: Of<'viaduct'>) {
  const { l, h } = f;
  const r = s.rig;
  const gap = 40;
  const n = Math.round(l / gap);
  for (const e of [-1, 1]) {
    r.push().move(e * (l / 2 + 78), 0, 0);
    const ground = s.land({
      w: 280,
      d: 220,
      s: 9,
      band: 12,
      high: (x, z) => {
        const m = 1 - hypot(x / 122, z / 88) + (fbm(x / 50, z / 50, 231 + e, 3) - 0.5) * 0.55;
        return m <= 0
          ? 0
          : Math.abs(z) < 13 && x * e < 18
            ? Math.min(h, 5 + 300 * m)
            : 5 + h * 1.5 * ease(0, 0.7, m) * (0.7 + 0.5 * noise(x / 40, z / 40, 233 + e));
      },
      top: (x, z, y, drop) =>
        y < 7 ? '#efdba6' : drop > 22 ? '#8c8680' : pick(x, z, 1, '#4c9654', '#418a4c', '#5aa559'),
      side: (x, z, y, drop) =>
        drop > 16 ? pick(x, y, 2, '#8f8a86', '#7e7a7c', '#a19a90') : pick(x, z, 3, '#357a45', '#2f6f3f'),
    });
    for (let i = 0; i < 46; i++) {
      const x = (hash(i, 1, 234 + e) - 0.5) * 220;
      const z = (hash(i, 2, 234 + e) - 0.5) * 160;
      const y = ground(x, z);
      if (y > 8 && (Math.abs(z) > 22 || x * e > 30)) grow(s, 'pine', x, y - 2, z, 20 + 9 * hash(i, 3, 234));
    }
    // Where the line goes into the hill.
    r.up(11, 19, 24, '#a89d88', e * 22, h - 4).up(13, 4, 28, '#cbbfa6', e * 22, h + 15);
    r.pop();
  }
  for (let i = 0; i <= n; i++) {
    const x = ((i - n / 2) * l) / n;
    const w = l / n;
    r.up(8, h - 9, 12, i % 2 ? '#c08a6a' : '#b87f60', x, -4).up(11, 5, 15, '#d9c7ab', x, h - 22);
    if (i === n) break;
    // Each arch in five steps from pier to pier.
    for (const [u, y] of [
      [0.13, 15],
      [0.2, 11],
      [0.28, 7.6],
      [0.72, 7.6],
      [0.8, 11],
      [0.87, 15],
    ])
      r.up(w * 0.078, y, 11, '#c9977a', x + w * u, h - 3 - y);
    r.up(w * 0.4, 5.4, 11, '#c9977a', x + w / 2, h - 8.4);
  }
  r.up(l + 60, 3.4, 13, '#a8765a', 0, h - 3.4);
  for (const t of [-1, 1]) r.up(l + 60, 2.8, 1.8, '#e0d2b8', 0, h, t * 6);
}

/** A lighthouse on a stack with hardly room for its keeper. */
export function stack(s: Sheet, f: Of<'stack'>) {
  const r = s.rig;
  const h = f.h;
  const ground = s.land({
    w: 90,
    d: 80,
    s: 3.4,
    step: 1.7,
    band: 6,
    high: (x, z) => {
      const q = (hypot(x, z * 1.15) / 19) * (0.85 + 0.34 * noise(x / 8, z / 8, 241));
      const t = hypot(x + 27, z - 6) / 9;
      if (q < 1) return h * (1 - 0.22 * q ** 4);
      if (t < 1) return h * 0.52 * (1 - 0.3 * t * t);
      return q < 1.3 || t < 1.5 ? 2.4 : 0;
    },
    top: (x, z, y) => (y > h * 0.4 ? pick(x, z, 1, '#6fb25c', '#5da353') : '#7b7770'),
    side: (x, z, y) =>
      ['#8d857b', '#7b746d', '#9c9489', '#6f6963'][Math.floor(y / 6 + noise((x + z) / 12, 1, 242) * 2) & 3],
  });
  const y = ground(0, 0) - 1;
  for (let i = 0; i < 6; i++) r.up(9 - i * 0.62, 5.02, 9 - i * 0.62, i % 2 ? '#dd4a3e' : '#fff8ea', 0, y + i * 5);
  r.up(9, 1.2, 9, '#2f3648', 0, y + 30).up(4, 5, 4, '#2f3648', 0, y + 31.2);
  s.kind = GLOW;
  r.up(5, 3.4, 5, '#ffe9a0', 0, y + 32);
  s.kind = PLAIN;
  r.up(6.6, 1.6, 6.6, '#dd4a3e', 0, y + 36.2)
    .up(3.4, 1.8, 3.4, '#dd4a3e', 0, y + 37.8)
    .up(8, 6, 7, '#fff8ea', -9, y)
    .up(9, 2, 8, '#dd4a3e', -9, y + 6)
    .up(9, 2, 4, '#dd4a3e', -9, y + 8);
  // Steps cut down to a landing, and a boat that won't be needed until spring.
  for (let i = 0; i < 11; i++)
    r.up(3.4, h * (0.86 - i * 0.078) + 2, 4, i % 2 ? '#b8ae9d' : '#a89f90', 12 + i * 2.3, -2, 13 - i * 0.3);
  r.up(9, 3, 7, '#93643c', 41, -1, 10).up(2.2, 2, 7, '#fff8ea', 48, -0.6, 13).up(1.8, 0.6, 5.6, '#dd4a3e', 48, 1.2, 13);
}

/**
 * The smallest island there is: one palm, one castaway (whom a game may have wave), and what they have had time to
 * write in stones.
 */
export function castaway(s: Sheet, _: Of<'castaway'>) {
  const r = s.rig;
  const sand = '#f6e6b8';
  s.land({
    w: 40,
    d: 34,
    s: 1.6,
    step: 0.4,
    high: (x, z) => {
      const q = hypot(x / 15, z / 12) + (noise(x / 5, z / 5, 251) - 0.5) * 0.24;
      return q < 1 ? 0.8 + 2.4 * (1 - q * q) : 0;
    },
    top: (x, z, y) => (y > 2.8 ? '#8ccb62' : pick(x, z, 1, sand, '#f1dfab')),
    side: () => '#e3cd95',
  });
  grow(s, 'palm', -3, 2.6, -2, 13);
  for (const [x, z, c] of [
    [-2.2, -1, '#8a5f3c'],
    [-4, -1.2, '#7a5233'],
  ] as const)
    r.up(1, 1, 1, c, x, 2.8, z);
  for (const [x, z, w, d] of [
    [2, 6, 2.4, 0.7],
    [2, 7.4, 2.4, 0.7],
    [2, 8.8, 2.4, 0.7],
    [0.9, 6.7, 0.7, 0.9],
    [3, 8.1, 0.7, 0.9],
    [6, 6, 2.4, 0.7],
    [6, 8.8, 2.4, 0.7],
    [5, 7.4, 0.7, 2.4],
    [7, 7.4, 0.7, 2.4],
  ])
    r.up(w, 0.5, d, '#6d665f', x, 2, z);
  // A raft, not finished.
  r.push().move(-10, 1.6, 5).ry(0.4);
  for (let i = 0; i < 4; i++) r.up(1.1, 1, 6, i % 2 ? '#a9764a' : '#93643c', i * 1.3);
  r.up(0.5, 6, 0.5, '#7a5233', 2, 1).up(0.4, 3, 3, '#fff6e0', 2, 3.6, 1.7).pop();
}
/** How far over the top of its stack the lamp of `stack` is. */
export const STACK_LAMP = 32.7;

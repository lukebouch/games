// The far islands that are land: a volcano, jungle cliffs, ice, sand, stacks and what floats. Each is made round 0, 0
// with the sea at 0, its +z towards whoever is looking.
import { hash } from '../kit.ts';
import { fbm, lerp, noise, ridged } from '../land.ts';
import type { Sight } from '../surroundings.ts';
import { FALL, GLOW, ICE, LAVA, PLAIN, pick, type Sheet } from './sheet.ts';

type Of<K extends Sight['kind']> = Sight & { kind: K };
const { atan2, cos, hypot, max, min, sin } = Math;
/** From 0 at `a` to 1 at `b`, whichever way round they are, slowly at both ends. */
export const ease = (a: number, b: number, v: number) => {
  const t = max(0, min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const JUNGLE = ['#2f7d43', '#3a8f4a', '#27703f', '#4ba053'];
const MEADOW = ['#5fb552', '#6cc05a', '#54a74e'];
const CLIFF = ['#8f8a86', '#7e7a7c', '#a19a90', '#6f6c74'];

/** A tree as it looks from kilometres off, `k` metres high: a crown, and on a palm or a pine more than one. */
export function grow(s: Sheet, kind: 'pine' | 'palm' | 'leafy', x: number, y: number, z: number, k: number, n = 0) {
  const r = s.rig;
  if (kind === 'pine') {
    const c = pick(x, z, n, '#2c6a46', '#357a4d', '#26603f');
    r.up(k * 0.52, k * 0.5, k * 0.52, c, x, y + k * 0.12, z).up(k * 0.3, k * 0.42, k * 0.3, c, x, y + k * 0.62, z);
  } else if (kind === 'leafy') {
    r.up(k * 0.9, k * 0.62, k * 0.84, pick(x, z, n, ...JUNGLE), x, y + k * 0.2, z).up(
      k * 0.5,
      k * 0.24,
      k * 0.5,
      pick(x, z, n + 1, ...MEADOW),
      x,
      y + k * 0.82,
      z,
    );
  } else {
    const lean = (hash(Math.round(x * 3), Math.round(z * 3), n) - 0.5) * k * 0.5;
    r.limb(x, y, z, x + lean, y + k * 0.8, z, k * 0.075, '#a5794c');
    for (const [a, b] of [
      [1, 0.12],
      [0.08, 1],
    ])
      r.up(k * a * 0.95, k * 0.09, k * b * 0.95, '#3f9a4e', x + lean, y + k * 0.8, z);
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      r.up(k * 0.24, k * 0.16, k * 0.24, '#57b257', x + lean + a * k * 0.24, y + k * 0.7, z + b * k * 0.24);
    r.up(k * 0.3, k * 0.12, k * 0.3, '#6cc860', x + lean, y + k * 0.86, z);
  }
}
/** Trees over whatever land takes them. */
function wood(
  s: Sheet,
  w: number,
  d: number,
  step: number,
  thick: number,
  seed: number,
  ground: (x: number, z: number) => number,
  takes: (x: number, z: number, y: number) => boolean,
  kind: Parameters<typeof grow>[1],
  k: number,
) {
  for (let z = -d / 2; z < d / 2; z += step) {
    for (let x = -w / 2; x < w / 2; x += step) {
      const i = Math.round(x / step);
      const j = Math.round(z / step);
      if (hash(i, j, seed) > thick) continue;
      const X = x + hash(i, j, seed + 1) * step * 0.7;
      const Z = z + hash(i, j, seed + 2) * step * 0.7;
      const y = ground(X, Z);
      if (y > 0 && takes(X, Z, y)) grow(s, kind, X, y - k * 0.06, Z, k * (0.7 + 0.6 * hash(i, j, seed + 3)), seed);
    }
  }
}

/**
 * Where the volcano's lava runs: how far round from facing you, however it is turned, at `q` of the way from its middle
 * to the sea.
 */
const run = (f: { turn?: number }, q: number) => 0.3 - (f.turn ?? 0) + 0.15 * sin(q * 11) + 0.05 * sin(q * 27);
/** How wide the mouth is, as a share of the whole. */
const MOUTH = 0.1;
/** The bearing and the distance from the middle, as its shares, at which its lava reaches the sea. For the steam. */
export const outfall = (f: Of<'volcano'>) => {
  const q = 0.95;
  const a = run(f, q);
  return { x: sin(a) * q * f.r, z: cos(a) * q * f.r };
};
export function volcano(s: Sheet, f: Of<'volcano'>) {
  const { r, h } = f;
  const spare = { q: 0, a: 0, off: 0, wide: 0 };
  const lie = (x: number, z: number) => {
    const a = atan2(x, z);
    const d = hypot(x, z);
    spare.q = (d / r) * (1 + 0.16 * (noise(sin(a) * 2.1 + 7, cos(a) * 2.1 + 3, 5) - 0.5));
    spare.a = a;
    // How far to the side of the lava, in metres, and how wide it is there.
    spare.off = Math.abs((a - run(f, spare.q)) * d);
    spare.wide = 17 + 40 * spare.q ** 1.6 + 8 * noise(d / 40, 1, 9);
    return spare;
  };
  const high = (x: number, z: number) => {
    const { q, a, off, wide } = lie(x, z);
    if (q >= 1) return 0;
    const rib = ridged(sin(a) * 4.2 + 11, cos(a) * 4.2 + q * 1.4, 41, 3);
    const up = ((1 - q) / (1 - MOUTH)) ** 1.62;
    // The near lip is lower than the far one, so its glow can be seen from out here.
    const lip =
      h * (1 - 0.07 * cos(a + (f.turn ?? 0)) + 0.05 * noise(sin(a) * 5 + 3, cos(a) * 5, 8)) -
      (off < wide * 1.7 ? h * 0.075 : 0);
    if (q < MOUTH) return min(lip, h * 0.8 + (lip - h * 0.8) * ease(0.5, 1, q / MOUTH));
    let y =
      lip * up -
      (1 - lerp(0.72, rib, ease(1, 2.6, off / wide))) * h * 0.24 * ease(0.1, 0.34, q) * (1 - q * 0.55) +
      10 * noise(x / 60, z / 60, 3) * ease(0.5, 0.9, q);
    if (q > 0.86) y = min(y, h * 0.09 * ease(1, 0.9, q) + 4);
    if (off < wide) y -= 9;
    else if (off < wide + 22) y += 5;
    return max(y, off < wide && q < 0.985 ? 3 : 0);
  };
  const hot = (x: number, z: number) => {
    const { q, off, wide } = lie(x, z);
    return q < MOUTH * 0.93 || (off < wide && q > MOUTH * 0.4);
  };
  const rock = (x: number, z: number, y: number) => {
    const { q, off, wide } = lie(x, z);
    const t = y / h + (fbm(x / 90, z / 90, 13, 3) - 0.5) * 0.34;
    if (q < MOUTH * 1.05) return pick(x, y, 4, '#e8743a', '#d95a30', '#b84a30');
    if (off < wide + 34) return pick(x, z, 5, '#4a3a44', '#574450', '#3e323c');
    return t > 0.72
      ? pick(x, z, 6, '#a3604c', '#b46d52', '#8e5347')
      : t > 0.34
        ? pick(x, z, 7, '#7a6468', '#8a7272', '#6b585f')
        : t > 0.25
          ? pick(x, z, 8, '#7f8a58', '#6c7d4c')
          : '';
  };
  s.land({
    w: r * 2.1,
    d: r * 2.1,
    s: r / 46,
    high,
    kind: (x, z) => (hot(x, z) ? LAVA : PLAIN),
    top: (x, z, y) => (hot(x, z) ? '#ff8a2a' : rock(x, z, y) || (y < 9 ? '#4b434b' : pick(x, z, 3, ...JUNGLE))),
    side: (x, z, y, drop) =>
      rock(x, z, y) || (drop > r / 14 ? '#5d5a58' : pick(x, z, 3, '#2a6a3c', '#2f7441', '#245f39')),
  });
  // Skerries thrown out long ago.
  for (const [a, q, k] of [
    [-0.5, 1.16, 26],
    [-0.38, 1.24, 14],
    [0.95, 1.12, 20],
    [1.05, 1.2, 11],
  ]) {
    const x = sin(a) * r * q;
    const z = cos(a) * r * q;
    s.rig
      .up(k * 1.5, k * 0.7, k * 1.3, '#4b434b', x, -2, z)
      .up(k * 0.7, k * 0.7, k * 0.7, '#5a4b52', x + k * 0.2, k * 0.6, z);
  }
}

/** Falling water from `y` down to `to`, facing +z, `w` wide: broken into threads as it goes if it never lands. */
function fall(s: Sheet, x: number, z: number, y: number, to: number, w: number, frays = false) {
  s.kind = FALL;
  if (!frays) {
    s.rig.up(w, y - to, 5, '#dff4fb', x, to, z);
  } else {
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const h = (y - to) / 9;
      const k = w * (1 - t * 0.35);
      const n = i < 4 ? 1 : i < 7 ? 2 : 3;
      for (let j = 0; j < n; j++)
        s.rig.up(
          (k / n) * (n > 1 ? 0.66 : 1),
          h * (i > 5 ? 0.7 : 1),
          4 - t * 2,
          '#e4f5fb',
          x + ((j + 0.5) / n - 0.5) * k * 1.15,
          y - (i + 1) * h,
          z,
        );
    }
  }
  s.kind = PLAIN;
}
/** A long green island of cliffs, with its mountains behind them and rivers over the edge. */
export function jungle(s: Sheet, f: Of<'jungle'>) {
  const { l, w, h } = f;
  const tops = [
    [-0.36, 0.5, 0.1],
    [-0.2, 0.86, 0.085],
    [-0.03, 0.66, 0.09],
    [0.1, 1, 0.075],
    [0.25, 0.62, 0.1],
    [0.4, 0.34, 0.09],
  ];
  const rivers = [-0.27, -0.09, 0.03, 0.2].map(u => u * l);
  const inside = (x: number, z: number) =>
    1 - hypot(x / (l / 2), (z + w * 0.02) / (w / 2)) + (fbm(x / 120, z / 120, 61, 4) - 0.5) * 0.5;
  /** One range all along it, its near side cut into ribs like curtains that come down to a cliff. */
  const high = (x: number, z: number) => {
    const m = inside(x, z);
    if (m <= 0) return 0;
    let crest = 0;
    for (const [u, t, wide] of tops) crest = max(crest, t * (1 - 0.52 * ease(0, 1, Math.abs(x / l - u) / wide / 1.5)));
    const v = z / w + 0.12 + 0.05 * sin(x / 70);
    const back = v < 0 ? ease(-0.4, 0, v) : (1 - min(1, v / 0.52)) ** 1.35;
    const rib = ridged(x / 62 + z / 400, z / 260, 64, 3);
    let y =
      (18 + 44 * fbm(x / 80, z / 80, 63, 3)) * ease(0, 0.03, m) +
      h * crest * back * (0.6 + 0.52 * rib) * ease(0, 0.14, m);
    for (const u of rivers) {
      const q = Math.abs(x - u - 9 * sin(z / 37));
      if (q < 34) y = lerp(min(max(y, 96 * ease(0.03, 0.09, m)), 96 + 50 * back), y, ease(0.35, 1, q / 34));
    }
    return max(y, 3);
  };
  const cell = 11;
  const stone = (x: number, y: number) => CLIFF[Math.floor(y / 9 + noise(x / 40, 3, 66) * 3) & 3];
  const ground = s.land({
    w: l * 1.25,
    d: w * 1.3,
    s: cell,
    high,
    band: 9,
    top: (x, z, y, drop) =>
      y < 6
        ? '#ecd9a4'
        : y > h * 0.72 + 30 * noise(x / 30, z / 30, 67)
          ? pick(x, z, 1, '#7f8a6a', '#8d9474')
          : drop > 34
            ? pick(x, z, 2, '#6f8a58', '#5f8a50')
            : pick(x, z, 3, ...JUNGLE, ...MEADOW.slice(0, 1)),
    side: (x, z, y, drop) =>
      y < 6 && drop < 8
        ? '#dcc58e'
        : drop > 15
          ? noise(x / 21, y / 13, 68) > 0.66
            ? '#4d8a4c'
            : stone(x, y)
          : pick(x, z, 4, '#2f7540', '#296a3a'),
  });
  wood(s, l * 1.1, w, 15, 0.42, 71, ground, (_, __, y) => y > 8 && y < h * 0.7, 'leafy', 17);
  wood(s, l * 1.1, w, 19, 0.5, 75, ground, (_, __, y) => y < 6, 'palm', 17);
  // Each river over the first high edge it meets on its way in from the sea.
  for (const u of rivers) {
    for (let z = w * 0.65; z > 0; z -= cell) {
      const X = (Math.floor(u / cell) + 0.5) * cell;
      const y = ground(X, z);
      const on = (Math.floor(z / cell) + 1) * cell;
      if (y < 22 || y - ground(X, z + cell) < 12) continue;
      fall(s, X, on + 3.6, y + 1, 0, 22 + 9 * hash(Math.round(u), 1, 69));
      s.rig.up(44, 3, 20, '#f4fcff', X, -0.5, on + 14);
      break;
    }
  }
}

/** Pillars of limestone straight up out of the sea, green on top. */
export function karst(s: Sheet, f: Of<'karst'>) {
  const { r, h, n } = f;
  const at = Array.from({ length: n }, (_, i) => {
    const a = i * 2.399 + 0.6;
    const q = Math.sqrt((i + 0.5) / n) * r;
    return {
      x: sin(a) * q * 1.25,
      z: cos(a) * q * 0.8,
      r: r * (0.11 + 0.09 * hash(i, 3, 81)),
      h: h * (0.36 + 0.64 * hash(i, 5, 82) ** 1.3),
    };
  });
  at[0].h = h;
  at[0].r = r * 0.2;
  const top = (x: number, z: number, y: number) => pick(x, z, y & 3, ...JUNGLE, '#5aa955');
  const ground = s.land({
    w: r * 3,
    d: r * 2.2,
    s: r / 30,
    band: h / 11,
    top,
    high: (x, z) => {
      let y = 0;
      for (const p of at) {
        const q = (hypot(x - p.x, z - p.z) / p.r) * (0.82 + 0.4 * noise(x / 13, z / 13, 83));
        if (q < 1.12) y = max(y, q < 1 ? p.h * (1 - 0.32 * q ** 3) * (0.86 + 0.2 * noise(x / 17, z / 17, 84)) : 4);
      }
      return y;
    },
    side: (x, z, y, drop) =>
      drop < r / 14
        ? '#3a8047'
        : noise(x / 14 + z / 14, y / 22, 85) > 0.6
          ? '#4a8f50'
          : ['#ecdcb8', '#dcc8a2', '#cbb795', '#f2e6c8'][Math.floor(y / (h / 11) + noise(x / 30, z / 30, 86) * 2) & 3],
  });
  wood(s, r * 2.8, r * 2, r / 22, 0.55, 87, ground, (_, __, y) => y > h * 0.2, 'leafy', r / 13);
}

/** A piece of country that hangs in the air, with a river that never reaches the sea. */
export function floating(s: Sheet, f: Of<'floating'>) {
  const { r, y } = f;
  const edge = (x: number, z: number) =>
    hypot(x, z * 1.15) / r + (fbm(x / (r * 0.4), z / (r * 0.4), 91, 3) - 0.5) * 0.5;
  const up = (x: number, z: number) =>
    y +
    r * 0.05 +
    r *
      0.42 *
      max(0, 1 - hypot(x + r * 0.35, z + r * 0.3) / (r * 0.52)) ** 1.3 *
      (0.7 + 0.5 * ridged(x / 30, z / 30, 92, 2));
  const cell = r / 15;
  const ground = s.land({
    w: r * 2.5,
    d: r * 2.3,
    s: cell,
    step: cell / 2,
    band: r / 7,
    dry: true,
    high: (x, z) => (edge(x, z) < 1 ? up(x, z) : 0),
    // Roots of rock, longest under its middle.
    low: (x, z) => {
      const q = edge(x, z);
      return q < 1
        ? y - r * (1.25 * (1 - q) ** 0.8 * (0.42 + 0.75 * noise(x / (r * 0.2), z / (r * 0.2), 93)) + 0.05)
        : 0;
    },
    top: (x, z, a) => (a > y + r * 0.3 ? pick(x, z, 1, '#9aa08c', '#868d80') : pick(x, z, 2, ...MEADOW, '#79c95f')),
    side: (x, z, a) =>
      a > y - r * 0.02
        ? '#57a04c'
        : a > y - r * 0.13
          ? '#b0774c'
          : ['#b89c84', '#a58a74', '#c9ae94'][Math.floor(a / (r / 7) + noise(x / 20, z / 20, 94) * 2) % 3],
  });
  wood(
    s,
    r * 2,
    r * 2,
    r / 9,
    0.5,
    95,
    ground,
    (x, z, a) => a < y + r * 0.26 && !(x > r * 0.05 && x < r * 0.6 && z > 0),
    'leafy',
    r / 6,
  );
  // The river, and the edge it goes over.
  const x = (Math.floor((r * 0.36) / cell) + 0.5) * cell;
  let z = r * 1.1;
  while (z > 0 && !ground(x, z)) z -= cell / 2;
  const on = (Math.floor(z / cell) + 1) * cell;
  const top = ground(x, on - cell / 2);
  s.kind = FALL;
  s.rig.up(cell * 1.9, cell * 0.16, r * 0.62, '#bfe9f6', x, top, on - r * 0.31 + 2);
  s.kind = PLAIN;
  fall(s, x, on + 3, top + 1.5, max(4, y - r * 1.9), cell * 2.2, true);
  // Somebody lives there.
  const hx = r * 0.02;
  const hz = r * 0.42;
  const g = ground(hx, hz);
  const k = r / 90;
  if (!g) return;
  s.rig
    .push()
    .move(hx, g - 1, hz)
    .scale(k)
    .ry(0.3);
  s.rig
    .up(18, 11, 13, '#f6ecd4')
    .up(21, 4, 16, '#d5513f', 0, 11)
    .up(21, 4, 10, '#d5513f', 0, 15)
    .up(21, 3, 4, '#c2463a', 0, 19)
    .up(3.4, 9, 3.4, '#9a8f86', 6, 14, -3)
    .up(4, 7, 2, '#6b4a2f', 0, 0, 6.8);
  s.kind = GLOW;
  for (const i of [-1, 1]) s.rig.up(3, 3.4, 2, '#ffd98a', i * 5.4, 4.6, 6.8);
  s.kind = PLAIN;
  s.rig.pop();
}

/** Ice adrift: broken off flat, and with `arch` worn right through. */
export function berg(s: Sheet, f: Of<'berg'>) {
  const { r, h } = f;
  const seed = Math.round(f.x) & 63;
  const cell = r / 13;
  const edge = (x: number, z: number) =>
    hypot(x, z * 1.5) / r + (noise(x / (r * 0.5), z / (r * 0.5), seed) - 0.5) * 0.7;
  s.kind = ICE;
  s.land({
    w: r * 2.6,
    d: r * 2,
    s: cell,
    step: cell / 2,
    band: h / 5,
    high: (x, z) =>
      edge(x, z) < 1
        ? h *
          (0.42 + 0.58 * ease(-0.9, 0.5, x / r + noise(x / (r * 0.35), z / (r * 0.35), seed + 1) * 0.8 - 0.4)) *
          (1 - 0.35 * max(0, edge(x, z)) ** 4)
        : edge(x, z) < 1.09
          ? cell * 0.4
          : 0,
    ...(f.arch
      ? {
          low: (x: number) => {
            const q = (x + r * 0.22) / (r * 0.34);
            return Math.abs(q) < 1 ? h * 0.44 * Math.sqrt(1 - q * q) : 0;
          },
        }
      : {}),
    top: (x, z) => pick(x, z, 1, '#e8f3ff', '#dcecfc', '#f0f8ff'),
    side: (x, _, y) =>
      y < cell
        ? '#4fc3da'
        : y < h * 0.2
          ? '#8fdcec'
          : ['#cfeaf6', '#e3f3fb', '#bfe2f2', '#d8eef9'][Math.floor(y / (h / 5) + noise(x / 9, 2, seed) * 2) & 3],
  });
  s.kind = PLAIN;
}
/** The cold island: a white mountain with a glacier down to the sea, and who lives on its beach. */
export function snow(s: Sheet, f: Of<'snow'>) {
  const { r, h } = f;
  const inside = (x: number, z: number) => 1 - hypot(x / 1.25, z) / r + (fbm(x / 110, z / 110, 111, 4) - 0.5) * 0.6;
  const ice = (x: number, z: number) => Math.abs(x - r * 0.2 - 22 * sin(z / 60)) < 34 + z * 0.09 && z > -r * 0.3;
  const high = (x: number, z: number) => {
    const m = inside(x, z);
    if (m <= 0) return 0;
    if (ice(x, z)) return 24 + ((max(0, r * 0.7 - z) * h) / r) * 0.32;
    let y = 5 + 30 * ease(0.03, 0.3, m) * noise(x / 60, z / 60, 112);
    for (const [u, v, t, wide] of [
      [-0.2, -0.1, 1, 0.62],
      [0.34, -0.3, 0.66, 0.5],
      [-0.72, 0.02, 0.44, 0.42],
    ]) {
      const q = hypot(x / r - u, z / r - v) / wide;
      if (q < 1) y = max(y, 8 + h * t * (1 - q) ** 1.15 * (0.62 + 0.56 * ridged(x / 100, z / 100, 113, 3)));
    }
    return y;
  };
  s.kind = ICE;
  s.land({
    w: r * 2.9,
    d: r * 2.3,
    s: r / 32,
    high,
    band: 14,
    top: (x, z, y, drop) =>
      ice(x, z)
        ? pick(x, z, 1, '#dff2fb', '#cdeaf7')
        : drop > 34 && y < h * 0.7
          ? '#9aa6b8'
          : pick(x, z, 2, '#eaf4ff', '#dfeefd', '#f2f9ff'),
    side: (x, z, y, drop) =>
      ice(x, z)
        ? ['#8fd6ea', '#a9e2f1', '#79c9e2'][Math.floor(y / 14 + noise(x / 12, 1, 114) * 2) % 3]
        : drop > 17 && y < h * (0.55 + 0.3 * noise(x / 50, z / 50, 115))
          ? ['#7486a0', '#687a95', '#8392aa'][Math.floor(y / 14) % 3]
          : '#cfe1f4',
  });
  s.kind = PLAIN;
  // A row of penguins as big as houses, and the snowman they made.
  s.rig.push().move(-r * 0.42, 5, r * 0.86);
  for (let i = 0; i < 6; i++) {
    const x = i * 15 - 60;
    s.rig
      .up(8, 15, 7, '#2a3040', x, 0, i & 1)
      .up(5.4, 10, 2, '#ffffff', x, 1, (i & 1) + 3.8)
      .up(3, 2, 4, '#ff9a34', x, 10.6, (i & 1) + 4.4);
  }
  s.rig
    .up(24, 18, 22, '#ffffff', 54)
    .up(17, 14, 16, '#f7fbff', 54, 18)
    .up(12, 11, 12, '#ffffff', 54, 32)
    .up(15, 2, 15, '#2a3040', 54, 43)
    .up(9, 9, 9, '#2a3040', 54, 45)
    .up(3, 3, 11, '#ff8a2a', 54, 36, 9)
    .up(18.4, 3, 17.4, '#ea4057', 54, 30);
  s.rig.pop();
}

/** Sand, an arch a liner could sail through and a pyramid nobody remembers building. */
export function desert(s: Sheet, f: Of<'desert'>) {
  const { l, h } = f;
  const w = l * 0.52;
  const sand = ['#f4dfac', '#efd59c', '#f7e6bb'];
  const red = ['#d98c5a', '#c8744a', '#e6a878', '#b9643f', '#dfa070'];
  const shore = (x: number, z: number) =>
    1 - hypot(x / (l / 2), z / (w / 2)) + (fbm(x / 130, z / 130, 121, 3) - 0.5) * 0.5;
  const ax = -l * 0.25;
  const rx = l * 0.2;
  const hole = rx * 0.6;
  const off = (x: number, z: number) => Math.abs(z - 10 - 10 * sin((x - ax) / 34)) / (30 + 12 * noise(x / 30, 2, 122));
  const dune = (x: number, z: number) => {
    const m = shore(x, z);
    return m <= 0
      ? 0
      : 3 +
          22 * ease(0, 0.4, m) * (0.3 + noise(x / 90 + z / 200, z / 46, 123)) +
          8 * ridged(x / 160, z / 60, 124, 2) * ease(0.05, 0.3, m);
  };
  s.land({
    w: l * 1.2,
    d: w * 1.3,
    s: l / 74,
    high: dune,
    top: (x, z) => pick(x, z, 1, ...sand),
    side: () => '#e2c288',
  });
  // The arch, on its own feet in the sand.
  s.rig.push().move(ax, 0, 10);
  s.land({
    w: rx * 2.7,
    d: 130,
    s: l / 92,
    band: h / 13,
    dry: true,
    high: (x, z) => {
      const q = Math.abs(x) / rx;
      return off(x + ax, z + 10) < 1 && q < 1.18
        ? h * (1 - 0.5 * q ** 3.2) * (0.92 + 0.12 * noise(x / 24, z / 24, 126))
        : 0;
    },
    low: x => {
      const q = x / hole;
      return Math.abs(q) < 1 ? h * 0.7 * Math.sqrt(1 - q * q) : 0;
    },
    top: (x, z) => pick(x, z, 2, '#e9b98a', '#dfa878'),
    side: (x, _, y) => red[Math.floor(y / (h / 13) + noise(x / 40, 5, 125) * 1.6) % 5],
  });
  s.rig.pop();
  // The pyramid, its cap still gilded, and what is left of an avenue up to it.
  const px = l * 0.2;
  const side = l * 0.25;
  const steps = 13;
  const k = side / 100;
  for (let i = 0; i < steps; i++) {
    const t = 1 - i / steps;
    s.rig.up(
      side * t,
      (side * 0.62) / steps + 0.01,
      side * t,
      i % 2 ? '#e8c98e' : '#f0d59f',
      px,
      6 + (i * side * 0.62) / steps,
      -10,
    );
  }
  s.kind = GLOW;
  s.rig.up(side * 0.085, side * 0.07, side * 0.085, '#ffd23c', px, 6 + side * 0.62, -10);
  s.kind = PLAIN;
  s.rig.up(13 * k, 22 * k, 6 * k, '#5a4334', px, 4, side / 2 - 12);
  for (const i of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = px + i * 22 * k;
      const z = side * 0.6 + j * 20 * k;
      const y = dune(x, z);
      if (y > 0 && (i > 0 || j !== 1))
        s.rig
          .up(6 * k, (30 - j * 4) * k, 6 * k, '#dcb87c', x, y - 2, z)
          .up(3.4 * k, 4 * k, 3.4 * k, '#e9cb92', x, y + (28 - j * 4) * k, z);
    }
  }
  wood(
    s,
    l * 0.36,
    w * 0.8,
    24,
    0.5,
    127,
    (x, z) => (x > -l * 0.02 || x < -l * 0.1 ? 0 : dune(x, z)),
    (_, z, y) => z > 0 && y > 3,
    'palm',
    24,
  );
}

/** A ring of sand and palms round water as clear as a bath. */
export function atoll(s: Sheet, f: Of<'atoll'>) {
  const { r } = f;
  const off = (x: number, z: number) =>
    (hypot(x, z) - r * 0.82) / (r * 0.18) + (noise(x / 19, z / 19, 131) - 0.5) * 0.8;
  const gap = (x: number, z: number) => Math.abs(atan2(x, z) - 0.75) < 0.13;
  const cell = r / 26;
  const ground = s.land({
    w: r * 2.2,
    d: r * 2.2,
    s: cell,
    step: 0.5,
    high: (x, z) => {
      const q = off(x, z);
      return Math.abs(q) < 1 && !gap(x, z) ? 0.6 + 3.4 * (1 - q * q) : hypot(x, z) < r * 0.8 ? 0.5 : 0;
    },
    top: (x, z, y) =>
      y <= 0.5
        ? hypot(x, z) < r * (0.52 + 0.1 * noise(x / 20, z / 20, 132))
          ? '#2fb8cf'
          : '#5fe0d6'
        : y > 3
          ? pick(x, z, 1, '#69bd59', '#7fca62', '#f4e3b0')
          : pick(x, z, 2, '#f7e8bd', '#f3dfab'),
    side: () => '#ecd59d',
  });
  wood(s, r * 2, r * 2, 9.5, 0.72, 133, ground, (_, __, y) => y > 2, 'palm', 17);
  // Huts on stilts, in the lagoon's shallows.
  for (let i = 0; i < 4; i++) {
    const a = -0.7 + i * 0.33;
    const x = sin(a) * r * 0.6;
    const z = -cos(a) * r * 0.6;
    s.rig
      .up(9, 0.8, 9, '#a9764a', x, 3, z)
      .up(6.4, 4, 6.4, '#d8a566', x, 3.8, z)
      .up(9, 1.8, 9, '#8f6a3c', x, 7.8, z)
      .up(6, 1.8, 6, '#a77d48', x, 9.6, z)
      .up(2.6, 1.6, 2.6, '#8f6a3c', x, 11.4, z);
    for (const u of [-3.6, 3.6]) {
      for (const v of [-3.6, 3.6]) s.rig.up(0.9, 3.4, 0.9, '#7a5436', x + u, 0, z + v);
    }
  }
}
/** A hill in the sea with trees on it, to fill a gap or stand by something bigger. */
export function isle(s: Sheet, f: Of<'isle'>) {
  const { r, h, tree } = f;
  const seed = Math.round(f.x + f.z) & 255;
  const inside = (x: number, z: number) =>
    1 - hypot(x / 1.3, z) / r + (fbm(x / (r * 0.5), z / (r * 0.5), seed, 3) - 0.5) * 0.7;
  const ground = s.land({
    w: r * 3.2,
    d: r * 2.4,
    s: r / 15,
    high: (x, z) => {
      const m = inside(x, z);
      return m <= 0 ? 0 : 2.5 + h * ease(0, 0.9, m) * (0.6 + 0.5 * ridged(x / (r * 0.7), z / (r * 0.7), seed + 1, 2));
    },
    top: (x, z, y, drop) =>
      y < 4.5
        ? '#efdba6'
        : drop > r / 7
          ? pick(x, z, 1, ...CLIFF)
          : pick(x, z, 2, ...(tree === 'pine' ? ['#4c9654', '#418a4c', '#58a35a'] : MEADOW)),
    side: (x, z, y, drop) =>
      y < 4 ? '#dcc58e' : drop > r / 9 ? pick(x, y, 3, ...CLIFF) : pick(x, z, 4, '#357a45', '#2f6f3f'),
  });
  wood(s, r * 2.8, r * 2, r / 5.6, 0.7, 97, ground, (_, __, y) => y > (tree === 'palm' ? 2 : 4), tree, max(11, r / 5));
}
/** Mountains so far off that they are only a shape. */
export function range(s: Sheet, f: Of<'range'>) {
  const { l, h } = f;
  const seed = Math.round(f.x) & 127;
  s.land({
    w: l,
    d: l * 0.16,
    s: l / 90,
    band: h / 4,
    high: (x, z) => {
      const u = Math.abs(x) / (l / 2);
      const v = Math.abs(z) / (l * 0.08);
      return (
        h *
        max(0, 1 - u ** 2.4) *
        max(0, 1 - v) *
        (0.25 + 1.05 * ridged(x / (l * 0.13), z / (l * 0.13), seed, 3) ** 1.5)
      );
    },
    top: (_, __, y) => (y > h * 0.62 ? '#f2f7ff' : '#7b8f9e'),
    side: (x, _, y) =>
      y > h * (0.55 + 0.2 * noise(x / 60, 1, seed)) ? '#e3ecf8' : y > h * 0.3 ? '#7f8c9c' : '#5f8266',
  });
}
/**
 * Someone very big lay down here on their back a very long time ago, and the woods grew over them. Head to the right,
 * seen from the island.
 */
export function giant(s: Sheet, f: Of<'giant'>) {
  // Along them, from the soles of their feet to the crown of their head, and how high they are there: toes, knees,
  // belly, chest, chin, lips, nose, brow.
  const line = [
    [0.02, 0],
    [0.026, 0.5],
    [0.04, 0.64],
    [0.062, 0.56],
    [0.08, 0.27],
    [0.15, 0.22],
    [0.215, 0.3],
    [0.265, 0.47],
    [0.31, 0.38],
    [0.38, 0.33],
    [0.43, 0.5],
    [0.5, 0.78],
    [0.56, 0.74],
    [0.61, 0.56],
    [0.66, 0.6],
    [0.7, 0.54],
    [0.735, 0.33],
    [0.758, 0.33],
    [0.771, 0.55],
    [0.787, 0.6],
    [0.8, 0.52],
    [0.808, 0.63],
    [0.82, 0.59],
    [0.829, 0.67],
    [0.84, 1],
    [0.852, 0.97],
    [0.872, 0.71],
    [0.888, 0.79],
    [0.925, 0.77],
    [0.96, 0.62],
    [0.985, 0.34],
    [1, 0],
  ];
  const { l, h } = f;
  const along = (u: number) => {
    let i = 1;
    while (i < line.length - 1 && line[i][0] < u) i++;
    const [a, b] = [line[i - 1], line[i]];
    return lerp(a[1], b[1], max(0, min(1, (u - a[0]) / (b[0] - a[0]))));
  };
  const wide = (u: number) =>
    u < 0.07 ? 0.05 : u < 0.4 ? 0.075 : u < 0.73 ? 0.115 : u < 0.765 ? 0.04 : u > 0.832 && u < 0.866 ? 0.022 : 0.075;
  const inside = (x: number, z: number) =>
    1 - hypot(x / (l * 0.57), z / (l * 0.2)) + (fbm(x / (l * 0.12), z / (l * 0.12), 141, 3) - 0.5) * 0.3;
  s.land({
    w: l * 1.22,
    d: l * 0.5,
    s: l / 132,
    step: h / 36,
    high: (x, z) => {
      const m = inside(x, z);
      const u = x / l + 0.5;
      const v = Math.abs(z / l);
      const y = m <= 0 ? 0 : 4 + h * 0.1 * ease(0, 0.24, m) * (0.6 + 0.8 * noise(x / 30, z / 30, 142));
      if (m <= 0 || u <= 0.02 || u >= 1) return y;
      // Under the nose there is still a face, and an arm lies along the near side with its hand on the belly.
      const body = (t: number, k: number) => (v < k ? t * Math.sqrt(1 - (v / k) ** 2) : 0);
      const face = u > 0.829 && u < 0.88 ? body(0.68, 0.075) : 0;
      const arm =
        u > 0.44 && u < 0.69
          ? 0.46 * Math.sqrt(max(0, 1 - ((z / l - 0.12 + (u < 0.52 ? (0.52 - u) * 0.9 : 0)) / 0.034) ** 2))
          : 0;
      return max(y, h * max(body(along(u), wide(u)), face, arm));
    },
    top: (x, z, y) => {
      const u = x / l + 0.5;
      return u > 0.93
        ? pick(x, z, 1, '#24573a', '#2d6342')
        : u > 0.76 && y > h * 0.3
          ? pick(x, z, 2, '#b7bf97', '#c3caa2')
          : pick(x, z, 3, ...JUNGLE, '#58a852');
    },
    side: (x, z, y) => {
      const u = x / l + 0.5;
      return u > 0.93 ? '#265b3c' : u > 0.76 && y > h * 0.25 ? '#a5ad88' : pick(x, z, 4, '#357a45', '#3f8a4c');
    },
  });
}

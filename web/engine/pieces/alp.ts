// Alpine Pass: the herd going up to the alp and what lives on the crag, old snow, meadows, larches, and the marks along
// the trail.
import { type Kit, hash } from '../kit.ts';
import { BRASS, DARK, INK, IRON, both } from './parts.ts';
import { choice, colour, num, piece, yes } from './piece.ts';
import type { TrackPoint } from '../world.ts';

type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
export const LARCH = '#b8784d';
export const LARCH_D = '#7a5236';
export const WEATHERED = '#8c6a4c';
export const SNOW = '#f4f8fc';
export const SNOW_S = '#d5e3f0';
export const ICE = '#a9d8ee';
export const GRANITE = ['#8e929c', '#787d89', '#a3a7b0'];
export const GERANIUM = '#e23d3d';
export const GENTIAN = '#3f63d8';
export const ALPENROSE = '#e0527a';
export const ARNICA = '#f3c93c';
export const EDELWEISS = '#fbfbf0';
export const SHUTTER = '#3d7a55';
export const SIGN = '#f6c51f';
export const BLAZE = '#d8342c';
export const COAL = '#26282e';
export const WATER = '#6cc8ec';
export const HAY = '#d9b75a';
// Chance here is `hash`, never `k.rnd()`, so a piece comes out the same wherever it is and whatever was built before
// it.

/**
 * A deco stick from a to b: along an axis, or leaning in one upright plane, so that it still fits when its piece is
 * turned.
 */
export function beam(
  k: Kit,
  [x0, y0, z0]: TrackPoint,
  [x1, y1, z1]: TrackPoint,
  t: number,
  c: string,
  f: Flags = {},
  w = t,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const l = Math.hypot(dx, dy, dz) + t / 2;
  const x = (x0 + x1) / 2;
  const y = (y0 + y1 - t) / 2;
  const z = (z0 + z1) / 2;
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { ...(dy ? { rz: Math.atan2(dy, dx) } : { ry: Math.atan2(-dz, dx) }), ...f });
}
/**
 * Whole-metre cells from -w/2, -d/2, each with how far it is from the middle (1 at the edge of an oval that fills the
 * rectangle) roughened by `rough`.
 */
export function blob(
  w: number,
  d: number,
  seed: number,
  rough: number,
  each: (x: number, z: number, q: number) => void,
) {
  const x0 = -Math.floor(w / 2);
  const z0 = -Math.floor(d / 2);
  const lobes = 2 + Math.floor(hash(seed, 1, 5) * 3);
  for (let z = z0; z < z0 + d; z++) {
    for (let x = x0; x < x0 + w; x++) {
      const u = (x + 0.5) / (w / 2);
      const v = (z + 0.5) / (d / 2);
      const a = Math.atan2(v, u);
      each(x, z, Math.hypot(u, v) + rough * (0.5 * Math.sin(a * lobes + seed) + hash(x, z, seed) - 0.5));
    }
  }
}
/** Mixes two colours, `t` of the way from a to b. */
function mix(a: string, b: string, t: number) {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    '#' +
    [0, 1, 2]
      .map(i =>
        Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

// ---- The herd and what lives up here. Animals face south.

const COATS = {
  brown: { body: '#8d6447', head: '#7d5840', legs: '#6e4c36', muzzle: '#e6d9c4', patch: '' },
  spotted: { body: '#f4eee3', head: '#f7f2ea', legs: '#ece4d6', muzzle: '#e9aa9c', patch: '#b6582f' },
  grey: { body: '#a19c94', head: '#8c8780', legs: '#7f7a73', muzzle: '#e3dccf', patch: '' },
};
/**
 * A cow, its head to the south. Every pose is the same unseen solid block round her body, 1.4 m high, so no pose
 * changes
 * the cover; what you see is drawn on it.
 * `crown` dresses her for the procession up to the alp: flowers on her head and the big bell.
 */
piece(
  'Nature and rock',
  'ground',
  'Cow',
  {
    coat: choice('brown', 'brown', 'spotted', 'grey'),
    pose: choice('standing', 'grazing', 'standing', 'lying'),
    crown: yes(false),
  },
  (k, { coat, pose, crown }) => {
    const c = COATS[coat as keyof typeof COATS];
    const lying = pose === 'lying';
    const grazing = pose === 'grazing';
    k.off(0.9, 1.4, 1.7, c.body, 0, 0, -0.1, { hide: true });
    // Turned by a hair, so that the drawing keeps the faces that sit inside that block.
    const d = (w: number, h: number, dd: number, col: string, x: number, y: number, z: number, f: Flags = {}) =>
      k.deco(w, h, dd, col, x, y, z, { ry: 1e-3, ...f });
    // The body, and the patches on a spotted one.
    const y0 = lying ? 0 : 0.6;
    const th = lying ? 0.7 : 0.78;
    d(0.9, th, 1.7, c.body, 0, y0, -0.1);
    if (c.patch) {
      d(0.92, th * 0.55, 0.55, c.patch, 0, y0 + th * 0.3, -0.55);
      d(0.92, th * 0.45, 0.45, c.patch, 0, y0 + th * 0.5, 0.28);
    }
    if (lying) {
      for (const s of both) d(0.18, 0.18, 0.5, c.legs, s * 0.36, 0, 0.78);
      d(0.26, 0.4, 0.66, c.body, 0.42, 0, -0.5);
    } else {
      for (const s of both) {
        for (const z of [-0.7, 0.5]) d(0.2, 0.62, 0.22, c.legs, s * 0.28, 0, z);
      }
      d(0.34, 0.16, 0.34, '#e9aa9c', 0, 0.46, -0.55);
    }
    // The tail swishes.
    k.moving(
      { kind: 'rock', x: 0, y: y0 + th - 0.05, z: -0.95, yaw: 0, axis: 'across', swing: 0.35, rate: 1.7 },
      () => {
        d(0.07, lying ? 0.5 : 0.68, 0.07, c.body, 0, y0 + th - (lying ? 0.5 : 0.7), -0.97);
        d(0.13, 0.18, 0.12, c.legs, 0, y0 + th - (lying ? 0.62 : 0.86), -0.97);
      },
    );
    // The head, from the poll between its horns: looking ahead, or down at the grass.
    const head = (px: number, py: number, pz: number, down: boolean) => {
      if (down) {
        d(0.42, 0.5, 0.42, c.head, px, py - 0.5, pz + 0.2);
        d(0.36, 0.16, 0.26, c.muzzle, px, py - 0.62, pz + 0.24);
        d(0.44, 0.06, 0.06, INK, px, py - 0.22, pz + 0.3);
      } else {
        d(0.42, 0.42, 0.55, c.head, px, py - 0.42, pz + 0.07);
        d(0.36, 0.24, 0.16, c.muzzle, px, py - 0.41, pz + 0.42);
        d(0.44, 0.06, 0.06, INK, px, py - 0.16, pz + 0.18);
      }
      for (const s of both) d(0.3, 0.08, 0.08, '#efe6cf', px + s * 0.27, py - 0.02, pz, { rz: s * 0.5 });
      d(0.8, 0.1, 0.14, coat === 'spotted' ? c.patch : c.head, px, py - 0.18, pz + 0.02);
      if (crown) {
        d(0.56, 0.1, 0.36, SHUTTER, px, py, pz);
        [GERANIUM, GENTIAN, ARNICA, EDELWEISS, ALPENROSE].forEach((f, i) =>
          d(0.15, 0.16, 0.15, f, px + (i - 2) * 0.12, py + 0.08, pz + (i % 2 ? -0.08 : 0.08), { breeze: 0.3 }),
        );
        d(0.1, 0.38, 0.1, '#2f6b46', px, py + 0.1, pz - 0.12, { breeze: 0.5 });
        d(0.08, 0.32, 0.04, GERANIUM, px + 0.2, py - 0.31, pz - 0.2, { breeze: 0.6 });
      }
    };
    if (grazing)
      k.moving({ kind: 'rock', x: 0, y: 1.15, z: 0.62, yaw: 0, axis: 'along', swing: 0.07, rate: 1.4 }, () => {
        beam(k, [0, 1.2, 0.55], [0, 0.72, 1.0], 0.4, c.body, {}, 0.42);
        head(0, 0.68, 0.98, true);
      });
    else head(0, lying ? 1.08 : 1.42, lying ? 0.72 : 0.83, false);
    // The bell under her neck: a big one on a broad embroidered strap for the procession.
    const [bx, by, bz] = grazing ? [0, 0.5, 0.92] : lying ? [0, 0.3, 0.82] : [0, 0.68, 0.9];
    const big = crown ? 1.5 : 1;
    if (crown) d(0.5, 0.14, 0.3, GERANIUM, bx, by + 0.24 * big, bz - 0.04);
    else if (!lying && !grazing) d(0.08, 0.1, 0.06, LARCH_D, bx, by + 0.24, bz);
    d(0.2 * big, 0.24 * big, 0.18 * big, BRASS, bx, by, bz, { voice: 'cowbell' });
  },
);

/** A chamois-coloured mountain goat, for rocks and roofs. It looks about. */
piece('Nature and rock', 'ground', 'Goat', {}, k => {
  const coat = '#a36d3c';
  const black = '#2e2622';
  k.deco(0.4, 0.36, 0.74, coat, 0, 0.36, -0.05);
  k.deco(0.1, 0.03, 0.76, black, 0, 0.72, -0.05);
  k.deco(0.42, 0.1, 0.5, black, 0, 0.34, -0.05);
  for (const s of both) {
    for (const z of [-0.33, 0.24]) k.deco(0.1, 0.38, 0.1, black, s * 0.13, 0, z);
  }
  k.deco(0.06, 0.15, 0.05, black, 0, 0.66, -0.44, { rx: 0.5 });
  beam(k, [0, 0.62, 0.2], [0, 0.86, 0.38], 0.2, coat, {}, 0.18);
  k.moving({ kind: 'rock', x: 0, y: 0.8, z: 0.35, yaw: 0, axis: 'up', swing: 0.6, rate: 0.45 }, () => {
    k.deco(0.2, 0.2, 0.32, coat, 0, 0.78, 0.48);
    k.deco(0.08, 0.22, 0.28, black, 0, 0.77, 0.53);
    k.deco(0.08, 0.13, 0.07, '#d8cbb4', 0, 0.64, 0.58);
    k.deco(0.42, 0.05, 0.08, coat, 0, 0.92, 0.4);
    for (const s of both) beam(k, [s * 0.06, 0.96, 0.44], [s * 0.06, 1.06, 0.14], 0.05, '#4d4a48');
  });
});

/** A billy with great swept horns, to stand on a crag's ledge. */
piece('Nature and rock', 'ground', 'Ibex', {}, k => {
  const coat = '#8b7158';
  const dark = '#4a3a2e';
  const horn = '#6e604f';
  k.deco(0.44, 0.5, 1, coat, 0, 0.6, -0.05);
  for (const s of both) {
    for (const z of [-0.42, 0.33]) k.deco(0.12, 0.62, 0.12, dark, s * 0.14, 0, z);
  }
  k.deco(0.06, 0.1, 0.05, dark, 0, 0.98, -0.56);
  beam(k, [0, 0.95, 0.32], [0, 1.28, 0.55], 0.28, coat, {}, 0.26);
  k.deco(0.22, 0.22, 0.36, coat, 0, 1.18, 0.68);
  k.deco(0.09, 0.16, 0.08, dark, 0, 1.04, 0.8);
  k.deco(0.24, 0.04, 0.04, INK, 0, 1.31, 0.72);
  k.deco(0.42, 0.05, 0.08, coat, 0, 1.33, 0.58);
  // Each horn sweeps up and back over its shoulders in an arc, thinning.
  for (const s of both) {
    for (let i = 0; i < 3; i++) {
      const at = (a: number): TrackPoint => [s * 0.07, 1.36 + 0.46 * Math.sin(a), 0.16 + 0.46 * Math.cos(a)];
      beam(k, at(i ? 0.25 + i * 0.8 : 0), at(1.05 + i * 0.8), 0.11 - i * 0.025, horn);
    }
  }
});

// ---- Snow

/** Tuck the low edge into each terrace, keeping the top at the intended height. */
export function footing(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  let low = 0;
  for (let z = Math.floor(z0); z < z1; z++) {
    for (let x = Math.floor(x0); x < x1; x++) low = Math.min(low, k.surface(x, z));
  }
  return low;
}

/** Coal eyes, a carrot nose and twig arms, and somebody's scarf. */
piece('Nature and rock', 'ground', 'Snowman', { scarf: colour(GERANIUM) }, (k, { scarf }) => {
  // Each ball is a block with a wider band round its middle, as round as boxes get.
  for (const [s, y] of [
    [0.9, 0],
    [0.66, 0.7],
    [0.46, 1.22],
  ]) {
    k.deco(s * 0.8, s * 0.85, s * 0.8, SNOW, 0, y, 0);
    k.deco(s, s * 0.5, s, '#eef4fa', 0, y + s * 0.17, 0);
  }
  for (const s of both) {
    k.deco(0.07, 0.07, 0.04, COAL, s * 0.09, 1.5, 0.235);
    beam(k, [s * 0.3, 1.02, 0], [s * 0.82, 1.3, 0], 0.05, DARK);
    beam(k, [s * 0.66, 1.22, 0], [s * 0.7, 1.4, 0], 0.035, DARK);
  }
  k.deco(0.07, 0.07, 0.26, '#f08a24', 0, 1.39, 0.34);
  for (const y of [0.88, 1.06]) k.deco(0.07, 0.07, 0.04, COAL, 0, y, 0.34);
  k.deco(0.5, 0.11, 0.5, scarf, 0, 1.2, 0);
  k.deco(0.13, 0.34, 0.05, scarf, 0.12, 0.9, 0.29, { rz: 0.15, breeze: 0.4 });
});

/** A wooden Davos sledge, its front to the south. */
piece('Nature and rock', 'ground', 'Sledge', {}, k => {
  for (const s of both) {
    k.deco(0.05, 0.1, 1, LARCH_D, s * 0.2, 0.02, -0.05);
    k.deco(0.055, 0.025, 1, IRON, s * 0.2, 0, -0.05);
    beam(k, [s * 0.2, 0.07, 0.42], [s * 0.2, 0.3, 0.6], 0.08, LARCH_D);
    for (const z of [-0.4, 0.2]) k.deco(0.05, 0.16, 0.05, LARCH_D, s * 0.2, 0.1, z);
  }
  k.deco(0.48, 0.05, 0.78, LARCH, 0, 0.26, -0.05);
  for (const z of [-0.3, 0, 0.3]) k.deco(0.5, 0.02, 0.08, LARCH_D, 0, 0.3, z - 0.05);
  k.deco(0.44, 0.06, 0.06, LARCH, 0, 0.25, 0.59);
  beam(k, [0, 0.28, 0.6], [0, 0.01, 0.95], 0.025, GERANIUM);
});

// ---- Ground: meadow, scree and the trees above the village

const FLOWERS = { gentian: GENTIAN, alpenrose: ALPENROSE, arnica: ARNICA, edelweiss: EDELWEISS } as const;
/** How common each is in the full alp mix. */
const ALP: [keyof typeof FLOWERS, number][] = [
  ['gentian', 0.3],
  ['alpenrose', 0.3],
  ['arnica', 0.28],
  ['edelweiss', 0.12],
];
const MEADOW = ['#8fca5e', '#9fd36c'];
const TUFT = '#4f8f3e';
const TAU = Math.PI * 2;
/** Which flower blooms in a clump: neighbouring clumps mostly agree, so colours lie in drifts. */
function flowerAt(x: number, z: number, seed: number, kinds: [keyof typeof FLOWERS, number][]) {
  let f = (Math.sin(x * 0.29 + seed * 1.7) + Math.sin(z * 0.33 + x * 0.12 - seed * 0.9) + 2) * 0.62 + seed * 0.37;
  f -= Math.floor(f);
  for (const [kind, p] of kinds) {
    if (f < p) return FLOWERS[kind];
    f -= p;
  }
  return FLOWERS[kinds[kinds.length - 1][0]];
}
/**
 * Meadow green on the ground, metre by metre, with a hint of flower in it where a clump blooms: most at a clump's
 * heart, least at its edge.
 * The true colours are in clusters of flower heads on tufts of stalks standing in the clumps, about one box for every 6
 * square metres.
 * `mix` is the full alp or one flower. Nothing to stop anybody.
 */
piece(
  'Nature and rock',
  'ground',
  'Flower meadow',
  {
    w: num(12, 4, 40, 1),
    d: num(10, 4, 40, 1),
    seed: num(1, 0, 99, 1),
    mix: choice('alp', 'alp', 'gentian', 'alpenrose', 'arnica'),
  },
  (k, { w, d, seed, mix: kind }) => {
    const kinds: [keyof typeof FLOWERS, number][] = kind === 'alp' ? ALP : [[kind as keyof typeof FLOWERS, 1]];
    const clumps = Array.from({ length: Math.round((w * d) / 13) }, (_, i) => {
      const x = (hash(seed, i, 31) - 0.5) * (w - 1);
      const z = (hash(seed, i, 32) - 0.5) * (d - 1);
      const r = 0.8 + 1.4 * hash(seed, i, 33);
      return { x, z, invR: 1 / r, invR2: 1 / (r * r), c: flowerAt(x, z, seed, kinds) };
    });
    const hearts: [number, number, string][] = [];
    blob(w, d, seed, 0.28, (x, z, q) => {
      // Squarer than an oval, so the meadow fills its rectangle but for a ragged edge.
      if (q * 0.85 + 0.15 * Math.max(Math.abs(x + 0.5) / (w / 2), Math.abs(z + 0.5) / (d / 2)) > 1.02) return;
      let bestD = Infinity;
      let bestD2 = Infinity;
      let c = '';
      const cx = x + 0.5;
      const cz = z + 0.5;
      for (let i = 0; i < clumps.length; i++) {
        const p = clumps[i];
        const dx = cx - p.x;
        const dz = cz - p.z;
        const d2 = (dx * dx + dz * dz) * p.invR2;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestD = Math.sqrt(d2);
          c = p.c;
        }
      }
      const best = bestD + (hash(x, z, seed + 7) - 0.5) * 0.5;
      const green =
        MEADOW[Math.sin(x * 0.4 + seed) + Math.cos(z * 0.45 - seed) + (hash(x, z, seed + 3) - 0.5) > 0 ? 1 : 0];
      // The flower is paled a little first: green and pink straight together make mud.
      k.tint(
        x,
        z,
        x + 1,
        z + 1,
        best < 1
          ? mix(
              green,
              mix(c, '#ffffff', 0.15),
              0.62 - (0.27 * Math.max(0, best - 0.3)) / 0.7 + 0.04 * (hash(x, z, seed + 9) - 0.5),
            )
          : green,
      );
      if (best < 0.7) hearts.push([x, z, c]);
    });
    // Clusters in the hearts of the clumps, as many as the boxes allow: a tuft of stalks with two flower heads on it.
    for (let i = 0, boxes = Math.floor((w * d) / 6); hearts.length && boxes >= 3; i++, boxes -= 3) {
      const [x, z, c] = hearts[Math.floor(hash(seed, i, 34) * hearts.length)];
      const px = x + 0.2 + 0.6 * hash(seed, i, 37);
      const pz = z + 0.2 + 0.6 * hash(seed, i, 38);
      const y = k.surface(px, pz);
      const a = hash(seed, i, 36) * TAU;
      k.deco(0.28, 0.3, 0.28, TUFT, px, y, pz, { breeze: 0.3, ry: a });
      for (const [u, h] of [
        [0.1, 0.22],
        [-0.1, 0.3],
      ])
        k.deco(0.22, 0.12, 0.22, c, px + Math.cos(a) * u, y + h, pz + Math.sin(a) * u, { breeze: 0.6, ry: a });
    }
  },
);

/** Light and airy: fresh yellow-green tiers with the trunk showing between them. */
piece('Nature and rock', 'ground', 'Larch', { h: num(10, 6, 15) }, (k, { h }) => {
  const t = h * 0.045;
  const greens = ['#93c050', '#a3cb5a', '#b2d465', '#c0dc72', '#cfe582'];
  k.off(t, h * 0.92 + 1, t, '#6b4a36', 0, -1, 0);
  greens.forEach((c, i) => {
    const s = (5 - i) * h * 0.085;
    const y = h * (0.3 + i * 0.13);
    const x = 0.12 * h * (hash(i, 1, 61) - 0.5);
    const z = 0.12 * h * (hash(i, 2, 61) - 0.5);
    k.off(s, h * 0.065, s, c, x, y, z, { breeze: 0.15 + i * 0.2 });
    k.deco(s + 0.5, 0.08, s + 0.5, mix(c, '#e6efa0', 0.3), x, y - 0.08, z, { breeze: 0.25 + i * 0.2 });
  });
  k.deco(0.3, h * 0.1, 0.3, greens[4], 0, h * 0.92, 0, { breeze: 1 });
});

/** Mountain pine in a low dark mound, 1.15 m: enough to hide behind crouching, not meant to be climbed. */
piece('Nature and rock', 'ground', 'Dwarf pine', { k: num(1, 0.6, 1.6) }, (k, { k: s }) => {
  const low = footing(k, -1.3 * s, -s, 1.3 * s, s);
  k.off(2.6 * s, 0.75 * s - low, 2 * s, '#2d5638', 0, low, 0, { breeze: 0.04 });
  k.off(1.8 * s, 0.4 * s, 1.4 * s, '#35633f', 0.15 * s, 0.75 * s, -0.1 * s, { breeze: 0.15 });
  // Lobes sprawl out round it, with pale new shoots on the tips.
  for (const [x, z, w, h, dd] of [
    [-1.3, 0.45, 1.1, 0.5, 0.9],
    [1.2, -0.5, 0.9, 0.55, 1],
    [0.3, 0.95, 1.2, 0.45, 0.5],
    [-0.5, -0.4, 0.9, 0.3, 0.8],
  ])
    k.deco(w * s, h * s, dd * s, '#2a5035', x * s, x === -0.5 ? 1.15 * s : 0, z * s, { breeze: 0.1 });
  for (const [x, z, y] of [
    [-0.6, 0.4, 1.15],
    [0.5, -0.4, 1.15],
    [0.85, 0.5, 0.75],
    [-0.9, -0.6, 0.75],
    [-1.5, 0.6, 0.5],
    [1.4, -0.7, 0.55],
    [0.1, 1.1, 0.45],
  ])
    k.deco(0.14 * s, 0.22 * s, 0.14 * s, '#8db85e', x * s, y * s, z * s, { breeze: 0.4 });
});

/**
 * A wooden cross on a stone plinth, `h` tall, with the summit book in its tin and a lantern lit at night. The cross is
 * solid and thin.
 */
piece('Cover and props', 'ground', 'Summit cross', { h: num(4, 3, 6) }, (k, { h }) => {
  const b = 0.85;
  const arm = b + h * 0.68;
  k.off(1.4, 0.5, 1.4, GRANITE[1], 0, 0, 0);
  k.off(1, 0.35, 1, GRANITE[0], 0, 0.5, 0);
  k.off(0.22, h, 0.22, LARCH_D, 0, b, 0);
  k.off(h * 0.5, 0.22, 0.22, LARCH_D, 0, arm, 0);
  // A tin sunburst where the beams cross, and tin caps on their ends.
  k.deco(0.5, 0.5, 0.04, '#cfd3d9', 0, arm + 0.11 - 0.25, 0.12, { rz: Math.PI / 4 });
  for (const [x, y] of [
    [0, b + h],
    [h * 0.25, arm],
    [-h * 0.25, arm],
  ])
    k.deco(x ? 0.06 : 0.26, x ? 0.26 : 0.06, 0.26, '#cfd3d9', x, y - (x ? 0.02 : 0), 0);
  k.deco(0.36, 0.24, 0.22, IRON, 0.32, b, 0.32);
  k.deco(0.38, 0.04, 0.24, '#d8342c', 0.32, b + 0.24, 0.32);
  k.hang(h * 0.18, arm, 0, 0.45);
  k.deco(0.16, 0.08, 0.16, EDELWEISS, -0.45, b, 0.35);
  k.deco(0.12, 0.07, 0.12, EDELWEISS, -0.3, b, 0.42);
});

/**
 * A 3.4 m horn along x, resting on a forked stick with its bell to the east on a little stool. Shoot it and it plays
 * `note`. Solid and low.
 */
piece('Cover and props', 'ground', 'Alphorn', { note: num(0, 0, 7, 1) }, (k, { note }) => {
  const horn = '#c98f58';
  const f: Flags = { voice: 'alphorn', note };
  k.off(2.9, 0.12, 0.12, horn, -0.27, 0.44, 0, f);
  // The bell flares out of the tube, rests on a stool, and is painted with flowers.
  k.deco(0.22, 0.2, 0.2, horn, 1.2, 0.4, 0);
  k.off(0.32, 0.4, 0.4, horn, 1.46, 0.3, 0, f);
  k.deco(0.06, 0.5, 0.5, DARK, 1.65, 0.25, 0);
  k.deco(0.03, 0.36, 0.36, '#3a2a20', 1.675, 0.32, 0);
  for (const [c, x, y] of [
    [GERANIUM, 1.4, 0.52],
    [EDELWEISS, 1.52, 0.4],
    [GENTIAN, 1.4, 0.36],
  ] as const) {
    for (const s of both) k.deco(0.09, 0.09, 0.02, c, x, y, s * 0.205);
  }
  k.deco(0.5, 0.3, 0.36, LARCH, 1.46, 0, 0);
  for (const x of [-1.4, -0.85, -0.3, 0.25, 0.8]) k.deco(0.05, 0.15, 0.15, DARK, x, 0.425, 0);
  k.deco(0.12, 0.08, 0.08, DARK, -1.75, 0.46, 0);
  for (const s of both) beam(k, [-1.1, 0, s * 0.28], [-1.1, 0.62, -s * 0.12], 0.05, LARCH_D);
});

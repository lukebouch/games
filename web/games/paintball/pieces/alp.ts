// Alpine Pass: the herd going up to the alp and what lives on the crag, old snow, meadows, larches, and the marks along the trail.
import { hash, type Kit } from '../kit.ts';
import type { TrackPoint } from '../world.ts';
import { BRASS, DARK, INK, IRON, both, letters } from './parts.ts';
import { choice, colour, num, piece, yes } from './piece.ts';

type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
const LARCH = '#b8784d', LARCH_D = '#7a5236', WEATHERED = '#8c6a4c', SNOW = '#f4f8fc', SNOW_S = '#d5e3f0', ICE = '#a9d8ee';
const GRANITE = ['#8e929c', '#787d89', '#a3a7b0'], GERANIUM = '#e23d3d', GENTIAN = '#3f63d8', ALPENROSE = '#e0527a', ARNICA = '#f3c93c';
const EDELWEISS = '#fbfbf0', SHUTTER = '#3d7a55', SIGN = '#f6c51f', BLAZE = '#d8342c', COAL = '#26282e', WATER = '#6cc8ec', HAY = '#d9b75a';
// Chance here is `hash`, never `k.rnd()`, so a piece comes out the same wherever it is and whatever was built before it.

/** A deco stick from a to b: along an axis, or leaning in one upright plane, so that it still fits when its piece is turned. */
function beam(k: Kit, [x0, y0, z0]: TrackPoint, [x1, y1, z1]: TrackPoint, t: number, c: string, f: Flags = {}, w = t) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) + t / 2, x = (x0 + x1) / 2, y = (y0 + y1 - t) / 2, z = (z0 + z1) / 2;
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { ...(dy ? { rz: Math.atan2(dy, dx) } : { ry: Math.atan2(-dz, dx) }), ...f });
}
/** A red and black road marker, `h` tall, solid but thin. */
function pole(k: Kit, x: number, z: number, h: number, y = 0) {
  for (let a = 0, i = 0; a < h - 0.01; a += 0.5, i++) k.off(0.1, Math.min(0.5, h - a), 0.1, i % 2 ? COAL : BLAZE, x, y + a, z);
}
/** Whole-metre cells from -w/2, -d/2, each with how far it is from the middle (1 at the edge of an oval that fills the rectangle) roughened by `rough`. */
function blob(w: number, d: number, seed: number, rough: number, each: (x: number, z: number, q: number) => void) {
  const x0 = -Math.floor(w / 2), z0 = -Math.floor(d / 2), lobes = 2 + Math.floor(hash(seed, 1, 5) * 3);
  for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) {
    const u = (x + 0.5) / (w / 2), v = (z + 0.5) / (d / 2), a = Math.atan2(v, u);
    each(x, z, Math.hypot(u, v) + rough * (0.5 * Math.sin(a * lobes + seed) + hash(x, z, seed) - 0.5));
  }
}
/** Mixes two colours, `t` of the way from a to b. */
function mix(a: string, b: string, t: number) {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

// ---- The herd and what lives up here. Animals face south.

const COATS = {
  brown: { body: '#8d6447', head: '#7d5840', legs: '#6e4c36', muzzle: '#e6d9c4', patch: '' },
  spotted: { body: '#f4eee3', head: '#f7f2ea', legs: '#ece4d6', muzzle: '#e9aa9c', patch: '#b6582f' },
  grey: { body: '#a19c94', head: '#8c8780', legs: '#7f7a73', muzzle: '#e3dccf', patch: '' },
};
/**
 * A cow, its head to the south. Every pose is the same unseen solid block round her body, 1.4 m high, so no pose changes
 * the cover; what you see is drawn on it.
 * `crown` dresses her for the procession up to the alp: flowers on her head and the big bell.
 */
piece('Nature and rock', 'ground', 'Cow', { coat: choice('brown', 'brown', 'spotted', 'grey'), pose: choice('standing', 'grazing', 'standing', 'lying'), crown: yes(false) }, (k, { coat, pose, crown }) => {
  const c = COATS[coat as keyof typeof COATS], lying = pose === 'lying', grazing = pose === 'grazing';
  k.off(0.9, 1.4, 1.7, c.body, 0, 0, -0.1, { hide: true });
  // Turned by a hair, so that the drawing keeps the faces that sit inside that block.
  const d = (w: number, h: number, dd: number, col: string, x: number, y: number, z: number, f: Flags = {}) => k.deco(w, h, dd, col, x, y, z, { ry: 1e-3, ...f });
  // The body, and the patches on a spotted one.
  const y0 = lying ? 0 : 0.6, th = lying ? 0.7 : 0.78;
  d(0.9, th, 1.7, c.body, 0, y0, -0.1);
  if (c.patch) { d(0.92, th * 0.55, 0.55, c.patch, 0, y0 + th * 0.3, -0.55); d(0.92, th * 0.45, 0.45, c.patch, 0, y0 + th * 0.5, 0.28); }
  if (lying) {
    for (const s of both) d(0.18, 0.18, 0.5, c.legs, s * 0.36, 0, 0.78);
    d(0.26, 0.4, 0.66, c.body, 0.42, 0, -0.5);
  } else {
    for (const s of both) for (const z of [-0.7, 0.5]) d(0.2, 0.62, 0.22, c.legs, s * 0.28, 0, z);
    d(0.34, 0.16, 0.34, '#e9aa9c', 0, 0.46, -0.55);
  }
  // The tail swishes.
  k.moving({ kind: 'rock', x: 0, y: y0 + th - 0.05, z: -0.95, yaw: 0, axis: 'across', swing: 0.35, rate: 1.7 }, () => {
    d(0.07, lying ? 0.5 : 0.68, 0.07, c.body, 0, y0 + th - (lying ? 0.5 : 0.7), -0.97);
    d(0.13, 0.18, 0.12, c.legs, 0, y0 + th - (lying ? 0.62 : 0.86), -0.97);
  });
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
      [GERANIUM, GENTIAN, ARNICA, EDELWEISS, ALPENROSE].forEach((f, i) => d(0.15, 0.16, 0.15, f, px + (i - 2) * 0.12, py + 0.08, pz + (i % 2 ? -0.08 : 0.08), { breeze: 0.3 }));
      d(0.1, 0.38, 0.1, '#2f6b46', px, py + 0.1, pz - 0.12, { breeze: 0.5 });
      d(0.08, 0.32, 0.04, GERANIUM, px + 0.2, py - 0.31, pz - 0.2, { breeze: 0.6 });
    }
  };
  if (grazing) k.moving({ kind: 'rock', x: 0, y: 1.15, z: 0.62, yaw: 0, axis: 'along', swing: 0.07, rate: 1.4 }, () => { beam(k, [0, 1.2, 0.55], [0, 0.72, 1.0], 0.4, c.body, {}, 0.42); head(0, 0.68, 0.98, true); });
  else head(0, lying ? 1.08 : 1.42, lying ? 0.72 : 0.83, false);
  // The bell under her neck: a big one on a broad embroidered strap for the procession.
  const [bx, by, bz] = grazing ? [0, 0.5, 0.92] : lying ? [0, 0.3, 0.82] : [0, 0.68, 0.9], big = crown ? 1.5 : 1;
  if (crown) d(0.5, 0.14, 0.3, GERANIUM, bx, by + 0.24 * big, bz - 0.04);
  else if (!lying && !grazing) d(0.08, 0.1, 0.06, LARCH_D, bx, by + 0.24, bz);
  d(0.2 * big, 0.24 * big, 0.18 * big, BRASS, bx, by, bz, { voice: 'cowbell' });
});

/** A chamois-coloured mountain goat, for rocks and roofs. It looks about. */
piece('Nature and rock', 'ground', 'Goat', {}, k => {
  const coat = '#a36d3c', black = '#2e2622';
  k.deco(0.4, 0.36, 0.74, coat, 0, 0.36, -0.05);
  k.deco(0.1, 0.03, 0.76, black, 0, 0.72, -0.05);
  k.deco(0.42, 0.1, 0.5, black, 0, 0.34, -0.05);
  for (const s of both) for (const z of [-0.33, 0.24]) k.deco(0.1, 0.38, 0.1, black, s * 0.13, 0, z);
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

/** Sitting up on watch, 0.5 m, whistling when anybody comes. `burrow` heaps earth beside it, round a hole. */
piece('Nature and rock', 'ground', 'Marmot', { burrow: yes(true) }, (k, { burrow }) => {
  const fur = '#9b7a52', dark = '#5e4630';
  k.deco(0.32, 0.18, 0.32, fur, 0, 0, 0);
  k.deco(0.26, 0.24, 0.22, fur, 0, 0.16, 0, { voice: 'marmot' });
  k.deco(0.18, 0.3, 0.05, '#d9bb8f', 0, 0.06, 0.11);
  k.deco(0.16, 0.06, 0.07, dark, 0, 0.27, 0.13);
  k.deco(0.26, 0.05, 0.1, dark, 0, 0, 0.17);
  k.deco(0.08, 0.06, 0.22, '#4d3a28', 0, 0.02, -0.24);
  k.moving({ kind: 'rock', x: 0, y: 0.4, z: 0.02, yaw: 0, axis: 'up', swing: 0.7, rate: 0.8 }, () => {
    k.deco(0.2, 0.16, 0.18, '#7d5f40', 0, 0.38, 0.02);
    k.deco(0.12, 0.07, 0.07, '#ead9bd', 0, 0.39, 0.13);
    k.deco(0.21, 0.03, 0.03, INK, 0, 0.48, 0.08);
    k.deco(0.24, 0.04, 0.05, dark, 0, 0.53, -0.01);
  });
  if (!burrow) return;
  k.deco(1.3, 0.16, 1, '#a98a5e', -0.75, 0, -0.35);
  k.deco(0.95, 0.14, 0.75, '#b39466', -0.8, 0.16, -0.38);
  k.deco(0.55, 0.1, 0.45, '#bc9c6c', -0.82, 0.3, -0.42);
  k.deco(0.34, 0.2, 0.04, '#2a211c', -0.8, 0.01, 0.15);
  k.deco(0.2, 0.12, 0.18, GRANITE[2], -1.32, 0, 0.3, { ry: 0.5 });
});

/** A billy with great swept horns, to stand on a crag's ledge. */
piece('Nature and rock', 'ground', 'Ibex', {}, k => {
  const coat = '#8b7158', dark = '#4a3a2e', horn = '#6e604f';
  k.deco(0.44, 0.5, 1, coat, 0, 0.6, -0.05);
  for (const s of both) for (const z of [-0.42, 0.33]) k.deco(0.12, 0.62, 0.12, dark, s * 0.14, 0, z);
  k.deco(0.06, 0.1, 0.05, dark, 0, 0.98, -0.56);
  beam(k, [0, 0.95, 0.32], [0, 1.28, 0.55], 0.28, coat, {}, 0.26);
  k.deco(0.22, 0.22, 0.36, coat, 0, 1.18, 0.68);
  k.deco(0.09, 0.16, 0.08, dark, 0, 1.04, 0.8);
  k.deco(0.24, 0.04, 0.04, INK, 0, 1.31, 0.72);
  k.deco(0.42, 0.05, 0.08, coat, 0, 1.33, 0.58);
  // Each horn sweeps up and back over its shoulders in an arc, thinning.
  for (const s of both) for (let i = 0; i < 3; i++) {
    const at = (a: number): TrackPoint => [s * 0.07, 1.36 + 0.46 * Math.sin(a), 0.16 + 0.46 * Math.cos(a)];
    beam(k, at(i ? 0.25 + i * 0.8 : 0), at(1.05 + i * 0.8), 0.11 - i * 0.025, horn);
  }
});

/** A St Bernard from the hospice with a little barrel at its collar, sitting up or lying with its head on its paws. */
piece('Nature and rock', 'ground', 'Hospice dog', { pose: choice('sitting', 'sitting', 'lying') }, (k, { pose }) => {
  const white = '#f6f0e4', red = '#b5602f', mask = '#4a3326';
  const face = (y: number, z: number) => {
    k.deco(0.36, 0.32, 0.34, red, 0, y, z);
    k.deco(0.1, 0.33, 0.35, white, 0, y, z + 0.005);
    k.deco(0.26, 0.16, 0.16, white, 0, y, z + 0.24);
    k.deco(0.1, 0.06, 0.04, INK, 0, y + 0.1, z + 0.33);
    k.deco(0.48, 0.2, 0.12, mask, 0, y + 0.08, z - 0.08);
    k.deco(0.38, 0.04, 0.04, INK, 0, y + 0.2, z + 0.15);
  };
  const barrel = (y: number, z: number) => {
    k.deco(0.34, 0.08, 0.34, GERANIUM, 0, y + 0.18, z - 0.06);
    k.deco(0.24, 0.16, 0.16, '#b07a44', 0, y, z + 0.1);
    k.deco(0.08, 0.17, 0.17, DARK, 0, y - 0.005, z + 0.1);
  };
  if (pose === 'lying') {
    k.deco(0.52, 0.4, 1, red, 0, 0, -0.25);
    k.deco(0.4, 0.3, 0.2, white, 0, 0, 0.3);
    for (const s of both) k.deco(0.13, 0.1, 0.4, white, s * 0.13, 0, 0.55);
    k.deco(0.1, 0.08, 0.45, red, 0.22, 0.01, -0.85, { ry: 0.5 });
    face(0.1, 0.58);
    barrel(0.12, 0.32);
    return;
  }
  k.deco(0.52, 0.34, 0.52, red, 0, 0, -0.22);
  beam(k, [0, 0.25, -0.15], [0, 0.78, 0.08], 0.4, red, {}, 0.46);
  k.deco(0.3, 0.42, 0.1, white, 0, 0.28, 0.2);
  for (const s of both) k.deco(0.12, 0.5, 0.12, white, s * 0.13, 0, 0.24);
  k.deco(0.1, 0.08, 0.42, red, 0.26, 0.01, -0.42, { ry: 0.4 });
  face(0.72, 0.16);
  barrel(0.52, 0.28);
});

/** Wheeling `r` out from where it is put, 16 m up unless `y` says, banking into its turn. */
piece('Nature and rock', 'ground', 'Eagle', { r: num(10, 4, 20) }, (k, { r }) => {
  const gold = '#7c5230', wing = '#5e3f26', tips = '#33261c', bank = 0.15;
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0.7 }, () => {
    k.deco(0.34, 0.26, 0.95, gold, r, 0, 0, { voice: 'eagle' });
    k.deco(0.24, 0.18, 0.26, '#e2c27c', r, 0.06, -0.58);
    k.deco(0.1, 0.1, 0.14, '#f2c14a', r, 0.04, -0.76);
    k.deco(0.48, 0.06, 0.44, wing, r, 0.08, 0.66);
    for (const s of both) {
      // Each part sits where turning the bird by `bank` about its body would put it.
      const at = (x: number, y: number) => y + x * bank;
      k.deco(1.1, 0.07, 0.62, gold, r + s * 0.72, at(s * 0.72, 0.16), -0.02, { rz: s * 0.1 + bank });
      k.deco(1.1, 0.06, 0.54, wing, r + s * 1.75, at(s * 1.75, 0.27), 0, { rz: s * 0.14 + bank });
      for (const z of [-0.18, 0, 0.18]) k.deco(0.42, 0.04, 0.11, tips, r + s * 2.48, at(s * 2.48, 0.38), z + 0.04, { rz: s * 0.2 + bank });
    }
  });
}, 16);

// ---- Snow

/** Tuck the low edge into each terrace, keeping the top at the intended height. */
function footing(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  let low = 0;
  for (let z = Math.floor(z0); z < z1; z++) for (let x = Math.floor(x0); x < x1; x++) low = Math.min(low, k.surface(x, z));
  return low;
}

/**
 * A drift, stepped up from the south in half metres or less so anybody can climb it, and steeper round the other sides.
 * Its top is somewhere to stand. On a short drift it stops lower than `h`, to keep its steps a stride deep.
 */
piece('Nature and rock', 'ground', 'Snow bank', { w: num(6, 2, 16), d: num(4, 2, 12), h: num(1.5, 0.5, 3, 0.5), seed: num(1, 0, 99, 1) }, (k, { w, d, h, seed }) => {
  const r = (n: number) => hash(seed, n, 11), run = 0.8, n = Math.max(1, Math.min(Math.ceil(h / 0.5 - 1e-9), Math.floor((d - 0.8) / run) + 1)), rise = Math.min(h, n * 0.5) / n;
  // The back creeps forward too, but never past the top step's front.
  const creep = Math.max(0, d - (n - 1) * run - 1.25) / n;
  let x0 = -w / 2, x1 = w / 2, z0 = -d / 2;
  for (let i = 0; i < n; i++) {
    const z1 = d / 2 - i * run, top = (i + 1) * rise, cuts = [x0, x0 + (x1 - x0) * (0.25 + 0.15 * r(i * 9)), x0 + (x1 - x0) * (0.6 + 0.15 * r(i * 9 + 1)), x1];
    // Three lumps a step, their fronts and backs a little out of line, the lowest in shade.
    for (let j = 0; j < 3; j++) {
      const front = z1 - 0.15 * r(i * 9 + 2 + j), c = !i ? SNOW_S : (i + j) % 2 ? '#eaf2f9' : SNOW;
      const back = z0 + 0.3 * r(i * 9 + 5 + j);
      k.span(cuts[j], footing(k, cuts[j], back, cuts[j + 1], front), back, cuts[j + 1], top, front, c);
      // Humps on the outer lumps, drawn only, clear of the middle where the way up runs.
      if (j !== 1 && r(i * 9 + 40 + j) < 0.7) k.deco((cuts[j + 1] - cuts[j]) * 0.7, 0.18, Math.min(0.6, front - z0 - 0.2), c === SNOW ? '#eaf2f9' : SNOW, (cuts[j] + cuts[j + 1]) / 2, top, front - 0.4);
    }
    const room = Math.max(0, (x1 - x0 - 1.4) / 2);
    x0 += Math.min(0.3 + 0.5 * r(i * 9 + 8), room); x1 -= Math.min(0.3 + 0.5 * r(i * 9 + 3), room); z0 += creep * (0.5 + 0.5 * r(i * 9 + 4));
  }
  // Rounded lumps on the top and along the back, drawn only, where nobody's way up runs.
  const H = n * rise;
  k.deco(Math.max(0.6, (x1 - x0) * 0.5), 0.2, 0.7, SNOW, (x0 + x1) / 2 + (r(90) - 0.5) * 0.4, H, z0 + 0.4);
  for (const s of both) {
    const width = 0.9 + 0.6 * r(91 + s), x = s * (w / 2 - 0.1), z = -d / 2 + 0.3 + r(93 + s) * 0.8;
    const low = footing(k, x - width / 2, z - 0.45, x + width / 2, z + 0.45);
    k.deco(width, Math.min(0.6, H * 0.45) - low, 0.9, SNOW_S, x, low, z);
  }
});

/**
 * The cut side of a road through old snow, `l` along x. Its face is to the south at z 0 and it is 1.6 m deep behind that.
 * Too high to be stood on, with a snow pole at its east end.
 */
piece('Nature and rock', 'ground', 'Snow wall', { l: num(8, 2, 24), h: num(2.5, 1.5, 3.5) }, (k, { l, h }) => {
  k.off(l, h - 0.3, 1.6, SNOW, 0, 0, -0.8);
  k.off(l, 0.18, 1.48, SNOW, 0, h - 0.3, -0.86);
  k.off(l, 0.12, 1.24, SNOW, 0, h - 0.12, -0.98);
  // A winter's snowfalls show in the face as faint lines, wavering a little, and one of dust off the crag.
  const n = Math.max(1, Math.round(l / 3)), seg = l / n;
  [0.22, 0.42, 0.6, 0.8].forEach((f, j) => {
    for (let i = 0; i < n; i++) {
      const y = f * (h - 0.4) + 0.12 * (hash(i, j, 3) - 0.5);
      k.deco(seg - 0.004, j === 2 ? 0.05 : 0.04, 0.03, j === 2 ? '#d6d0c2' : '#c2d8ee', -l / 2 + (i + 0.5) * seg, y, 0.005, { rz: 0.04 * (hash(i, j, 4) - 0.5) });
    }
  });
  // Grey slush along its foot, and old snow heaped unevenly along its top.
  k.deco(l, 0.3, 0.04, SNOW_S, 0, 0, 0.01);
  k.deco(l, 0.1, 0.4, '#c9d4de', 0, 0, 0.18);
  for (let i = 0; i < n; i++) k.deco(seg * (0.6 + 0.3 * hash(i, 1, 5)), 0.12 + 0.2 * hash(i, 2, 5), 0.8, i % 2 ? SNOW : '#eaf2f9', -l / 2 + (i + 0.3 + 0.4 * hash(i, 3, 5)) * seg, h, -0.85);
  pole(k, l / 2 - 0.35, 0.02, h + 1);
});

/** Old snow lying on in a hollow: the ground whitened in a ragged patch with a few low lumps on it. Nothing to stop anybody. */
piece('Nature and rock', 'ground', 'Snow patch', { w: num(8, 2, 40, 1), d: num(6, 2, 40, 1), seed: num(1, 0, 99, 1) }, (k, { w, d, seed }) => {
  const inner: [number, number][] = [];
  blob(w, d, seed, 0.3, (x, z, q) => {
    if (q < 0.8) { k.tint(x, z, x + 1, z + 1, SNOW); if (q < 0.55) inner.push([x, z]); }
    else if (q < 1) k.tint(x, z, x + 1, z + 1, SNOW_S);
  });
  for (let i = 0; i < Math.min(6, Math.round(w * d / 24)) && inner.length; i++) {
    const [x, z] = inner[Math.floor(hash(seed, i, 21) * inner.length)], px = x + 0.5, pz = z + 0.5, y = k.surface(px, pz);
    if (k.height(px, pz) !== y) continue; // The gallery mouth can be open above a cut.
    // The rotated lump must fit a single metre at the lip of a drop.
    const s = footing(k, x - 1, z - 1, x + 2, z + 2) < y ? 0.5 : 0.5 + hash(seed, i, 22) * 0.8;
    k.deco(s * 1.6, 0.08 + 0.12 * hash(seed, i, 23), s, i % 3 ? SNOW : SNOW_S, px, y, pz, { ry: hash(seed, i, 24) * 3 });
  }
});

/** Coal eyes, a carrot nose and twig arms, and somebody's scarf. */
piece('Nature and rock', 'ground', 'Snowman', { scarf: colour(GERANIUM) }, (k, { scarf }) => {
  // Each ball is a block with a wider band round its middle, as round as boxes get.
  for (const [s, y] of [[0.9, 0], [0.66, 0.7], [0.46, 1.22]]) {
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

/** A red and black marker for where the road runs under the snow. */
piece('Nature and rock', 'ground', 'Snow pole', {}, k => pole(k, 0, 0, 3));

// ---- Ground: meadow, scree and the trees above the village

const FLOWERS = { gentian: GENTIAN, alpenrose: ALPENROSE, arnica: ARNICA, edelweiss: EDELWEISS } as const;
/** How common each is in the full alp mix. */
const ALP: [keyof typeof FLOWERS, number][] = [['gentian', 0.3], ['alpenrose', 0.3], ['arnica', 0.28], ['edelweiss', 0.12]];
const MEADOW = ['#8fca5e', '#9fd36c'], TUFT = '#4f8f3e', TAU = Math.PI * 2;
/** Which flower blooms in a clump: neighbouring clumps mostly agree, so colours lie in drifts. */
function flowerAt(x: number, z: number, seed: number, kinds: [keyof typeof FLOWERS, number][]) {
  let f = (Math.sin(x * 0.29 + seed * 1.7) + Math.sin(z * 0.33 + x * 0.12 - seed * 0.9) + 2) * 0.62 + seed * 0.37;
  f -= Math.floor(f);
  for (const [kind, p] of kinds) { if (f < p) return FLOWERS[kind]; f -= p; }
  return FLOWERS[kinds[kinds.length - 1][0]];
}
/**
 * Meadow green on the ground, metre by metre, with a hint of flower in it where a clump blooms: most at a clump's heart, least at its edge.
 * The true colours are in clusters of flower heads on tufts of stalks standing in the clumps, about one box for every 6 square metres.
 * `mix` is the full alp or one flower. Nothing to stop anybody.
 */
piece('Nature and rock', 'ground', 'Flower meadow', { w: num(12, 4, 40, 1), d: num(10, 4, 40, 1), seed: num(1, 0, 99, 1), mix: choice('alp', 'alp', 'gentian', 'alpenrose', 'arnica') }, (k, { w, d, seed, mix: kind }) => {
  const kinds: [keyof typeof FLOWERS, number][] = kind === 'alp' ? ALP : [[kind as keyof typeof FLOWERS, 1]];
  const clumps = Array.from({ length: Math.round(w * d / 13) }, (_, i) => {
    const x = (hash(seed, i, 31) - 0.5) * (w - 1), z = (hash(seed, i, 32) - 0.5) * (d - 1), r = 0.8 + 1.4 * hash(seed, i, 33);
    return { x, z, invR: 1 / r, invR2: 1 / (r * r), c: flowerAt(x, z, seed, kinds) };
  });
  const hearts: [number, number, string][] = [];
  blob(w, d, seed, 0.28, (x, z, q) => {
    // Squarer than an oval, so the meadow fills its rectangle but for a ragged edge.
    if (q * 0.85 + 0.15 * Math.max(Math.abs(x + 0.5) / (w / 2), Math.abs(z + 0.5) / (d / 2)) > 1.02) return;
    let bestD = Infinity, bestD2 = Infinity, c = '';
    const cx = x + 0.5, cz = z + 0.5;
    for (let i = 0; i < clumps.length; i++) {
      const p = clumps[i], dx = cx - p.x, dz = cz - p.z, d2 = (dx * dx + dz * dz) * p.invR2;
      if (d2 < bestD2) { bestD2 = d2; bestD = Math.sqrt(d2); c = p.c; }
    }
    const best = bestD + (hash(x, z, seed + 7) - 0.5) * 0.5;
    const green = MEADOW[(Math.sin(x * 0.4 + seed) + Math.cos(z * 0.45 - seed) + (hash(x, z, seed + 3) - 0.5)) > 0 ? 1 : 0];
    // The flower is paled a little first: green and pink straight together make mud.
    k.tint(x, z, x + 1, z + 1, best < 1 ? mix(green, mix(c, '#ffffff', 0.15), 0.62 - 0.27 * Math.max(0, best - 0.3) / 0.7 + 0.04 * (hash(x, z, seed + 9) - 0.5)) : green);
    if (best < 0.7) hearts.push([x, z, c]);
  });
  // Clusters in the hearts of the clumps, as many as the boxes allow: a tuft of stalks with two flower heads on it.
  for (let i = 0, boxes = Math.floor(w * d / 6); hearts.length && boxes >= 3; i++, boxes -= 3) {
    const [x, z, c] = hearts[Math.floor(hash(seed, i, 34) * hearts.length)], px = x + 0.2 + 0.6 * hash(seed, i, 37), pz = z + 0.2 + 0.6 * hash(seed, i, 38), y = k.surface(px, pz), a = hash(seed, i, 36) * TAU;
    k.deco(0.28, 0.3, 0.28, TUFT, px, y, pz, { breeze: 0.3, ry: a });
    for (const [u, h] of [[0.1, 0.22], [-0.1, 0.3]]) k.deco(0.22, 0.12, 0.22, c, px + Math.cos(a) * u, y + h, pz + Math.sin(a) * u, { breeze: 0.6, ry: a });
  }
});

/** Broken rock fanned out below a crag: the ground greyed in a ragged patch, and a few loose stones to step over. Nothing to stop anybody. */
piece('Nature and rock', 'ground', 'Scree', { w: num(10, 3, 40, 1), d: num(8, 3, 40, 1), seed: num(1, 0, 99, 1) }, (k, { w, d, seed }) => {
  const greys = ['#9a9ea6', '#a3a7b0', '#959aa3', '#aaaeb6'], on: [number, number][] = [];
  blob(w, d, seed, 0.45, (x, z, q) => {
    if (q > 1) return;
    k.tint(x, z, x + 1, z + 1, greys[Math.floor(hash(x, z, seed + 40) * greys.length)]);
    if (q < 0.8) on.push([x, z]);
  });
  for (let i = 0; i < Math.min(14, Math.round(w * d / 12)) && on.length; i++) {
    const [x, z] = on[Math.floor(hash(seed, i, 41) * on.length)], px = x + 0.42 + 0.16 * hash(seed, i, 42), pz = z + 0.42 + 0.16 * hash(seed, i, 43), s = 0.25 + 0.4 * hash(seed, i, 44), y = k.surface(px, pz);
    if (k.height(px, pz) !== y) continue;
    k.deco(s, s * (0.4 + 0.3 * hash(seed, i, 45)), s * 0.8, GRANITE[i % 3], px, y, pz, { ry: hash(seed, i, 46) * 3 });
    if (i % 3 === 0) k.deco(s * 0.5, s * 0.3, s * 0.5, GRANITE[(i + 2) % 3], px + 0.1, y + s * 0.4, pz, { ry: hash(seed, i, 47) * 3 });
  }
});

/** Flat stones piled `h` high by walkers, one painted with the trail's red and white. */
piece('Nature and rock', 'ground', 'Cairn', { h: num(1.2, 0.8, 2) }, (k, { h }) => {
  k.off(0.62, h * 0.6, 0.62, GRANITE[1], 0, 0, 0);
  k.off(0.36, h * 0.4, 0.36, GRANITE[1], 0, h * 0.6, 0);
  const n = Math.round(h / 0.2), t = h / n;
  for (let i = 0; i < n; i++) {
    const f = i / n, s = (f < 0.6 ? 1.05 : 0.68) - f * 0.35 + 0.08 * hash(i, 1, 51);
    k.deco(s, t + 0.005, s * 0.88, GRANITE[(i * 2) % 3], 0.05 * (hash(i, 2, 51) - 0.5), i * t, 0.05 * (hash(i, 3, 51) - 0.5), { ry: (hash(i, 4, 51) - 0.5) * 0.8 });
  }
  k.deco(0.3, 0.2, 0.02, '#f7f5ee', 0, t * 1.2, 0.5);
  k.deco(0.3, 0.07, 0.025, BLAZE, 0, t * 1.2 + 0.065, 0.5);
});

/** Light and airy: fresh yellow-green tiers with the trunk showing between them. */
piece('Nature and rock', 'ground', 'Larch', { h: num(10, 6, 15) }, (k, { h }) => {
  const t = h * 0.045, greens = ['#93c050', '#a3cb5a', '#b2d465', '#c0dc72', '#cfe582'];
  k.off(t, h * 0.92 + 1, t, '#6b4a36', 0, -1, 0);
  greens.forEach((c, i) => {
    const s = (5 - i) * h * 0.085, y = h * (0.3 + i * 0.13), x = 0.12 * h * (hash(i, 1, 61) - 0.5), z = 0.12 * h * (hash(i, 2, 61) - 0.5);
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
  for (const [x, z, w, h, dd] of [[-1.3, 0.45, 1.1, 0.5, 0.9], [1.2, -0.5, 0.9, 0.55, 1], [0.3, 0.95, 1.2, 0.45, 0.5], [-0.5, -0.4, 0.9, 0.3, 0.8]]) k.deco(w * s, h * s, dd * s, '#2a5035', x * s, x === -0.5 ? 1.15 * s : 0, z * s, { breeze: 0.1 });
  for (const [x, z, y] of [[-0.6, 0.4, 1.15], [0.5, -0.4, 1.15], [0.85, 0.5, 0.75], [-0.9, -0.6, 0.75], [-1.5, 0.6, 0.5], [1.4, -0.7, 0.55], [0.1, 1.1, 0.45]]) k.deco(0.14 * s, 0.22 * s, 0.14 * s, '#8db85e', x * s, y * s, z * s, { breeze: 0.4 });
});

/** A low bush in pink flower, the size of a bush and as solid. */
piece('Nature and rock', 'ground', 'Alpenrose', { k: num(1, 0.5, 2) }, (k, { k: s }) => {
  const low = footing(k, -0.9 * s, -0.7 * s, 0.9 * s, 0.7 * s);
  k.off(1.8 * s, 1.1 * s - low, 1.4 * s, '#3d6b3e', 0, low, 0, { breeze: 0.06 });
  k.off(1.2 * s, 0.5 * s, s, '#477a45', 0, 1.1 * s, 0, { breeze: 0.24 });
  // Trusses of flowers across its crown and spilling down its sides.
  for (const [x, y, z, w, h, d, i] of [[-0.3, 1.6, 0.15, 0.4, 0.1, 0.36, 0], [0.32, 1.6, -0.2, 0.36, 0.1, 0.34, 1], [0.12, 1.6, 0.32, 0.3, 0.08, 0.3, 2], [-0.1, 1.6, -0.32, 0.3, 0.08, 0.28, 1],
    [-0.91, 0.75, -0.2, 0.06, 0.3, 0.4, 0], [0.91, 0.6, 0.25, 0.06, 0.34, 0.36, 2], [0.45, 0.7, 0.71, 0.4, 0.3, 0.06, 1], [-0.4, 0.45, 0.71, 0.34, 0.26, 0.06, 0], [0.5, 1.1, 0.4, 0.3, 0.1, 0.3, 0]]) {
    k.deco(w * s, h * s, d * s, [ALPENROSE, '#f07fa0', '#c93d66'][i], x * s, y * s, z * s, { breeze: 0.3 });
  }
});

// ---- Along the trail

type Cell = [r0: number, c0: number, r1: number, c1: number];
/** Every rectangle of set cells in a grid. */
function within(on: boolean[][]): Cell[] {
  const out: Cell[] = [], W = on[0].length;
  for (let r0 = 0; r0 < on.length; r0++) for (let c0 = 0; c0 < W; c0++) for (let c1 = c0; c1 < W && on[r0][c1]; c1++)
    for (let r1 = r0; r1 < on.length && on[r1].slice(c0, c1 + 1).every(Boolean); r1++) out.push([r0, c0, r1, c1]);
  return out;
}
const letterCache = new Map<string, [Cell, number][]>();
/**
 * Lettering on both faces of a board `t` thick, in `word`'s letters, centred on x, y, in as few boxes as a greedy cover finds:
 * each box is a rectangle of dots on one face, or, where the words on the two faces both have dots, one box through the board for both.
 * The back's word may sit a few dots off centre, wherever that lines up the most dots with the front's.
 */
function letter(k: Kit, text: string, x: number, y: number, t: number, size: number, c: string) {
  const W = text.length * 4 - 1, P = 4;
  const z: [number, number][] = [[t / 2 - 0.005, t / 2 + 0.012], [-t / 2 - 0.012, -t / 2 + 0.005], [-t / 2 - 0.012, t / 2 + 0.012]];
  let fewest = letterCache.get(text);
  if (!fewest) {
    const word = (r: number, col: number) => col >= 0 && col < W && col % 4 < 3 && !!(+letters[text[col >> 2]][r] >> 2 - col % 4 & 1);
    const cols = W + 2 * P;
    const cover = (shift: number) => {
      const front = Array.from({ length: 5 }, (_, r) => Array.from({ length: cols }, (_, i) => word(r, i - P)));
      const back = Array.from({ length: 5 }, (_, r) => Array.from({ length: cols }, (_, i) => word(r, W - 1 - (i - P - shift))));
      const l0 = new Uint8Array(5 * cols), l1 = new Uint8Array(5 * cols);
      for (let r = 0; r < 5; r++) for (let i = 0; i < cols; i++) { l0[r * cols + i] = +front[r][i]; l1[r * cols + i] = +back[r][i]; }
      const out: [Cell, number][] = [];
      const options: [Cell, number, number][] = [
        ...within(front).map(q => [q, 0, (q[2] - q[0] + 1) * (q[3] - q[1] + 1)] as [Cell, number, number]),
        ...within(back).map(q => [q, 1, (q[2] - q[0] + 1) * (q[3] - q[1] + 1)] as [Cell, number, number]),
        ...within(front.map((row, r) => row.map((on, i) => on && back[r][i]))).map(q => [q, 2, 2 * (q[2] - q[0] + 1) * (q[3] - q[1] + 1)] as [Cell, number, number]),
      ];
      for (;;) {
        let best = options[0], most = 0;
        for (let k = 0; k < options.length; k++) {
          const o = options[k];
          if (o[2] <= most) continue;
          const [r0, c0, r1, c1] = o[0], f = o[1];
          let n = 0;
          if (f === 0) { for (let r = r0; r <= r1; r++) { const row = r * cols; for (let i = c0; i <= c1; i++) n += l0[row + i]; } }
          else if (f === 1) { for (let r = r0; r <= r1; r++) { const row = r * cols; for (let i = c0; i <= c1; i++) n += l1[row + i]; } }
          else { for (let r = r0; r <= r1; r++) { const row = r * cols; for (let i = c0; i <= c1; i++) n += l0[row + i] + l1[row + i]; } }
          if (n > most) { most = n; best = o; }
        }
        if (!most) return out;
        const [r0, c0, r1, c1] = best[0], f = best[1];
        for (let r = r0; r <= r1; r++) {
          const row = r * cols;
          for (let i = c0; i <= c1; i++) {
            if (f !== 1) l0[row + i] = 0;
            if (f !== 0) l1[row + i] = 0;
          }
        }
        out.push([best[0], f]);
      }
    };
    fewest = cover(0);
    for (let shift = -3; shift <= 3; shift++) { const o = cover(shift); if (o.length < fewest.length) fewest = o; }
    letterCache.set(text, fewest);
  }
  for (const [[r0, c0, r1, c1], f] of fewest) k.span(x + (c0 - P - W / 2) * size, y + (1.5 - r1) * size, z[f][0], x + (c1 + 1 - P - W / 2) * size, y + (2.5 - r0) * size, z[f][1], c, { deco: true });
}
const PLACES = ['none', 'HOSPIZ', 'GALERIE', 'ALP', 'SEILBAHN', 'KAPELLE', 'GIPFEL', 'MUHLE', 'SCHIESSPLATZ', 'WASSERFALL', 'DORF'] as const;
type Place = typeof PLACES[number];
/** A yellow fingerpost, its boards lettered both sides and pointing east, west, east from the top down. Only the post is solid. */
piece('Cover and props', 'ground', 'Trail sign', { a: choice<Place>('HOSPIZ', ...PLACES), b: choice<Place>('DORF', ...PLACES), c: choice<Place>('none', ...PLACES) }, (k, v) => {
  // Every board is as long as the longest name needs, its letters as big as keeps it under 2.5 m.
  const boards = [v.a, v.b, v.c].filter(t => t !== 'none'), longest = Math.max(4, ...boards.map(t => t.length)), size = Math.min(0.065, 2.1 / (4 * longest - 1)), H = size * 5 + 0.1, L = (4 * longest - 1) * size + 0.3;
  k.off(0.12, 2.8, 0.12, '#9aa0aa', 0, 0, 0);
  k.deco(0.18, 0.06, 0.18, '#6f7580', 0, 2.8, 0);
  boards.forEach((t, i) => {
    const s = i % 2 ? -1 : 1, y = 2.55 - i * (H + 0.1), x = s * (0.05 + L / 2), q = H / Math.SQRT2;
    k.deco(L, H, 0.05, SIGN, x, y - H / 2, 0);
    k.deco(q, q, 0.05, SIGN, s * (0.05 + L), y - q / 2, 0, { rz: Math.PI / 4 });
    letter(k, t, x - s * 0.04, y, 0.05, size, '#1f1f22');
  });
});

/** The trail's white, red and white, painted on the face of a rock or wall to its north; `stone` brings its own boulder. */
piece('Building parts', 'ground', 'Trail blaze', { stone: yes(false) }, (k, { stone }) => {
  const y = stone ? 0.3 : 1.2, z = stone ? 0.55 : 0.01;
  if (stone) {
    k.off(1.3, 0.85, 1.1, GRANITE[0], 0, 0, 0);
    k.deco(0.9, 0.24, 0.8, GRANITE[2], -0.1, 0.85, -0.05);
    k.deco(0.5, 0.4, 0.6, GRANITE[1], 0.75, 0, -0.1);
  }
  k.deco(0.42, 0.3, 0.02, '#f7f5ee', 0, y, z);
  k.deco(0.42, 0.1, 0.025, BLAZE, 0, y + 0.1, z + 0.002);
});

/** A wooden cross on a stone plinth, `h` tall, with the summit book in its tin and a lantern lit at night. The cross is solid and thin. */
piece('Cover and props', 'ground', 'Summit cross', { h: num(4, 3, 6) }, (k, { h }) => {
  const b = 0.85, arm = b + h * 0.68;
  k.off(1.4, 0.5, 1.4, GRANITE[1], 0, 0, 0);
  k.off(1, 0.35, 1, GRANITE[0], 0, 0.5, 0);
  k.off(0.22, h, 0.22, LARCH_D, 0, b, 0);
  k.off(h * 0.5, 0.22, 0.22, LARCH_D, 0, arm, 0);
  // A tin sunburst where the beams cross, and tin caps on their ends.
  k.deco(0.5, 0.5, 0.04, '#cfd3d9', 0, arm + 0.11 - 0.25, 0.12, { rz: Math.PI / 4 });
  for (const [x, y] of [[0, b + h], [h * 0.25, arm], [-h * 0.25, arm]]) k.deco(x ? 0.06 : 0.26, x ? 0.26 : 0.06, 0.26, '#cfd3d9', x, y - (x ? 0.02 : 0), 0);
  k.deco(0.36, 0.24, 0.22, IRON, 0.32, b, 0.32);
  k.deco(0.38, 0.04, 0.24, '#d8342c', 0.32, b + 0.24, 0.32);
  k.hang(h * 0.18, arm, 0, 0.45);
  k.deco(0.16, 0.08, 0.16, EDELWEISS, -0.45, b, 0.35);
  k.deco(0.12, 0.07, 0.12, EDELWEISS, -0.3, b, 0.42);
});

/** A 3.4 m horn along x, resting on a forked stick with its bell to the east on a little stool. Shoot it and it plays `note`. Solid and low. */
piece('Cover and props', 'ground', 'Alphorn', { note: num(0, 0, 7, 1) }, (k, { note }) => {
  const horn = '#c98f58', f: Flags = { voice: 'alphorn', note };
  k.off(2.9, 0.12, 0.12, horn, -0.27, 0.44, 0, f);
  // The bell flares out of the tube, rests on a stool, and is painted with flowers.
  k.deco(0.22, 0.2, 0.2, horn, 1.2, 0.4, 0);
  k.off(0.32, 0.4, 0.4, horn, 1.46, 0.3, 0, f);
  k.deco(0.06, 0.5, 0.5, DARK, 1.65, 0.25, 0);
  k.deco(0.03, 0.36, 0.36, '#3a2a20', 1.675, 0.32, 0);
  for (const [c, x, y] of [[GERANIUM, 1.4, 0.52], [EDELWEISS, 1.52, 0.4], [GENTIAN, 1.4, 0.36]] as const) for (const s of both) k.deco(0.09, 0.09, 0.02, c, x, y, s * 0.205);
  k.deco(0.5, 0.3, 0.36, LARCH, 1.46, 0, 0);
  for (const x of [-1.4, -0.85, -0.3, 0.25, 0.8]) k.deco(0.05, 0.15, 0.15, DARK, x, 0.425, 0);
  k.deco(0.12, 0.08, 0.08, DARK, -1.75, 0.46, 0);
  for (const s of both) beam(k, [-1.1, 0, s * 0.28], [-1.1, 0.62, -s * 0.12], 0.05, LARCH_D);
});

/** Three painted hives on a bench under a little roof, solid to 1.3 m, with bees about the middle one. Their fronts are to the south. */
piece('Cover and props', 'ground', 'Bee house', {}, k => {
  k.off(2.8, 0.45, 0.9, WEATHERED, 0, 0, 0);
  [GENTIAN, ARNICA, SHUTTER].forEach((c, i) => {
    const x = (i - 1) * 0.9;
    k.off(0.76, 0.6, 0.7, c, x, 0.45, 0);
    k.deco(0.82, 0.06, 0.76, '#f2ead8', x, 1.05, 0);
    k.deco(0.32, 0.05, 0.03, INK, x, 0.52, 0.36);
    k.deco(0.36, 0.03, 0.14, LARCH, x, 0.48, 0.41);
  });
  for (const s of both) k.deco(0.1, 0.75, 0.1, LARCH_D, s * 1.35, 0.45, -0.4);
  k.off(3.1, 0.1, 1.2, LARCH_D, 0, 1.2, 0.05);
  k.deco(3.2, 0.06, 1.3, '#9a7a58', 0, 1.3, 0.05);
  k.moving({ kind: 'carousel', x: 0, y: 0.72, z: 0.6, yaw: 0, bob: 0.15 }, () => {
    for (const [x, y, z] of [[0.3, 0.75, 0.6], [-0.2, 0.85, 0.85], [0.05, 0.68, 0.32]]) k.deco(0.05, 0.04, 0.05, '#2a2420', x, y, z);
  });
});

/** Hay drying on a frame of poles and rails, `l` along x: solid cover 1.6 m high. */
piece('Cover and props', 'ground', 'Hay rack', { l: num(6, 3, 12) }, (k, { l }) => {
  const n = Math.max(2, Math.round(l / 2)), seg = l / n, strips = Math.max(4, Math.round(l / 0.6)), sw = l / strips;
  k.off(l, 1.6, 0.4, '#b8913a', 0, 0, 0);
  // Hay hangs over the rails in hanks of different lengths and shades, the shadowed core showing under the short ones.
  for (let i = 0; i < strips; i++) {
    const b = 0.06 + 0.34 * hash(i, 1, 71);
    k.deco(sw + 0.01, 1.58 - b, 0.56, [HAY, '#cfa94c', '#e2c56c'][Math.floor(hash(i, 2, 71) * 3)], -l / 2 + (i + 0.5) * sw, b, 0);
  }
  for (let i = 0; i <= n; i++) k.off(0.12, 1.95, 0.12, WEATHERED, -l / 2 + i * seg, 0, 0);
  k.deco(l + 0.3, 0.1, 0.1, WEATHERED, 0, 1.74, 0);
  for (let i = 0; i < n; i++) k.deco(seg - 0.2, 0.2, 0.64, '#ead07a', -l / 2 + (i + 0.5) * seg, 1.52, 0, { breeze: 0.2 });
  for (const s of both) beam(k, [s * (l / 2 + 0.6), 0, 0], [s * l / 2, 1.5, 0], 0.08, WEATHERED);
});

/** A log hollowed into a trough, water running in from its spout post at the west end. Solid and low. */
piece('Cover and props', 'ground', 'Log trough', {}, k => {
  k.off(2.6, 0.68, 0.8, WEATHERED, 0, 0, 0);
  for (const s of both) { k.deco(0.5, 0.16, 1, '#b9b4a8', s * 0.8, 0, 0); k.deco(0.04, 0.6, 0.72, LARCH_D, s * 1.3, 0.03, 0); k.deco(2.5, 0.05, 0.1, LARCH_D, 0, 0.66, s * 0.36); }
  k.deco(2.4, 0.03, 0.6, WATER, 0, 0.66, 0);
  k.off(0.26, 1.4, 0.26, LARCH_D, -1.5, 0, 0);
  k.deco(0.32, 0.08, 0.32, LARCH, -1.5, 1.4, 0);
  k.deco(0.46, 0.06, 0.06, IRON, -1.18, 1.05, 0);
  k.deco(0.06, 0.38, 0.06, ICE, -0.98, 0.7, 0, { breeze: 0.3 });
  k.deco(0.22, 0.02, 0.22, '#e8f7ff', -0.98, 0.69, 0);
  k.deco(0.05, 0.66, 0.05, ICE, 1.33, 0, 0.2, { breeze: 0.3 });
  k.deco(0.7, 0.01, 0.6, '#5f8f48', 1.4, 0, 0.3);
});

/** A big dog's trail, `l` long, heading north: dark prints that show on snow or grass. */
piece('Cover and props', 'ground', 'Paw prints', { l: num(3, 1, 8) }, (k, { l }) => {
  const n = Math.max(2, Math.round(l / 0.42)), ink = '#4b5262';
  for (let i = 0; i < n; i++) {
    const z = l / 2 - (i + 0.5) * l / n, x = (i % 2 ? 0.11 : -0.11) + 0.06 * Math.sin(i * 0.9), y = k.height(x, z) + 0.008;
    k.deco(0.12, 0.012, 0.1, ink, x, y, z);
    for (const [dx, dz] of [[-0.06, -0.08], [-0.022, -0.115], [0.022, -0.115], [0.06, -0.08]]) k.deco(0.036, 0.012, 0.04, ink, x + dx, y, z + dz);
  }
});

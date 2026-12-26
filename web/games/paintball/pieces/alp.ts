// What only Paintball's maps have, besides what engine/pieces/alp.ts has for any.
import { type Kit, hash } from '../../../engine/kit.ts';
import {
  ALPENROSE,
  ARNICA,
  BLAZE,
  COAL,
  GENTIAN,
  GERANIUM,
  GRANITE,
  HAY,
  ICE,
  LARCH,
  LARCH_D,
  SHUTTER,
  SIGN,
  SNOW,
  SNOW_S,
  WATER,
  WEATHERED,
  beam,
  blob,
  footing,
} from '../../../engine/pieces/alp.ts';
import { DARK, INK, IRON, both, letters } from '../../../engine/pieces/parts.ts';
import { choice, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/** A red and black road marker, `h` tall, solid but thin. */
function pole(k: Kit, x: number, z: number, h: number, y = 0) {
  for (let a = 0, i = 0; a < h - 0.01; a += 0.5, i++)
    k.off(0.1, Math.min(0.5, h - a), 0.1, i % 2 ? COAL : BLAZE, x, y + a, z);
}

/** Sitting up on watch, 0.5 m, whistling when anybody comes. `burrow` heaps earth beside it, round a hole. */
piece('Nature and rock', 'ground', 'Marmot', { burrow: yes(true) }, (k, { burrow }) => {
  const fur = '#9b7a52';
  const dark = '#5e4630';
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

/** A St Bernard from the hospice with a little barrel at its collar, sitting up or lying with its head on its paws. */
piece('Nature and rock', 'ground', 'Hospice dog', { pose: choice('sitting', 'sitting', 'lying') }, (k, { pose }) => {
  const white = '#f6f0e4';
  const red = '#b5602f';
  const mask = '#4a3326';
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
piece(
  'Nature and rock',
  'ground',
  'Eagle',
  { r: num(10, 4, 20) },
  (k, { r }) => {
    const gold = '#7c5230';
    const wing = '#5e3f26';
    const tips = '#33261c';
    const bank = 0.15;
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
        for (const z of [-0.18, 0, 0.18])
          k.deco(0.42, 0.04, 0.11, tips, r + s * 2.48, at(s * 2.48, 0.38), z + 0.04, { rz: s * 0.2 + bank });
      }
    });
  },
  16,
);

/**
 * A drift, stepped up from the south in half metres or less so anybody can climb it, and steeper round the other sides.
 * Its top is somewhere to stand. On a short drift it stops lower than `h`, to keep its steps a stride deep.
 */
piece(
  'Nature and rock',
  'ground',
  'Snow bank',
  { w: num(6, 2, 16), d: num(4, 2, 12), h: num(1.5, 0.5, 3, 0.5), seed: num(1, 0, 99, 1) },
  (k, { w, d, h, seed }) => {
    const r = (n: number) => hash(seed, n, 11);
    const run = 0.8;
    const n = Math.max(1, Math.min(Math.ceil(h / 0.5 - 1e-9), Math.floor((d - 0.8) / run) + 1));
    const rise = Math.min(h, n * 0.5) / n;
    // The back creeps forward too, but never past the top step's front.
    const creep = Math.max(0, d - (n - 1) * run - 1.25) / n;
    let x0 = -w / 2;
    let x1 = w / 2;
    let z0 = -d / 2;
    for (let i = 0; i < n; i++) {
      const z1 = d / 2 - i * run;
      const top = (i + 1) * rise;
      const cuts = [x0, x0 + (x1 - x0) * (0.25 + 0.15 * r(i * 9)), x0 + (x1 - x0) * (0.6 + 0.15 * r(i * 9 + 1)), x1];
      // Three lumps a step, their fronts and backs a little out of line, the lowest in shade.
      for (let j = 0; j < 3; j++) {
        const front = z1 - 0.15 * r(i * 9 + 2 + j);
        const c = !i ? SNOW_S : (i + j) % 2 ? '#eaf2f9' : SNOW;
        const back = z0 + 0.3 * r(i * 9 + 5 + j);
        k.span(cuts[j], footing(k, cuts[j], back, cuts[j + 1], front), back, cuts[j + 1], top, front, c);
        // Humps on the outer lumps, drawn only, clear of the middle where the way up runs.
        if (j !== 1 && r(i * 9 + 40 + j) < 0.7)
          k.deco(
            (cuts[j + 1] - cuts[j]) * 0.7,
            0.18,
            Math.min(0.6, front - z0 - 0.2),
            c === SNOW ? '#eaf2f9' : SNOW,
            (cuts[j] + cuts[j + 1]) / 2,
            top,
            front - 0.4,
          );
      }
      const room = Math.max(0, (x1 - x0 - 1.4) / 2);
      x0 += Math.min(0.3 + 0.5 * r(i * 9 + 8), room);
      x1 -= Math.min(0.3 + 0.5 * r(i * 9 + 3), room);
      z0 += creep * (0.5 + 0.5 * r(i * 9 + 4));
    }
    // Rounded lumps on the top and along the back, drawn only, where nobody's way up runs.
    const H = n * rise;
    k.deco(Math.max(0.6, (x1 - x0) * 0.5), 0.2, 0.7, SNOW, (x0 + x1) / 2 + (r(90) - 0.5) * 0.4, H, z0 + 0.4);
    for (const s of both) {
      const width = 0.9 + 0.6 * r(91 + s);
      const x = s * (w / 2 - 0.1);
      const z = -d / 2 + 0.3 + r(93 + s) * 0.8;
      const low = footing(k, x - width / 2, z - 0.45, x + width / 2, z + 0.45);
      k.deco(width, Math.min(0.6, H * 0.45) - low, 0.9, SNOW_S, x, low, z);
    }
  },
);

/**
 * The cut side of a road through old snow, `l` along x. Its face is to the south at z 0 and it is 1.6 m deep behind
 * that.
 * Too high to be stood on, with a snow pole at its east end.
 */
piece('Nature and rock', 'ground', 'Snow wall', { l: num(8, 2, 24), h: num(2.5, 1.5, 3.5) }, (k, { l, h }) => {
  k.off(l, h - 0.3, 1.6, SNOW, 0, 0, -0.8);
  k.off(l, 0.18, 1.48, SNOW, 0, h - 0.3, -0.86);
  k.off(l, 0.12, 1.24, SNOW, 0, h - 0.12, -0.98);
  // A winter's snowfalls show in the face as faint lines, wavering a little, and one of dust off the crag.
  const n = Math.max(1, Math.round(l / 3));
  const seg = l / n;
  [0.22, 0.42, 0.6, 0.8].forEach((f, j) => {
    for (let i = 0; i < n; i++) {
      const y = f * (h - 0.4) + 0.12 * (hash(i, j, 3) - 0.5);
      k.deco(
        seg - 0.004,
        j === 2 ? 0.05 : 0.04,
        0.03,
        j === 2 ? '#d6d0c2' : '#c2d8ee',
        -l / 2 + (i + 0.5) * seg,
        y,
        0.005,
        { rz: 0.04 * (hash(i, j, 4) - 0.5) },
      );
    }
  });
  // Grey slush along its foot, and old snow heaped unevenly along its top.
  k.deco(l, 0.3, 0.04, SNOW_S, 0, 0, 0.01);
  k.deco(l, 0.1, 0.4, '#c9d4de', 0, 0, 0.18);
  for (let i = 0; i < n; i++)
    k.deco(
      seg * (0.6 + 0.3 * hash(i, 1, 5)),
      0.12 + 0.2 * hash(i, 2, 5),
      0.8,
      i % 2 ? SNOW : '#eaf2f9',
      -l / 2 + (i + 0.3 + 0.4 * hash(i, 3, 5)) * seg,
      h,
      -0.85,
    );
  pole(k, l / 2 - 0.35, 0.02, h + 1);
});

/**
 * Old snow lying on in a hollow: the ground whitened in a ragged patch with a few low lumps on it. Nothing to stop
 * anybody.
 */
piece(
  'Nature and rock',
  'ground',
  'Snow patch',
  { w: num(8, 2, 40, 1), d: num(6, 2, 40, 1), seed: num(1, 0, 99, 1) },
  (k, { w, d, seed }) => {
    const inner: [number, number][] = [];
    blob(w, d, seed, 0.3, (x, z, q) => {
      if (q < 0.8) {
        k.tint(x, z, x + 1, z + 1, SNOW);
        if (q < 0.55) inner.push([x, z]);
      } else if (q < 1) k.tint(x, z, x + 1, z + 1, SNOW_S);
    });
    for (let i = 0; i < Math.min(6, Math.round((w * d) / 24)) && inner.length; i++) {
      const [x, z] = inner[Math.floor(hash(seed, i, 21) * inner.length)];
      const px = x + 0.5;
      const pz = z + 0.5;
      const y = k.surface(px, pz);
      if (k.height(px, pz) !== y) continue; // The gallery mouth can be open above a cut.
      // The rotated lump must fit a single metre at the lip of a drop.
      const s = footing(k, x - 1, z - 1, x + 2, z + 2) < y ? 0.5 : 0.5 + hash(seed, i, 22) * 0.8;
      k.deco(s * 1.6, 0.08 + 0.12 * hash(seed, i, 23), s, i % 3 ? SNOW : SNOW_S, px, y, pz, {
        ry: hash(seed, i, 24) * 3,
      });
    }
  },
);

/** A red and black marker for where the road runs under the snow. */
piece('Nature and rock', 'ground', 'Snow pole', {}, k => pole(k, 0, 0, 3));

/**
 * Broken rock fanned out below a crag: the ground greyed in a ragged patch, and a few loose stones to step over.
 * Nothing to stop anybody.
 */
piece(
  'Nature and rock',
  'ground',
  'Scree',
  { w: num(10, 3, 40, 1), d: num(8, 3, 40, 1), seed: num(1, 0, 99, 1) },
  (k, { w, d, seed }) => {
    const greys = ['#9a9ea6', '#a3a7b0', '#959aa3', '#aaaeb6'];
    const on: [number, number][] = [];
    blob(w, d, seed, 0.45, (x, z, q) => {
      if (q > 1) return;
      k.tint(x, z, x + 1, z + 1, greys[Math.floor(hash(x, z, seed + 40) * greys.length)]);
      if (q < 0.8) on.push([x, z]);
    });
    for (let i = 0; i < Math.min(14, Math.round((w * d) / 12)) && on.length; i++) {
      const [x, z] = on[Math.floor(hash(seed, i, 41) * on.length)];
      const px = x + 0.42 + 0.16 * hash(seed, i, 42);
      const pz = z + 0.42 + 0.16 * hash(seed, i, 43);
      const s = 0.25 + 0.4 * hash(seed, i, 44);
      const y = k.surface(px, pz);
      if (k.height(px, pz) !== y) continue;
      k.deco(s, s * (0.4 + 0.3 * hash(seed, i, 45)), s * 0.8, GRANITE[i % 3], px, y, pz, { ry: hash(seed, i, 46) * 3 });
      if (i % 3 === 0)
        k.deco(s * 0.5, s * 0.3, s * 0.5, GRANITE[(i + 2) % 3], px + 0.1, y + s * 0.4, pz, {
          ry: hash(seed, i, 47) * 3,
        });
    }
  },
);

/** Flat stones piled `h` high by walkers, one painted with the trail's red and white. */
piece('Nature and rock', 'ground', 'Cairn', { h: num(1.2, 0.8, 2) }, (k, { h }) => {
  k.off(0.62, h * 0.6, 0.62, GRANITE[1], 0, 0, 0);
  k.off(0.36, h * 0.4, 0.36, GRANITE[1], 0, h * 0.6, 0);
  const n = Math.round(h / 0.2);
  const t = h / n;
  for (let i = 0; i < n; i++) {
    const f = i / n;
    const s = (f < 0.6 ? 1.05 : 0.68) - f * 0.35 + 0.08 * hash(i, 1, 51);
    k.deco(
      s,
      t + 0.005,
      s * 0.88,
      GRANITE[(i * 2) % 3],
      0.05 * (hash(i, 2, 51) - 0.5),
      i * t,
      0.05 * (hash(i, 3, 51) - 0.5),
      { ry: (hash(i, 4, 51) - 0.5) * 0.8 },
    );
  }
  k.deco(0.3, 0.2, 0.02, '#f7f5ee', 0, t * 1.2, 0.5);
  k.deco(0.3, 0.07, 0.025, BLAZE, 0, t * 1.2 + 0.065, 0.5);
});

/** A low bush in pink flower, the size of a bush and as solid. */
piece('Nature and rock', 'ground', 'Alpenrose', { k: num(1, 0.5, 2) }, (k, { k: s }) => {
  const low = footing(k, -0.9 * s, -0.7 * s, 0.9 * s, 0.7 * s);
  k.off(1.8 * s, 1.1 * s - low, 1.4 * s, '#3d6b3e', 0, low, 0, { breeze: 0.06 });
  k.off(1.2 * s, 0.5 * s, s, '#477a45', 0, 1.1 * s, 0, { breeze: 0.24 });
  // Trusses of flowers across its crown and spilling down its sides.
  for (const [x, y, z, w, h, d, i] of [
    [-0.3, 1.6, 0.15, 0.4, 0.1, 0.36, 0],
    [0.32, 1.6, -0.2, 0.36, 0.1, 0.34, 1],
    [0.12, 1.6, 0.32, 0.3, 0.08, 0.3, 2],
    [-0.1, 1.6, -0.32, 0.3, 0.08, 0.28, 1],
    [-0.91, 0.75, -0.2, 0.06, 0.3, 0.4, 0],
    [0.91, 0.6, 0.25, 0.06, 0.34, 0.36, 2],
    [0.45, 0.7, 0.71, 0.4, 0.3, 0.06, 1],
    [-0.4, 0.45, 0.71, 0.34, 0.26, 0.06, 0],
    [0.5, 1.1, 0.4, 0.3, 0.1, 0.3, 0],
  ]) {
    k.deco(w * s, h * s, d * s, [ALPENROSE, '#f07fa0', '#c93d66'][i], x * s, y * s, z * s, { breeze: 0.3 });
  }
});

// ---- Along the trail

type Cell = [r0: number, c0: number, r1: number, c1: number];
/** Every rectangle of set cells in a grid. */
function within(on: boolean[][]): Cell[] {
  const out: Cell[] = [];
  const W = on[0].length;
  for (let r0 = 0; r0 < on.length; r0++) {
    for (let c0 = 0; c0 < W; c0++) {
      for (let c1 = c0; c1 < W && on[r0][c1]; c1++) {
        for (let r1 = r0; r1 < on.length && on[r1].slice(c0, c1 + 1).every(Boolean); r1++) out.push([r0, c0, r1, c1]);
      }
    }
  }
  return out;
}
const letterCache = new Map<string, [Cell, number][]>();
/**
 * Lettering on both faces of a board `t` thick, in `word`'s letters, centred on x, y, in as few boxes as a greedy cover
 * finds:
 * each box is a rectangle of dots on one face, or, where the words on the two faces both have dots, one box through the
 * board for both.
 * The back's word may sit a few dots off centre, wherever that lines up the most dots with the front's.
 */
function letter(k: Kit, text: string, x: number, y: number, t: number, size: number, c: string) {
  const W = text.length * 4 - 1;
  const P = 4;
  const z: [number, number][] = [
    [t / 2 - 0.005, t / 2 + 0.012],
    [-t / 2 - 0.012, -t / 2 + 0.005],
    [-t / 2 - 0.012, t / 2 + 0.012],
  ];
  let fewest = letterCache.get(text);
  if (!fewest) {
    const word = (r: number, col: number) =>
      col >= 0 && col < W && col % 4 < 3 && !!((+letters[text[col >> 2]][r] >> (2 - (col % 4))) & 1);
    const cols = W + 2 * P;
    const cover = (shift: number) => {
      const front = Array.from({ length: 5 }, (_, r) => Array.from({ length: cols }, (_, i) => word(r, i - P)));
      const back = Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: cols }, (_, i) => word(r, W - 1 - (i - P - shift))),
      );
      const l0 = new Uint8Array(5 * cols);
      const l1 = new Uint8Array(5 * cols);
      for (let r = 0; r < 5; r++) {
        for (let i = 0; i < cols; i++) {
          l0[r * cols + i] = +front[r][i];
          l1[r * cols + i] = +back[r][i];
        }
      }
      const out: [Cell, number][] = [];
      const options: [Cell, number, number][] = [
        ...within(front).map(q => [q, 0, (q[2] - q[0] + 1) * (q[3] - q[1] + 1)] as [Cell, number, number]),
        ...within(back).map(q => [q, 1, (q[2] - q[0] + 1) * (q[3] - q[1] + 1)] as [Cell, number, number]),
        ...within(front.map((row, r) => row.map((on, i) => on && back[r][i]))).map(
          q => [q, 2, 2 * (q[2] - q[0] + 1) * (q[3] - q[1] + 1)] as [Cell, number, number],
        ),
      ];
      for (;;) {
        let best = options[0];
        let most = 0;
        for (let k = 0; k < options.length; k++) {
          const o = options[k];
          if (o[2] <= most) continue;
          const [r0, c0, r1, c1] = o[0];
          const f = o[1];
          let n = 0;
          if (f === 0) {
            for (let r = r0; r <= r1; r++) {
              const row = r * cols;
              for (let i = c0; i <= c1; i++) n += l0[row + i];
            }
          } else if (f === 1) {
            for (let r = r0; r <= r1; r++) {
              const row = r * cols;
              for (let i = c0; i <= c1; i++) n += l1[row + i];
            }
          } else {
            for (let r = r0; r <= r1; r++) {
              const row = r * cols;
              for (let i = c0; i <= c1; i++) n += l0[row + i] + l1[row + i];
            }
          }
          if (n > most) {
            most = n;
            best = o;
          }
        }
        if (!most) return out;
        const [r0, c0, r1, c1] = best[0];
        const f = best[1];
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
    for (let shift = -3; shift <= 3; shift++) {
      const o = cover(shift);
      if (o.length < fewest.length) fewest = o;
    }
    letterCache.set(text, fewest);
  }
  for (const [[r0, c0, r1, c1], f] of fewest)
    k.span(
      x + (c0 - P - W / 2) * size,
      y + (1.5 - r1) * size,
      z[f][0],
      x + (c1 + 1 - P - W / 2) * size,
      y + (2.5 - r0) * size,
      z[f][1],
      c,
      { deco: true },
    );
}
const PLACES = [
  'none',
  'HOSPIZ',
  'GALERIE',
  'ALP',
  'SEILBAHN',
  'KAPELLE',
  'GIPFEL',
  'MUHLE',
  'SCHIESSPLATZ',
  'WASSERFALL',
  'DORF',
] as const;
type Place = (typeof PLACES)[number];
/**
 * A yellow fingerpost, its boards lettered both sides and pointing east, west, east from the top down. Only the post is
 * solid.
 */
piece(
  'Cover and props',
  'ground',
  'Trail sign',
  { a: choice<Place>('HOSPIZ', ...PLACES), b: choice<Place>('DORF', ...PLACES), c: choice<Place>('none', ...PLACES) },
  (k, v) => {
    // Every board is as long as the longest name needs, its letters as big as keeps it under 2.5 m.
    const boards = [v.a, v.b, v.c].filter(t => t !== 'none');
    const longest = Math.max(4, ...boards.map(t => t.length));
    const size = Math.min(0.065, 2.1 / (4 * longest - 1));
    const H = size * 5 + 0.1;
    const L = (4 * longest - 1) * size + 0.3;
    k.off(0.12, 2.8, 0.12, '#9aa0aa', 0, 0, 0);
    k.deco(0.18, 0.06, 0.18, '#6f7580', 0, 2.8, 0);
    boards.forEach((t, i) => {
      const s = i % 2 ? -1 : 1;
      const y = 2.55 - i * (H + 0.1);
      const x = s * (0.05 + L / 2);
      const q = H / Math.SQRT2;
      k.deco(L, H, 0.05, SIGN, x, y - H / 2, 0);
      k.deco(q, q, 0.05, SIGN, s * (0.05 + L), y - q / 2, 0, { rz: Math.PI / 4 });
      letter(k, t, x - s * 0.04, y, 0.05, size, '#1f1f22');
    });
  },
);

/**
 * The trail's white, red and white, painted on the face of a rock or wall to its north; `stone` brings its own boulder.
 */
piece('Building parts', 'ground', 'Trail blaze', { stone: yes(false) }, (k, { stone }) => {
  const y = stone ? 0.3 : 1.2;
  const z = stone ? 0.55 : 0.01;
  if (stone) {
    k.off(1.3, 0.85, 1.1, GRANITE[0], 0, 0, 0);
    k.deco(0.9, 0.24, 0.8, GRANITE[2], -0.1, 0.85, -0.05);
    k.deco(0.5, 0.4, 0.6, GRANITE[1], 0.75, 0, -0.1);
  }
  k.deco(0.42, 0.3, 0.02, '#f7f5ee', 0, y, z);
  k.deco(0.42, 0.1, 0.025, BLAZE, 0, y + 0.1, z + 0.002);
});

/**
 * Three painted hives on a bench under a little roof, solid to 1.3 m, with bees about the middle one. Their fronts are
 * to the south.
 */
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
    for (const [x, y, z] of [
      [0.3, 0.75, 0.6],
      [-0.2, 0.85, 0.85],
      [0.05, 0.68, 0.32],
    ])
      k.deco(0.05, 0.04, 0.05, '#2a2420', x, y, z);
  });
});

/** Hay drying on a frame of poles and rails, `l` along x: solid cover 1.6 m high. */
piece('Cover and props', 'ground', 'Hay rack', { l: num(6, 3, 12) }, (k, { l }) => {
  const n = Math.max(2, Math.round(l / 2));
  const seg = l / n;
  const strips = Math.max(4, Math.round(l / 0.6));
  const sw = l / strips;
  k.off(l, 1.6, 0.4, '#b8913a', 0, 0, 0);
  // Hay hangs over the rails in hanks of different lengths and shades, the shadowed core showing under the short ones.
  for (let i = 0; i < strips; i++) {
    const b = 0.06 + 0.34 * hash(i, 1, 71);
    k.deco(
      sw + 0.01,
      1.58 - b,
      0.56,
      [HAY, '#cfa94c', '#e2c56c'][Math.floor(hash(i, 2, 71) * 3)],
      -l / 2 + (i + 0.5) * sw,
      b,
      0,
    );
  }
  for (let i = 0; i <= n; i++) k.off(0.12, 1.95, 0.12, WEATHERED, -l / 2 + i * seg, 0, 0);
  k.deco(l + 0.3, 0.1, 0.1, WEATHERED, 0, 1.74, 0);
  for (let i = 0; i < n; i++)
    k.deco(seg - 0.2, 0.2, 0.64, '#ead07a', -l / 2 + (i + 0.5) * seg, 1.52, 0, { breeze: 0.2 });
  for (const s of both) beam(k, [s * (l / 2 + 0.6), 0, 0], [(s * l) / 2, 1.5, 0], 0.08, WEATHERED);
});

/** A log hollowed into a trough, water running in from its spout post at the west end. Solid and low. */
piece('Cover and props', 'ground', 'Log trough', {}, k => {
  k.off(2.6, 0.68, 0.8, WEATHERED, 0, 0, 0);
  for (const s of both) {
    k.deco(0.5, 0.16, 1, '#b9b4a8', s * 0.8, 0, 0);
    k.deco(0.04, 0.6, 0.72, LARCH_D, s * 1.3, 0.03, 0);
    k.deco(2.5, 0.05, 0.1, LARCH_D, 0, 0.66, s * 0.36);
  }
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
  const n = Math.max(2, Math.round(l / 0.42));
  const ink = '#4b5262';
  for (let i = 0; i < n; i++) {
    const z = l / 2 - ((i + 0.5) * l) / n;
    const x = (i % 2 ? 0.11 : -0.11) + 0.06 * Math.sin(i * 0.9);
    const y = k.height(x, z) + 0.008;
    k.deco(0.12, 0.012, 0.1, ink, x, y, z);
    for (const [dx, dz] of [
      [-0.06, -0.08],
      [-0.022, -0.115],
      [0.022, -0.115],
      [0.06, -0.08],
    ])
      k.deco(0.036, 0.012, 0.04, ink, x + dx, y, z + dz);
  }
});

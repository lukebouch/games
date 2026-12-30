// What grows on Parrot Keys, and where people come in to a free-for-all.
import { fbm, hash } from '../sums.mjs';
import { D, STAR, W } from './plan.mjs';
import { ID } from './cover.mjs';
import { cellOf } from './grid.mjs';

const NAME = Object.fromEntries(Object.entries(ID).map(([n, i]) => [i, n]));
const FLOWERS = ['red', 'pink', 'gold', 'white'];
const r1 = n => Math.round(n * 10) / 10;
/** What each kind needs clear round it, and how it is put down. */
const KINDS = {
  palm: { by: 1.6, of: h => ['coconut-palm', { h: r1(5 + 4 * h) }] },
  kapok: { by: 3, of: h => ['kapok', { h: 14 + Math.round(8 * h), seed: Math.floor(h * 97) }] },
  banana: { by: 1.5, of: h => ['banana-clump', { k: r1(0.9 + 0.5 * h), seed: Math.floor(h * 97) }] },
  hibiscus: {
    by: 1.4,
    of: h => ['hibiscus', { k: r1(0.9 + 0.7 * h), look: FLOWERS[Math.floor(h * 4)], seed: Math.floor(h * 89) }],
  },
  laurel: { by: 1.8, of: h => ['thicket', { look: 'laurel', w: r1(2.4 + 2 * h), seed: Math.floor(h * 89) }] },
  sea: { by: 1.5, of: h => ['thicket', { look: 'sea', w: r1(2 + 1.6 * h), seed: Math.floor(h * 89) }] },
  sage: { by: 1.4, of: h => ['thicket', { look: 'sage', w: r1(2 + 1.4 * h), seed: Math.floor(h * 89) }] },
  bracken: { by: 1.2, of: h => ['bracken', { k: r1(0.9 + 0.6 * h), seed: Math.floor(h * 89) }] },
  bamboo: { by: 2.6, of: h => ['tall-stalks', { look: 'bamboo', w: 5, d: 4, seed: Math.floor(h * 89) }] },
  mangrove: { by: 1.4, of: h => ['mangrove', { k: r1(0.9 + 0.6 * h), seed: Math.floor(h * 97) }] },
  stone: { by: 1.8, of: h => ['boulder', { n: r1(0.7 + 0.6 * h), look: 'granite' }] },
  red: { by: 1.8, of: h => ['boulder', { n: r1(0.7 + 0.6 * h), look: 'sandstone' }] },
  mossy: { by: 1.8, of: h => ['boulder', { n: r1(0.7 + 0.6 * h), look: 'mossy' }] },
  crags: { by: 4.5, of: h => ['boulder-pile', { look: 'granite', seed: Math.floor(h * 89) }] },
  redcrags: { by: 4.5, of: h => ['boulder-pile', { look: 'red', seed: Math.floor(h * 89) }] },
};
/** How likely each is to be on each square, by what the ground is and whose island it is. */
const GREEN = [
  ['palm', 0.08],
  ['banana', 0.13],
  ['hibiscus', 0.12],
  ['laurel', 0.1],
  ['kapok', 0.05],
  ['stone', 0.03],
];
const WOODS = [
  ['kapok', 0.13],
  ['banana', 0.13],
  ['bracken', 0.16],
  ['laurel', 0.12],
  ['mossy', 0.06],
  ['bamboo', 0.02],
];
const RED = [
  ['redcrags', 0.03],
  ['red', 0.1],
  ['sage', 0.12],
  ['palm', 0.05],
  ['hibiscus', 0.05],
];
const BEACH = [
  ['palm', 0.075],
  ['sea', 0.03],
  ['stone', 0.015],
];
const DUNE = [
  ['palm', 0.22],
  ['sea', 0.14],
  ['hibiscus', 0.1],
  ['banana', 0.05],
];
const SHELL = [
  ['laurel', 0.2],
  ['hibiscus', 0.12],
  ['bracken', 0.12],
  ['mossy', 0.05],
  ['banana', 0.08],
];
const BY = {
  sand: BEACH,
  sand2: BEACH,
  dune: DUNE,
  meadow: GREEN,
  lush: GREEN,
  skin: [
    ['palm', 0.12],
    ['hibiscus', 0.12],
    ['laurel', 0.08],
    ['banana', 0.08],
  ],
  wood: WOODS,
  wood2: WOODS,
  moss: WOODS,
  gold: RED,
  clay: RED,
  clay2: RED,
  seam: SHELL,
  scute: [
    ['hibiscus', 0.03],
    ['palm', 0.03],
    ['mossy', 0.02],
  ],
  scute2: [
    ['banana', 0.05],
    ['palm', 0.02],
  ],
  scute3: [
    ['hibiscus', 0.04],
    ['laurel', 0.03],
  ],
  lime: [
    ['crags', 0.02],
    ['stone', 0.05],
  ],
  lime2: [['stone', 0.05]],
};

const pick = (list, h) => {
  for (const [kind, p] of list) {
    if (h < p) return kind;
    h -= p;
  }
  return '';
};

export function grow({ Y, inland, which, islandOf, trail, wet, cover, crag, busy, P, floorAt }) {
  const tangle = islandOf('tangle');
  const counts = {};
  const taken = [];
  const free = (x, z, by) => {
    const y = Y[cellOf(x, z)];
    for (let a = -Math.ceil(by); a <= by; a++) {
      for (let b = -Math.ceil(by); b <= by; b++) {
        const c = cellOf(x + a, z + b);
        if (busy[c] || trail[c] || Math.abs(Y[c] - y) > 2 || (!Number.isNaN(wet[c]) && which[c] !== tangle))
          return false;
      }
    }
    return !taken.some(t => Math.hypot(t.x - x, t.z - z) < (t.by + by) * 0.75);
  };
  const put = (kind, x, z, h) => {
    const { by, of } = KINDS[kind];
    if (!free(x, z, Math.min(2.5, by)) || Math.hypot(x - STAR.x, z - STAR.z) < 7) return;
    const [piece, set] = of(h);
    taken.push({ x, z, by });
    counts[piece] = (counts[piece] ?? 0) + 1;
    P(piece, x, z, { set, turn: Math.floor(h * 1000) % 4 });
  };
  const STEP = 4;
  for (let k = 0; k < D / STEP; k++) {
    for (let i = 0; i < W / STEP; i++) {
      const x = Math.floor((i + 0.15 + 0.7 * hash(i, k, 401)) * STEP - W / 2) + 0.5;
      const z = Math.floor((k + 0.15 + 0.7 * hash(i, k, 403)) * STEP - D / 2) + 0.5;
      const c = cellOf(x, z);
      if (inland[c] < 1.5 || crag[c]) continue;
      const h = hash(i, k, 405);
      if (which[c] === tangle) {
        if (h < 0.6) put(h < 0.5 ? 'mangrove' : 'bracken', x, z, hash(i, k, 407));
        continue;
      }
      const list = BY[NAME[cover[c]]];
      if (!list || !Number.isNaN(wet[c])) continue;
      // In groves, with glades between them.
      const thick = 0.55 + 1.1 * Math.max(0, 0.5 + fbm(x, z, 26, 409));
      const kind = pick(list, h / thick);
      if (kind) put(kind, x, z, hash(i, k, 407));
    }
  }
  return { ...counts, spawns: enter({ Y, inland, which, islandOf, wet, crag, busy, trail, taken, P, floorAt }) };
}

/** Where people come in, as far from one another as they can be: on open, level ground and clear of the hill. */
function enter({ Y, inland, which, islandOf, wet, crag, busy, taken, P }) {
  const spots = [];
  for (let x = -W / 2 + 6.5; x < W / 2 - 6; x += 3) {
    for (let z = -D / 2 + 6.5; z < D / 2 - 6; z += 3) {
      const c = cellOf(x, z);
      if (inland[c] < 4 || which[c] === islandOf('rock') || Math.hypot(x - STAR.x, z - STAR.z) < 22) continue;
      let flat = true;
      for (let a = -2; a <= 2 && flat; a++) {
        for (let b = -2; b <= 2; b++) {
          const n = cellOf(x + a, z + b);
          if (
            Math.abs(Y[n] - Y[c]) > (Math.max(Math.abs(a), Math.abs(b)) > 1 ? 1 : 0) ||
            busy[n] ||
            crag[n] ||
            !Number.isNaN(wet[n])
          )
            flat = false;
        }
      }
      if (flat && !taken.some(t => Math.hypot(t.x - x, t.z - z) < t.by + 1.2)) spots.push({ x, z, off: Infinity });
    }
  }
  let at = spots[0];
  let n = 0;
  while (at && n < 72 && at.off > 10) {
    P('free-for-all-spawn', at.x, at.z);
    n++;
    for (const s of spots) s.off = Math.min(s.off, Math.hypot(s.x - at.x, s.z - at.z));
    at = spots.reduce((a, b) => (b.off > a.off ? b : a));
  }
  return n;
}

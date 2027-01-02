// node scripts/splashdown-island/land.mjs
// Draws Splashdown's island: coast, mountain, lake, river, roads, ground cover and trees, and puts down what sites.mjs
// says stands on it.
// National parks round one island, for one reason: storms come in from the northwest and drop their snow and rain on
// the range, so it is wet
// down to the lake and dry behind it, where the runoff of the hot springs has cut a red canyon to the sea.
// Writes a draft, island.json and places.json, to node_modules/.cache/splashdown/draft/. x runs east and z south, in
// metres from the middle.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildLevel } from '../../games/splashdown/level.ts';
import { Kit, spin } from '../../engine/kit.ts';
import { pieceOf } from '../../games/splashdown/pieces/index.ts';
import { pack } from '../../games/splashdown/pieces/country.ts';
import { baseOf, bedIn, bridgeBanks, decks } from './props.mjs';
import { horizon } from './horizon.mjs';
import { ISLETS, bedCover, seaBed } from './sea.mjs';
import { winterLine } from '../../games/splashdown/dress/states/castle.ts';
import { LOOSE as LIGHT } from '../../games/splashdown/visitors/grounds.ts';
import { GREENS, onGreen } from './greens.ts';
import { inLane } from './lanes.ts';
import { hanging } from './reach.ts';
import { BED, BORE, DITCH, HEADROOM, MOVED, OVER, TRACKS, WORKINGS, railway } from './railway.mjs';
import { LEFT_OUT, LOOSE, SITES } from './sites.mjs';
import { clamp, curve, fbm, hash, lerp, near, noise, smooth } from './sums.mjs';

const W = 640;
const D = 560;
const HW = W / 2;
const HD = D / 2;
const N = W * D;
const SEA = -0.6;
const out = new URL('../../node_modules/.cache/splashdown/draft/', import.meta.url);

const boxOf = (line, pad) => [
  Math.min(...line.map(p => p[0])) - pad,
  Math.min(...line.map(p => p[1])) - pad,
  Math.max(...line.map(p => p[0])) + pad,
  Math.max(...line.map(p => p[1])) + pad,
];
function* cells([x0, z0, x1, z1] = [-HW, -HD, HW, HD]) {
  for (let k = Math.max(0, Math.floor(z0 + HD)); k < Math.min(D, z1 + HD); k++) {
    for (let i = Math.max(0, Math.floor(x0 + HW)); i < Math.min(W, x1 + HW); i++)
      yield [k * W + i, i + 0.5 - HW, k + 0.5 - HD];
  }
}
const cellOf = (x, z) => clamp(Math.floor(z + HD), 0, D - 1) * W + clamp(Math.floor(x + HW), 0, W - 1);

// ---- The coast, clockwise from the west point. The third number is how rocky it is: 0 is a wide beach and 1 is
// cliffs.
const COAST = [
  [-298, -138, 1],
  [-284, -192, 1],
  [-246, -226, 1],
  [-204, -258, 1],
  [-172, -240, 0.7],
  [-152, -222, 0.1],
  [-128, -240, 0.7],
  [-92, -264, 1],
  [-44, -250, 1],
  [-16, -218, 0.6],
  [22, -230, 1],
  [66, -214, 1],
  [100, -184, 0.5],
  [140, -194, 1],
  [186, -172, 1],
  [222, -176, 1],
  [252, -142, 1],
  [250, -104, 0.7],
  [276, -74, 1],
  [298, -28, 1],
  [306, 18, 1],
  [284, 46, 1],
  [262, 28, 0.8],
  [252, -8, 0.5],
  [226, -36, 0.7],
  [208, -76, 0.6],
  [176, -92, 0.2],
  [142, -84, 0.1],
  [116, -50, 0],
  [102, -14, 0],
  [98, 22, 0],
  [98, 58, 0],
  [112, 92, 0],
  [142, 116, 0],
  [180, 126, 0],
  [212, 118, 0],
  [234, 96, 0],
  [254, 84, 0],
  [270, 102, 0],
  [268, 146, 0],
  [246, 190, 0],
  [210, 226, 0],
  [160, 246, 0],
  [106, 236, 0.2],
  [62, 250, 0.9],
  [14, 258, 1],
  [-32, 236, 0.9],
  [-70, 208, 0.1],
  [-112, 214, 0.1],
  [-142, 246, 0.6],
  [-186, 262, 0.8],
  [-226, 240, 0.4],
  [-238, 202, 0],
  [-208, 168, 0.1],
  [-168, 156, 0.8],
  [-146, 128, 0.35],
  [-160, 98, 0.9],
  [-200, 84, 0.9],
  [-248, 76, 1],
  [-280, 40, 1],
  [-270, -8, 1],
  [-296, -48, 1],
  [-284, -94, 0.8],
];
const coast = curve(COAST, true);
coast.push(coast[0]);
/** Metres inland, below 0 at sea, and how rocky the coast nearest is. */
const inland = new Float32Array(N);
const rocky = new Float32Array(N);
{
  const segs = Float64Array.from(coast.slice(1).flatMap((q, i) => [...coast[i], ...q]));
  // A function of its own, which runs forty times as fast as the same lines out here.
  const measure = (c, X, Z) => {
    // Nothing that size is drawn with a ruler.
    const x = X + 7 * fbm(X, Z, 46, 3) + 2.5 * fbm(X, Z, 13, 7);
    const z = Z + 7 * fbm(X, Z, 46, 13) + 2.5 * fbm(X, Z, 13, 17);
    let best = Infinity;
    let r = 0;
    let inside = false;
    for (let i = 0; i < segs.length; i += 6) {
      const px = segs[i];
      const pz = segs[i + 1];
      const dx = segs[i + 3] - px;
      const dz = segs[i + 4] - pz;
      const ex = x - px;
      const ez = z - pz;
      if (pz > z !== segs[i + 4] > z && x < px + (dx * ez) / dz) inside = !inside;
      const l = dx * dx + dz * dz;
      const t = l ? clamp((ex * dx + ez * dz) / l, 0, 1) : 0;
      const e = (ex - dx * t) ** 2 + (ez - dz * t) ** 2;
      if (e < best) {
        best = e;
        r = lerp(segs[i + 2], segs[i + 5], t);
      }
    }
    inland[c] = Math.sqrt(best) * (inside ? 1 : -1);
    rocky[c] = r;
  };
  for (const [c, X, Z] of cells()) measure(c, X, Z);
  // The wreck's islet, joined on by a bar of sand, stacks off the cliffs and a skerry in the mouth of the bay.
  const add = (x, z, a, b, r) => {
    for (const [c, X, Z] of cells([x - a - 40, z - b - 40, x + a + 40, z + b + 40])) {
      const q = (1 - Math.hypot((X - x) / a, (Z - z) / b)) * Math.min(a, b) + 3 * fbm(X, Z, 14, 23);
      if (q > inland[c]) {
        inland[c] = q;
        rocky[c] = r;
      }
    }
  };
  add(-284, 166, 24, 19, 0.25);
  add(-296, 158, 10, 9, 1);
  const bar = curve([
    [-236, 196],
    [-252, 190],
    [-266, 176],
  ]);
  for (const [c, x, z] of cells(boxOf(bar, 20))) {
    const q = 5.5 - near(bar, x, z).off + 1.5 * fbm(x, z, 9, 29);
    if (q > inland[c]) {
      inland[c] = q;
      rocky[c] = 0;
    }
  }
  for (const [x, z, a, b] of [
    [-272, -238, 9, 6],
    [-262, -250, 5, 5],
    [70, -246, 8, 6],
    [82, -252, 5, 4],
    [286, -110, 6, 9],
    [293, -94, 5, 4],
    [303, 62, 7, 5],
    [-308, 6, 5, 8],
    [-22, 262, 8, 5],
    [238, 56, 7, 5],
  ])
    add(x, z, a, b, 1);
  for (const i of ISLETS) add(i.x, i.z, i.a, i.b, i.r);
}
/** On one of the islets, by its place in ISLETS and 1. */
const isle = new Uint8Array(N);
for (const [n, i] of ISLETS.entries()) {
  for (const [c, x, z] of cells([i.x - i.a - 3, i.z - i.b - 3, i.x + i.a + 3, i.z + i.b + 3])) {
    if (inland[c] > 0 && Math.hypot((x - i.x) / i.a, (z - i.z) / i.b) < 1.35) isle[c] = n + 1;
  }
}

// ---- The high ground: ridges, each point with its height and how far out it comes down.
const RIDGES = [
  // The west massif, and its arm down the west coast.
  [
    [-222, -214, 15, 56],
    [-218, -150, 29, 96],
    [-230, -78, 23, 76],
    [-254, -20, 15, 54],
    [-252, 36, 9, 44],
  ],
  // The east massif, running out along the north coast to the headland.
  [
    [-128, -212, 16, 52],
    [-98, -172, 27, 88],
    [-46, -178, 18, 72],
    [12, -190, 14, 60],
    [76, -170, 12, 58],
    [140, -154, 12, 50],
    [204, -138, 11, 44],
    [250, -84, 10, 38],
    [274, -24, 10, 34],
    [284, 20, 9, 30],
  ],
  // The pass between them.
  [
    [-214, -156, 22, 60],
    [-158, -160, 28, 66],
    [-104, -164, 23, 60],
  ],
  // The walls of the granite valley under it.
  [
    [-190, -140, 33, 62],
    [-184, -106, 36, 66],
    [-183, -80, 32, 58],
    [-188, -52, 15, 40],
  ],
  [
    [-116, -142, 25, 46],
    [-110, -108, 25, 46],
    [-106, -80, 17, 40],
    [-92, -62, 12, 34],
  ],
  // What holds the lake in.
  [
    [-206, -20, 13, 60],
    [-172, 44, 12, 54],
    [-118, 70, 11, 50],
    [-66, 60, 11, 46],
    [-26, 66, 6, 40],
  ],
  [
    [-46, -120, 13, 60],
    [-20, -76, 12, 52],
    [18, -66, 8, 48],
  ],
  // The downs along the south shore, and a knoll in the southwest.
  [
    [-78, 150, 7, 54],
    [-22, 184, 12, 60],
    [34, 204, 12, 52],
    [84, 196, 6, 40],
  ],
  [
    [-204, 222, 8, 44],
    [-160, 214, 9, 46],
  ],
  // A spur above the head of the bay.
  [
    [18, -110, 9, 50],
    [64, -98, 8, 44],
  ],
].map(r => {
  const line = curve(r);
  return { line, box: boxOf(line, Math.max(...r.map(p => p[3]))) };
});
const H = new Float32Array(N);
const dry = new Float32Array(N);
{
  const sum = new Float32Array(N);
  for (const { line, box } of RIDGES) {
    const thin = line.filter((_, i) => i % 4 === 0 || i === line.length - 1);
    for (const [c, x, z] of cells(box)) {
      const n = near(thin, x + 9 * fbm(x, z, 40, 31), z + 9 * fbm(x, z, 40, 37));
      const h = lerp(n.p[2], n.q[2], n.u);
      const q = n.off / lerp(n.p[3], n.q[3], n.u);
      if (q < 1) sum[c] += (h * (1 - smooth(0, 1, q))) ** 3;
    }
  }
  for (const [c, x, z] of cells()) {
    const d = inland[c];
    const up = Math.cbrt(sum[c]);
    const r = smooth(0.35, 0.65, rocky[c] + 0.18 * fbm(x, z, 20, 41));
    let h = 2.6 + up + (1.1 + up * 0.11) * fbm(x, z, 34, 43) + 1.6 * fbm(x, z, 90, 47);
    // Knolls and dells all over the open country, so that nobody sees far across it: what is over the next rise has to
    // be gone and looked at.
    h += 3.4 * smooth(0.12, 0.62, fbm(x, z, 27, 49, 2)) - 1.8 * smooth(0.2, 0.7, fbm(x + 70, z, 25, 50, 2));
    // How far into the rain shadow, where a red plateau stands.
    const e = Math.hypot((x + 36) / 116, (z - 156) / 92) + 0.15 * fbm(x, z, 60, 45) + 0.08 * fbm(x, z, 17, 46);
    dry[c] = clamp((1.1 - e) / 0.46, 0, 1);
    if (d <= 0) {
      H[c] = -9;
      continue;
    }
    h = lerp(h, Math.max(h, 18 + 1.4 * fbm(x, z, 40, 48)), smooth(0.02, 0.7, dry[c]));
    // A beach shelves up over twenty metres or so. A cliff goes up at once.
    const beach = d < 20 ? 0.1 + d * 0.065 : 1.4 + (d - 20) * 0.3;
    const cliff =
      d < 1.6 + 2.2 * noise(x / 6, z / 6, 51)
        ? 0.6
        : 3.6 + 3.4 * noise(x / 26, z / 26, 53) + 5.5 * dry[c] + (d - 2) * 0.44;
    h = Math.min(Math.max(h, 0.8), lerp(beach, cliff, r));
    H[c] = h + (isle[c] ? ISLETS[isle[c] - 1].up * smooth(3, 9, d) : 0);
  }
}

// ---- The lake, and the water that runs into it and out
const LAKE = 9.4;
const LAKE_BLOBS = [
  [-98, -20, 50, 33],
  [-134, 0, 30, 25],
  [-64, -4, 28, 21],
  [-118, -38, 26, 20],
];
const ISLET = [-104, -10, 15, 11];
const lakeOff = new Float32Array(N).fill(99);
for (const [c, x, z] of cells([-210, -110, 10, 90])) {
  let m = Infinity;
  for (const [a, b, p, q] of LAKE_BLOBS) m = Math.min(m, (Math.hypot((x - a) / p, (z - b) / q) - 1) * Math.min(p, q));
  lakeOff[c] = m + 4 * fbm(x, z, 24, 61);
}
const isletIn = (x, z) =>
  (1 - Math.hypot((x - ISLET[0]) / ISLET[2], (z - ISLET[1]) / ISLET[3])) * ISLET[3] + 2 * fbm(x, z, 11, 67);
for (const [c] of cells([-210, -110, 10, 90])) {
  const q = lakeOff[c];
  if (q < 38) H[c] = lerp(LAKE + 0.7 + Math.max(0, q) * 0.07, H[c], smooth(7, 38, q));
}
/**
 * A river: its line, how wide each point is, and how high its water is each metre along. Levels are half metres apart
 * from the sea's.
 */
const river = (pts, drop) => {
  const line = curve(pts);
  const run = [0];
  for (let i = 1; i < line.length; i++)
    run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return {
    line,
    run,
    box: boxOf(line, 46),
    level: s => {
      let y = drop[0][1];
      for (const [at, to] of drop) {
        if (s >= at) y = to;
      }
      return y;
    },
  };
};
const step = n => Math.round((SEA + n * 0.5) * 10) / 10;
// Snowmelt from the pass, over the tall fall and through the granite valley into the lake.
const BECK = river(
  [
    [-138, -182, 3],
    [-146, -166, 3],
    [-152, -152, 4],
    [-152, -124, 5],
    [-158, -106, 6],
    [-147, -90, 7],
    [-151, -74, 7],
    [-138, -58, 7],
    [-128, -44, 8],
  ],
  [[0, step(60)]],
);
// What runs off the hot springs, over the canyon's rim and down it to the cove. It is dry farther up.
const WASH = river(
  [
    [-94, 72, 4],
    [-92, 84, 4],
    [-85, 94, 4],
    [-85, 112, 5],
    [-98, 127, 6],
    [-118, 128, 6],
    [-134, 124, 8],
    [-150, 134, 14],
    [-164, 140, 18],
  ],
  [[0, step(21)]],
);
// The canyon's own creek, from a spring at its head.
const RIO = river(
  [
    [50, 147, 5],
    [26, 134, 4],
    [-4, 144, 4],
    [-28, 128, 5],
    [-56, 138, 5],
    [-76, 124, 5],
    [-85, 114, 5],
  ],
  [
    [0, step(13)],
    [22, step(12)],
    [45, step(11)],
    [68, step(10)],
    [90, step(9)],
    [112, step(8)],
    [132, step(7)],
    [148, step(6)],
  ],
);
// Out of the lake by the mill, over its fall, and down the valley to the bay.
const RIVER = river(
  [
    [-62, 4, 11],
    [-46, 9, 10],
    [-34, 9, 8],
    [-20, 9, 9],
    [-8, 20, 9],
    [-6, 38, 9],
    [8, 50, 9],
    [26, 44, 9],
    [36, 28, 10],
    [52, 18, 10],
    [72, 24, 11],
    [90, 22, 15],
    [112, 24, 24],
  ],
  [
    [0, step(20)],
    [31.5, step(9)],
    [46, step(8)],
    [60, step(7)],
    [74, step(6)],
    [88, step(5)],
    [102, step(4)],
    [116, step(3)],
    [130, step(2)],
    [146, step(1)],
    [162, SEA],
  ],
);
// A brook in a slot of its own through the north ridge, down to a cove no road goes to.
const BROOK = river(
  [
    [80, -133, 2],
    [81, -144, 2],
    [72, -156, 2],
    [80, -168, 3],
    [91, -178, 3],
    [99, -188, 5],
    [104, -198, 8],
  ],
  [
    [0, step(10)],
    [14, step(9)],
    [26, step(7)],
    [38, step(5)],
    [50, step(3)],
    [60, step(1)],
    [68, SEA],
  ],
);
/** Falls: where the water goes over, which way it looks, and the levels above and below. */
const FALLS = [
  { x: -152, z: -136, dir: 's', hi: step(58), lo: step(23), w: 6, b: BECK },
  { x: -31, z: 9, dir: 'e', hi: step(20), lo: step(9), w: 7, b: RIVER },
  { x: -85, z: 102, dir: 's', hi: step(21), lo: step(6), w: 4, b: WASH },
];
for (const f of FALLS) {
  let i = 0;
  const l = f.b.line;
  while (i < l.length - 1 && (f.dir === 's' ? l[i][1] < f.z : l[i][0] < f.x)) i++;
  f.s = f.b.run[i];
}
BECK.level = s => step(s < FALLS[0].s ? 58 : Math.max(20, 23 - Math.floor(Math.max(0, s - FALLS[0].s - 10) / 22)));
WASH.level = s => step(s < FALLS[2].s ? 21 : Math.max(0, 6 - Math.floor(Math.max(0, s - FALLS[2].s - 6) / 9)));
RIVER.level = (
  g => s =>
    s < FALLS[1].s ? step(20) : Math.min(step(9), g(s))
)(RIVER.level);
const steep = new Uint8Array(N);
const along = (b, x, z) => {
  const n = near(b.line, x, z);
  const i = Math.floor(n.i);
  const s = lerp(b.run[i], b.run[i + 1] ?? b.run[i], n.i - i);
  return {
    off: n.off,
    s,
    w: lerp(n.p[2], n.q[2], n.u) / 2,
    px: lerp(n.p[0], n.q[0], n.u),
    pz: lerp(n.p[1], n.q[1], n.u),
  };
};
const walls = new Uint8Array(N);
const red = new Uint8Array(N);
const blocks = function* ([x0, z0, x1, z1]) {
  for (let z = Math.floor(z0 / 2) * 2; z < z1; z += 2) {
    for (let x = Math.floor(x0 / 2) * 2; x < x1; x += 2) yield [x, z];
  }
};
// The bowl of the hoodoos in the canyon's rim.
const AMPHI = [30, 104, 25];
for (const [c, x, z] of cells([0, 74, 60, 134])) {
  const q = Math.hypot(x - AMPHI[0], (z - AMPHI[1]) * 1.15) / AMPHI[2] + 0.12 * fbm(x, z, 9, 147);
  if (q < 1) H[c] -= Math.min(5.5, Math.max(0, H[c] - 6)) * (1 - smooth(0.45, 1, q));
}
// The canyon: benches of red rock down to a flat floor, two metres square at a time so that its cliffs are clean. Its
// third number is how high the floor is.
const CANYON = curve([
  [80, 152, 8],
  [56, 148, 6.7],
  [26, 134, 5.8],
  [-4, 144, 5.2],
  [-28, 128, 4.4],
  [-56, 138, 3.8],
  [-84, 120, 3.2],
  [-100, 128, 2.6],
  [-118, 128, 1.8],
  [-136, 125, 1],
  [-152, 134, 0.6],
]);
for (const [bx, bz] of blocks(boxOf(CANYON, 50))) {
  const x = bx + 1;
  const z = bz + 1;
  const n = near(CANYON, x, z);
  if (inland[cellOf(x, z)] < 1) continue;
  const floor = lerp(n.p[2], n.q[2], n.u);
  const k = 1.12 + 0.42 * fbm(x, z, 40, 149);
  const q = (n.off + 3 * fbm(x, z, 15, 151) + 0.8 * hash(bx, bz, 153)) / k;
  if (q > 29) continue;
  for (const [c] of cells([bx, bz, bx + 2, bz + 2])) {
    const deep = H[c] - floor;
    if (deep < 2.5) {
      H[c] = Math.min(H[c], floor + Math.max(0, q - 9) * 0.3);
      if (q < 9) H[c] = floor;
      continue;
    }
    H[c] = floor + deep * (q < 10 ? 0 : q < 17 ? 0.34 : q < 24 ? 0.68 : 1);
    red[c] = q < 10 ? 2 : 1;
  }
}
// The bed each stream has cut.
for (const [b, flat, side] of [
  [RIVER, 20, 0.3],
  [BECK, 3, 0.45],
  [WASH, 2, 0.5],
]) {
  for (const [c, x, z] of cells(b.box)) {
    if (inland[c] <= 0 || lakeOff[c] < 3 || red[c]) continue;
    const n = along(b, x, z);
    const y = b.level(n.s) + 0.7;
    const q = n.off - n.w;
    if (b === WASH && n.s > FALLS[2].s) continue;
    H[c] = Math.min(H[c], y + clamp(q, 0, flat) * 0.05 + Math.max(0, q - flat) * side);
    if (q < 12) H[c] = lerp(y + Math.max(0, q) * 0.05, H[c], smooth(1, 12, q));
  }
}
// The granite valley: a flat floor between sheer walls, as ice leaves it, open to the lake at its foot.
const VALE = curve([
  [-153, -119, 16],
  [-154, -104, 20],
  [-153, -86, 22],
  [-150, -66, 25],
  [-146, -54, 30],
]);
for (const [bx, bz] of blocks(boxOf(VALE, 40))) {
  const n = near(VALE, bx + 1, bz + 1);
  const q = n.off - lerp(n.p[2], n.q[2], n.u) - 3 * fbm(bx, bz, 19, 141) - 1.4 * hash(bx, bz, 143);
  if (q > 4 || bz > -52) continue;
  for (const [c, x, z] of cells([bx, bz, bx + 2, bz + 2])) {
    if (lakeOff[c] < 6) continue;
    const y = BECK.level(along(BECK, x, z).s) + 0.7;
    if (q < 0) H[c] = Math.min(H[c], y + 0.5 * Math.max(0, q + 5));
    if (q > -1) steep[c] = 1;
    walls[c] = 1;
  }
}
// The half dome over it: round behind, and cut clean away in front.
const DOME = [-115, -96, 26, 24, 19];
for (const [c, x, z] of cells([-145, -126, -86, -66])) {
  const q = Math.hypot(x - DOME[0], z - DOME[1]) / DOME[2];
  if (q >= 1 || x < -131 + 1.2 * fbm(3, z, 9, 145)) continue;
  H[c] = Math.max(H[c], DOME[3] + DOME[4] * Math.sqrt(1 - q * q));
  steep[c] = 1;
  walls[c] = 2;
}
// The gorge the brook has cut, a few strides across between walls hung with ferns. It bends, so that there is never
// more than a bend of it to see.
const GORGE = curve([
  [80, -130, 4],
  [81, -144, 3.4],
  [72, -156, 5],
  [80, -168, 3.4],
  [91, -178, 4.4],
  [99, -188, 7],
]);
for (const [bx, bz] of blocks(boxOf(GORGE, 10))) {
  const n = near(GORGE, bx + 1, bz + 1);
  const q = n.off - lerp(n.p[2], n.q[2], n.u) - 1.6 * hash(bx, bz, 171) + 0.6;
  if (q > 3 || bz > -130) continue;
  for (const [c, x, z] of cells([bx, bz, bx + 2, bz + 2])) {
    if (inland[c] < 1) continue;
    const y = BROOK.level(along(BROOK, x, z).s) + 0.7;
    if (q < 0 && H[c] > y) H[c] = y;
    else if (q >= 0) H[c] = Math.max(H[c], y);
    if (H[c] > y + 1.5 || q < 0) {
      steep[c] = 1;
      walls[c] = 3;
    }
  }
}
// A crack in the red plateau, wide enough for two, and the pool it opens on.
const SLOT = curve([
  [47, 157, 2.6, 10],
  [41, 164, 1.8, 10],
  [44, 170, 1.7, 9.5],
  [36, 174, 1.6, 9.5],
  [36, 184, 7.4, 9],
]);
const OASIS = [36, 185, 3.6];
for (const [c, x, z] of cells([24, 150, 54, 196])) {
  const n = near(SLOT, x, z);
  const q = n.off - lerp(n.p[2], n.q[2], n.u) - 0.9 * fbm(x, z, 5, 173);
  const floor = lerp(n.p[3], n.q[3], n.u);
  if (q > 3 || H[c] <= floor) continue;
  if (q < 0) {
    H[c] = floor;
    red[c] = 2;
  } else {
    if (z > 164) H[c] = Math.max(H[c], 17.5);
    red[c] = 1;
  }
}
// A hall cut back under the canyon's north rim, for the houses that stand in it.
for (const [c, x, z] of cells([-12, 110, 20, 131])) {
  if (x > -9 && x < 17 && z > 114) {
    H[c] = Math.min(H[c], 6);
    red[c] = 2;
  } else if (z < 124) {
    H[c] = Math.max(H[c], 15.5);
    red[c] = 1;
  }
}
// Where the river has shut off a bend, a swamp.
const SWAMP = [12, 28, 15];
const bog = (x, z) => Math.hypot((x - SWAMP[0]) / 1.05, z - SWAMP[1]) / SWAMP[2] + 0.22 * fbm(x, z, 11, 175);
for (const [c, x, z] of cells([-8, 8, 32, 48])) {
  const q = bog(x, z);
  if (q < 1.25) H[c] = lerp(2.2, H[c], smooth(0.85, 1.25, q));
}
for (const f of FALLS) {
  for (const [c, x, z] of cells([f.x - 34, f.z - 34, f.x + 34, f.z + 34])) {
    const n = f.dir === 's' ? z - f.z : x - f.x;
    const t = f.dir === 's' ? x - f.x : z - f.z;
    const a = Math.abs(t);
    const bend = n - Math.max(0, a - 5) * 0.35 * (0.6 + noise(t / 5, 3, 71));
    const k = (1 - smooth(9, 26, a)) * (1 - smooth(5, 16, Math.abs(bend)));
    if (k <= 0 || lakeOff[c] < 1) continue;
    if (f.b === WASH && (bend > 0 || a > 7)) continue;
    H[c] = lerp(H[c], (bend < 0 ? f.hi : f.lo) + 0.7, k);
    if (a < 20 && Math.abs(bend) < 3) {
      steep[c] = 1;
      if (f.b === BECK) walls[c] = 1;
    }
  }
}

// ---- Where things will be built, and the footprints stage two has. Named places go on the map.
const round = (x, z, r) => [
  [x - r, z - r],
  [x + r, z - r],
  [x + r, z + r],
  [x - r, z + r],
];
const PLACES = [
  {
    name: 'Thunder Peaks',
    big: true,
    x: -176,
    z: -160,
    why: 'The two highest massifs, which catch the snow, and the pass between them. The lodge looks down over the tall fall.',
    foot: [
      [-250, -196],
      [-222, -204],
      [-196, -178],
      [-150, -176],
      [-122, -208],
      [-72, -196],
      [-40, -194],
      [-46, -166],
      [-100, -154],
      [-130, -148],
      [-196, -140],
      [-206, -98],
      [-236, -96],
      [-252, -140],
    ],
  },
  {
    name: 'Granite Valley',
    big: true,
    x: -153,
    z: -92,
    why: 'Where ice came down between the massifs: sheer walls, the half dome, and the pass’s snowmelt falling in at its head.',
    foot: [
      [-172, -132],
      [-134, -134],
      [-108, -124],
      [-90, -108],
      [-90, -84],
      [-112, -70],
      [-122, -54],
      [-178, -54],
      [-178, -96],
    ],
  },
  {
    name: 'Giant Grove',
    x: -212,
    z: 14,
    why: 'The wet west slope that gets the sea fog, where sequoias grow.',
    foot: [
      [-240, -14],
      [-210, -22],
      [-188, -8],
      [-184, 30],
      [-204, 48],
      [-238, 42],
      [-250, 14],
    ],
  },
  {
    name: 'Mirror Lake',
    big: true,
    x: -74,
    z: -50,
    why: 'The island’s heart, below the mountains and filled by them. Cabins and jetties in the pines along its east and north shore.',
    foot: [
      [-160, 0],
      [-150, -30],
      [-120, -58],
      [-84, -60],
      [-50, -48],
      [-30, -22],
      [-32, 0],
      [-52, 18],
      [-96, 22],
      [-136, 28],
    ],
  },
  {
    name: 'Geyser Basin',
    x: -98,
    z: 54,
    why: 'A shelf at the lake’s foot where the heat under the range comes out. What runs off it cuts the canyon.',
    foot: [
      [-128, 46],
      [-108, 36],
      [-84, 36],
      [-68, 48],
      [-70, 68],
      [-90, 78],
      [-118, 74],
    ],
  },
  {
    name: 'Red Canyon',
    big: true,
    x: -30,
    z: 138,
    why: 'The dry country behind the range, cut down through its red rock to the sea at the west cove.',
    foot: [
      [-150, 112],
      [-118, 98],
      [-60, 104],
      [-30, 96],
      [6, 100],
      [30, 80],
      [54, 100],
      [60, 126],
      [56, 172],
      [20, 170],
      [-12, 180],
      [-60, 176],
      [-96, 160],
      [-150, 158],
    ],
  },
  {
    name: 'Boardwalk Park',
    big: true,
    x: 186,
    z: 172,
    why: 'The sandy hook that shelters the bay, with deep level ground behind its beach: the island’s old holiday town.',
    foot: [
      [118, 112],
      [142, 126],
      [180, 136],
      [214, 128],
      [238, 108],
      [256, 104],
      [258, 140],
      [238, 182],
      [206, 212],
      [160, 230],
      [130, 220],
      [116, 184],
      [110, 146],
    ],
  },
  {
    name: 'Lighthouse Point',
    x: 284,
    z: 14,
    why: 'The end of the north shore’s rocks and pines, at the mouth of the bay.',
    foot: [
      [270, 0],
      [294, -4],
      [298, 24],
      [280, 32],
      [270, 20],
    ],
  },
  {
    name: 'Sea Fort',
    x: 28,
    z: -207,
    why: 'On the north cliffs, against whoever comes over the sea.',
    foot: round(28, -207, 17),
  },
  {
    name: 'Fern Gorge',
    x: 80,
    z: -146,
    why: 'What a brook has cut through the north ridge on its way to a cove no road goes to.',
    foot: round(80, -154, 22),
  },
  {
    name: 'Maple Mill',
    x: 170,
    z: -138,
    why: 'The sheltered side of the ridge, where the hardwoods grow and the loggers came for them.',
    foot: round(170, -150, 20),
  },
  {
    name: 'Lost Temple',
    x: -277,
    z: -124,
    why: 'The wettest shore, with the mountains behind it and no way in but round them or under.',
    foot: round(-277, -142, 16),
  },
  {
    name: 'Smugglers’ Cove',
    x: -154,
    z: -221,
    why: 'A beach that can’t be seen from anywhere, and a cave from it.',
    foot: round(-152, -214, 22),
  },
  {
    name: 'Harvest Farm',
    x: 8,
    z: -21,
    why: 'The deep soil the river left between the lake and the bay.',
    foot: round(4, -22, 24),
  },
  {
    name: 'Dry Gulch',
    x: 6,
    z: 187,
    why: 'A town on the plateau that went when the gold did.',
    foot: round(6, 186, 16),
  },
  {
    name: 'Stilt Town',
    x: -92,
    z: 200,
    why: 'Shallow water behind the headlands, where the fish are.',
    foot: round(-94, 220, 24),
  },
  {
    name: 'The Maze',
    x: -186,
    z: 216,
    why: 'The mild southwest corner, where somebody rich once made a garden.',
    foot: round(-186, 224, 24),
  },
  // Out at sea, where nobody walks.
  {
    name: 'Sunken City',
    sea: true,
    x: 174,
    z: 12,
    why: 'What stood on the bay’s floor before there was a bay.',
    foot: round(174, 20, 40),
  },
  {
    name: 'Deepwater Rig',
    sea: true,
    x: 284,
    z: 240,
    why: 'Over the deep off the southeast corner, a swim from anywhere.',
    foot: round(284, 240, 15),
  },
  {
    name: 'The Blue Hole',
    sea: true,
    x: 284,
    z: -231,
    why: 'A shaft in the sand of the northeast shelf, which shows from the air.',
    foot: round(284, -231, 20),
  },
  {
    name: 'Kelp Forest',
    sea: true,
    x: -236,
    z: 114,
    why: 'The west cove, cold and out of the swell, where kelp likes it.',
    foot: round(-236, 114, 24),
  },
];
const STOPS = [
  {
    name: 'Lodge',
    x: -182,
    z: -150,
    foot: [
      [-196, -162],
      [-164, -162],
      [-164, -138],
      [-196, -138],
    ],
  },
  {
    name: 'Fire lookout',
    x: -240,
    z: -60,
    foot: [
      [-248, -68],
      [-232, -68],
      [-232, -52],
      [-248, -52],
    ],
  },
  {
    name: 'Ball field',
    x: 62,
    z: -20,
    foot: [
      [38, -44],
      [84, -44],
      [86, 2],
      [38, 2],
    ],
  },
  {
    name: 'Covered bridge',
    x: 36,
    z: 28,
    foot: [
      [28, 18],
      [44, 18],
      [44, 38],
      [28, 38],
    ],
  },
  {
    name: 'Main street',
    x: 74,
    z: 88,
    foot: [
      [54, 66],
      [92, 52],
      [100, 100],
      [92, 112],
      [66, 104],
    ],
  },
  {
    name: 'Campground',
    x: 18,
    z: -76,
    foot: [
      [-6, -86],
      [40, -88],
      [42, -66],
      [-4, -64],
    ],
  },
  {
    name: 'Ranger station',
    x: -30,
    z: 60,
    foot: [
      [-44, 54],
      [-16, 54],
      [-16, 68],
      [-44, 68],
    ],
  },
  {
    name: 'Old mine',
    x: -20,
    z: 212,
    foot: [
      [-38, 202],
      [-4, 202],
      [-4, 222],
      [-38, 222],
    ],
  },
  {
    name: 'Wreck',
    x: -282,
    z: 168,
    foot: [
      [-298, 160],
      [-270, 158],
      [-266, 174],
      [-292, 180],
    ],
  },
  ...[
    ['Observatory', 12, -173, 8],
    ['Aeroplane', 48, -145, 12],
    ['Roadside', 124, -124, 26],
    ['Stones and mast', 124, -170, 14],
    ['Chapel', 206, -150, 8],
    ['Gun battery', 236, -150, 9],
    ['Mushroom Hollow', -78, -236, 12],
    ['Swamp', 12, 28, 10],
    ['Saucer', 58, 236, 10],
    ['Ice cave', -228, -156, 8],
    ['Fall cave', -148, -150, 8],
    ['Old workings', 12, 220, 12],
    ['West wood', -200, 66, 22],
  ].map(([name, x, z, r]) => ({ name, x, z, far: true, foot: round(x, z, r) })),
];
const PADS = [
  // x, z, half its size each way, height, skirt, and how much it climbs a metre to the west.
  [-181, -150, 17, 13, 25.5, 12],
  [-240, -60, 9, 9, 24, 10],
  [-98, 57, 25, 15, 10.5, 12],
  [62, -21, 25, 25, 2.5, 14],
  [284, 14, 12, 13, 8.5, 9],
  [76, 84, 20, 24, 3, 14, 0.05],
  [18, -76, 20, 9, 8.5, 12],
  [-30, 61, 12, 6, 6.5, 10],
  [-20, 212, 15, 9, 14, 12],
  [-50, -22, 12, 12, 11, 12],
  [180, 176, 58, 46, 1.5, 18],
  [154, 172, 36, 44, 1.5, 20],
  [232, 140, 22, 32, 1.5, 14],
];
// Three decorative animals kept as spacing hints in LEFT_OUT have no solid parts or doors.
// The live animals replaced them and their model pieces are no longer in the catalogue.
const retired = s => ['chickens', 'marmot', 'beaver'].includes(s.piece) && LEFT_OUT.has(`${s.piece} ${s.x} ${s.z}`);
/** The solid parts no higher than a door, and the ground to level round them all. */
for (const s of SITES) {
  const k = new Kit({ name: s.piece, w: 200, d: 200 });
  const ground = k.surface.bind(k);
  if (s.deck) k.surface = () => -2.5 - s.deck;
  if (!retired(s)) pieceOf(s.piece).build(k, s.set);
  k.surface = ground;
  s.parts = k.boxes
    .filter(b => !b.deco && b.y0 < 2.2 && b.y1 > (s.piece === 'graves' ? 0 : 0.3))
    .map(b => {
      const [a, c] = spin(b.x0, b.z0, s.turn);
      const [p, q] = spin(b.x1, b.z1, s.turn);
      return [
        s.x + Math.min(a, p),
        s.z + Math.min(c, q),
        s.x + Math.max(a, p),
        s.z + Math.max(c, q),
        b.y1 - Math.max(0, b.y0),
      ];
    });
  const own = s.room ?? s.pad;
  const [a, b, c, d] = Array.isArray(own)
    ? own.map((v, i) => v + (i % 2 ? s.z : s.x))
    : [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...s.parts.map(p => p[i])));
  s.foot = [Math.floor(a - 0.4), Math.floor(b - 0.4), Math.ceil(c + 0.4), Math.ceil(d + 0.4)];
  s.flat = Array.isArray(s.pad) || (s.pad !== false && !s.on && s.parts.length > 0);
}
const SPRINGS = [
  [-104, 56, 13],
  [-80, 50, 7],
  [-83, 66, 5],
];
const GEYSER = [-119, 68];
// The first five have a walk from one to the next, high up.
const CANOPY = [
  [-242, -4],
  [-242, 20],
  [-242, 44],
  [-220, 44],
  [-198, 44],
];
const GROVE = [
  ...CANOPY,
  [-214, 12],
  [-226, 0],
  [-202, 2],
  [-208, -12],
  [-190, 10],
  [-224, -18],
  [-196, -16],
  [-256, 28],
  [-248, 34],
];
for (const [x, z] of GROVE) PADS.push([x, z, 5, 5, Math.round(H[cellOf(x, z)] * 2) / 2, 6]);
const press = ([px, pz, a, b, y, skirt, tilt = 0]) => {
  for (const [c, x, z] of cells([px - a - skirt, pz - b - skirt, px + a + skirt, pz + b + skirt])) {
    if (inland[c] < 6 || lakeOff[c] < 3) continue;
    const q = Math.hypot(Math.max(0, Math.abs(x - px) - a), Math.max(0, Math.abs(z - pz) - b));
    const to = y + tilt * (px + a - x) + (skirt > 13 ? 0.5 * fbm(x, z, 30, 79) : 0);
    H[c] = lerp(to, H[c], Math.max(smooth(0, skirt, q), 1 - smooth(6, 16, inland[c])));
    if (q < 1) steep[c] = red[c] = 0;
  }
};
for (const p of PADS) press(p);
// Where shows are to come: half as uneven as it was, and never by more than two metres either way.
for (const [a, b, up] of GREENS) {
  const lie = [];
  for (const [c] of cells([a - 12, b - 12, a + 12, b + 12])) lie.push(H[c]);
  lie.sort((p, q) => p - q);
  const y = up ?? lie[lie.length >> 1];
  const tame = lie.at(-1) - lie[0] < 4;
  const skirt = Math.max(8, 1.6 * (lie.at(-1) - lie[0]));
  if (!tame) {
    for (const [c, x, z] of cells([a - 12 - skirt, b - 12 - skirt, a + 12 + skirt, b + 12 + skirt])) {
      if (inland[c] < 2 || lakeOff[c] < 3) continue;
      const q = Math.max(0, Math.max(Math.abs(x - a), Math.abs(z - b)) - 12);
      H[c] = lerp(y + clamp((H[c] - y) * 0.5, -2, 2), H[c], smooth(0, skirt, q));
      if (!q) steep[c] = red[c] = 0;
    }
  }
}
// What stands up among the crags is only cut into them, once they are there.
for (const s of SITES) {
  if (s.flat && !s.crag) {
    const [a, b, c, d] = s.foot;
    const lie = [];
    for (const [n] of cells(s.foot)) lie.push(H[n]);
    lie.sort((p, q) => p - q);
    const pad = [(a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2, Math.round(lie[lie.length >> 1] * 2) / 2, 7];
    press(pad);
    PADS.push(pad);
  }
}

// ---- Roads. Each goes where the land lets it.
const ROADS = [
  // The park road. From the lighthouse round the bay, over the covered bridge and through town to the park,
  {
    kind: 'road',
    w: 7,
    pts: [
      [276, 10],
      [272, -20],
      [256, -58],
      [240, -96],
      [212, -126],
      [174, -108],
      [136, -112],
      [108, -84],
      [94, -56],
      [92, -24],
      [74, 8],
      [50, 12],
      [36, 10],
      [36, 28],
      [36, 48],
      [40, 64],
      [58, 74],
      [80, 84],
      [98, 100],
      [116, 128],
    ],
  },
  // up the river to the springs and round the lake,
  {
    kind: 'road',
    w: 7,
    pts: [
      [40, 64],
      [22, 62],
      [-6, 62],
      [-26, 48],
      [-46, 34],
      [-66, 30],
      [-88, 32],
      [-112, 34],
      [-136, 40],
      [-160, 40],
      [-176, 20],
    ],
  },
  // and over the river by the lake to the bay again, with a branch up the back of the dome to the pass.
  {
    kind: 'road',
    w: 7,
    pts: [
      [-46, 34],
      [-44, 22],
      [-41, 10],
      [-35, -4],
      [-32, -20],
      [-26, -42],
      [0, -54],
      [26, -52],
      [48, -56],
      [72, -62],
      [94, -56],
    ],
  },
  {
    kind: 'road',
    w: 6,
    pts: [
      [-26, -42],
      [-40, -60],
      [-56, -78],
      [-76, -97],
      [-82, -116],
      [-98, -134],
      [-120, -144],
      [-140, -152],
      [-156, -158],
    ],
  },
  // Dirt: down to the north cove, up the granite valley, round the lake's north shore, and through the grove, and
  // through one of its trees, to the lookout.
  {
    kind: 'dirt',
    w: 3,
    even: true,
    pts: [
      [-168, -162],
      [-173, -170],
      [-146, -182],
      [-170, -192],
      [-142, -200],
      [-152, -214],
    ],
  },
  {
    kind: 'dirt',
    w: 4,
    pts: [
      [-176, 20],
      [-180, -10],
      [-170, -36],
      [-160, -52],
      [-158, -66],
      [-162, -84],
      [-142, -100],
      [-144, -116],
      [-142, -126],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [-34, -30],
      [-56, -46],
      [-84, -62],
      [-110, -66],
      [-128, -62],
      [-146, -60],
      [-160, -52],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [-180, -10],
      [-190, -8],
      [-199, -9],
      [-202, -4],
      [-202, 2],
      [-202, 9],
      [-204, 16],
      [-214, 22],
      [-228, 12],
      [-218, -8],
      [-222, -28],
      [-216, -44],
      [-228, -54],
      [-238, -60],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [-214, 22],
      [-208, 34],
      [-190, 36],
      [-176, 20],
    ],
  },
  // The dry side's track, from the park to the mine, the south beach and the wreck.
  {
    kind: 'dirt',
    w: 4,
    pts: [
      [122, 204],
      [98, 212],
      [72, 202],
      [46, 196],
      [18, 202],
      [-12, 200],
      [-40, 192],
      [-66, 194],
      [-96, 194],
      [-126, 196],
      [-156, 190],
      [-188, 196],
      [-216, 204],
      [-236, 196],
      [-252, 190],
      [-266, 176],
    ],
  },
  // The park's walk, along the beach.
  {
    kind: 'walk',
    w: 8,
    pts: [
      [96, 62],
      [102, 82],
      [116, 104],
      [142, 122],
      [180, 132],
      [212, 126],
      [236, 108],
      [252, 102],
      [256, 124],
      [250, 152],
    ],
  },
  {
    kind: 'walk',
    w: 6,
    pts: [
      [116, 128],
      [134, 144],
      [150, 168],
      [176, 184],
      [206, 180],
      [230, 158],
      [250, 152],
    ],
  },
  {
    kind: 'walk',
    w: 6,
    pts: [
      [150, 168],
      [140, 190],
      [122, 204],
    ],
  },
  // The old mine's railroad, over the canyon to town.
  {
    kind: 'rail',
    w: 4,
    pts: [
      [-14, 212],
      [-10, 196],
      [-12, 176],
      [-12, 140],
      [-12, 104],
      [-8, 90],
      [8, 80],
      [30, 78],
      [52, 84],
    ],
  },
  // Footpaths up and down cliffs: out of the granite valley and up the back of the dome, then seven ways into the
  // canyon besides its two ends.
  {
    kind: 'trail',
    w: 3,
    pts: [
      [-140, -64],
      [-124, -58],
      [-106, -62],
      [-88, -70],
      [-74, -90],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [-78, -98],
      [-88, -86],
      [-102, -76],
      [-118, -78],
      [-122, -90],
      [-108, -90],
      [-96, -98],
      [-104, -110],
      [-116, -106],
      [-116, -98],
    ],
    soft: true,
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [-26, 74],
      [-40, 88],
      [-54, 98],
      [-42, 108],
      [-52, 116],
      [-42, 126],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [-60, 182],
      [-52, 168],
      [-66, 160],
      [-54, 152],
      [-62, 142],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [24, 186],
      [12, 172],
      [24, 162],
      [10, 154],
      [18, 142],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [34, 80],
      [40, 94],
      [26, 104],
      [22, 114],
      [31, 121],
      [24, 131],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [-114, 74],
      [-126, 88],
      [-112, 98],
      [-122, 108],
      [-110, 114],
      [-112, 122],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    pts: [
      [-104, 190],
      [-98, 172],
      [-110, 160],
      [-98, 150],
      [-108, 140],
      [-104, 134],
    ],
  },
  {
    kind: 'dirt',
    w: 4,
    pts: [
      [46, 196],
      [62, 178],
      [68, 160],
      [58, 156],
      [44, 156],
    ],
  },
  // The north shore's track to the fort, with a branch to the gorge; the loggers' track to the sawmill and on to the
  // guns; and the farm's.
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [50, -56],
      [52, -76],
      [44, -100],
      [32, -122],
      [27, -142],
      [27, -164],
      [29, -178],
      [28, -190],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [44, -100],
      [62, -102],
      [72, -116],
      [80, -128],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [186, -112],
      [188, -124],
      [178, -134],
      [166, -138],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [188, -124],
      [204, -136],
      [220, -136],
      [234, -137],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [-12, -53],
      [-6, -42],
      [2, -28],
      [-4, -20],
    ],
  },
  // Paths to the stones, along the north cliffs to the great mushrooms, down the west shore to the temple, and to the
  // maze.
  {
    kind: 'trail',
    w: 2,
    pts: [
      [116, -100],
      [110, -118],
      [103, -134],
      [112, -147],
    ],
  },
  {
    kind: 'trail',
    w: 2,
    pts: [
      [27, -188],
      [4, -194],
      [-8, -208],
      [-24, -222],
      [-46, -238],
      [-64, -238],
    ],
  },
  {
    kind: 'trail',
    w: 2,
    pts: [
      [-229, -54],
      [-238, -46],
      [-254, -49],
      [-266, -72],
      [-268, -98],
      [-273, -124],
    ],
  },
  {
    kind: 'trail',
    w: 2,
    pts: [
      [-182, 196],
      [-190, 204],
      [-198, 213],
    ],
  },
  // Down to the boats: from the lighthouse road to the bay, and from the south track to the west cove.
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [272, -14],
      [264, -9],
      [259, 1],
      [257, 13],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    pts: [
      [-214, 203],
      [-213, 188],
      [-215, 176],
    ],
  },
];
const over = []; // Where one crosses water, and needs a bridge.
const trail = new Uint8Array(N);
const KIND = { road: 1, dirt: 2, walk: 3, rail: 4, trail: 5 };
for (const r of ROADS) {
  r.line = curve(r.pts);
  const n = r.line.length;
  const wide = r.kind === 'rail' ? 22 : 14;
  const wet = r.line.map(([x, z]) => {
    for (const b of r.kind === 'trail' ? [] : [RIVER, BECK, WASH, RIO]) {
      const m = along(b, x, z);
      if (m.off < m.w + 1.5 && lakeOff[cellOf(x, z)] > 0) return b.level(m.s);
    }
    return null;
  });
  let y = r.line.map(([x, z], i) => (wet[i] === null ? H[cellOf(x, z)] : wet[i] + 1.6));
  // The railroad goes straight over the canyon, on a trestle.
  if (r.kind === 'rail') {
    const g = r.line.map(([x, z]) => !!red[cellOf(x, z)]);
    const a = g.indexOf(true) - 1;
    const b = g.lastIndexOf(true) + 1;
    const top = Math.min(y[a], y[b]);
    for (let i = a; i <= b; i++) {
      y[i] = top;
      wet[i] = null;
    }
    r.gap = [a, b];
  }
  const pin = wet.map((v, i) => v !== null || (!!r.gap && i >= r.gap[0] && i <= r.gap[1]));
  const steepest = { rail: 0.16, road: 0.17, dirt: 0.3, walk: 0.12, trail: 0.4 }[r.kind];
  for (let t = 0; t < (r.kind === 'trail' ? 12 : wide * 6); t++)
    y = y.map((v, i) => (i && i < n - 1 && !pin[i] ? (y[i - 1] + v * 2 + y[i + 1]) / 4 : v));
  // One that goes back and forth down a slope comes down it evenly, or its bends undercut one another.
  if (r.even) {
    const a = y[0];
    const b = y[n - 1];
    y = y.map((_, i) => lerp(a, b, i / (n - 1)));
  }
  // Cut down and banked up by halves until it is nowhere too steep.
  for (let t = 0; t < 3000; t++) {
    let bad = false;
    for (let i = 1; i < n; i++) {
      const l = Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]);
      const e = y[i] - y[i - 1];
      const x = Math.abs(e) - steepest * l;
      if (x > 0.01) {
        bad = true;
        const a = pin[i - 1] || i === 1 ? 0 : pin[i] || i === n - 1 ? 1 : 0.5;
        y[i - 1] += Math.sign(e) * x * a;
        y[i] -= Math.sign(e) * x * (1 - a);
      }
    }
    if (!bad) break;
  }
  r.y = y;
  r.wet = wet;
  const line = r.line.map((p, i) => [p[0], p[1], y[i]]);
  const skirt = r.kind === 'walk' ? 4 : r.soft ? 6 : r.kind === 'trail' ? 2.5 : 9;
  const half = r.w / 2;
  for (const [c, x, z] of cells(boxOf(line, half + skirt + 1))) {
    if (inland[c] < 1 || lakeOff[c] < 1) continue;
    const m = near(line, x, z);
    if (m.off > half + skirt) continue;
    // A trestle, not a bank, where the ground falls away under the rails.
    const to = lerp(m.p[2], m.q[2], m.u);
    if (r.kind === 'rail' && (H[c] < to - 2.4 || (m.i >= r.gap[0] && m.i <= r.gap[1]))) continue;
    H[c] = lerp(to, H[c], smooth(half + 0.6, half + skirt, m.off));
    if (m.off <= half + 0.4) steep[c] = red[c] = 0;
    if (m.off <= half && !(trail[c] && trail[c] < KIND[r.kind])) trail[c] = KIND[r.kind];
  }
  for (let i = 0, from = -1; i <= n; i++) {
    const w = i < n && wet[i] !== null;
    if (w && from < 0) from = i;
    if (!w && from >= 0) {
      const a = r.line[Math.max(0, from - 1)];
      const b = r.line[Math.min(n - 1, i)];
      over.push({
        kind: r.kind,
        w: r.w,
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        dx: b[0] - a[0],
        dz: b[1] - a[1],
        y: y[from],
      });
      from = -1;
    }
  }
}

// ---- Crags: grey columns two metres square standing out of the ridges, as in Alpine Pass.
const crag = new Uint8Array(N);
const stack = new Uint8Array(N);
const lift = new Float32Array(N);
const CRESTS = [
  {
    hw: 36,
    up: 34,
    line: curve([
      [-234, -198, 0.62],
      [-226, -180, 0.36],
      [-222, -164, 1],
      [-214, -146, 0.42],
      [-222, -126, 0.86],
      [-230, -104, 0.3],
    ]),
  },
  {
    hw: 30,
    up: 30,
    line: curve([
      [-124, -200, 0.62],
      [-112, -190, 0.4],
      [-96, -180, 1],
      [-78, -174, 0.4],
      [-58, -180, 0.8],
      [-42, -188, 0.3],
    ]),
  },
];
const roadOff = new Float32Array(N).fill(99);
for (const r of ROADS) {
  for (const [c, x, z] of cells(boxOf(r.line, 10))) roadOff[c] = Math.min(roadOff[c], near(r.line, x, z).off - r.w / 2);
}
for (let bz = -HD; bz < HD; bz += 2) {
  for (let bx = -HW; bx < HW; bx += 2) {
    const x = bx + 1;
    const z = bz + 1;
    const c = cellOf(x, z);
    let best = 0;
    for (const m of CRESTS) {
      if (x < m.line[0][0] - 120 || Math.abs(z + 160) > 110) continue;
      const n = near(m.line, x, z);
      const hw = m.hw * (0.8 + 0.42 * fbm(x, z, 26, 83));
      const q = 1 - n.off / hw;
      if (q > 0)
        best = Math.max(
          best,
          1.5 +
            (q ** 1.25 * m.up * lerp(n.p[2], n.q[2], n.u) * (0.95 + 0.6 * fbm(x, z, 11, 89)) + 4 * smooth(0, 0.3, q)) +
            2.6 * hash(bx, bz, 91) ** 2,
        );
    }
    if (
      !best ||
      inland[c] < 7 ||
      walls[c] ||
      PADS.some(([px, pz, a, b]) => Math.abs(x - px) < a + 3 && Math.abs(z - pz) < b + 3)
    )
      continue;
    let clear = 99;
    for (const q of [c, c - 1, c - W, c - W - 1]) clear = Math.min(clear, roadOff[q]);
    if (clear < 3) continue;
    for (const [d] of cells([bx, bz, bx + 2, bz + 2])) {
      crag[d] = 1;
      lift[d] = best;
    }
  }
}

// Mesas, the same way, left standing on the plateau.
for (const [mx, mz, r, up] of [
  [6, 226, 15, 8],
  [52, 218, 12, 7],
  [-118, 166, 11, 6],
  [-52, 86, 9, 5],
  [66, 184, 8, 5],
  [-34, 164, 8, 5],
]) {
  for (const [bx, bz] of blocks([mx - r * 1.5, mz - r * 1.5, mx + r * 1.5, mz + r * 1.5])) {
    const x = bx + 1;
    const z = bz + 1;
    const q = Math.hypot(x - mx, z - mz) / r + 0.3 * fbm(x, z, 12, 155);
    const c = cellOf(x, z);
    if (q > 1 || roadOff[c] < 4 || inland[c] < 6 || red[c]) continue;
    for (const [d] of cells([bx, bz, bx + 2, bz + 2])) {
      crag[d] = 2;
      lift[d] = up * (q > 0.72 ? 0.45 : 1);
    }
  }
}

// Fins of red rock in rows, with lanes between them to lose somebody in, round the arch over the beach track.
for (const [bx, bz] of blocks([-100, 156, -66, 190])) {
  const x = bx + 1;
  const z = bz + 1;
  const c = cellOf(x, z);
  const row = Math.floor((bx + 100) / 6);
  const long = noise(row * 3.7, z / 9, 177);
  if (
    Math.floor((bx + 100) / 2) % 3 !== (row & 1 ? 1 : 0) ||
    long < 0.36 ||
    roadOff[c] < 2.2 ||
    red[c] ||
    Math.hypot(x + 84, z - 178) < 9
  )
    continue;
  for (const [d] of cells([bx, bz, bx + 2, bz + 2])) {
    crag[d] = 2;
    lift[d] = 3.5 + 5 * long + 1.2 * hash(bx, bz, 179);
  }
}
// Grey stacks: where the park road is cut through the end of the ridge, and the lighthouse comes into sight, and here
// and there in the woods.
for (const [mx, mz, r, up] of [
  [236, -80, 9, 11],
  [257, -86, 8, 12],
  [226, -92, 7, 7],
  [262, -70, 6, 8],
  [-272, -84, 7, 9],
  [-262, -98, 5, 6],
  [-34, -112, 7, 7],
  [-44, -104, 5, 9],
  [196, -112, 5, 5],
  [-232, 66, 6, 7],
  [292, -48, 6, 7],
  [-24, -196, 7, 6],
  [-186, 60, 6, 8],
  [-178, 68, 4, 5],
  [-291, 105, 4, 5],
  [-290, 119, 4, 6],
  [-300, 103, 3.5, 4],
  [-300, 123, 3.5, 5],
]) {
  for (const [bx, bz] of blocks([mx - r * 1.5, mz - r * 1.5, mx + r * 1.5, mz + r * 1.5])) {
    const x = bx + 1;
    const z = bz + 1;
    const q = Math.hypot(x - mx, z - mz) / r + 0.42 * fbm(x, z, 9, 181);
    const c = cellOf(x, z);
    if (q > 1 || roadOff[c] < 2.2 || inland[c] < 4 || walls[c]) continue;
    for (const [d] of cells([bx, bz, bx + 2, bz + 2])) {
      crag[d] = stack[d] = 1;
      lift[d] = up * (q > 0.75 ? 0.35 : q > 0.45 ? 0.7 : 1) + 1.5 * hash(bx, bz, 183);
    }
  }
}

// ---- Into half metres, no step in open ground too high to walk up.
const Y = new Int16Array(N);
const cliffy = c => crag[c] || steep[c] || red[c] || (inland[c] < 7 && rocky[c] > 0.4);
for (let c = 0; c < N; c++) Y[c] = inland[c] > 0 ? Math.max(0, Math.round(H[c] * 2)) : 0;
for (let t = 0; t < 40; t++) {
  let moved = false;
  const pull = (c, n) => {
    if (Y[c] > Y[n] + 1 && !cliffy(c) && !cliffy(n) && inland[n] > 0) {
      Y[c] = Y[n] + 1;
      moved = true;
    }
  };
  for (let c = 0; c < N; c++) {
    if (c % W) pull(c, c - 1);
    if (c >= W) pull(c, c - W);
  }
  for (let c = N - 1; c >= 0; c--) {
    if (c % W < W - 1) pull(c, c + 1);
    if (c < N - W) pull(c, c + W);
  }
  if (!moved) break;
}
for (let bz = 0; bz < D; bz += 2) {
  for (let bx = 0; bx < W; bx += 2) {
    const c = bz * W + bx;
    if (!crag[c]) continue;
    const y = Math.round((Math.max(Y[c], Y[c + 1], Y[c + W], Y[c + W + 1]) / 2 + lift[c]) * 2);
    for (const d of [c, c + 1, c + W, c + W + 1]) Y[d] = y;
  }
}
// A way on foot up each massif to its top, so that nobody who lands there is out of reach.
const CLIMBS = [
  [
    [-238, -62],
    [-238, -76],
    [-226, -88],
    [-214, -100],
    [-234, -112],
    [-210, -122],
    [-234, -134],
    [-210, -142],
    [-230, -152],
    [-221, -163],
  ],
  [
    [-83, -136],
    [-98, -148],
    [-74, -157],
    [-104, -165],
    [-76, -172],
    [-96, -180],
  ],
];
const climb = new Uint8Array(N);
for (const pts of CLIMBS) {
  const line = curve(pts);
  const n = line.length;
  let y = line.map(([x, z]) => Y[cellOf(x, z)] / 2);
  for (let t = 0; t < 14; t++) y = y.map((v, i) => (i && i < n - 1 ? (y[i - 1] + v * 2 + y[i + 1]) / 4 : v));
  for (let t = 0; t < 4000; t++) {
    let bad = false;
    for (let i = 1; i < n; i++) {
      const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      const e = y[i] - y[i - 1];
      const x = Math.abs(e) - 0.4 * l;
      if (x > 0.01) {
        bad = true;
        const a = i === 1 ? 0 : 0.5;
        y[i - 1] += Math.sign(e) * x * a;
        y[i] -= Math.sign(e) * x * (1 - a);
      }
    }
    if (!bad) break;
  }
  const path = line.map((p, i) => [p[0], p[1], y[i]]);
  console.log('climb from', y[0].toFixed(1), 'to', y[n - 1].toFixed(1));
  for (const [c, x, z] of cells(boxOf(path, 3))) {
    const m = near(path, x, z);
    if (m.off < 1.7) {
      Y[c] = Math.round(2 * lerp(m.p[2], m.q[2], m.u));
      crag[c] = 0;
      climb[c] = 1;
      if (!trail[c]) trail[c] = 5;
    }
  }
}
// Sea cliffs in steps of their own, with rocks at their feet.
for (const [c, x, z] of cells()) {
  if (inland[c] > 0 && inland[c] < 7 && rocky[c] > 0.5 && !crag[c] && !trail[c])
    Y[c] = Math.max(1, Y[c] - Math.round(3 * hash(Math.floor(x / 2), Math.floor(z / 2), 97) * (1 - inland[c] / 7)));
}

// Level under what is built, to the ground most of it is on by now, and within a step of it round about.
const set = new Uint8Array(N); // Under a building, and not to be dug or raised for anything after.
const level = (foot, y, far = 26) => {
  for (const [n] of cells(foot)) {
    if (inland[n] >= 1 && !set[n]) {
      Y[n] = y;
      set[n] = 1;
      steep[n] = red[n] = crag[n] = 0;
    }
  }
  // Outwards over open ground, no farther than it takes, and never into a cliff or a way up one.
  let ring = [...cells(foot)].map(q => q[0]);
  const seen = new Set(ring);
  for (let e = 1; e < far && ring.length; e++) {
    const next = [];
    for (const c0 of ring) {
      for (const n of [c0 - 1, c0 + 1, c0 - W, c0 + W]) {
        if (seen.has(n) || set[n] || cliffy(n) || climb[n] || walls[n] === 2 || inland[n] < 1 || lakeOff[n] < 0)
          continue;
        seen.add(n);
        const to = clamp(Y[n], y - e, y + e);
        if (to !== Y[n] || e < 3) next.push(n);
        Y[n] = to;
      }
    }
    ring = next;
  }
};
// Either end of a bridge first, for a road has to come to it. Those that cross on a slant are put straight.
for (const o of over) {
  o.ax = Math.abs(o.dx) > Math.abs(o.dz);
  o.l = Math.min(30, Math.ceil(Math.max(Math.abs(o.dx), Math.abs(o.dz)) / 2) * 2 + 4);
  o.X = Math.round(o.x);
  o.Z = Math.round(o.z);
  const a = o.l / 2 + 2;
  const b = Math.ceil(o.w / 2) + 1;
  const y = Math.round(o.y * 2);
  level(o.ax ? [o.X - a, o.Z - b, o.X + a, o.Z + b] : [o.X - b, o.Z - a, o.X + b, o.Z + a], y);
}
// The biggest first, and whatever stands about near them where they leave it.
for (const s of [...SITES].sort(
  (a, b) => (b.foot[2] - b.foot[0]) * (b.foot[3] - b.foot[1]) - (a.foot[2] - a.foot[0]) * (a.foot[3] - a.foot[1]),
)) {
  if (s.flat) {
    const lie = [];
    for (const [n] of cells(s.foot)) {
      if (!trail[n]) lie.push(Y[n]);
    }
    lie.sort((p, q) => p - q);
    level(s.foot, s.at ? s.at * 2 : lie.length ? lie[lie.length >> 1] : Y[cellOf(s.x, s.z)], s.crag ? 3 : undefined);
  }
}
// Off the end of the bridge at the pass, a way down to the lodge's lawn that wheels can take: its corners, and how high
// its north and south ends are.
for (const [x0, z0, x1, z1, a, b] of [[-157, -154, -153, -141, 30, 26]]) {
  for (const [c, , z] of cells([x0, z0, x1, z1])) {
    Y[c] = Math.round(2 * lerp(a, b, clamp((z - z0 - 0.5) / (z1 - z0 - 1), 0, 1)));
    set[c] = 1;
    steep[c] = red[c] = crag[c] = 0;
    if (!trail[c]) trail[c] = 2;
  }
}
// ---- Water. The lake, the rivers and the pools are shallow enough to wade, and so is the sea along the shore. Farther
// out it goes down to a bed to dive to.
const bed = seaBed(inland, rocky, cellOf);
const wet = new Float32Array(N).fill(NaN);
const flow = new Uint8Array(N);
const DIR = [null, [0.316, 0.949], [0.87, 0.493], [-0.6, 0.8], [-0.96, -0.28], [0.316, -0.949]];
for (const [c, x, z] of cells()) {
  if (inland[c] <= 0) {
    Y[c] = Math.round(2 * bed.at(x, z));
    wet[c] = SEA;
  }
  if (lakeOff[c] < 0) {
    const i = isletIn(x, z);
    // The cabin and its porch stand on a low, broad crest. The beach drops half a metre at a time to the lake.
    if (i > 0) Y[c] = Math.round(2 * Math.min(LAKE + 1.6, LAKE - 0.4 + i * 0.5));
    else Y[c] = Math.round(2 * (LAKE - clamp(0.6 - lakeOff[c] * 0.14, 0.6, 1.4)));
    if (Y[c] / 2 < LAKE) wet[c] = LAKE;
  }
}
for (const [sx, sz, r] of SPRINGS) {
  for (const [c, x, z] of cells([sx - r, sz - r, sx + r, sz + r])) {
    if (Math.hypot(x - sx, z - sz) + 0.6 * fbm(x, z, 5, 157) < r * 0.5) {
      Y[c] = 20;
      wet[c] = 10.3;
    }
  }
}
for (const [c, x, z] of cells([OASIS[0] - 6, OASIS[1] - 6, OASIS[0] + 6, OASIS[1] + 6])) {
  if (Math.hypot(x - OASIS[0], z - OASIS[1]) + 0.8 * fbm(x, z, 5, 185) < OASIS[2]) {
    Y[c] = 17;
    wet[c] = 9;
  }
}
// The swamp's pools, black water with humps of reeds and roots between them.
const pool = new Uint8Array(N);
for (const [c, x, z] of cells([-8, 8, 32, 48])) {
  const q = bog(x, z);
  const n = fbm(x, z, 7.5, 187, 2) - 0.5 * smooth(0.6, 1, q);
  if (q > 1 || trail[c] || set[c] || Y[c] > 6) continue;
  if (n > -0.12) {
    Y[c] = n > 0.2 ? 2 : 3;
    wet[c] = 1.9;
    pool[c] = 1;
  } else {
    Y[c] = Math.max(4, Math.min(5, Y[c]));
  }
}
const bank = new Float32Array(N).fill(99);
for (const [b, f] of [
  [RIVER, 2],
  [BECK, 1],
  [WASH, 3],
  [RIO, 4],
  [BROOK, 5],
]) {
  for (const [c, x, z] of cells(boxOf(b.line, 14))) {
    const n = along(b, x, z);
    const q = n.off - n.w - 0.6 * fbm(x, z, 6, 103);
    if (q > 3) continue;
    bank[c] = Math.min(bank[c], q);
    if (q > 0 || inland[c] <= 0 || lakeOff[c] < 0) continue;
    // Straight over the falls, where the line has a slant to it.
    let y = b.level(n.s);
    for (const m of FALLS) {
      if (m.b === b && Math.abs(x - m.x) < 12 && Math.abs(z - m.z) < 12)
        y = (m.dir === 's' ? z < m.z : x < m.x) ? m.hi : m.lo;
    }
    Y[c] = Math.round(2 * (y - (q > -1.2 ? 0.4 : 0.9)));
    wet[c] = y;
    flow[c] = f;
  }
}
// The bank never stands below the water, nor more than a step above its bed.
for (let c = W; c < N - W; c++) {
  if (Number.isNaN(wet[c]) && inland[c] > 0) {
    for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (wet[n] > SEA && Y[c] / 2 < wet[n]) Y[c] = Math.ceil(wet[n] * 2);
    }
  }
}
for (let t = 0; t < 60; t++) {
  let moved = false;
  for (let c = W; c < N - W; c++) {
    if (Number.isNaN(wet[c]) && !cliffy(c) && !set[c]) {
      for (const n of [c - 1, c + 1, c - W, c + W]) {
        if (Y[c] > Y[n] + 1 && !cliffy(n) && !(wet[c] > SEA) && Math.ceil((wet[n] || -9) * 2) <= Y[n] + 1) {
          Y[c] = Y[n] + 1;
          moved = true;
        }
      }
    }
  }
  if (!moved) break;
}
// Blend the west lip of the cliff houses into the river bank. A metre-wide ridge here traps
// players between the legs of the railway trestle.
for (const [c] of cells([-12, 114, -11, 124])) {
  if (!set[c]) Y[c] = Math.min(Y[c], Math.max(Y[c - 1], Y[c + 1]));
}
/** How high whoever goes there is: in the sea they swim. */
const lie = c => (inland[c] <= 0 ? -2 : Y[c]);
// Nowhere to be stuck: from any hollow in the rocks there is a way out no higher than a jump.
const fillHollows = () => {
  const seen = new Uint8Array(N);
  const bins = [];
  let b = 0;
  const push = c => {
    const at = lie(c) + 10;
    (bins[at] ??= []).push(c);
    if (at < b) b = at;
  };
  for (let i = 0; i < W; i++) {
    for (const c of [i, N - 1 - i]) {
      if (!seen[c]) {
        seen[c] = 1;
        push(c);
      }
    }
  }
  let raised = 0;
  for (; b < bins.length;) {
    const c = bins[b]?.pop();
    if (c === undefined) {
      b++;
      continue;
    }
    for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (n < 0 || n >= N || seen[n]) continue;
      seen[n] = 1;
      if (Y[n] < lie(c) - (crag[n] ? 1 : 2) && Number.isNaN(wet[n]) && !set[n]) {
        Y[n] = lie(c) - (crag[n] ? 1 : 2);
        raised++;
      }
      push(n);
    }
  }
  return raised;
};
/**
 * Every top a way up: where a crag, a mesa or a ledge can't be walked to, the rocks beside it are built up into steps,
 * by the way that takes least.
 */
function stepUp() {
  const reached = new Uint8Array(N);
  const queue = [cellOf(76, 84)];
  const bw = W / 2;
  const bn = N / 4;
  const first = b => Math.floor(b / bw) * 2 * W + (b % bw) * 2;
  const four = b => {
    const c = first(b);
    return [c, c + 1, c + W, c + W + 1];
  };
  reached[queue[0]] = 1;
  const flood = () => {
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      for (const n of [c - 1, c + 1, c - W, c + W]) {
        if (n >= 0 && n < N && !reached[n] && Math.abs((n % W) - (c % W)) < 2 && lie(n) <= lie(c) + 2) {
          reached[n] = 1;
          queue.push(n);
        }
      }
    }
    queue.length = 0;
  };
  const high = b => Math.max(...four(b).map(c => Y[c]));
  const fixed = b => four(b).some(c => trail[c] || set[c] || !Number.isNaN(wet[c]) || inland[c] < 1);
  flood();
  let ways = 0;
  let built = 0;
  let cut = 0;
  const todo = [];
  for (let c = 0; c < N; c++) {
    if (!reached[c] && inland[c] > 0 && Number.isNaN(wet[c])) todo.push(c);
  }
  for (const low of todo.sort((a, b) => Y[a] - Y[b])) {
    if (reached[low]) continue;
    // All that can be got to from there, and the cheapest way down off any of it.
    const start = Math.floor(low / W / 2) * bw + Math.floor((low % W) / 2);
    const best = new Map();
    const bins = [];
    const add = (cost, b, need, from) => {
      const key = b * 160 + need + 10;
      if ((best.get(key) ?? Infinity) <= cost) return;
      best.set(key, cost);
      (bins[cost] ??= []).push({ cost, b, need, from });
    };
    add(0, start, high(start), null);
    let found = null;
    for (let i = 0, at = 0; i < 3000 && at < bins.length;) {
      const e = bins[at]?.pop();
      if (!e) {
        at++;
        continue;
      }
      i++;
      if (e.from && four(e.b).some(c => reached[c] && Y[c] >= e.need) && four(e.b).every(c => Y[c] >= e.need - 2)) {
        found = e;
        break;
      }
      const x = e.b % bw;
      for (const [n, ok] of [
        [e.b - 1, x > 0],
        [e.b + 1, x < bw - 1],
        [e.b - bw, true],
        [e.b + bw, true],
      ]) {
        if (!ok || n < 0 || n >= bn) continue;
        const h = high(n);
        const need = Math.max(h, e.need - 2);
        if (h > e.need + 2 && !four(n).some(c => reached[c])) continue;
        if (fixed(n) && four(n).some(c => Y[c] < need)) continue;
        add(e.cost + 1 + (need - h) * (four(n).some(c => crag[c]) ? 5 : 8), n, need, e);
      }
    }
    // Where there is no room for any, as on a rock in the sea, it is cut down to a step over what is beside it.
    if (!found) {
      let m = -99;
      for (const n of [low - 1, low + 1, low - W, low + W]) {
        if (reached[n]) m = Math.max(m, lie(n));
      }
      if (m > -99) {
        Y[low] = Math.min(Y[low], m + 2);
        reached[low] = 1;
        queue.push(low);
        cut++;
        flood();
      }
      continue;
    }
    ways++;
    queue.push(...four(found.b).filter(c => reached[c] && Y[c] >= found.need));
    for (let e = found; e; e = e.from) {
      for (const c of four(e.b)) {
        if (Y[c] < e.need) {
          Y[c] = e.need;
          reached[c] = 0;
          if (!crag[c] && !red[c]) crag[c] = dry[c] > 0.3 ? 2 : 1;
          built++;
        }
      }
    }
    flood();
  }
  return `${ways} ways up made of ${built} columns, ${cut} cut down`;
}
// A stream leaves no pool of a single column shut in between rocks.
const noPools = () => {
  for (let c = W; c < N - W; c++) {
    if (flow[c] && [c - 1, c + 1, c - W, c + W].every(n => Y[n] > Y[c] + 2 || (Number.isNaN(wet[n]) && crag[n]))) {
      wet[c] = NaN;
      flow[c] = 0;
      crag[c] = 1;
      Y[c] = Math.min(Y[c - 1], Y[c + 1], Y[c - W], Y[c + W]);
    }
  }
};
console.log('hollows raised', fillHollows());
for (let t = 0; t < 12; t++) {
  const did = stepUp();
  noPools();
  console.log(did, 'hollows raised', fillHollows());
  if (did.startsWith('0 ')) break;
}

// ---- What the ground is covered with, by height and water, running into one another over tens of metres
const COLOURS = {
  bed: '#d8c08a',
  sand: '#f0d9a0',
  sand2: '#e6cb8e',
  dune: '#b9c572',
  meadow: '#8fcb57',
  lush: '#74b54c',
  wood: '#6fa24c',
  wood2: '#628f48',
  heath: '#97b565',
  scree: '#9a9ea8',
  scree2: '#8e929c',
  rock: '#787d89',
  rock2: '#6c717c',
  snow: '#f4f8fc',
  snow2: '#dfe9f3',
  gravel: '#b9b4a8',
  dirt: '#c9a468',
  dirt2: '#bd9759',
  asphalt: '#666b76',
  line: '#f0c94a',
  earth: '#a77a4c',
  corn: '#c9b24a',
  granite: '#c6c4be',
  granite2: '#b4b2ae',
  pale: '#d6d3cb',
  pave: '#d9d2c4',
  pave2: '#c9c1b2',
  floor: '#efcb98',
  redrock: '#bd6038',
  redrock2: '#cb7246',
  redsand: '#e2a86a',
  sage: '#b9b56c',
  straw: '#cdbd72',
  duff: '#8f6b45',
  sinter: '#ece6d8',
  ring1: '#c8562c',
  ring2: '#e88f2e',
  ring3: '#f2cc45',
  ring4: '#6fbf6a',
  blue: '#1f8fd0',
  plank: '#c08d58',
  plank2: '#b27f4c',
  ballast: '#8b8580',
  lakebed: '#a8a67c',
  mud: '#6d6244',
  moss: '#7d9a4a',
  sand3: '#cdbb8a',
  deepsand: '#b0a585',
  ooze: '#8f9484',
  abyss: '#5d6872',
  abyss2: '#6b7780',
  searock: '#7f8790',
  searock2: '#6d7480',
  coralsand: '#f1e4bd',
  weed: '#7f9a62',
  street: '#c3bfa9',
  street2: '#aeab98',
  cross: '#b8322a',
};
/** What comes up on each of them, as in engine/undergrowth.ts. Nothing does on the rest. */
const GROWS = {
  meadow: ['meadow'],
  lush: ['lush'],
  woods: ['wood', 'wood2', 'moss'],
  needles: ['duff'],
  heath: ['heath'],
  dune: ['dune'],
  sand: ['sand', 'sand2'],
  dry: ['straw', 'sage'],
  desert: ['redsand', 'floor', 'redrock', 'redrock2'],
  stones: ['scree', 'scree2', 'rock', 'gravel'],
  snow: ['snow', 'snow2'],
  path: ['dirt', 'dirt2'],
  pads: ['lakebed'],
};
const NAMES = Object.keys(COLOURS);
const id = Object.fromEntries(NAMES.map((n, i) => [n, i + 1]));
const cover = new Uint8Array(N);
const wood = new Float32Array(N);
const near8 = new Float32Array(N).fill(99); // How far off the crags are.
{
  const q = [];
  for (let c = 0; c < N; c++) {
    if (crag[c] === 1) {
      near8[c] = 0;
      q.push(c);
    }
  }
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    if (near8[c] > 20) break;
    for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (near8[n] > near8[c] + 1) {
        near8[n] = near8[c] + 1;
        q.push(n);
      }
    }
  }
}
const built = new Uint16Array(N);
const clash = []; // What is built on, and what gets in its way.
for (const [i, s] of SITES.entries()) {
  const hit = new Set();
  for (const p of s.parts) {
    for (const [c] of cells([p[0] + 0.05, p[1] + 0.05, p[2] + 0.45, p[3] + 0.45])) {
      if (built[c] && built[c] !== i + 1) hit.add(SITES[built[c] - 1].piece);
      built[c] = i + 1;
      if (trail[c] && !s.on) hit.add(['road', 'dirt', 'walk', 'rail', 'trail'][trail[c] - 1]);
      if (!Number.isNaN(wet[c]) && !s.wet) hit.add('water');
    }
  }
  if (hit.size) clash.push(`${s.set?.sign ?? s.piece} ${s.x},${s.z}: ${[...hit].join(' ')}`);
}
if (clash.length) console.log('IN THE WAY\n ' + clash.join('\n '));
const inFoot = (foot, x, z) => {
  let on = false;
  for (let i = 0, j = foot.length - 1; i < foot.length; j = i++) {
    const [a, b] = foot[i];
    const [p, q] = foot[j];
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) on = !on;
  }
  return on;
};
const taken = new Uint8Array(N); // Where no tree may stand.
for (const p of [PLACES[4], PLACES[6], PLACES[7], ...STOPS.filter(s => !s.far)]) {
  for (const [c, x, z] of cells(boxOf(p.foot, 2))) {
    if (inFoot(p.foot, x, z)) taken[c] = 1;
  }
}
const TOWN = SITES.filter(s => s.piece === 'seaside-hall' && s.x < 105 && s.z < 120);
const townOff = new Float32Array(N).fill(99);
for (const [c, x, z] of cells([40, 56, 116, 124])) townOff[c] = near(ROADS[0].line, x, z).off - ROADS[0].w / 2;
for (const [a, b, p] of SPRINGS) {
  for (const [c, x, z] of cells([a - p, b - p, a + p, b + p])) {
    if (Math.hypot(x - a, z - b) < p) taken[c] = 1;
  }
}
/** Colours things grow on, so that a show can be put down there. */
const OPEN = new Set([
  0,
  ...['meadow', 'lush', 'woods', 'needles', 'heath', 'dune', 'sand', 'dry', 'desert', 'snow']
    .flatMap(g => GROWS[g])
    .map(n => id[n]),
]);
const HOOK = [...PLACES[6].foot, PLACES[6].foot[0]].map(p => [...p, 0]);
for (const [c, x, z] of cells()) {
  // Patches with ragged edges, not a line: how far each side of a border a place counts as.
  const y = Y[c] / 2;
  const d = inland[c];
  const ragged = fbm(x, z, 26, 111) * 0.6 + fbm(x, z, 7, 113) * 0.55;
  const r = rocky[c];
  const q = bank[c];
  const pines =
    smooth(5, 13, y + 3 * ragged) + 0.9 * smooth(0.4, 0.8, r) * (1 - smooth(30, 90, d)) * (z < 40 ? 1 : 0.4);
  const open = smooth(19, 24, y + 3 * ragged);
  const D2 = dry[c] + 0.16 * ragged;
  const town = 1 - smooth(30, 90, Math.hypot((x - 50) / 1.4, z - 50));
  const bay = 1 - smooth(30, 70, d);
  wood[c] = clamp(
    pines * (1 - open) +
      0.35 * fbm(x, z, 38, 117) +
      0.12 -
      0.55 * town -
      (walls[c] === 1 ? 0.4 : 0) +
      (walls[c] === 3 ? 0.5 : 0) -
      1.5 * smooth(0.05, 0.4, dry[c]) -
      (r < 0.4 ? 0.6 * bay : 0),
    0,
    1,
  );
  let k = 0;
  if (!Number.isNaN(wet[c]))
    k = pool[c]
      ? noise(x / 3, z / 3, 189) > 0.4
        ? id.lakebed
        : id.mud
      : flow[c]
        ? flow[c] === 5
          ? id.moss
          : id.gravel
        : lakeOff[c] < 0
          ? lakeOff[c] > -5
            ? id.bed
            : id.lakebed
          : d > 0
            ? id.bed
            : id[
                bedCover(
                  x,
                  z,
                  y,
                  Math.max(
                    ...[c - 1, c + 1, c - W, c + W].map(n =>
                      n < 0 || n >= N || inland[n] > 0 ? 0 : (Y[n] - Y[c]) / -2,
                    ),
                  ),
                  r,
                )
              ];
  else if (crag[c] === 2 || red[c])
    k =
      red[c] === 2
        ? q < 3 + 4 * ragged
          ? id.lush
          : ragged > 0.1
            ? id.redsand
            : id.floor
        : noise(x / 5, z / 5, 159) > 0.55
          ? id.redrock2
          : id.redrock;
  else if (crag[c]) {
    const s = hash(Math.floor(x / 2), Math.floor(z / 2), 119);
    const n = y + 19 * fbm(x, z, 12, 121) + 5 * s;
    k =
      n > 42
        ? s < 0.25
          ? id.snow2
          : id.snow
        : n > 38 && s > 0.5
          ? id.snow2
          : [id.rock, id.rock2, id.scree2, id.rock][Math.floor(s * 4)];
  } else if (walls[c] === 3) k = noise(x / 3, z / 3, 191) > 0.6 ? id.wood2 : id.moss;
  else if (Math.hypot(x - SWAMP[0], z - SWAMP[1]) < 26 && bog(x, z) < 1.12 + 0.2 * ragged)
    k = noise(x / 3, z / 3, 189) > 0.55 ? id.lush : id.wood2;
  else if (walls[c] === 2 || steep[c]) {
    k = dry[c] > 0.3 ? id.redrock : noise(x / 4, z / 4, 123) > 0.5 ? id.granite : id.granite2;
  } else {
    const sandy = (1 - smooth(0.3, 0.6, r)) * 24 - d + 10 * ragged;
    const snow = y - 27 + 6 * ragged + (near8[c] < 9 ? 1 : 0);
    if (snow > 0) k = snow > 1.6 || ragged > 0.1 ? id.snow : id.snow2;
    else if (near8[c] < 7 + 7 * ragged) k = hash(x | 0, z | 0, 127) < 0.3 ? id.scree2 : id.scree;
    else if (d < 3 + 3 * ragged && r > 0.5)
      k = D2 > 0.3 ? id.redrock : hash(x >> 1, z >> 1, 129) < 0.5 ? id.scree2 : id.rock;
    else if (sandy > 6) k = ragged > 0.25 ? id.sand2 : id.sand;
    else if (sandy > -5 && r < 0.5) k = id.dune;
    else if (q < 1.6 && q > -2) k = id.gravel;
    else if (lakeOff[c] < 3.2 + 2 * ragged) k = id.sand2;
    else if (D2 > 0.72) k = ragged > 0.3 ? id.redrock2 : id.redsand;
    else if (D2 > 0.46) k = ragged > 0.05 ? id.redsand : id.straw;
    else if (D2 > 0.26) k = ragged > 0 ? id.straw : id.sage;
    else if (D2 > 0.1) k = ragged > 0.1 ? id.sage : id.heath;
    else if (Math.hypot(x + 214, z - 12) < 34 + 16 * ragged) k = ragged > 0.1 ? id.duff : id.wood2;
    else if (y + 4 * ragged > 23) {
      k = id.heath;
    } else {
      const n = wood[c] + 0.35 * ragged;
      k = n > 0.86 ? id.wood2 : n > 0.62 ? id.wood : q < 14 + 12 * ragged ? id.lush : n < 0.22 ? id.meadow : 0;
    }
  }
  const t = trail[c];
  if (t && Number.isNaN(wet[c]) && !crag[c])
    k =
      t === 1
        ? id.asphalt
        : walls[c] === 2
          ? noise(x / 3, z / 3, 123) > 0.62
            ? id.granite2
            : id.pale
          : t === 2 || t === 5
            ? y > 31 && !walls[c]
              ? id.scree
              : D2 > 0.4
                ? id.straw
                : noise(x / 2, z / 2, 131) > 0.66
                  ? id.dirt2
                  : id.dirt
            : t === 3
              ? Math.floor((x + z) / 2) & 1
                ? id.plank
                : id.plank2
              : id.ballast;
  // Sidewalks through town, and round the feet of its buildings.
  if (
    !t &&
    Number.isNaN(wet[c]) &&
    x > 44 &&
    x < 112 &&
    z > 58 &&
    z < 122 &&
    !crag[c] &&
    ((townOff[c] < 4 && z > 60) ||
      TOWN.some(s => x > s.foot[0] - 1.5 && x < s.foot[2] + 1.5 && z > s.foot[1] - 1.5 && z < s.foot[3] + 1.5))
  )
    k = (Math.floor(x / 2) + Math.floor(z / 2)) & 1 ? id.pave : id.pave2;
  // The seaside stands on sand, which thins out into the grass behind it,
  if (!t && Number.isNaN(wet[c]) && x > 60 && z > 90 && d > 0 && k !== id.pave && k !== id.pave2) {
    const e = near(HOOK, x, z).off * (inFoot(PLACES[6].foot, x, z) ? 1 : -1) + 22 * ragged + 10 * fbm(x, z, 24, 163);
    if (e > 4) k = ragged > 0.2 && e < 26 ? id.sand2 : id.sand;
    else if (e > -6 && (!k || k === id.meadow || k === id.heath)) k = id.dune;
  }
  // and the springs on their own white stone, in rings of colour.
  const hot = Math.min(...SPRINGS.map(([a, b, p]) => (Math.hypot(x - a, z - b) + 1.2 * fbm(x, z, 5, 161)) / p));
  const pale = Math.hypot((x + 98) / 1.35, z - 57) + 9 * ragged;
  if (!t && lakeOff[c] > 4 && !flow[c] && !red[c]) {
    if (hot < 0.52) k = id.blue;
    else if (hot < 0.66) k = id.ring4;
    else if (hot < 0.8) k = id.ring3;
    else if (hot < 0.93) k = id.ring2;
    else if (hot < 1.06) k = id.ring1;
    else if (pale < 22) k = id.sinter;
  }
  if (onGreen(x, z, 4) && !t && Number.isNaN(wet[c]) && !OPEN.has(k)) k = D2 > 0.26 ? id.straw : id.meadow;
  cover[c] = k;
}
// Where X marks the spot.
for (const [c, x, z] of cells([-306, -251, -294, -239])) {
  const a = Math.abs(x + 300);
  const b = Math.abs(z + 245);
  if (Math.abs(a - b) < 0.8 && a < 4.2 && inland[c] > 0) cover[c] = id.cross;
}
for (const r of ROADS) {
  if (r.kind === 'road') {
    for (let i = 0; i < r.line.length; i++) {
      if (Math.floor(i / 3) % 2) {
        const c = cellOf(r.line[i][0], r.line[i][1]);
        if (cover[c] === id.asphalt) cover[c] = id.line;
      }
    }
  }
}
{
  // The diamond: a skinned infield with its bases, home at the southwest, and a warning track.
  const [hx, hz] = [44, -4];
  for (const [c, x, z] of cells([38, -46, 88, 4])) {
    const a = x - hx;
    const b = hz - z;
    const l = Math.hypot(a, b);
    if (Number.isNaN(wet[c]) && !trail[c]) {
      if (
        l < 3.5 ||
        (a > -1 && b > -1 && l < 21 && !(a > 2 && b > 2 && a < 15 && b < 15)) ||
        (a > 0 && b > 0 && l > 37 && l < 39.5) ||
        Math.hypot(a - 9, b - 9) < 2.2
      )
        cover[c] = id.dirt;
      else if (l < 39 && a > -5 && b > -5) cover[c] = Math.floor((a + b) / 5) & 1 ? id.meadow : id.lush;
      taken[c] = 1;
    }
  }
}

// ---- Still and running water, in as few pieces as cover it. One may run on under a bank, where it does no harm.
const water = [];
const falls = [];
{
  const done = new Uint8Array(N);
  const keyOf = c => (Number.isNaN(wet[c]) ? null : wet[c] * 100 + flow[c]);
  for (let c = 0; c < N; c++) {
    const key = keyOf(c);
    if (key === null || done[c]) continue;
    const y = wet[c];
    const need = n => !done[n] && keyOf(n) === key;
    const may = n => keyOf(n) === key || (Number.isNaN(wet[n]) && Y[n] / 2 >= y);
    let x0 = c % W;
    let x1 = x0 + 1;
    let z0 = Math.floor(c / W);
    let z1 = z0 + 1;
    for (let grown = true; grown;) {
      grown = false;
      // On to the next line only if every column there may be covered and enough need it.
      const ok = (a, b, p, q) => {
        let n = 0;
        for (let k = b; k < q; k++) {
          for (let i = a; i < p; i++) {
            const m = k * W + i;
            if (!may(m)) return false;
            if (need(m)) n++;
          }
        }
        return n > 0 && n >= (p - a) * (q - b) * 0.12;
      };
      if (x1 < W && ok(x1, z0, x1 + 1, z1)) {
        x1++;
        grown = true;
      }
      if (z1 < D && ok(x0, z1, x1, z1 + 1)) {
        z1++;
        grown = true;
      }
      if (x0 > 0 && ok(x0 - 1, z0, x0, z1)) {
        x0--;
        grown = true;
      }
    }
    for (let k = z0; k < z1; k++) {
      for (let i = x0; i < x1; i++) {
        if (keyOf(k * W + i) === key) done[k * W + i] = 1;
      }
    }
    const q = [x0 - HW, z0 - HD, x1 - HW, z1 - HD, y];
    if (flow[c]) {
      const cx = (q[0] + q[2]) / 2;
      const cz = (q[1] + q[3]) / 2;
      const n = along([null, BECK, RIVER, WASH, RIO, BROOK][flow[c]], cx, cz);
      const [dx, dz] = DIR[flow[c]];
      q.push(dx, dz, Math.round(((n.pz - cz) * dx - (n.px - cx) * dz) * 100) / 100);
    }
    water.push(q);
  }
  // White water wherever a river steps down.
  for (let c = W; c < N - W; c++) {
    if (flow[c]) {
      for (const [n, dx, dz] of [
        [c + 1, 1, 0],
        [c - 1, -1, 0],
        [c + W, 0, 1],
        [c - W, 0, -1],
      ]) {
        const e = wet[c] - wet[n];
        if (e > 0.1 && e < 1) {
          const x = (c % W) + 0.5 - HW;
          const z = Math.floor(c / W) + 0.5 - HD;
          falls.push(
            [x + dx * 0.55, z + dz * 0.55, dx ? 0.34 : 1, dz ? 0.34 : 1, wet[n] - 0.05, e + 0.1].map(
              v => Math.round(v * 100) / 100,
            ),
          );
        }
      }
    }
  }
}

// ---- Trees and rocks, as thick as the maps they come from
const green = [];
const P = (piece, x, z, set, turn, y) =>
  green.push({
    piece,
    x: Math.round(x * 2) / 2,
    z: Math.round(z * 2) / 2,
    ...(y === undefined ? {} : { y }),
    ...(turn ? { turn } : {}),
    ...(set ? { set } : {}),
  });
const r1 = n => Math.round(n * 10) / 10;
const r2 = n => Math.round(n * 100) / 100;
const stood = new Uint8Array(N);
const counts = {};
/**
 * How high what stands there may be, under what goes by overhead: people on zip lines, and shots from cannons coming
 * down.
 */
const head = new Float32Array(N).fill(99);
const floorAt = (x, z) => Y[cellOf(x + 0.01, z + 0.01)] / 2;
for (const s of SITES) {
  if (s.to) {
    const [X, Z, floor = floorAt(X, Z)] = s.to;
    if (s.piece === 'circus-cannon') {
      for (const [c, x, z] of cells([X - 9, Z - 9, X + 9, Z + 9])) {
        const l = Math.hypot(x - X, z - Z);
        if (l < 9) head[c] = Math.min(head[c], l < 4.5 ? 0 : (l - 4) * 1.5);
      }
      continue;
    }
    if (s.piece !== 'zip-tower') continue;
    const [ax, az] = spin(0, 1.5, s.turn);
    overhead({ x: s.x + ax, y: floorAt(s.x, s.z) + s.set.h, z: s.z + az }, { x: X, y: floor, z: Z });
  }
}
// The rig has a line of its own, off a board on its derrick.
for (const s of bed.flats) {
  if (s.to) {
    const [X, Z] = s.to;
    const floor = floorAt(X, Z) + 0.3;
    const [ax, az] = spin(1.6, -3, s.turn);
    const [dx, dz] = spin(X - s.x, Z - s.z, 4 - s.turn);
    s.set = { x: dx, y: Math.round((floor - s.deck) * 100) / 100, z: dz };
    overhead({ x: s.x + ax, y: s.deck + 13, z: s.z + az }, { x: X, y: floor, z: Z });
  }
}
function overhead(a, b) {
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  for (let d = 0; d < l; d++) {
    const p = hanging(a, b, d / l);
    for (const [c, x, z] of cells([p.x - 3.5, p.z - 3.5, p.x + 3.5, p.z + 3.5])) {
      if (Math.hypot(x - p.x, z - p.z) < 3.5) head[c] = Math.min(head[c], Math.max(0, p.y - 2.4 - Y[c] / 2));
    }
  }
}
/** How high each thing that grows is, from how it is set, if that is over a man's height. */
const TALL = {
  fir: s => s.h,
  larch: s => s.h,
  birch: s => s.h,
  snag: s => s.h,
  'stone-pine': s => s.h,
  'italian-cypress': s => s.h,
  'coconut-palm': s => s.h + 1,
  'twisted-tree': s => s.h,
  hoodoo: s => s.h,
  sequoia: s => s.h,
  'giant-mushrooms': s => s.h,
  tree: s => 5 * (s.k ?? 1),
  maple: s => 6 * (s.k ?? 1),
  willow: s => 6.5 * (s.k ?? 1),
  sakura: () => 6,
  'apple-tree': s => 4 * (s.k ?? 1),
  cottonwood: s => 8 * (s.k ?? 1),
  'dwarf-pine': s => 3 * (s.k ?? 1),
  'boulder-pile': () => 5,
  'climbable-butte': () => 5,
  'tall-stalks': s => (s.look === 'bamboo' ? 7 : 2.5),
  'pole-line': () => 8,
};
const tall = (piece, set = {}) => TALL[piece]?.(set) ?? 2.4;
const under = (x, z, h) => {
  const r = h > 4 ? 4 : 1;
  for (const [c] of cells([x - r, z - r, x + r, z + r])) {
    if (head[c] < h) return false;
  }
  return true;
};
const free = (x, z, r, slope = 1) => {
  const c0 = cellOf(x, z);
  for (const [c] of cells([x - r, z - r, x + r, z + r])) {
    if (
      stood[c] ||
      trail[c] ||
      !Number.isNaN(wet[c]) ||
      crag[c] ||
      taken[c] === 1 ||
      taken[c] === 2 ||
      Math.abs(Y[c] - Y[c0]) > slope * 2 ||
      roadOff[c] < 1
    )
      return false;
  }
  return true;
};
for (let c = 0; c < N; c++) {
  if (built[c]) stood[c] = 1;
}
for (const s of SITES) {
  for (const [c] of cells(
    s.legs || !s.flat ? [0, 0, 0, 0] : [s.foot[0] - 1, s.foot[1] - 1, s.foot[2] + 1, s.foot[3] + 1],
  ))
    stood[c] = 1;
}
const stand = (x, z, r) => {
  for (const [c] of cells([x - r, z - r, x + r, z + r])) stood[c] = 1;
};
// Room round what stands on legs too, at the foot of a ladder, and to walk out of every door.
for (const s of SITES) {
  if (s.keep) {
    for (const [x, z, r] of s.keep) stand(s.x + x, s.z + z, r);
  } else if (!s.flat && !s.legs && Number.isFinite(s.foot[0])) {
    for (const [c] of cells([s.foot[0] - 1, s.foot[1] - 1, s.foot[2] + 1, s.foot[3] + 1])) stood[c] = 1;
  }
}
for (const s of SITES) {
  if (retired(s)) continue;
  for (const [i, side] of ['s', 'west', 'n', 'e'].entries()) {
    for (const [at, w, sill] of (v => (Array.isArray(v) ? v : []))(
      s.set?.[side] ?? pieceOf(s.piece).fields[side]?.is,
    )) {
      if (!sill) {
        // From the wall out through its porch, and three metres on.
        const [ux, uz] = spin(0, 1, i + s.turn);
        const out = Math.max(
          ...[
            [s.foot[0], s.foot[1]],
            [s.foot[2], s.foot[3]],
          ].map(([x, z]) => (x - s.x) * ux + (z - s.z) * uz),
        );
        const along = i % 2 ? [0, at] : [at, 0];
        const [ox, oz] = spin(...along, s.turn);
        for (let d = 1; d < out + 3; d++) stand(s.x + ox + ux * d, s.z + oz + uz * d, w / 2 + 0.4);
      }
    }
  }
}
// Nor in front of a shed or a stand, or whatever is in it is boxed in.
// Trees lower down the slope would hang over a track that goes back and forth across it.
for (const r of ROADS) {
  if (r.even) {
    for (const [x, z] of r.line) stand(x, z, 4);
  }
}
for (const s of SITES) {
  if (s.piece === 'golf-cart-stand' || s.piece === 'buggy-shed') {
    const [ux, uz] = spin(0, 1, s.turn);
    for (let d = 4; d < 20; d += 2) stand(s.x + ux * d, s.z + uz * d, 3.6);
  }
}
for (const s of SITES) {
  if (s.piece === 'cable-station') {
    const [ux, uz] = spin(0, 1, s.turn);
    for (const way of [-1, 1]) {
      for (let d = 4; d < 17; d += 2) stand(s.x + ux * d * way, s.z + uz * d * way, 3.6);
    }
  }
}
// Caves, each to somewhere else. A floor of null is the ground's own at that mouth. Nothing grows in a mouth, nor where
// one is open to the sky.
const CAVES = [
  // Through the west massif under the snow, from the lodge's back door to the temple's forest.
  {
    look: 'ice',
    seed: 3,
    keys: [
      [-198, null, -152, 3, 3],
      [-206, 25.5, -153, 3, 3.5],
      [-216, 25, -150, 4, 4],
      [-228, 24, -157, 13, 8],
      [-240, 22, -154, 3.4, 4],
      [-249, 19.5, -147, 6, 5],
      [-257, 17, -146, 3.4, 3.5],
      [-266, null, -148, 4, 3.5],
    ],
  },
  // In behind the tall fall, and up to the pass.
  {
    look: 'rock',
    seed: 11,
    keys: [
      [-152, null, -134, 5, 5],
      [-152, 11, -141, 4.4, 5],
      [-149, 11.5, -149, 10, 7],
      [-139, 13.5, -156, 3.4, 4],
      [-130, 15.5, -160, 5, 4],
      [-122, 17, -160, 3.2, 3],
      [-117, null, -159, 3, 3],
    ],
  },
  // The smugglers' way, from their cove to the hollow where the great mushrooms are.
  {
    look: 'glow',
    seed: 7,
    vines: 1,
    keys: [
      [-133, null, -213, 3.4, 3.5],
      [-124, 1.5, -211, 3.4, 4],
      [-114, 1.5, -217, 12, 7],
      [-104, 2.5, -224, 3.6, 4],
      [-96, 3.5, -230, 5, 4],
      [-87, null, -233, 3.4, 3],
    ],
  },
  // The old workings, from the back of the mine under the mesa to the hidden pool.
  {
    look: 'mine',
    seed: 5,
    keys: [
      [-14, null, 230, 4, 3],
      [-7, 14, 232, 4, 3],
      [5, 12, 226, 9, 5],
      [18, 10.5, 216, 3.6, 3.2],
      [28, 9.5, 208, 3.6, 3.2],
      [34, 9.5, 199, 3.4, 3.2],
      [36, null, 190, 3.4, 3.5],
    ],
  },
  // From the gorge up to the ring of stones, behind ivy.
  {
    look: 'rock',
    seed: 17,
    vines: 2,
    keys: [
      [76, null, -150, 3, 3],
      [84, 5.5, -152, 3.2, 3.2],
      [92, 8.8, -152, 6, 3.6],
      [99, 12, -157, 3, 2.6],
      [107, null, -158, 3, 2.5],
    ],
  },
];
/**
 * One to swim: from the bay right through the headland under the lighthouse road to the sea on the other side, with a
 * hall in the middle to come up in.
 */
const DIVE = [
  [238, -6, -16, 5, 4.5],
  [246, -5.5, -16, 4.5, 4],
  [255, -4, -17, 4.5, 4],
  [262, -1.5, -18, 8, 6.5, 1],
  [270, 0.5, -18, 12, 7, 1],
  [278, -1.5, -16, 6, 5, 1],
  [288, -5, -14, 4.5, 4],
  [298, -6, -13, 5, 4.5],
  [305, -6.5, -13, 5, 4.5],
];
for (const { keys, look, seed: s, vines } of CAVES) {
  for (const q of keys) q[1] ??= Y[cellOf(q[0] + 0.01, q[2] + 0.01)] / 2;
  const line = keys.map(q => [q[0], q[2], q[1], q[3], q[4]]);
  for (const [c, x, z] of cells(boxOf(line, 9))) {
    const n = near(line, x, z);
    const f = lerp(n.p[2], n.q[2], n.u);
    if (n.off < lerp(n.p[3], n.q[3], n.u) / 2 + 2.5 && Y[c] / 2 > f - 1 && Y[c] / 2 < f + lerp(n.p[4], n.q[4], n.u) + 2)
      stood[c] = 1;
  }
  for (const e of [keys[0], keys[keys.length - 1]]) stand(e[0], e[2], 3.5);
  for (let i = 1; i < keys.length; i++) {
    const l = Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][2] - keys[i - 1][2]);
    const g = Math.abs(keys[i][1] - keys[i - 1][1]) / l;
    if (g > 0.38) console.log('STEEP CAVE', look, i, g.toFixed(2), keys[i - 1].join(), keys[i].join());
  }
  P('cave', 0, 0, { keys, look, seed: s, ...(vines ? { vines } : {}) }, 0, -Y[cellOf(0.01, 0.01)] / 2);
}
P('sea-cave', 0, 0, { keys: DIVE, sea: SEA, seed: 3 }, 0, -floorAt(0, 0));
// Furnish the dug floor, which steps down a square at a time and can be below the cave's centreline.
const caves = new Kit({ name: 'Cave floors', w: W, d: D });
caves.form(0, (x, z) => floorAt(x, z));
for (const p of green) {
  if (p.piece === 'cave' || p.piece === 'sea-cave')
    caves.placed(0, 0, 0, 0, () => pieceOf(p.piece).build(caves, p.set));
}
for (const s of SITES) {
  if (s.to) {
    // Measured from its own foot, the way it faces.
    const [X, Z, floor = floorAt(X, Z) + (s.piece === 'zip-tower' ? 0.3 : 0)] = s.to;
    let [dx, dz] = [X - s.x, Z - s.z];
    for (let i = 0; i < s.turn; i++) [dx, dz] = [dz, -dx];
    s.set = { ...s.set, x: dx, y: floor - (s.deck ?? floorAt(s.x, s.z)), z: dz };
  }
  const y = s.cave ? caves.height(s.x, s.z) - floorAt(s.x, s.z) + (s.piece === 'lantern' ? 0.2 : 0) : s.y;
  const set =
    s.piece !== 'boardwalk-coaster'
      ? s.set
      : {
          ...s.set,
          clear: ROADS.filter(q => q.kind === 'walk')
            .flatMap(q =>
              q.line
                .filter((_, i) => i % 2 === 0)
                .map(([x, z]) => [Math.round((x - s.x) * 10) / 10, Math.round((z - s.z) * 10) / 10]),
            )
            .filter(([x, z]) => Math.abs(x) < 95 && Math.abs(z) < 70),
        };
  green.push({
    piece: s.piece,
    x: s.x,
    z: s.z,
    ...(y === undefined ? {} : { y }),
    ...(s.turn ? { turn: s.turn } : {}),
    ...(set ? { set } : {}),
    foot: s.foot,
    deck: s.deck,
  });
}
// The wires along the park road, rail where there is a drop beside it, and signs by it.
for (const [r, side, from, to] of [
  [ROADS[0], -1, 6, 0.62],
  [ROADS[1], -1, 8, 1],
  [ROADS[2], 1, 12, 1],
]) {
  const keys = [];
  let run = 99;
  for (let i = from; i < r.line.length * to - 4; i++) {
    const [a, b] = r.line[i];
    const [p, q] = r.line[i + 1];
    const l = Math.hypot(p - a, q - b) || 1;
    run += l;
    if (run < 21) continue;
    for (const off of [5.4, 6.4, 7.6, 4.6]) {
      const x = Math.round((a + ((side * (q - b)) / l) * off) * 2) / 2;
      const z = Math.round((b - ((side * (p - a)) / l) * off) * 2) / 2;
      let ok = true;
      for (const [c] of cells([x - 0.6, z - 0.6, x + 0.6, z + 0.6])) {
        if (stood[c] || trail[c] || !Number.isNaN(wet[c]) || crag[c]) ok = false;
      }
      if (ok) {
        keys.push([x, z]);
        stand(x, z, 1);
        run = 0;
        break;
      }
    }
  }
  const [x, z] = keys[0];
  green.push({ piece: 'pole-line', x, z, set: { keys: keys.map(k => [k[0] - x, k[1] - z]), h: 7 } });
}
{
  let sign = 0;
  let mile = 0;
  for (const r of ROADS) {
    if (r.kind === 'road') {
      for (const s of [-1, 1]) {
        if (s < 0) sign++;
        const at = (i, off) => {
          const [a, b] = r.line[i];
          const [p, q] = r.line[i + 1];
          const l = Math.hypot(p - a, q - b) || 1;
          return [a + ((s * (q - b)) / l) * off, b - ((s * (p - a)) / l) * off];
        };
        let keys = [];
        let run = s < 0 ? 60 : 15;
        const end = () => {
          if (keys.length > 1) {
            const [x, z] = keys[0];
            green.push({ piece: 'guard-rail', x, z, set: { keys: keys.map(k => [r2(k[0] - x), r2(k[1] - z)]) } });
          }
          keys = [];
        };
        for (let i = 1; i < r.line.length - 2; i++) {
          const [x, z] = at(i, r.w / 2 + 0.75).map(v => Math.round(v * 2) / 2);
          const here = Y[cellOf(...at(i, 0))];
          const fall = here - Math.min(...[2.5, 4, 5.5].map(o => Y[cellOf(...at(i, r.w / 2 + o))]));
          const c = cellOf(x, z);
          run += Math.hypot(r.line[i + 1][0] - r.line[i][0], r.line[i + 1][1] - r.line[i][1]);
          if (fall >= 5 && !stood[c] && !trail[c] && Number.isNaN(wet[c])) {
            if (!keys.length || Math.hypot(x - keys.at(-1)[0], z - keys.at(-1)[1]) > 4) keys.push([x, z]);
            stood[c] = 1;
            continue;
          }
          end();
          if (run < 92 || stood[c] || trail[c] || !Number.isNaN(wet[c]) || (x > 40 && z > 56)) continue;
          const dx = r.line[i + 1][0] - r.line[i][0];
          const dz = r.line[i + 1][1] - r.line[i][1];
          const of =
            sign++ % 3 === 2 ? String(1 + (mile++ % 6)) : ['bend', 'deer', 'bear', 'rocks', 'deer', 'bend'][sign % 6];
          green.push({
            piece: 'road-sign',
            x,
            z,
            set: { of },
            turn: Math.abs(dx) > Math.abs(dz) ? (s * dx > 0 ? 1 : 3) : s * dz > 0 ? 2 : 0,
          });
          stand(x, z, 0.8);
          run = 0;
        }
        end();
      }
    }
  }
}
// Ivy on the damp cliffs, most of it in the gorge.
{
  let n = 0;
  const wall = (c, d) => Y[c + d] - Y[c];
  for (const [c, x, z] of cells()) {
    if (inland[c] < 2 || dry[c] > 0.05 || Y[c] > 50 || set[c]) continue;
    const gorge = Math.hypot(x - 80, z + 156) < 34 && x < 106;
    for (const [d, turn, t] of [
      [-W, 0, 1],
      [1, 1, W],
      [W, 2, 1],
      [-1, 3, W],
    ]) {
      const up = wall(c, d);
      if (
        up < 7 ||
        hash(x | 0, z | 0, 221 + turn) > (gorge ? 0.16 : walls[c + d] || stack[c + d] ? 0.035 : 0.02) ||
        ![-1, 1].every(s => Math.abs(wall(c + s * t, d) - up) < 3) ||
        !Number.isNaN(wet[c + d])
      )
        continue;
      const h = Math.min(up, wall(c + t, d), wall(c - t, d)) / 2;
      const X = turn === 1 ? Math.floor(x) + 1 : turn === 3 ? Math.floor(x) : x;
      const Z = turn === 0 ? Math.floor(z) : turn === 2 ? Math.floor(z) + 1 : z;
      green.push({
        piece: 'ivy',
        x: X,
        z: Z,
        // The east and south edges stand on the high side of the drop. Hang the ivy from the cliff top either way.
        y: Y[c + d] / 2 - Math.min(14, h) - floorAt(X, Z),
        ...(turn ? { turn } : {}),
        set: { w: 3, h: Math.min(14, h), seed: n++ % 40 },
      });
    }
  }
  counts.ivy = n;
}
let seed = 5;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};
for (const [i, [x, z]] of GROVE.entries()) {
  P(
    'sequoia',
    x,
    z,
    {
      h: [34, 30, 32, 28, 31, 29, 33][i % 7],
      ...((i > 4 && i % 3 === 0) || i === 7 ? { through: true } : {}),
      ...(i === 5 || i === 9 ? { deck: true } : {}),
    },
    i % 2 && i !== 7 ? 1 : 0,
  );
  stand(x, z, 4.6);
}
for (let i = 0, got = 0; i < 700 && got < 34; i++) {
  const a = rnd(0, 6.283);
  const l = Math.sqrt(rnd()) * 22;
  const x = Math.round(AMPHI[0] + Math.cos(a) * l);
  const z = Math.round(AMPHI[1] + Math.sin(a) * l);
  const c = cellOf(x, z);
  if (roadOff[c] < 2.5 || red[c] || !free(x, z, 2.2, 2) || !under(x, z, 12)) continue;
  P('hoodoo', x, z, { h: r1(rnd(4.5, 11)), seed: Math.floor(rnd(0, 99)) });
  stand(x, z, 1.6);
  got++;
}
const ARCHES = [
  [-84, 178, 14, 9, 0],
  [-54, 193, 10, 7, 1],
  [-61, 92, 11, 7, 0],
  [246, -80, 14, 9, 0, 'grey'],
];
for (const [x, z, w, h, t, look] of ARCHES) {
  const set = { w, h, ...(look ? { look } : {}) };
  P('rock-arch', x, z, set, t);
  // w is the opening. Reserve the piers too, so trees and solo starts stay clear of the rock.
  const [a, b, u, v] = baseOf({ piece: 'rock-arch', turn: t, set });
  for (const [c] of cells([x + a, z + b, x + u, z + v])) stood[c] = 1;
  stand(x, z, w / 2 + 2);
}
for (const [x, z] of SPRINGS)
  P('steam', x, z, undefined, 0, Math.round((10.3 - Y[cellOf(x + 0.01, z + 0.01)] / 2) * 100) / 100);
P('launch-geyser', GEYSER[0], GEYSER[1], { up: 50 });
stand(...GEYSER, 4);
// Each part of the island has woods of its own, so that anyone can tell where they are by what grows there. How thick
// the trees are, what they are and
// how many of each, then what comes up between them: how much of that there is, and what. A thicket or a stand of
// bracken can be walked into to hide.
const any = a => a[Math.floor(rnd(0, a.length))];
const sd = () => Math.floor(rnd(0, 30));
const k = (a, b) => ({ k: r1(rnd(a, b)) });
const hi = (a, b) => ({ h: r1(rnd(a, b)) });
const shrub =
  (look, big = 1) =>
  () => ({ look, w: r1(rnd(2, 3.4) * big), d: r1(rnd(1.8, 2.8) * big), seed: sd() });
const T = {
  fir: ['fir', 1.5, () => hi(7.5, 14)],
  larch: ['larch', 1.5, () => hi(7, 12)],
  tree: ['tree', 1.5, () => k(1.1, 1.8)],
  birch: ['birch', 1.2, () => ({ ...hi(7, 12), seed: sd() })],
  gold: ['birch', 1.2, () => ({ ...hi(7, 12), seed: sd(), gold: true })],
  maple: ['maple', 1.7, () => ({ ...k(1.1, 2), c: any(['red', 'orange', 'orange', 'gold', 'red']), seed: sd() })],
  green: ['maple', 1.7, () => ({ ...k(1.2, 2), c: 'green', seed: sd() })],
  willow: ['willow', 2.6, () => ({ ...k(0.9, 1.3), seed: sd() })],
  snag: ['snag', 1, () => ({ ...hi(5, 10), seed: sd() })],
  twisted: ['twisted-tree', 1.6, () => ({ look: any(['haunted', 'bleached']), ...hi(6, 10) })],
  sakura: ['sakura', 2.6],
  apple: ['apple-tree', 2, () => k(1, 1.5)],
  pine: ['stone-pine', 1.5, () => hi(6, 10)],
  dwarf: ['dwarf-pine', 1.3, () => k(0.8, 1.4)],
  cypress: ['italian-cypress', 1, () => hi(6, 11)],
  stump: ['stump', 1.1, () => k(0.7, 1.6)],
  log: ['fallen-log', 3.2],
  mossy: ['boulder', 1.6, () => ({ n: r1(rnd(0.8, 1.7)), look: 'mossy' })],
  granite: ['boulder', 1.6, () => ({ n: r1(rnd(0.8, 1.8)), look: 'granite' })],
  bracken: ['bracken', 1.2, () => ({ ...k(0.9, 1.5), seed: sd() })],
  bramble: ['thicket', 1.7, shrub('bramble')],
  laurel: ['thicket', 1.7, shrub('laurel')],
  hazel: ['thicket', 1.7, shrub('hazel')],
  autumn: ['thicket', 1.7, shrub('autumn')],
  juniper: ['thicket', 1.6, shrub('juniper')],
  sea: ['thicket', 1.7, shrub('sea')],
  sage: ['thicket', 1.5, shrub('sage')],
  reeds: ['tall-stalks', 1.6, () => ({ look: 'reeds', w: r1(rnd(2.4, 4)), d: r1(rnd(2, 3)), seed: sd() })],
  bamboo: ['tall-stalks', 2.8, () => ({ look: 'bamboo', w: r1(rnd(4, 6)), d: r1(rnd(4, 6)), seed: sd() })],
  shrooms: ['giant-mushrooms', 2.6, () => ({ c: any(['red', 'blue', 'gold']), h: r1(rnd(2.6, 4)), seed: sd() })],
};
const WOODS = {
  // Dark spruces and grey snags in the salt wind.
  north: [
    0.8,
    { fir: 9, larch: 2, snag: 1.2, dwarf: 1 },
    0.4,
    { juniper: 5, bracken: 4, granite: 2, stump: 1, log: 0.7 },
  ],
  // White birches round the camp, with the light coming down between them.
  birch: [0.66, { birch: 9, tree: 2, green: 2, fir: 1 }, 0.42, { hazel: 5, bracken: 3, stump: 1, mossy: 1, log: 0.6 }],
  maples: [
    0.85,
    { maple: 9, gold: 4, fir: 1 },
    0.42,
    { autumn: 5, hazel: 2, bracken: 2, stump: 1.6, mossy: 1, log: 0.8 },
  ],
  // It rains on the west shore from one year to the next.
  rain: [
    0.75,
    { fir: 5, green: 3, snag: 1, twisted: 0.6 },
    0.62,
    { bracken: 8, laurel: 5, bamboo: 1.6, mossy: 2, log: 1, shrooms: 0.35 },
  ],
  grove: [0.12, { fir: 1 }, 0.4, { bracken: 7, laurel: 1.5, log: 0.8, stump: 0.4 }],
  // The big trees' lower slopes, down to the west cove.
  slope: [
    0.68,
    { fir: 5, green: 3, larch: 2, tree: 1 },
    0.44,
    { bracken: 4, bramble: 3, laurel: 2, stump: 1, mossy: 1, log: 0.7 },
  ],
  downs: [0.2, { sakura: 3, apple: 2, tree: 2, cypress: 1.4 }, 0.26, { laurel: 5, hazel: 2, bramble: 1, mossy: 0.8 }],
  shore: [0.5, { willow: 4, birch: 3, tree: 2, fir: 1.5 }, 0.36, { reeds: 3, hazel: 3, bracken: 3, mossy: 0.8 }],
  swamp: [0.4, { willow: 5, snag: 2, twisted: 2.4 }, 0.6, { reeds: 8, bracken: 3, bramble: 1, log: 0.4 }],
  mushrooms: [0.4, { fir: 4, twisted: 2.6, snag: 1 }, 0.5, { shrooms: 4, bracken: 5, bramble: 1, stump: 0.8 }],
  // Fields and hedgerows wherever nothing else is said.
  fields: [0.13, { tree: 5, green: 3, apple: 1 }, 0.2, { bramble: 5, hazel: 4, mossy: 1.2, stump: 0.6 }],
  south: [0.2, { pine: 4, cypress: 2, tree: 2 }, 0.28, { laurel: 3, sea: 3, bramble: 1.5, granite: 0.8 }],
  dunes: [0.02, { pine: 1 }, 0.24, { sea: 6, granite: 1 }],
};
const woodsAt = (x, z, c) => {
  const a = x + 14 * fbm(x, z, 24, 201);
  const b = z + 14 * fbm(x, z, 24, 202);
  const y = Y[c] / 2;
  if (Math.hypot(x - SWAMP[0], z - SWAMP[1]) < 19) return 'swamp';
  if (rocky[c] < 0.45 && inland[c] < 26 && y < 4) return 'dunes';
  if (Math.hypot(a + 82, b + 238) < 26) return 'mushrooms';
  if (Math.hypot(a + 216, b - 14) < 44) return 'grove';
  if (a < -248 && b < 0) return 'rain';
  if (a > 128 && b < -106) return 'maples';
  if (lakeOff[c] < 22 || (bank[c] < 11 && y < 14)) return 'shore';
  if ((a > -48 && a < 128 && b < -160) || (a > 236 && b < 60) || (a < -160 && b < -170)) return 'north';
  if (a > -24 && a < 80 && b < -52) return 'birch';
  if (a < -120 && b > 160) return 'downs';
  if (a < -120 && b > -60 && b < 110) return 'slope';
  if (b > 110) return 'south';
  return y > 9 && b < 0 ? 'slope' : 'fields';
};
const drawn = lot => {
  let q = rnd(
    0,
    Object.values(lot).reduce((s, v) => s + v, 0),
  );
  for (const [n, v] of Object.entries(lot)) {
    if ((q -= v) <= 0) return n;
  }
  return Object.keys(lot)[0];
};
const plant = (name, x, z, slope) => {
  const [piece, r, set] = T[name];
  if (!free(x, z, r, slope) || (!LIGHT.has(piece) && onGreen(x, z, r + 4))) return false;
  const is = set?.();
  if (!under(x, z, tall(piece, is))) return false;
  P(piece, x, z, is, Math.floor(rnd(0, 4)));
  stand(x, z, r + 0.5);
  counts[name] = (counts[name] ?? 0) + 1;
  return true;
};
{
  // First the big rocks and the great dead trees, no two near each other nor near anything built.
  const at = SITES.map(s => [s.x, s.z]);
  for (let i = 0; i < 6000; i++) {
    const x = rnd(-300, 300);
    const z = rnd(-262, 262);
    const c = cellOf(x, z);
    const y = Y[c] / 2;
    const D2 = dry[c];
    if (inland[c] < 9 || !Number.isNaN(wet[c]) || y > 27 || at.some(([a, b]) => Math.hypot(a - x, b - z) < 21))
      continue;
    const here = woodsAt(x, z, c);
    const [piece, r, set] =
      D2 > 0.3
        ? any([
            ['boulder-pile', 4.6, { look: 'red', seed: sd() }],
            ['climbable-butte', 4, { h: 3.5 }],
            ['boulder-pile', 4.6, { look: 'red', seed: sd() }],
          ])
        : here === 'dunes'
          ? ['boulder-pile', 4.6, { look: 'granite', seed: sd() }]
          : any([
              ['boulder-pile', 4.6, { look: here === 'north' || here === 'south' ? 'granite' : 'mossy', seed: sd() }],
              ['boulder-pile', 4.6, { look: here === 'north' ? 'granite' : 'mossy', seed: sd() }],
              ['hollow-log', 5.6, { l: 10, seed: sd() }],
              here === 'fields' || here === 'downs' ? ['drystone-wall', 5] : ['stump', 2, { k: 2.1 }],
            ]);
    if (!free(x, z, r, 1.1) || !under(x, z, tall(piece, set)) || (!LIGHT.has(piece) && onGreen(x, z, r + 4))) continue;
    P(piece, x, z, set, Math.floor(rnd(0, 4)));
    stand(x, z, r + 0.3);
    at.push([x, z]);
    counts.big = (counts.big ?? 0) + 1;
  }
}
for (let gz = -HD + 6; gz < HD - 6; gz += 4.4) {
  for (let gx = -HW + 6; gx < HW - 6; gx += 4.4) {
    const x = gx + rnd(-1.8, 1.8);
    const z = gz + rnd(-1.8, 1.8);
    const c = cellOf(x, z);
    const y = Y[c] / 2;
    const d = inland[c];
    const roll = rnd();
    const r = rocky[c];
    const D2 = dry[c];
    const n3 = noise(x / 22, z / 22, 137);
    if (d < 4 || !Number.isNaN(wet[c])) continue;
    let kind = null;
    let set;
    let rad = 1.5;
    if (D2 > 0.3) {
      // Sage and boulders to hide behind, thicker in some places than others, and cottonwoods down by the water.
      if (bank[c] < 9 && red[c] === 2 && roll < 0.32) {
        kind = 'cottonwood';
        set = { k: r1(rnd(1, 1.5)) };
        rad = 1;
      } else if (roll < 0.14 + 0.2 * n3) {
        kind = 'sagebrush';
        set = { k: r1(rnd(0.9, 1.7)) };
        rad = 1;
      } else if (roll < 0.24 + 0.36 * n3) {
        plant('sage', x, z);
        continue;
      } else if (roll > (red[c] === 2 ? 0.88 : 0.905)) {
        kind = 'boulder';
        set = { n: r1(rnd(0.9, 1.9)) };
        rad = 1.5;
      } else if (roll > 0.82) {
        kind = 'tall-stalks';
        set = { look: 'straw', w: r1(rnd(2, 4)), d: r1(rnd(2, 3)), seed: sd() };
        rad = 1.4;
      } else if (roll > 0.76 && D2 > 0.6) kind = 'cactus';
      else if (roll > 0.76 && D2 < 0.6) {
        kind = 'stone-pine';
        set = hi(5, 7.5);
      }
    }
    // Palms only on the warm south beaches.
    else if (d < 46 && r < 0.45 && d > 9 && z > 86) {
      if (roll < 0.11) {
        kind = 'coconut-palm';
        set = { h: r1(rnd(5.5, 8.5)) };
      } else if (roll < 0.22 && d > 14) {
        plant('sea', x, z);
        continue;
      }
    } else if (y > 27) {
      if (roll < 0.05) {
        kind = 'boulder';
        set = { n: r1(rnd(0.9, 1.7)), look: 'granite' };
      } else if (roll < 0.08) {
        kind = 'dwarf-pine';
        set = { k: r1(rnd(0.8, 1.3)) };
      } else if (roll < 0.14 && walls[c] !== 2) {
        kind = 'fir';
        set = { h: r1(rnd(6, 8)) };
      }
    } else {
      // The woods open out into glades, and what grows under them stands in clumps with ways between.
      const [thick, trees, much, low] = WOODS[woodsAt(x, z, c)];
      const glade = smooth(0.24, 0.46, noise(x / 19, z / 19, 203));
      const clump = smooth(0.3, 0.62, noise(x / 8, z / 8, 205));
      const tries = (lot, share) => {
        if (rnd() < share) {
          for (let i = 0; i < 5; i++) {
            if (plant(drawn(lot), gx + rnd(-2.6, 2.6), gz + rnd(-2.6, 2.6), 1.5)) break;
          }
        }
      };
      if (near8[c] > 3) tries(trees, thick * (0.3 + 0.9 * glade) * (walls[c] === 1 ? 0.5 : 1));
      tries(low, much * (0.25 + clump));
      continue;
    }
    if (!kind || !free(x, z, rad) || !under(x, z, tall(kind, set))) continue;
    P(kind, x, z, set);
    stand(x, z, rad + 0.6);
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
}
// Thick beside the tracks, so that a bend is a bend: nobody sees along one from end to end.
for (const r of ROADS) {
  if (r.kind === 'dirt' || r.kind === 'trail' || r === ROADS[0] || r === ROADS[2] || r === ROADS[3]) {
    for (let i = 3; i < r.line.length - 3; i += 2) {
      for (const s of [-1, 1]) {
        const [a, b] = r.line[i];
        const [p, q] = r.line[i + 1];
        const l = Math.hypot(p - a, q - b) || 1;
        const off = r.w / 2 + 2.1 + rnd(0, 2.2);
        const x = a + ((s * (q - b)) / l) * off;
        const z = b - ((s * (p - a)) / l) * off;
        const c = cellOf(x, z);
        if (
          noise(x / 11, z / 11, 207) < (r.kind === 'road' ? 0.52 : 0.4) ||
          inland[c] < 4 ||
          !Number.isNaN(wet[c]) ||
          Y[c] > 54 ||
          red[c]
        )
          continue;
        if (dry[c] > 0.3) {
          if (rnd() < 0.4) plant('sage', x, z);
          continue;
        }
        const [, , , low] = WOODS[woodsAt(x, z, c)];
        plant(drawn(low), x, z);
      }
    }
  }
}
for (let i = 0; i < 2400 && (counts.flowers ?? 0) < 34; i++) {
  const x = rnd(-300, 300);
  const z = rnd(-260, 260);
  const c = cellOf(x, z);
  const y = Y[c] / 2;
  if (inland[c] > 16 && y > 2.5 && y < 28 && dry[c] < 0.1 && !onGreen(x, z, 5) && free(x, z, 2.2, 2)) {
    P('flower-meadow', Math.round(x), Math.round(z), {
      w: 5,
      d: 5,
      seed: i % 30,
      mix: ['alp', 'arnica', 'gentian'][i % 3],
    });
    stand(x, z, 3);
    counts.flowers = (counts.flowers ?? 0) + 1;
  }
}
for (const f of FALLS) {
  const bx = Math.round(f.x);
  const bz = Math.round(f.z);
  const g = Y[cellOf(bx + 0.01, bz + 0.01)] / 2;
  P(
    'waterfall',
    bx,
    bz,
    { h: Math.round((f.hi - f.lo) * 2) / 2, w: f.w, mist: false },
    f.dir === 's' ? 0 : 3,
    Math.round((f.lo - g) * 100) / 100,
  );
}
// Bridges. The covered one stands where the park road goes over the river to town.
const crossings = [];
for (const o of over) {
  const { ax, l, X: x, Z: z } = o;
  const covered = Math.hypot(o.x - 35, o.z - 31) < 8;
  // Nobody starts on a bridge, nor half in its railing.
  {
    const a = l / 2 + 1;
    const b = (covered ? 8 : o.w + 0.5) / 2 + 1;
    for (const [c] of cells(ax ? [x - a, z - b, x + a, z + b] : [x - b, z - a, x + b, z + a])) stood[c] = 1;
  }
  // At Thunder Peaks the road turns south just over the waterfall. Stop the rails before the bend.
  const bend = x === -151 && z === -156 ? 4 : 0;
  crossings.push({
    piece: covered ? 'park-covered-bridge' : 'log-bridge',
    x: x + bend / 2,
    z,
    set: { l: l - bend, w: covered ? 8 : o.w + 0.5 },
    ...(ax ? {} : { turn: 1 }),
    deck: Math.round(o.y * 2) / 2,
  });
}
green.push(...crossings);

{
  // The trestle, over as much of the canyon as the railroad would have to climb down into.
  const r = ROADS.find(q => q.kind === 'rail');
  const y = Math.round(r.y[r.gap[0] + 1] * 2) / 2;
  const [z1, z0] = r.gap.map((i, n) => Math.round(r.line[i][1] / 2) * 2 + (n ? -1 : 1));
  const m = (z0 + z1) / 2;
  P('canyon-trestle', -12, m, { l: z1 - z0 }, 1, y - Y[cellOf(-11.99, m + 0.01)] / 2);
  // Track either side of it, to the mine and to the end of the line behind the diner.
  for (const part of [
    r.line.filter(p => p[1] >= z1 - 0.5 && p[1] < 212),
    r.line.filter(p => p[1] <= z0 + 0.5 || p[0] > -7),
  ]) {
    const [x, z] = part[0].map(Math.round);
    P('railroad', x, z, { keys: part.map(p => [Math.round((p[0] - x) * 10) / 10, Math.round((p[1] - z) * 10) / 10]) });
  }
  console.log('trestle', z0, z1, 'deck', y, 'over', Y[cellOf(-12, m)] / 2);
}

// Lamps down both sides of the walks and of the road through town, with benches between them.
for (const r of ROADS) {
  if (r.kind !== 'walk' && r !== ROADS[0]) continue;
  let run = 0;
  let next = 5;
  let side = 1;
  let n = 0;
  for (let i = 1; i < r.line.length - 1; i++) {
    const [a, b] = r.line[i - 1];
    const [p, q] = r.line[i];
    const l = Math.hypot(p - a, q - b) || 1;
    run += l;
    if ((r === ROADS[0] && q < 62) || run < next) continue;
    const off = r.w / 2 - 0.5;
    const x = Math.round((p + ((side * (q - b)) / l) * off) * 2) / 2;
    const z = Math.round((q - ((side * (p - a)) / l) * off) * 2) / 2;
    let ok = true;
    for (const [c] of cells([x - 1, z - 1, x + 1, z + 1])) {
      if (stood[c] || !Number.isNaN(wet[c])) ok = false;
    }
    if (!ok) {
      next = run + 1.5;
      side = -side;
      continue;
    }
    const kind = ['street-lamp', 'bench', 'street-lamp', r.kind === 'walk' ? 'midway-planter' : 'bench'][n++ % 4];
    P(
      kind,
      x,
      z,
      kind === 'midway-planter' ? { w: 3.5, c: ['#e2483d', '#1f9e9a', '#f58fa6'][n % 3] } : undefined,
      Math.abs(p - a) > Math.abs(q - b) ? (side > 0 ? 0 : 2) : side > 0 ? 1 : 3,
    );
    stand(x, z, 0.8);
    next = run + 7;
    side = -side;
  }
}
// Something to hide behind wherever there would be more than some twelve metres to the nearest: by the water on the
// sands, and in the country whatever grows there.
{
  const SOLID = new Set([
    'sequoia',
    'hoodoo',
    'boulder',
    'fallen-log',
    'hollow-log',
    'boulder-pile',
    'climbable-butte',
    'drystone-wall',
    'stump',
    'birch',
    'maple',
    'willow',
    'snag',
    'twisted-tree',
    'stone-pine',
    'italian-cypress',
    'giant-mushrooms',
    'sakura',
    'apple-tree',
    'hedge',
    'tree',
    'fir',
    'larch',
    'cottonwood',
    'sagebrush',
    'bush',
    'coconut-palm',
    'dwarf-pine',
    'cactus',
    'geyser',
    'rock-arch',
    'bench',
    'midway-planter',
    'guard-rail',
  ]);
  const far = new Float32Array(N).fill(99);
  const q = [];
  const from = c => {
    if (far[c]) {
      far[c] = 0;
      q.push(c);
    }
  };
  const spread = () => {
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      const x = c % W;
      for (const [n, d] of [
        [c - 1, 1],
        [c + 1, 1],
        [c - W, 1],
        [c + W, 1],
        [c - W - 1, 1.41],
        [c - W + 1, 1.41],
        [c + W - 1, 1.41],
        [c + W + 1, 1.41],
      ]) {
        if (n >= 0 && n < N && Math.abs((n % W) - x) < 2 && far[n] > far[c] + d + 0.01) {
          far[n] = far[c] + d;
          q.push(n);
        }
      }
    }
    q.length = 0;
  };
  for (const p of green) {
    if (SOLID.has(p.piece)) from(cellOf(p.x, p.z));
  }
  for (const s of SITES) {
    for (const p of s.parts) {
      if (p[4] > 0.9) {
        for (const [c] of cells(p)) from(c);
      }
    }
  }
  for (let c = W + 1; c < N - W - 1; c++) {
    if (inland[c] > 0) {
      for (const n of [c + 1, c - 1, c + W, c - W]) {
        if (Y[n] >= Y[c] + 2) {
          from(c);
          break;
        }
      }
    }
  }
  spread();
  const SANDS = [
    ['beach-umbrella', undefined, 2.6],
    ['beach-huts', { n: 3 }, 3.8],
    ['hedge', { w: 4, d: 1.2, h: 1.3 }, 2.2],
    ['beach-umbrella', { c: '#1f9e9a' }, 2.6],
    ['crate-stack', undefined, 2],
    ['boat', { l: 6 }, 3.4],
    ['midway-planter', { w: 4 }, 2.4],
    ['barrel-store', undefined, 1.5],
    ['hedge', { w: 2.4, d: 1.2, h: 1.3 }, 1.4],
    ['barrel-store', undefined, 1.5],
  ];
  let put = 0;
  const lone = [];
  for (let c = 0; c < N; c++) {
    if (inland[c] >= 1.5) lone.push(c);
  }
  for (let i = lone.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(0, i + 1));
    [lone[i], lone[j]] = [lone[j], lone[i]];
  }
  for (const limit of [14, 11.5, 10.5, 10]) {
    for (const c of lone) {
      if (far[c] < limit) continue;
      const x = (c % W) + 0.5 - HW;
      const z = Math.floor(c / W) + 0.5 - HD;
      if (inland[c] < 1.5 || !Number.isNaN(wet[c]) || far[c] < limit || steep[c] || red[c] === 1) continue;
      const sands = x > 98 && z > 88;
      const dry2 = dry[c] > 0.3;
      const [kind, set, r] = sands
        ? SANDS[Math.floor(rnd(0, SANDS.length))]
        : trail[c]
          ? [null]
          : [id.sinter, id.ring1, id.ring2, id.ring3, id.ring4, id.blue].includes(cover[c])
            ? ['boulder', { n: 1.5, look: 'granite' }, 1.8]
            : dry2
              ? [
                  ['sagebrush', { k: 1.7 }, 1.5],
                  ['boulder', { n: 1.6 }, 1.8],
                ][Math.floor(rnd(0, 2))]
              : [
                  ['boulder', { n: 1.5, look: 'mossy' }, 1.8],
                  ['stump', { k: 2 }, 1.6],
                  ['tree', { k: 1.6 }, 1.5],
                  ['fallen-log', undefined, 3.4],
                  ['hedge', { w: 3, d: 1.2, h: 1.3 }, 1.8],
                ][Math.floor(rnd(0, 5))];
      if (!kind || (!LIGHT.has(kind) && onGreen(x, z, r + 4))) continue;
      let ok = true;
      for (const [n] of cells([x - r, z - r, x + r, z + r])) {
        if (stood[n] || trail[n] || !Number.isNaN(wet[n]) || Math.abs(Y[n] - Y[c]) > 1) {
          ok = false;
          break;
        }
      }
      if (!ok || !under(x, z, tall(kind, set))) continue;
      P(
        kind,
        Math.floor(x),
        Math.floor(z),
        kind === 'beach-huts' ? { ...set, seed: put % 6 } : set,
        Math.floor(rnd(0, 4)),
      );
      stand(x, z, r + 0.4);
      from(c);
      spread();
      put++;
    }
  }
  let open = 0;
  let all = 0;
  const where = new Map();
  for (let c = 0; c < N; c++) {
    if (inland[c] > 1 && Number.isNaN(wet[c])) {
      all++;
      if (far[c] > 12.5) {
        open++;
        const k = `${Math.round(((c % W) - HW) / 20) * 20},${Math.round((Math.floor(c / W) - HD) / 20) * 20}`;
        where.set(k, (where.get(k) ?? 0) + 1);
      }
    }
  }
  console.log(
    'cover added',
    put,
    'further than 12.5 m from any',
    ((open / all) * 100).toFixed(2) + '%',
    [...where]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(e => e.join(':'))
      .join('  '),
  );
}

// ---- The railway. The land is fitted to it once everything else is there, so that whatever it doesn't touch stays as
// it was.
let route = '';
const RAIL = railway();
const beside = new Float32Array(N).fill(99); // How far the line is from each column.
/**
 * How far round it each thing that grows or stands about reaches. Whatever isn't here stays where it is, as a bridge
 * does.
 */
const WIDE = new Map([
  ...Object.values(T).map(([piece, r]) => [piece, r]),
  ['boulder-pile', 4.6],
  ['climbable-butte', 4],
  ['hollow-log', 5.6],
  ['sagebrush', 1.4],
  ['bush', 1.4],
  ['cactus', 1],
  ['cottonwood', 1.6],
  ['coconut-palm', 1],
  ['hoodoo', 1.6],
  ['hedge', 2.2],
  ['beach-umbrella', 1.5],
  ['crate-stack', 1.5],
  ['barrel-store', 1.5],
  ['beach-huts', 3.8],
  ['boat', 3.4],
  ['street-lamp', 0.8],
  ['bench', 1.2],
  ['midway-planter', 2.4],
  ['road-sign', 0.8],
  ['flower-meadow', 2.5],
  ['drystone-wall', 5],
]);
{
  const gone = [];
  const clearOff = (what, away) => {
    for (let i = green.length - 1; i >= 0; i--) {
      const p = green[i];
      if (!p.foot && WIDE.has(p.piece) && away(p, WIDE.get(p.piece)))
        gone.push(...green.splice(i, 1).map(q => `${q.piece} ${q.x},${q.z}`));
    }
  };
  // What stood in its way is set down where it goes now, on ground levelled for it.
  for (const [piece, x, z, X, Z, turn] of MOVED) {
    const s = SITES.find(q => q.piece === piece && q.x === x && q.z === z);
    const p = green.find(q => q.foot && q.piece === piece && q.x === x && q.z === z);
    if (!s || !p) throw new Error(`There is no ${piece} at ${x}, ${z} to move out of the railway's way`);
    for (const [c] of cells(s.foot)) set[c] = built[c] = 0;
    const [a, b, c, d] = s.foot;
    const w = (c - a) / 2;
    const l = (d - b) / 2;
    const cross = turn !== undefined && (turn - s.turn) % 2;
    const [ox, oz] = cross ? [0, 0] : [(a + c) / 2 - x, (b + d) / 2 - z];
    const [hw, hl] = cross ? [l, w] : [w, l];
    s.foot = p.foot = [X + ox - hw, Z + oz - hl, X + ox + hw, Z + oz + hl].map(Math.round);
    // Keep solo spawns and loose craft out of the new site as well.
    for (const [n] of cells(s.foot)) stood[n] = built[n] = 1;
    s.parts = s.parts.map(q => [q[0] + X - x, q[1] + Z - z, q[2] + X - x, q[3] + Z - z, q[4]]);
    s.x = p.x = X;
    s.z = p.z = Z;
    if (turn !== undefined) {
      s.turn = turn;
      if (turn) p.turn = turn;
      else delete p.turn;
    }
    if (s.deck !== undefined) {
      delete s.deck;
      delete p.deck;
    }
    if (s.flat) {
      const lie = [];
      for (const [n] of cells(s.foot)) lie.push(Y[n]);
      lie.sort((p, q) => p - q);
      level(s.foot, lie[lie.length >> 1], 12);
    }
    clearOff(
      'moved',
      (q, r) => q.x > s.foot[0] - r && q.x < s.foot[2] + r && q.z > s.foot[1] - r && q.z < s.foot[3] + r,
    );
  }
  // The tracks it cut off, first grown over where they went and then laid where they go.
  const natural = (x, z, c) =>
    dry[c] > 0.3
      ? noise(x / 6, z / 6, 211) > 0.55
        ? id.straw
        : id.redsand
      : inland[c] < 24 && rocky[c] < 0.4 && Y[c] < 7
        ? id.sand
        : noise(x / 7, z / 7, 211) > 0.6
          ? id.lush
          : id.meadow;
  const laid = new Uint8Array(N);
  const layTrack = (r, pts) => {
    const was = r.line;
    const again = !pts;
    if (pts) {
      r.pts = pts;
      r.line = curve(pts);
    }
    const n = r.line.length;
    const crosses = r.line.map(([x, z]) => {
      const q = RAIL.near(x, z);
      return q.off < 4 && !RAIL.tunnel(q.at) && !RAIL.bridge(q.at) ? q.y : undefined;
    });
    const along = [0];
    for (let i = 1; i < n; i++)
      along.push(along[i - 1] + Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]));
    let y = r.line.map(([x, z], i) => crosses[i] ?? Y[cellOf(x, z)] / 2);
    const pins = [...crosses.keys()].filter(i => crosses[i] !== undefined);
    // It climbs away from the line no more steeply than anything on wheels gets up.
    for (let t = 0; t < 30; t++)
      y = y.map((v, i) => (i && i < n - 1 && crosses[i] === undefined ? (y[i - 1] + v * 2 + y[i + 1]) / 4 : v));
    for (const j of pins)
      y = y.map((v, i) => {
        const d = 0.27 * Math.abs(along[i] - along[j]);
        return clamp(v, crosses[j] - d, crosses[j] + d);
      });
    r.y = y;
    if (!again) {
      for (const [c, x, z] of cells(boxOf(was, 4))) {
        if (trail[c] === 2 && near(was, x, z).off < r.w / 2 + 0.6 && near(r.line, x, z).off > r.w / 2) {
          trail[c] = 0;
          cover[c] = natural(x, z, c);
        }
      }
    }
    const line = r.line.map((p, i) => [p[0], p[1], y[i], Math.min(...pins.map(j => Math.abs(along[i] - along[j])))]);
    for (const [c, x, z] of cells(boxOf(line, r.w / 2 + 6))) {
      if (set[c] || trail[c] === 1) continue;
      const m = near(line, x, z);
      const out = Math.max(0, m.off - r.w / 2);
      const to = lerp(m.p[2], m.q[2], m.u) * 2;
      if (out > 6 || (again && m.p[3] > 50)) continue;
      Y[c] = Math.round(clamp(Y[c], to - out, to + out));
      if (!out) {
        laid[c] = 1;
        trail[c] = 2;
        crag[c] = steep[c] = 0;
        cover[c] = noise(x / 2, z / 2, 131) > 0.66 ? id.dirt2 : id.dirt;
      }
    }
  };
  for (const { from, pts } of TRACKS)
    layTrack(
      ROADS.find(r => r.kind === 'dirt' && r.pts[0][0] === from[0] && r.pts[0][1] === from[1]),
      pts,
    );
  // Banks and cuttings. A bank is a slope of grass to walk up. A deep cutting goes through rock, in steps as high as
  // anyone can jump.
  const { line: L } = RAIL;
  const WAY = [];
  const box = [
    Math.min(...L.map(p => p[0])) - 24,
    Math.min(...L.map(p => p[2])) - 24,
    Math.max(...L.map(p => p[0])) + 24,
    Math.max(...L.map(p => p[2])) + 24,
  ];
  for (const [c, x, z] of cells(box)) {
    const n = RAIL.near(x, z);
    if (n.off < 24) {
      beside[c] = n.off;
      WAY.push([c, x, z, n]);
    }
  }
  let earth = 0;
  const landings = SITES.filter(q => q.to).map(q => q.to); // Where a ride sets people down is left as it was.
  // A platform's own ground is on the level of the line, with room behind it to walk.
  const PLATFORM = 7.2;
  for (const [c, , , { at, off, y, side }] of WAY) {
    if (off > BED && off < PLATFORM && RAIL.station(at, side) && !RAIL.bridge(at)) {
      earth += Math.abs(Math.round(2 * y) - Y[c]);
      Y[c] = Math.round(2 * y);
      set[c] = 1;
      crag[c] = steep[c] = red[c] = 0;
      if (!trail[c]) cover[c] = id.gravel;
    }
  }
  for (const [c, x, z, { at, off, y, side }] of WAY) {
    if (RAIL.bridge(at)) {
      if (off < BED + 1 && !set[c] && trail[c] !== 1 && Y[c] > 2 * (y - 1)) Y[c] = Math.floor(2 * (y - 1));
      if (trail[c] === 1 && RAIL.bridge(at).look !== 'stone')
        Y[c] = Math.min(Y[c], Math.floor(2 * (y - 3.3) + 0.5 * Math.max(0, off - 2)));
      continue;
    }
    if (RAIL.tunnel(at)) {
      const top =
        Math.ceil(2 * (y + HEADROOM + OVER)) +
        Math.round(3 * hash(Math.floor(x / 2), Math.floor(z / 2), 213)) -
        Math.max(0, Math.round((off - BORE - 1.5) * 3));
      if (off < BORE + 7 && Y[c] < top && !set[c]) {
        earth += top - Y[c];
        Y[c] = top;
        crag[c] = dry[c] > 0.3 ? 2 : 1;
      }
      continue;
    }
    if (
      (laid[c] && off > BED) ||
      (trail[c] === 1 && off > BED && !RAIL.crossings.some(q => q.gate && Math.hypot(q.x - x, q.z - z) < 24))
    )
      continue;
    const road = trail[c] === 1 || (trail[c] === 3 && RAIL.crossings.some(q => Math.hypot(q.x - x, q.z - z) < 24));
    const rock = Y[c] > 2 * y + 5;
    const half = RAIL.station(at, side) ? PLATFORM : Y[c] > 2 * y + 1 ? DITCH : BED;
    const past = Math.max(0, off - half);
    const out = past * (road ? 0.3 : rock ? 2 : 1);
    const to = clamp(Y[c], 2 * y - (inland[c] < 18 && !road ? past * 2 : out), 2 * y + out); // Down to the shore it is steeper, and leaves the shore as it was.
    if (off > BED && (set[c] || inland[c] <= 0 || landings.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.5))) continue;
    const h = Math.round(to);
    if (h === Y[c] && off > BED) continue;
    earth += Math.abs(h - Y[c]);
    const moved = Math.abs(h - Y[c]) > 0;
    Y[c] = h;
    if (off <= half) crag[c] = steep[c] = red[c] = 0;
    else if (rock && h > 2 * y + 1) {
      crag[c] = dry[c] > 0.3 ? 2 : 1;
      continue;
    } else if (moved) crag[c] = steep[c] = 0;
    if (off < BED && !(trail[c] >= 1 && trail[c] <= 3)) {
      trail[c] = 6;
      cover[c] = id.ballast;
    } else if (moved && !trail[c] && Number.isNaN(wet[c])) cover[c] = off < DITCH ? id.gravel : natural(x, z, c);
  }
  console.log(`railway ${L.length} m, ${Math.round(earth / 2)} m3 of earth moved`);
  // The rocks its cuttings and tunnels go through are bare.
  for (const [c, x, z, { off }] of WAY) {
    if (
      crag[c] &&
      off < 16 &&
      Number.isNaN(wet[c]) &&
      !trail[c] &&
      ![id.rock, id.rock2, id.scree2, id.redrock, id.redrock2].includes(cover[c])
    )
      cover[c] =
        crag[c] === 2
          ? noise(x / 5, z / 5, 159) > 0.55
            ? id.redrock2
            : id.redrock
          : [id.rock, id.rock2, id.scree2, id.rock][Math.floor(hash(Math.floor(x / 2), Math.floor(z / 2), 119) * 4)];
  }
  for (let t = 0; t < 12; t++) {
    const did = stepUp();
    console.log('along the railway', did, 'hollows raised', fillHollows());
    if (did.startsWith('0 ')) break;
  }
  // Where a bank has been cut through, keep only benches with level ground under both ends.
  clearOff('on a bank', p => {
    if (p.piece !== 'bench') return false;
    const [a, b, u, v] = baseOf(p);
    return [...cells([p.x + a, p.z + b, p.x + u, p.z + v])].some(([c]) => Y[c] !== Y[cellOf(p.x, p.z)]);
  });
  overhead(...winterLine);
  clearOff('under the winter zip line', p => !under(p.x, p.z, tall(p.piece, p.set)));
  // A cart leaving the campground cuts across the foot of the bank on its way to the lake.
  const shortcut = [
    [-4, -56],
    [-13, -56],
    [-22, -58.5],
    [-26, -60],
  ];
  clearOff('on the cart path', (p, r) => near(shortcut, p.x, p.z).off < r + 1.5);
  // The walks have no walls to keep the undergrowth out.
  const walks = SITES.filter(s => s.piece === 'plank-walk');
  clearOff('on the boardwalk', (p, r) => walks.some(s => near(s.set.keys, p.x - s.x, p.z - s.z).off < s.set.w / 2 + r));
  // The dinosaur's head and the high walks overhang the ground kept clear for their feet.
  const dino = SITES.find(s => s.piece === 'dinosaur');
  clearOff(
    'in the branches',
    (p, r) =>
      tall(p.piece, p.set) > 4 &&
      (near(CANOPY, p.x, p.z).off < r + 1.6 || (p.x < dino.x && p.x > dino.x - 15 && Math.abs(p.z - dino.z) < r + 4)),
  );
  // Nothing grows on it, or stands so near that a train would brush it, and wires and rails keep off it.
  const offLine = (x, z) => RAIL.near(x, z);
  clearOff('on the line', (p, r) => {
    const n = offLine(p.x, p.z);
    // Leave the low banks beside a portal clear for anything knocked off the line. Keep the growth up on the hill.
    if (n.off < 8 + r && RAIL.tunnel(n.at, 4) && !RAIL.tunnel(n.at, -4) && Y[cellOf(p.x, p.z)] / 2 < n.y + 2)
      return true;
    return n.off < (RAIL.tunnel(n.at) ? 0 : RAIL.station(n.at, n.side) ? 7 : 2.9) + r + (p.piece in TALL ? 1 : 0);
  });
  for (const p of green) {
    if (p.piece === 'pole-line' || p.piece === 'guard-rail')
      p.set = {
        ...p.set,
        keys: p.set.keys.filter(([x, z]) => {
          const n = offLine(p.x + x, p.z + z);
          return n.off > 4.5 || !!RAIL.tunnel(n.at);
        }),
      };
  }
  for (let i = green.length - 1; i >= 0; i--) {
    const p = green[i];
    if (
      ((p.piece === 'pole-line' || p.piece === 'guard-rail') && p.set.keys.length < 2) ||
      p.piece === 'canyon-trestle' ||
      (p.piece === 'ivy' && offLine(p.x, p.z).off < 4)
    )
      green.splice(i, 1);
  }
  // The mine track now ends before the cut. The engine was moved to a level siding behind the diner.
  const train = green.find(p => p.piece === 'ore-train');
  for (const p of green) {
    if (p.piece !== 'railroad') continue;
    if (p.z > 150) {
      p.set.keys = p.set.keys.filter(([, z]) => p.z + z > 191);
    } else {
      p.x = train.x;
      p.z = train.z;
      p.set.keys = Array.from({ length: 21 }, (_, i) => [(i - 10) * 1.5, 0]);
      level([p.x - 16, p.z - 3, p.x + 16, p.z + 3], 12, 6);
    }
  }
  // The old workings are cut in two by the tunnel, and open into it from either side.
  const cave = green.findIndex(p => p.piece === 'cave' && p.set.seed === WORKINGS.seed);
  const old = green[cave];
  const { at } = RAIL.near(...WORKINGS.meet);
  const [dx, dz] = RAIL.way(at);
  const [mx, my, mz] = RAIL.line[at];
  const i = old.set.keys.findIndex(q => (q[0] - mx) * -dz + (q[2] - mz) * dx < 0);
  const mouth = (s, along) => [
    r2(mx - dz * s * (BORE - 0.6) + dx * along),
    Math.floor(2 * my) / 2,
    r2(mz + dx * s * (BORE - 0.6) + dz * along),
    3.6,
    3.2,
  ];
  green.splice(cave, 1);
  const workings = [
    { ...old, set: { ...old.set, keys: [...old.set.keys.slice(0, i - 1), mouth(1, 0)], joins: 1 } },
    { ...old, set: { ...old.set, seed: 6, keys: [mouth(-1, 0), ...old.set.keys.slice(i)], joins: 1 } },
  ];
  console.log('old workings', JSON.stringify(workings.map(p => p.set.keys)));
  // The line itself, and a station at each place it stops.
  const legs = RAIL.legs((_, x, z) => {
    for (const [c, X, Z] of cells([x - 3.5, z - 3.5, x + 3.5, z + 3.5])) {
      if (trail[c] >= 1 && trail[c] <= 5 && Math.hypot(X - x, Z - z) < 3.4) return false;
    }
    return !SITES.some(r => r.piece === 'stunt-ramp' && inLane(r, x, z, 2.4));
  });
  const here = -Y[cellOf(0.01, 0.01)] / 2;
  P(
    'railway',
    0,
    0,
    {
      keys: L.filter((_, i) => i % 2 === 0).map(p => p.map(v => Math.round(v * 1000) / 1000)),
      bridges: RAIL.bridges.map(b => [b.a, b.l, ['stone', 'timber', 'pile', 'iron'].indexOf(b.look)]),
      legs: legs.map(s => [s]),
      tunnels: RAIL.tunnels.map(t => [t.a, t.l]),
      refuges: RAIL.refuges,
      crossings: RAIL.crossings.map(q => [q.at, q.w, q.gate ? 1 : 0]),
      ways: [
        [at, 1, 3.6],
        [at, -1, 3.6],
      ],
    },
    0,
    here,
  );
  green.push(...workings);
  // The same for the game, which works out from it where the train is.
  const key = p => p.map(v => Math.round(v * 1000) / 1000).join(', ');
  route = `// Made by scripts/splashdown-island/land.mjs along with the island. Don't edit it.\n/** The railway round the island: the middle of its bed every 2 m, as x, y and z one after another, the last next to the first. Everything else is so many metres along it. */\nexport const LINE: readonly number[] = [\n${L.filter(
    (_, i) => i % 2 === 0,
  )
    .map((p, i) => `${i % 8 ? '' : '  '}${key(p)},${i % 8 === 7 ? '\n' : ' '}`)
    .join('')
    .trimEnd()}\n];
/** Where it stops, which side of the line the platform is on for a train going forwards (1 is the right), and the colour of its sign. */\nexport const STATIONS: readonly { name: string; at: number; side: 1 | -1; c: string }[] = [\n${RAIL.stations.map(s => `  { name: '${s.name}', at: ${s.at}, side: ${s.side}, c: '${s.c}' },`).join('\n')}\n];
/** Level crossings: how far along, how wide the road is, and whether it has gates. */\nexport const CROSSINGS: readonly (readonly [at: number, w: number, gates: boolean])[] = [${RAIL.crossings.map(q => `[${q.at}, ${q.w}, ${!!q.gate}]`).join(', ')}];
/** Bridges and tunnels: where each begins, how long it is, and what a bridge is built of. */\nexport const BRIDGES: readonly (readonly [at: number, l: number, of: 'stone' | 'timber' | 'pile' | 'iron'])[] = [${RAIL.bridges.map(b => `[${b.a}, ${b.l}, '${b.look}']`).join(', ')}];\nexport const TUNNELS: readonly (readonly [at: number, l: number])[] = [${RAIL.tunnels.map(t => `[${t.a}, ${t.l}]`).join(', ')}];
/** Places to stand aside on the bridges and in the tunnels, and which side each is on. */\nexport const REFUGES: readonly (readonly [at: number, side: 1 | -1])[] = [${RAIL.refuges.map(([s, side]) => `[${s}, ${side}]`).join(', ')}];\n`;
  for (const s of RAIL.stations) {
    const [dx, dz] = RAIL.way(s.at);
    const turn = [0, 1, 2, 3].find(t => {
      const [a, b] = spin(0, -1, t);
      return a * -dz * s.side + b * dx * s.side > 0.9;
    });
    const y = L[s.at][1];
    green.push({
      piece: 'railway-station',
      x: s.x,
      z: s.z,
      y: r2(y - Y[cellOf(s.x + 0.01, s.z + 0.01)] / 2),
      ...(turn ? { turn } : {}),
      set: { name: s.name.toUpperCase(), look: s.look, c: s.c },
    });
  }
  for (const [c, , , { off, at: k }] of WAY) {
    if (off < 5 && !RAIL.tunnel(k)) stood[c] = 1;
  }
  for (const p of green) {
    if (
      !p.foot &&
      !['cave', 'sea-cave', 'pole-line', 'guard-rail', 'railroad', 'railway', 'railway-station'].includes(p.piece) &&
      offLine(p.x, p.z).off < 3 &&
      !RAIL.tunnel(offLine(p.x, p.z).at)
    )
      console.log('ON THE LINE', p.piece, p.x, p.z);
  }
  for (const s of SITES) {
    if (Number.isFinite(s.foot[0])) {
      let m = 99;
      let k = 0;
      for (let i = 0; i < RAIL.n; i++) {
        const [x, , z] = L[i];
        const d = Math.hypot(Math.max(s.foot[0] - x, 0, x - s.foot[2]), Math.max(s.foot[1] - z, 0, z - s.foot[3]));
        if (d < m) {
          m = d;
          k = i;
        }
      }
      if (m < 2.3 && !RAIL.tunnel(k))
        console.log(
          'CLOSE TO THE LINE',
          s.set?.sign ?? s.piece,
          s.x,
          s.z,
          m.toFixed(1),
          RAIL.bridge(k) ? 'bridge' : '',
        );
    }
  }
  console.log('out of the way of the railway', gone.length, gone.join('; '));
}

// ---- Nothing in the way of whoever drives at a ramp, or comes down off one. It is taken out last, so that the rest of
// the island grows as it would have.
{
  const ramps = SITES.filter(s => s.piece === 'stunt-ramp');
  const gone = [];
  for (let i = green.length - 1; i >= 0; i--) {
    const p = green[i];
    if (!p.foot && WIDE.has(p.piece) && ramps.some(r => inLane(r, p.x, p.z, WIDE.get(p.piece))))
      gone.push(...green.splice(i, 1));
  }
  console.log('out of the way of the ramps', gone.length, gone.map(p => `${p.piece} ${p.x},${p.z}`).join('; '));
}

// Cut the approaches after the railway and woods, so a change of bank doesn't move trees across the island.
bridgeBanks(SITES, Y, cells);
bridgeBanks(crossings, Y, cells, 0);
decks(SITES, Y, cellOf, cells);
// The road rounds the lake on a slant. Carry the square end of the bridge back to the bend on a short causeway.
for (const [c, x, z] of cells([-45, -5, -34, 2])) {
  if (x < -44 - z || x > -36 - z) continue;
  Y[c] = Math.max(Y[c], z > 0 ? 22 : z > -2 ? 21 : 20);
  cover[c] = id.asphalt;
}

// The outside of the bend at Thunder Peaks drops seven metres. Follow its rim back to the road.
P('guard-rail', -159.5, -159.5, {
  keys: [
    [5, 0],
    [0, 0],
    [0, 7],
  ],
});
for (const [c] of cells([-159, -159, -154, -153])) cover[c] = id.asphalt;

// The cut for the mine runs right up to the mill. Keep the bank out from under its stairs.
for (const [c] of cells([-26, 211, -24, 214])) Y[c] = Math.min(Y[c], Y[cellOf(-30, 209.5)]);

// Finish the small pads after the railway has moved its neighbours and cut its banks.
for (const p of green) {
  if (
    [
      'beach-huts',
      'beach-umbrella',
      'canoe',
      'graves',
      'midway-planter',
      'fish-auction',
      'vegetable-patch',
      'station-wagon',
      'school-bus',
      'zip-landing',
      'barrel-store',
    ].includes(p.piece)
  )
    bedIn(p, Y, cellOf, cells);
}
// ---- On the bed of the sea. Lights stand on the final bed, including where a deeper channel cut through a flat.
for (const s of bed.flats) {
  const y = s.piece === 'street-lamp' ? 0 : s.piece === 'lantern' ? 0.2 : (s.deck ?? s.y) - floorAt(s.x, s.z);
  P(s.piece, s.x, s.z, s.set, s.turn, y);
}
for (const [is, a, b, turn] of LOOSE) {
  // As near there as it floats.
  const deep = is === 'jetski' ? 1.2 : 1.8;
  let spot = null;
  let off = 99;
  for (const [, x, z] of cells([a - 12, b - 12, a + 12, b + 12])) {
    const l = Math.hypot(x - a, z - b);
    if (l < off && [...cells([x - 2, z - 2, x + 2, z + 2])].every(([n]) => Y[n] / 2 < SEA - deep && !built[n])) {
      off = l;
      spot = [x, z];
    }
  }
  if (spot) P('mark', ...spot, { kind: 'craft', is }, turn, SEA - floorAt(...spot));
  else console.log('NOWHERE TO FLOAT', is, a, b);
}

// ---- Where people start without the balloon, and the hill every level must have
let spawns = 0;
for (let z = -240; z <= 240; z += 40) {
  for (let x = -290; x <= 290; x += 41) {
    for (let i = 0; i < 160; i++) {
      const X = Math.round(x + rnd(-18, 18));
      const Z = Math.round(z + rnd(-18, 18));
      const c = cellOf(X + 0.01, Z + 0.01);
      if (inland[c] < 9 || near8[c] < 4 || isle[c] || onGreen(X, Z, 12)) continue; // A show's ground is levelled, and eased for 7 m round it.
      let ok = true;
      for (const [n] of cells([X - 2, Z - 2, X + 2, Z + 2])) {
        if (Y[n] !== Y[c] || stood[n] || !Number.isNaN(wet[n]) || crag[n] || steep[n]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      P('free-for-all-spawn', X, Z, undefined, Math.floor(rnd(0, 4)));
      stand(X, Z, 2);
      spawns++;
      break;
    }
  }
}
P('hill-zone', 160, 171, { w: 6, d: 4 });

// ---- Out to sea
const strata = new Uint8Array(N);
for (let c = 0; c < N; c++)
  strata[c] =
    crag[c] === 2 || red[c] || (dry[c] > 0.3 && !walls[c] && !crag[c])
      ? 1
      : crag[c] && (cover[c] === id.snow || cover[c] === id.snow2)
        ? 2
        : walls[c] || steep[c] || stack[c] || (inland[c] < 9 && inland[c] > 0 && rocky[c] > 0.45)
          ? 3
          : 0;
const rows = a => Array.from({ length: D }, (_, k) => a.subarray(k * W, k * W + W));
const map = {
  name: 'Splashdown Island',
  w: W,
  d: D,
  ground: ['#84c050', '#8dc958'],
  soil: '#8f8f90',
  turf: '#6fa04c',
  palette: {
    sky: '#3f94e8',
    fog: '#cdeafb',
    sun: '#fff0cb',
    hemiSky: '#b9deff',
    hemiGround: '#c9b0a0',
    azimuth: 145,
    elevation: 46,
    deep: '#0f7fb8',
    shallow: '#45dfd4',
    disc: 1,
  },
  robots: { few: 8, normal: 16, lots: 24 },
  sheer: true,
  undergrowth: Object.fromEntries([
    ['', 'meadow'],
    ...Object.entries(GROWS).flatMap(([h, l]) => l.map(n => [COLOURS[n], h])),
  ]),
  deep: true,
  surroundings: horizon(SEA),
  pieces: [
    {
      piece: 'drawn-land',
      x: 0,
      z: 0,
      set: {
        w: W,
        heights: pack(rows(Y)),
        cover: pack(rows(cover)),
        colours: NAMES.map(n => COLOURS[n]),
        water,
        falls,
        rock: pack(rows(strata)),
        strata: [
          '#b4552f',
          '#c8663c',
          '#d9854f',
          '#b85732',
          '#e6ab78',
          '#cf7443',
          '#a84a2c',
          '#d98c5a',
          '#f0cfa6',
          '#c2623a',
        ],
        stone: ['#7d8189', '#8f9298', '#757a80', '#9a9c9f', '#868a86', '#6f747c', '#92958f', '#a5a6a6'],
      },
    },
    ...green
      .filter(p => !LEFT_OUT.has(`${p.piece} ${p.x} ${p.z}`))
      .map(({ foot, deck, ...p }) => (deck === undefined ? p : { ...p, y: r2(deck - floorAt(p.x, p.z)) })),
  ],
};
mkdirSync(out, { recursive: true });
if (process.env.GRID)
  writeFileSync(
    process.env.GRID,
    JSON.stringify({
      Y: [...Y],
      cover: [...cover],
      colours: NAMES.map(n => COLOURS[n]),
      trail: [...trail],
      built: [...built].map((b, c) => b || set[c]),
      crag: [...crag],
      wet: [...wet].map(v => (Number.isNaN(v) ? 0 : 1)),
      pieces: green,
    }),
  );
const text = JSON.stringify(map);
writeFileSync(new URL('island.json', out), text);
writeFileSync(new URL('railway.ts', out), route);
const at = ({ far, ...p }) => ({ ...p, y: Y[cellOf(p.x, p.z)] / 2 });
writeFileSync(
  new URL('places.json', out),
  JSON.stringify(
    {
      bare: map.pieces.length,
      sites: SITES.filter(s => s.parts.length > 3).map(s => ({
        name: s.set?.sign ?? s.piece,
        x: s.x,
        z: s.z,
        foot: s.foot,
        deck: s.deck,
      })),
      places: PLACES.map(at),
      stops: STOPS.map(at),
      roads: ROADS.map(r => ({ kind: r.kind, pts: r.pts, line: r.line.map(([x, z], i) => [x, z, r.y[i]].map(r2)) })),
      bridges: over,
    },
    null,
    1,
  ),
);
const t = performance.now();
const world = buildLevel(JSON.parse(text));
const ms = Math.round(performance.now() - t);
let land = 0;
let top = 0;
for (let c = 0; c < N; c++) {
  if (inland[c] > 0) land++;
  top = Math.max(top, Y[c] / 2);
}
console.log({
  land,
  share: +(land / N).toFixed(2),
  top,
  kb: Math.round(text.length / 1024),
  landKb: Math.round(JSON.stringify(map.pieces[0]).length / 1024),
  pieces: map.pieces.length,
  spawns,
  water: water.length,
  falls: falls.length,
  boxes: world.boxes.length,
  solid: world.boxes.filter(b => !b.deco).length,
  build: ms,
  counts,
});
console.log(over.map(o => `${o.kind} bridge ${Math.round(o.x)},${Math.round(o.z)} at ${o.y.toFixed(1)}`).join('; '));
for (const p of [...PLACES, ...STOPS]) {
  const ys = [];
  for (const [c, x, z] of cells(boxOf(p.foot, 0))) {
    if (inFoot(p.foot, x, z)) ys.push(Y[c] / 2);
  }
  ys.sort((a, b) => a - b);
  console.log(
    p.name,
    'ground',
    ys[Math.floor(ys.length * 0.05)],
    'to',
    ys[Math.floor(ys.length * 0.95)],
    Math.round(ys.length) + ' m²',
  );
}

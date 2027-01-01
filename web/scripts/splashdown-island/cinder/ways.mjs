// The ways about Cinder Peak, and how they are cut into the land.
import { curve, lerp, near, smooth } from '../sums.mjs';
import { FLOOR, RIM, boxOf, cellOf, cells, crest, fromBreach, round } from './land.mjs';
import { SITES } from './sites.mjs';

const bridges = SITES.filter(s => s.piece === 'rim-bridge');
// Leave the notch below the rope bridge open. Otherwise the path builds an embankment through the planks.
const onBridge = (way, x, z) =>
  way.high && bridges.some(s => Math.abs(x - s.x) < s.set.l / 2 && Math.abs(z - s.z) < s.set.w / 2 + 2.5);

// A road takes a buggy or a cart, dirt too, and a trail only feet. A third number is how high it is there.
const rim = (from, to, n = 12) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const b = from + ((to - from) * i) / n;
    return [...round(b, RIM), crest(fromBreach((b + 720) % 360))];
  });
const WAYS = [
  // The Cinder Run: out of the crater and all the way down to the harbour.
  {
    kind: 'road',
    w: 6,
    skirt: 9,
    pts: [
      [4, -58, FLOOR],
      [20, -57, FLOOR],
      [38, -58, FLOOR],
      [58, -50],
      [76, -32],
      [87, -10],
      [88, 14],
      [86, 38],
      [82, 62],
      [88, 86],
      [82, 108],
      [58, 116],
      [30, 112],
      [4, 110],
      [-20, 112],
    ],
  },
  // Round the island by the shore.
  {
    kind: 'dirt',
    w: 4,
    skirt: 7,
    pts: [
      [-20, 112],
      [-48, 116],
      [-76, 126],
      [-104, 116],
      [-122, 92],
      [-132, 66],
      [-142, 40],
      [-132, 14],
      [-134, -16],
      [-140, -46],
      [-132, -74],
      [-116, -98],
      [-90, -120],
      [-58, -134],
      [-24, -138],
      [10, -136],
      [44, -138],
      [68, -138],
      [86, -138],
      [104, -134],
      [122, -118],
      [132, -98, 16],
    ],
  },
  {
    kind: 'dirt',
    w: 4,
    skirt: 7,
    pts: [
      [132, -98, 16],
      [148, -74],
      [158, -44],
      [150, -14],
      [148, 10],
      [148, 26],
      [148, 42],
      [142, 62],
      [140, 84],
      [122, 98],
      [102, 100],
      [84, 104],
    ],
  },
  // From the road over to the station and the glassworks, and out to the beacon.
  {
    kind: 'dirt',
    w: 4,
    skirt: 7,
    pts: [
      [70, -40],
      [94, -56],
      [116, -70],
      [132, -98, 16],
      [140, -122],
      [148, -140],
    ],
  },
  {
    kind: 'dirt',
    w: 4,
    skirt: 6,
    pts: [
      [87, -8],
      [106, -12],
      [128, -8],
      [150, -14],
    ],
  },
  // Beside the hot pools, up to the gap.
  {
    kind: 'trail',
    w: 3,
    skirt: 4,
    pts: [
      [104, -134],
      [106, -116],
      [94, -100],
      [104, -86],
      [86, -76],
      [74, -84],
      [64, -72],
      [54, -62],
      [44, -58, FLOOR],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    skirt: 4,
    pts: [
      [44, -138],
      [48, -122],
      [36, -112],
      [48, -102],
      [30, -96],
      [40, -86],
      [26, -80],
      [30, -68, FLOOR],
      [22, -57, FLOOR],
    ],
  },
  // Round the rim, both ways from the gap to the forge, and a ledge up the west wall to it.
  { kind: 'trail', w: 4, skirt: 0.6, high: true, pts: [[24, -64, FLOOR], ...rim(28, -112, 18)] },
  { kind: 'trail', w: 4, skirt: 0.6, high: true, pts: [[32, -46, FLOOR], ...rim(74, 236, 20)] },
  {
    kind: 'trail',
    w: 3,
    skirt: 1.5,
    high: true,
    pts: [
      [-132, 14],
      [-116, 4],
      [-104, -8],
      [-90, -4],
      [...round(286, 72), 47.5],
      [...round(300, 66), 52],
      [...round(312, 62), 56],
      [...round(303, 58.5), 61.5],
      [...round(290, 58.5), 67],
      [...round(277, 58.5), 72.5],
      [...round(266, 56), 78],
      [...round(260, 49), crest(150)],
    ],
  },
  // From the camp under the south wall down to the harbour, over to the hollow, and to the road.
  {
    kind: 'trail',
    w: 3,
    skirt: 4,
    pts: [
      [-34, 52],
      [-18, 62],
      [-34, 72],
      [-18, 80],
      [-32, 90],
      [-20, 98],
      [-20, 112],
    ],
  },
  {
    kind: 'dirt',
    w: 3,
    skirt: 6,
    pts: [
      [-34, 52],
      [-58, 54],
      [-80, 60],
      [-92, 65],
      [-112, 73],
      [-122, 92],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    skirt: 4,
    pts: [
      [-34, 52],
      [-14, 48],
      [14, 50],
      [40, 44],
      [62, 40],
      [86, 38],
    ],
  },
  // From the hollow round under the west wall, and down to the great face.
  {
    kind: 'trail',
    w: 3,
    skirt: 4,
    pts: [
      [-80, 60],
      [-88, 36],
      [-92, 12],
      [-90, -4],
      [-92, -30],
      [-100, -52],
      [-112, -66],
      [-132, -74],
    ],
  },
  // Out to the point, down to the lagoon, down to the coves and the beach.
  {
    kind: 'trail',
    w: 3,
    skirt: 3,
    pts: [
      [-24, -138],
      [-22, -150],
      [-20, -160],
    ],
  },
  {
    kind: 'trail',
    w: 3,
    skirt: 4,
    pts: [
      [-104, 116],
      [-102, 128],
      [-106, 142],
      [-118, 150],
      [-134, 154],
    ],
  },
  {
    kind: 'dirt',
    w: 4,
    skirt: 5,
    pts: [
      [140, 84],
      [148, 96],
      [146, 114],
      [136, 128],
    ],
  },
];

const KIND = { road: 1, dirt: 2, trail: 3 };
const STEEPEST = { road: 0.21, dirt: 0.29, trail: 0.42 };
/** Cuts and banks a way into the land so that it is nowhere too steep. */
function lay({ H, inland, wet, lava, trail, steep, crag }, way) {
  const { kind, w, skirt, pts, high } = way;
  const keys = pts.map(p => [p[0], p[1], p[2] ?? NaN]);
  const line = curve(keys);
  const n = line.length;
  const at = line.map(([x, z]) => cellOf(x, z));
  // Where it has to be at a height: said so, or over water or lava, for a bridge.
  const pin = line.map(() => false);
  const over = at.map(c => (lava[c] ? 'lava' : kind !== 'trail' && !Number.isNaN(wet[c]) ? 'water' : null));
  let y = at.map(c => H[c]);
  for (const [px, pz, py] of keys) {
    if (Number.isNaN(py)) continue;
    let best = 0;
    for (let i = 1; i < n; i++) {
      if (Math.hypot(line[i][0] - px, line[i][1] - pz) < Math.hypot(line[best][0] - px, line[best][1] - pz)) best = i;
    }
    y[best] = py;
    pin[best] = true;
  }
  const pinned = pin.flatMap((v, i) => (v ? [i] : []));
  for (let j = 1; j < pinned.length; j++) {
    const [a, b] = [pinned[j - 1], pinned[j]];
    if (keys.filter(k => !Number.isNaN(k[2])).length > 2 && b - a < 40)
      for (let i = a + 1; i < b; i++) {
        y[i] = lerp(y[a], y[b], (i - a) / (b - a));
        pin[i] = true;
      }
  }
  const spans = [];
  for (let i = 0, from = -1; i <= n; i++) {
    if (over[i] && from < 0) from = i;
    if (!over[i] && from >= 0) {
      const [a, b] = [Math.max(0, from - 3), Math.min(n - 1, i + 2)];
      const top = Math.max(y[a], y[b], over[from] === 'water' ? wet[at[from]] + 1.3 : 0);
      for (let j = a; j <= b; j++) {
        y[j] = Math.round(top * 2) / 2;
        pin[j] = true;
      }
      spans.push({ of: over[from], a, b, y: y[a] });
      from = -1;
    }
  }
  for (let t = 0; t < (high ? 6 : 50); t++)
    y = y.map((v, i) => (i && i < n - 1 && !pin[i] ? (y[i - 1] + v * 2 + y[i + 1]) / 4 : v));
  const most = STEEPEST[kind];
  for (let t = 0; t < 4000; t++) {
    let bad = false;
    for (let i = 1; i < n; i++) {
      const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      const e = y[i] - y[i - 1];
      const x = Math.abs(e) - most * l;
      if (x > 0.01 && !(pin[i] && pin[i - 1])) {
        bad = true;
        const a = pin[i - 1] ? 0 : pin[i] ? 1 : 0.5;
        y[i - 1] += Math.sign(e) * x * a;
        y[i] -= Math.sign(e) * x * (1 - a);
      }
    }
    if (!bad) break;
  }
  const path = line.map((p, i) => [p[0], p[1], y[i]]);
  const half = w / 2;
  for (const [c, x, z] of cells(boxOf(path, half + skirt + 1))) {
    if (inland[c] < 1 || lava[c]) continue;
    const m = near(path, x, z);
    if (m.off > half + skirt) continue;
    if (!Number.isNaN(wet[c])) continue;
    const to = lerp(m.p[2], m.q[2], m.u);
    if (onBridge(way, x, z)) continue;
    // Never undercuts one that is there already.
    if (m.off > half && trail[c]) continue;
    if (crag[c] && m.off > half + 0.4) continue;
    H[c] = lerp(to, H[c], smooth(half + 0.5, half + skirt + 0.51, m.off));
    if (m.off <= half + 0.4) steep[c] = crag[c] = 0;
    if (m.off <= half && !(trail[c] && trail[c] < KIND[kind])) trail[c] = KIND[kind];
  }
  return { kind, w, line: path, spans };
}

/** Lays them all, one after another. */
export const layWays = g => WAYS.map(way => lay(g, way));

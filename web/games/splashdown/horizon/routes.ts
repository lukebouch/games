// The ways round that everything out at sea goes: closed, so that nothing ever comes to an end, and clear of every
// island (horizon.test.ts). Worked out from the clock alone, so everyone sees the same ship in the same place.

/** Where along a way round something is, and the way it heads there as a yaw. */
export type At = { x: number; z: number; yaw: number };
type Route = {
  x: Float32Array;
  z: Float32Array;
  /** How far it is to each, from the first. */ s: Float32Array;
  length: number;
};
const FINE = 16;
/**
 * Past each of these and back to the first, by its bearing from the middle of the island in degrees and how far off it
 * is.
 */
function route(...by: readonly (readonly [bearing: number, away: number])[]): Route {
  const p = by.map(([b, d]) => [Math.sin((b * Math.PI) / 180) * d, -Math.cos((b * Math.PI) / 180) * d]);
  const n = p.length;
  const N = n * FINE;
  const x = new Float32Array(N + 1);
  const z = new Float32Array(N + 1);
  const s = new Float32Array(N + 1);
  for (let i = 0; i < N; i++) {
    const k = Math.floor(i / FINE);
    const t = i / FINE - k;
    const a = p[k];
    const b = p[(k + 1) % n];
    x[i] = a[0] + (b[0] - a[0]) * t;
    z[i] = a[1] + (b[1] - a[1]) * t;
  }
  // Every corner is worn down until even the longest ship can take it.
  for (const v of [x, z]) {
    for (let k = 0; k < 60; k++) {
      let was = v[N - 1];
      const first = v[0];
      for (let i = 0; i < N; i++) {
        const at = v[i];
        v[i] = (was + 2 * at + (i < N - 1 ? v[i + 1] : first)) / 4;
        was = at;
      }
    }
  }
  x[N] = x[0];
  z[N] = z[0];
  for (let i = 1; i <= N; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
  return { x, z, s, length: s[N] };
}
/** `s` metres along it, and round again as often as it takes. */
export function along(r: Route, s: number, out: At): At {
  s -= Math.floor(s / r.length) * r.length;
  let lo = 0;
  let hi = r.s.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (r.s[m] <= s) lo = m;
    else hi = m;
  }
  const t = (s - r.s[lo]) / (r.s[hi] - r.s[lo] || 1);
  const last = r.s.length - 1;
  out.x = r.x[lo] + (r.x[hi] - r.x[lo]) * t;
  out.z = r.z[lo] + (r.z[hi] - r.z[lo]) * t;
  // Turning evenly from one bend to the next, so that nothing long is seen to jerk round.
  const way = (i: number) => {
    const a = i < 2 ? i - 2 + last : i - 2;
    const b = i > last - 2 ? i + 2 - last : i + 2;
    return Math.atan2(r.x[a] - r.x[b], r.z[a] - r.z[b]);
  };
  const from = way(lo);
  const by = way(hi) - from;
  out.yaw = from + (by - Math.round(by / (Math.PI * 2)) * Math.PI * 2) * t;
  return out;
}

/**
 * What goes round out there. `n` of each, spread over their way, at `pace` metres a second. `long` is how much room
 * each takes up.
 */
export type Lane = {
  kind: 'liner' | 'cargo' | 'galleon' | 'sail' | 'serpent' | 'airship' | 'balloon' | 'geese';
  way: Route;
  n: number;
  pace: number;
  long: number;
  /** How high up it flies. */ y?: number;
};
export const LANES: readonly Lane[] = [
  {
    kind: 'liner',
    n: 1,
    pace: 11,
    long: 200,
    way: route(
      [0, 1250],
      [20, 1230],
      [38, 1290],
      [50, 1350],
      [60, 1390],
      [69, 1360],
      [80, 1260],
      [100, 1180],
      [120, 1230],
      [137, 1310],
      [149, 1130],
      [157, 1140],
      [170, 1220],
      [190, 1250],
      [211, 1260],
      [227, 1280],
      [250, 1230],
      [270, 1230],
      [290, 1200],
      [310, 1190],
      [330, 1210],
      [345, 1250],
    ),
  },
  {
    kind: 'cargo',
    n: 1,
    pace: 7,
    long: 170,
    way: route(
      [76, 790],
      [90, 745],
      [103, 805],
      [111, 1020],
      [117, 1090],
      [123, 1155],
      [124, 1210],
      [121, 1215],
      [114, 1130],
      [104, 1070],
      [90, 1060],
      [77, 1010],
      [71, 900],
    ),
  },
  {
    kind: 'galleon',
    n: 2,
    pace: 4.5,
    long: 56,
    way: route(
      [0, 500],
      [30, 505],
      [60, 500],
      [90, 500],
      [120, 505],
      [150, 505],
      [176, 505],
      [190, 520],
      [201, 530],
      [212, 520],
      [230, 502],
      [257, 494],
      [285, 500],
      [310, 505],
      [335, 500],
    ),
  },
  {
    kind: 'sail',
    n: 3,
    pace: 3.6,
    long: 14,
    way: route([302, 560], [306, 625], [318, 660], [332, 640], [337, 580], [329, 540], [313, 530]),
  },
  {
    kind: 'sail',
    n: 3,
    pace: 3.1,
    long: 14,
    way: route([47, 590], [60, 610], [73, 670], [76, 750], [66, 790], [53, 760], [43, 670]),
  },
  {
    kind: 'sail',
    n: 2,
    pace: 3.4,
    long: 14,
    way: route([140, 545], [147, 625], [158, 675], [170, 680], [175, 625], [167, 560], [153, 520]),
  },
  {
    kind: 'sail',
    n: 2,
    pace: 3.3,
    long: 14,
    way: route([207, 555], [212, 605], [207, 716], [201, 765], [196, 706], [200, 594]),
  },
  {
    kind: 'serpent',
    n: 1,
    pace: 5,
    long: 90,
    way: route([158, 1030], [166, 1000], [174, 1050], [168, 1140], [158, 1150]),
  },
  {
    kind: 'airship',
    n: 1,
    pace: 6,
    long: 90,
    y: 215,
    way: route([282, 1000], [306, 1150], [324, 1400], [316, 1800], [298, 1650], [281, 1300]),
  },
  { kind: 'balloon', n: 2, pace: 1.6, long: 24, y: 150, way: route([20, 640], [44, 720], [62, 640], [42, 540]) },
  { kind: 'balloon', n: 2, pace: 1.4, long: 24, y: 118, way: route([168, 620], [188, 700], [206, 620], [188, 540]) },
  { kind: 'balloon', n: 1, pace: 1.8, long: 24, y: 185, way: route([262, 880], [276, 960], [286, 860], [274, 760]) },
  { kind: 'balloon', n: 1, pace: 1.5, long: 24, y: 205, way: route([108, 850], [122, 950], [134, 850], [120, 760]) },
  {
    kind: 'geese',
    n: 1,
    pace: 13,
    long: 40,
    y: 128,
    way: route([0, 700], [40, 760], [80, 720], [120, 700], [160, 740], [200, 700], [240, 720], [280, 700], [320, 720]),
  },
];
/** Where a whale may come up, by bearing and distance. */
export const WHALES = [
  [8, 450],
  [66, 455],
  [318, 450],
  [222, 455],
  [136, 460],
].map(([b, d]) => ({ x: Math.sin((b * Math.PI) / 180) * d, z: -Math.cos((b * Math.PI) / 180) * d }));

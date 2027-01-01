// The railway round the island: where its line runs, how high, what carries it, and where it stops. land.mjs makes the
// ground fit it, and railway-route.mjs writes what the game has to know of it (games/splashdown/railway/route.ts).
// Move a corner or a height here, then run build.mjs. Everything that belongs to the line follows it: banks and
// cuttings, bridges, tunnels, crossings and stations.

/**
 * Corners of the line, counter-clockwise as seen from the air, starting at Mirror Lake: x, z, and how wide a curve goes
 * round each. No curve is tighter than 14 m, which is as much as the coach can take.
 */
export const CORNERS = [
  [-31, -57, 26],
  [-23.5, -36, 40],
  [-24, -14, 60],
  [-22, 26, 22],
  [-46, 47, 22],
  [-74, 47, 14],
  [-65, 81, 14.5],
  [-12, 81, 18],
  [-12, 192, 26],
  [40, 211, 40],
  [82, 206, 26],
  [89.5, 174, 28],
  [95, 159, 30],
  [95, 131, 24],
  [109, 106, 34],
  [106, 40, 60],
  [104, -36, 60],
  [113, -78, 50],
  [137, -103.5, 34],
  [188, -103.5, 20],
  [188, -171, 16],
  [112, -169.5, 90],
  [75, -166.5, 20],
  [57, -185, 20],
  [-14, -185, 24],
  [-27, -140, 50],
  [-31, -112, 60],
];
/**
 * How high its bed is by the nearest point of the line to each x and z, in metres, and evenly from one to the next.
 * Level at every station.
 */
export const HEIGHTS = [
  [-31, -86, 9.8],
  [-31, -58, 9.8],
  [-27, -47, 9.4],
  [-24, -12, 8.6],
  [-22, 20, 8.8],
  [-34, 38, 8.8],
  [-55, 47, 10],
  [-68, 60, 11.5],
  [-58, 80, 13.3],
  [-28, 81, 13.3],
  [-12, 104, 14.4],
  [-12, 172, 11.3],
  [40, 211, 8],
  [66, 208, 6.4],
  [95, 159, 2.8],
  [95, 133, 2.8],
  [105, 113, 2.1],
  [108.5, 98, 2.1],
  [106, 46, 4],
  [104, -30, 4],
  [110, -66, 4.2],
  [138, -101, 5.4],
  [176, -105, 7.7],
  [188, -131, 10],
  [187, -160, 10],
  [160, -169.5, 11.6],
  [100, -169, 13],
  [66, -175, 14.2],
  [33, -185, 15],
  [-6, -185, 15],
  [-26, -140, 12.6],
  [-31, -100, 10.6],
];
/**
 * Where it stops: the middle of its platform, and which side of the line that is on, 1 for the right of a train going
 * round forwards.
 */
export const STATIONS = [
  { name: 'Mirror Lake', x: -31, z: -71, side: -1, look: 'lodge', c: '#2f5d50' },
  { name: 'Red Canyon', x: -43.5, z: 81, side: 1, look: 'adobe', c: '#8f3f2c' },
  { name: 'Boardwalk Park', x: 95, z: 146, side: 1, look: 'seaside', c: '#2f6f9e' },
  { name: 'Maple Mill', x: 188, z: -147, side: 1, look: 'mill', c: '#3d4a3a' },
  { name: 'Sea Fort', x: 12, z: -185, side: 1, look: 'fort', c: '#37506e' },
];
/**
 * What carries it over whatever it can't bank up, from one place to another along the line. It stands on something
 * every `every` metres, and between `wide` ones, twice as far apart, there is room for boats to go under it.
 */
export const BRIDGES = [
  { look: 'stone', every: 8, from: [-24, -13], to: [-31, 34] },
  { look: 'timber', every: 5, from: [-34, 81], to: [-13.5, 91] },
  { look: 'timber', every: 5, from: [-12, 108], to: [-12, 164] },
  {
    look: 'pile',
    every: 5.5,
    from: [107.5, 84],
    to: [110, -64],
    wide: [
      [106, 49.5],
      [105, -6],
    ],
  },
  { look: 'timber', every: 5, from: [110, -64], to: [188, -125] },
  { look: 'iron', every: 99, from: [89, -168], to: [70, -170] },
];
export const TUNNELS = [
  { from: [-12, 174], to: [58, 210] },
  { from: [-30.5, -118], to: [-31, -103] },
];
/** Level crossings, and how wide the road is. A `gate` comes down across it. */
export const CROSSINGS = [
  { x: -27, z: -47.5, w: 7, gate: true },
  { x: -35, z: 38, w: 7, gate: true },
  { x: 105.5, z: 113, w: 7, gate: true },
  { x: 188, z: -134, w: 3 },
  { x: 74, z: 204, w: 4 },
  { x: 28, z: -185, w: 3 },
  { x: 108.5, z: 99, w: 8 },
];

const N = 7;
/** The line as points about a metre apart, each an x, a y and a z, the last one next to the first. */
export function lay() {
  const n = CORNERS.length;
  const legs = CORNERS.map((b, i) => {
    const a = CORNERS[(i + n - 1) % n];
    const c = CORNERS[(i + 1) % n];
    const out = p => {
      const l = Math.hypot(p[0] - b[0], p[1] - b[1]);
      return [(p[0] - b[0]) / l, (p[1] - b[1]) / l, l];
    };
    const u = out(a);
    const v = out(c);
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2;
    return {
      b,
      u,
      v,
      r: b[2],
      half,
      t: b[2] / Math.tan(half),
      bend: Math.PI - 2 * half,
      side: Math.sign(u[0] * v[1] - u[1] * v[0]),
    };
  });
  const pts = [];
  legs.forEach((p, i) => {
    const q = legs[(i + 1) % n];
    const room = p.v[2] - p.t - q.t;
    if (room < -0.01)
      throw new Error(
        `The railway's curves run into each other between ${p.b.slice(0, 2)} and ${q.b.slice(0, 2)}, by ${-room.toFixed(1)} m`,
      );
  });
  for (const { b, u, v, r, half, t, bend, side } of legs) {
    const m = Math.max(1, Math.round(r * bend * 4));
    const l = Math.hypot(u[0] + v[0], u[1] + v[1]);
    const cx = b[0] + (((u[0] + v[0]) / l) * r) / Math.sin(half);
    const cz = b[1] + (((u[1] + v[1]) / l) * r) / Math.sin(half);
    const from = Math.atan2(b[1] + u[1] * t - cz, b[0] + u[0] * t - cx);
    for (let j = 0; j <= m; j++) {
      const a = from - (side * bend * j) / m;
      pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
    }
  }
  // Evenly spaced, and eased into every bend, as a real line is.
  let k = 0;
  const even = pts => {
    const ring = [...pts, pts[0]];
    const run = [0];
    for (let i = 1; i < ring.length; i++)
      run.push(run[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
    k ||= 2 * Math.round(run.at(-1) / 2);
    return Array.from({ length: k }, (_, i) => {
      const d = (run.at(-1) * i) / k;
      let j = 1;
      while (run[j] < d) j++;
      const w = (d - run[j - 1]) / (run[j] - run[j - 1] || 1);
      return [0, 1].map(e => ring[j - 1][e] + (ring[j][e] - ring[j - 1][e]) * w);
    });
  };
  let line = even(pts);
  const ease = (list, half) =>
    list.map((_, i) => {
      let s = 0;
      for (let e = -half; e <= half; e++) s += list[(i + e + k) % k];
      return s / (2 * half + 1);
    });
  for (let t = 0; t < 2; t++) {
    const x = ease(
      line.map(p => p[0]),
      (N - 1) / 2,
    );
    const z = ease(
      line.map(p => p[1]),
      (N - 1) / 2,
    );
    line = line.map((_, i) => [x[i], z[i]]);
  }
  line = even(line);
  const near = (x, z) => {
    let best = 0;
    let m = Infinity;
    line.forEach((p, i) => {
      const d = Math.hypot(p[0] - x, p[1] - z);
      if (d < m) {
        m = d;
        best = i;
      }
    });
    if (m > 12) throw new Error(`Nowhere on the railway is near ${x}, ${z}`);
    return best;
  };
  const pins = HEIGHTS.map(([x, z, y]) => [near(x, z), y]).sort((a, b) => a[0] - b[0]);
  let y = line.map((_, i) => {
    const j = Math.max(
      0,
      pins.findIndex(p => p[0] > i),
    );
    const q = pins[j];
    const p = pins[(j + pins.length - 1) % pins.length];
    const u = ((i - p[0] + k) % k) / ((q[0] - p[0] + k) % k || k);
    return p[1] + (q[1] - p[1]) * u;
  });
  for (let t = 0; t < 3; t++) y = ease(y, 5);
  return line.map((p, i) => [p[0], y[i], p[1]]);
}
/** The line, and questions about it. Places along it are counted in points from its first. */
export function railway() {
  const line = lay();
  const n = line.length;
  /**
   * The nearest place on the line, how far off that is, how high the bed is there, and which side of the line they are
   * on, 1 for the right.
   */
  const near = (x, z) => {
    let at = 0;
    let m = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (line[i][0] - x) ** 2 + (line[i][2] - z) ** 2;
      if (d < m) {
        m = d;
        at = i;
      }
    }
    const [dx, dz] = way(at);
    return { at, off: Math.sqrt(m), y: line[at][1], side: (z - line[at][2]) * dx > (x - line[at][0]) * dz ? 1 : -1 };
  };
  /** Which way the line goes there. */
  const way = i => {
    const a = line[(i + n - 2) % n];
    const b = line[(i + 2) % n];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
  };
  const span = ({ from, to, ...q }) => {
    const a = near(...from).at;
    return { ...q, a, l: (near(...to).at - a + n) % n };
  };
  const bridges = BRIDGES.map(span);
  const tunnels = TUNNELS.map(span);
  const on = (spans, i, by = 0) => spans.find(s => (i - s.a + by + n) % n <= s.l + 2 * by);
  const stations = STATIONS.map(s => ({ ...s, at: near(s.x, s.z).at }));
  const crossings = CROSSINGS.map(c => ({ ...c, at: near(c.x, c.z).at }));
  const apart = (i, j) => Math.min((i - j + n) % n, (j - i + n) % n);
  /** The station there on that side of the line, with room for its platform and the ways up to it. */
  const station = (i, side) => stations.find(s => s.side === side && apart(i, s.at) <= 15);
  /** Where each bridge has legs, wherever `free` says that nothing is in the way of one. */
  const legs = free =>
    bridges.flatMap(b => {
      const out = [];
      const m = Math.max(1, Math.round(b.l / b.every));
      const wide = b.wide?.map(([x, z]) => (near(x, z).at - b.a + n) % n);
      const put = u => {
        const i = (b.a + Math.round(u)) % n;
        if (free(i, line[i][0], line[i][2])) out.push((Math.round((b.a + u) * 10) / 10) % n);
      };
      if (b.look === 'iron') return [];
      if (!wide) {
        for (let j = 0; j <= m; j++) put((b.l * j) / m);
        return out;
      }
      // The wide ones are laid out from where they begin, and the rest either side of them.
      const w = Math.round((wide[1] - wide[0]) / (2 * b.every));
      const before = Math.round(wide[0] / b.every);
      const after = Math.round((b.l - wide[1]) / b.every);
      for (let j = 0; j < before; j++) put((wide[0] * j) / before);
      for (let j = 0; j <= w; j++) put(wide[0] + ((wide[1] - wide[0]) * j) / w);
      for (let j = 1; j <= after; j++) put(wide[1] + ((b.l - wide[1]) * j) / after);
      return out;
    });
  /**
   * Somewhere to stand aside while a train goes by, on every bridge and in every tunnel, first on one side and then on
   * the other.
   */
  const refuges = [...bridges.map(b => [b, 17]), ...tunnels.map(t => [t, 14])]
    .flatMap(([q, every]) => {
      const m = Math.max(1, Math.round(q.l / every));
      return q.l < 12
        ? []
        : Array.from({ length: m }, (_, j) => [
            (Math.round((q.a + (q.l * (j + 0.5)) / m) * 10) / 10) % n,
            j % 2 ? 1 : -1,
          ]);
    })
    .filter(([s]) => {
      const [x, , z] = line[Math.round(s) % n];
      return Math.hypot(x - WORKINGS.meet[0], z - WORKINGS.meet[1]) > 6;
    });
  return {
    line,
    n,
    near,
    way,
    bridges,
    tunnels,
    bridge: (i, by) => on(bridges, i, by),
    tunnel: (i, by) => on(tunnels, i, by),
    stations,
    crossings,
    station,
    legs,
    refuges,
  };
}

/**
 * What stood where the line goes now: the piece, where it stood, where it stands instead, and how it is turned if not
 * as it was. Nothing new is said of it in sites.mjs,
 * as the island is laid out with it where it was, so that everything that grows comes up where it always has, and it is
 * moved after that.
 */
export const MOVED = [
  ['silo', -22.5, -29, -18, -41],
  ['haystack', -21, -12, -18.5, -10],
  ['haystack', -25, -8, -9.5, -16],
  ['park-house', -70, 74, -58, 63],
  ['ore-train', -12, 141, 21, 79, 0],
  ['canvas-tent', -14, 152, -20, 150.5],
  ['graves', 98, 160, 107, 159],
  ['graves', 98, 168, 107, 154, 0],
  // The carts pull out into the midway, with the planter alongside the graveyard.
  ['golf-cart-stand', 100, 135, 105.5, 146, 3],
  ['midway-planter', 116, 146, 114, 155],
  ['seaside-hall', 94, 115, 92.5, 115],
  ['station-wagon', 106, 114, 114.5, 109],
  ['beach-umbrella', 110, -56, 114, -55, 1],
  ['boat', 114, -66, 118, -63],
  ['beach-umbrella', 118, -76, 123, -73, 1],
  ['lifeguard-tower', 128, -92, 133, -86],
  ['beach-umbrella', 136, -96, 138, -93, 2],
  ['boat', 172, -98, 173, -96, 1],
  ['park-sign', 184, -139, 177, -138.5],
  ['graves', 194, -146, 199, -166],
  ['graves', 194, -153, 199, -161],
  ['park-house', 146, -168, 148, -178],
  ['park-house', 125, -176, 125, -177.5],
  ['park-sign', 35, -186, 36, -179.5],
  ['vegetable-patch', -30, -132, -38, -135],
  ['swing-tree', -34, -88, -42, -86],
];
/** Dirt tracks that went where the line does now, by where they set out from, and how they go instead. */
export const TRACKS = [
  { from: [122, 204] },
  {
    from: [188, -124],
    pts: [
      [207, -125],
      [202, -132],
      [208, -136],
      [220, -136],
      [234, -137],
    ],
  },
  {
    from: [186, -112],
    pts: [
      [202, -132],
      [195, -133.7],
      [188, -134],
      [179, -134],
      [166, -138],
    ],
  },
];
/**
 * Half how wide the bed is on a bank, and in a cutting, where there is a ditch each side to stand in while a train goes
 * by. How much is dug out for a tunnel, across and up, and what must be left over its roof.
 */
export const BED = 2.6;
export const DITCH = 3.6;
export const BORE = 3;
export const HEADROOM = 5;
export const OVER = 0.7;
/**
 * The old workings meet the tunnel under Dry Gulch on the level, on their way to the hidden pool. So there are two of
 * them, one each side of it.
 */
export const WORKINGS = { seed: 5, meet: [28, 207] };

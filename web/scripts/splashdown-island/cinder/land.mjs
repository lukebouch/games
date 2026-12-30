// The lie of Cinder Peak: a volcano whose crater is broken open to the northeast, a lake in it, and what runs out of
// the gap, water one way and lava the other. The wind brings rain to the west, so that is where it is green.
// x runs east and z south, in metres from the middle, as everywhere.
import { clamp, curve, fbm, hash, lerp, near, noise, smooth } from '../sums.mjs';

export const W = 480;
export const D = 432;
export const N = W * D;
export const SEA = -0.6;
const HW = W / 2;
const HD = D / 2;

export function* cells([x0, z0, x1, z1] = [-HW, -HD, HW, HD]) {
  for (let k = Math.max(0, Math.floor(z0 + HD)); k < Math.min(D, z1 + HD); k++) {
    for (let i = Math.max(0, Math.floor(x0 + HW)); i < Math.min(W, x1 + HW); i++)
      yield [k * W + i, i + 0.5 - HW, k + 0.5 - HD];
  }
}
export const cellOf = (x, z) => clamp(Math.floor(z + HD), 0, D - 1) * W + clamp(Math.floor(x + HW), 0, W - 1);
export const boxOf = (line, pad) => [
  Math.min(...line.map(p => p[0])) - pad,
  Math.min(...line.map(p => p[1])) - pad,
  Math.max(...line.map(p => p[0])) + pad,
  Math.max(...line.map(p => p[1])) + pad,
];

// ---- What the volcano is made round
/** The middle of the crater, and the way it is broken open, in degrees clockwise from north. */
export const CRATER = { x: -8, z: -30 };
export const BREACH = 50;
/** How high its floor and the top of the open slopes under its walls are. */
export const FLOOR = 50.5;
/** The lake's level, half metres from the sea's like all water here. */
export const LAKE = 49.9;
/** The way round its rim: how far out it goes. */
export const RIM = 49;
/** Somewhere round the crater: `bearing` in degrees clockwise from north, and how far from its middle. */
export const round = (bearing, r) => {
  const a = (bearing * Math.PI) / 180;
  return [CRATER.x + Math.sin(a) * r, CRATER.z - Math.cos(a) * r];
};
const bearingOf = (x, z) => ((Math.atan2(x - CRATER.x, CRATER.z - z) * 180) / Math.PI + 360) % 360;
/** How many degrees round it is from the gap, up to 180. */
export const fromBreach = b => Math.abs(((b - BREACH + 540) % 360) - 180);
/** How high the way round the rim is, that far round from the gap. */
export const crest = off => 51 + 32 * smooth(8, 158, off) + 2 * smooth(16, 40, off);

/** The coast, clockwise from the west. The third number is how rocky it is: 0 is a beach and 1 is cliffs. */
const COAST = [
  [-200, -8, 0.9],
  [-196, -50, 0.9],
  [-178, -92, 0.8],
  [-158, -126, 0.9],
  [-124, -148, 1],
  [-86, -156, 0.9],
  [-58, -172, 1],
  [-28, -188, 1],
  [4, -180, 1],
  [24, -164, 0.7],
  [44, -156, 0.1],
  [72, -158, 0],
  [98, -162, 0.2],
  [118, -178, 0.9],
  [148, -178, 1],
  [174, -160, 1],
  [186, -130, 1],
  [182, -98, 0.8],
  [190, -66, 0.7],
  [200, -34, 0.7],
  [208, 2, 1],
  [214, 26, 1],
  [204, 50, 1],
  [186, 64, 0.1],
  [168, 80, 0],
  [160, 102, 0],
  [168, 126, 0],
  [180, 144, 0.3],
  [172, 164, 0.9],
  [146, 172, 1],
  [116, 166, 0.9],
  [90, 160, 0.3],
  [62, 150, 0.1],
  [34, 140, 0],
  [6, 134, 0],
  [-20, 138, 0],
  [-44, 152, 0.2],
  [-62, 172, 0.8],
  [-92, 182, 0.9],
  [-122, 176, 0.6],
  [-144, 164, 0.1],
  [-166, 148, 0],
  [-184, 124, 0],
  [-190, 96, 0.1],
  [-184, 72, 0.3],
  [-190, 46, 0.8],
  [-200, 20, 0.9],
];
/** Rocks and islets off it: middle, half its size each way, and how rocky. */
export const ISLETS = [
  [-214, -118, 6, 9, 1],
  [-206, -132, 4, 5, 1],
  [-60, -198, 7, 5, 1],
  [22, -196, 5, 6, 1],
  [196, 92, 5, 7, 1],
  [204, 108, 4, 4, 1],
  [-34, 190, 5, 6, 0.8],
];
/** Turtle Lagoon, shut in by its bar. */
export const LAGOON = [-146, 122, 27, 21];

/** How the lava goes: from the east wall of the crater to the sea, and a trickle out of the notch in the south wall. */
export const FLOWS = [
  {
    keys: curve([
      [40, -6, 6],
      [54, 2, 5],
      [70, 10, 4.6],
      [88, 15, 4.6],
      [108, 24, 5],
      [130, 21, 5.4],
      [152, 27, 5.4],
      [176, 23, 7],
      [196, 27, 10],
      [212, 27, 12],
    ]),
    deep: 2.5,
  },
  {
    keys: curve([
      [-8, 18, 5],
      [-8, 30, 5],
      [-5, 38, 4],
      [2, 46, 3],
      [2, 56, 2],
    ]),
    deep: 1.5,
  },
];
/** Out of the lake through the gap, from one hot pool down to the next, and to the cove. The fourth number is its level. */
export const step = n => Math.round((SEA + n * 0.5) * 10) / 10;
export const POOLS = [
  // x, z, how far it reaches along and across, and which half metre its water is at.
  [45, -75, 6, 9, 90],
  [54, -84, 6, 11, 77],
  [63, -94, 6.5, 12, 64],
  [73, -104, 6.5, 13, 51],
  [83, -114, 7, 12, 39],
];
export const BECK = curve([
  [12, -48, 4],
  [26, -58, 4],
  [38, -68, 4],
  [45, -75, 5],
  [83, -114, 5],
  [88, -122, 4],
  [84, -132, 4],
  [88, -144, 5],
  [86, -158, 8],
  [88, -168, 10],
]);

/** The dark columns of Organ Point, and of the stacks off the beacon: middle, reach and how high. */
export const ORGANS = [
  [-34, -160, 24, 17],
  [-10, -166, 17, 11],
  [-58, -158, 13, 8],
  [154, -156, 15, 9],
  [172, -138, 11, 7],
  [-160, -112, 13, 8],
  [150, 156, 16, 7],
  [-84, 168, 14, 6],
];

/**
 * Draws it all: how high everything is in metres, how far inland, and what each metre is. `pads` are to be levelled:
 * x, z, half the size each way, how high unless it is as most of it was, and how far out it is eased. `layWays` is from ways.mjs.
 */
export function draw(pads, layWays) {
  const inland = new Float32Array(N);
  const rocky = new Float32Array(N);
  measure(inland, rocky);
  const H = new Float32Array(N);
  const crag = new Uint8Array(N); // 1 dark rock, 2 the banded inside of the crater, 3 columns.
  const wet = new Float32Array(N).fill(NaN);
  const flow = new Uint8Array(N);
  const trail = new Uint8Array(N);
  const lava = new Uint8Array(N);
  const steep = new Uint8Array(N);
  const g = { inland, rocky, H, crag, wet, flow, trail, lava, steep };
  slopes(g);
  ribs(g);
  farms(g);
  wall(g);
  shoulders(g);
  columns(g);
  water(g);
  channels(g);
  const ease = p => press(g, p);
  pads.filter(p => !p.late).forEach(ease);
  const ways = layWays(g);
  pads.filter(p => p.late).forEach(ease);
  return { ...g, ways };
}

function measure(inland, rocky) {
  const coast = curve(COAST, true);
  coast.push(coast[0]);
  const segs = Float64Array.from(coast.slice(1).flatMap((q, i) => [...coast[i], ...q]));
  const one = (c, X, Z) => {
    const x = X + 6 * fbm(X, Z, 40, 1003) + 2.5 * fbm(X, Z, 12, 1007);
    const z = Z + 6 * fbm(X, Z, 40, 1013) + 2.5 * fbm(X, Z, 12, 1017);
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
  for (const [c, x, z] of cells()) one(c, x, z);
  for (const [x, z, a, b, r] of ISLETS) {
    for (const [c, X, Z] of cells([x - a - 6, z - b - 6, x + a + 6, z + b + 6])) {
      const q = (1 - Math.hypot((X - x) / a, (Z - z) / b)) * Math.min(a, b) + 2 * fbm(X, Z, 9, 1023);
      if (q > inland[c]) {
        inland[c] = q;
        rocky[c] = r;
      }
    }
  }
}

/** Ribs of bare rock running down from the wall: bearing, how far out they go, how high and how thick. */
const RIBS = [
  [92, 92, 9, 5],
  [128, 98, 12, 6],
  [152, 84, 9, 5],
  [203, 88, 10, 5],
  [226, 96, 12, 6],
  [262, 82, 8, 4],
  [322, 98, 13, 6],
];
function ribs({ H, crag, inland }) {
  for (const [c, X, Z] of cells([CRATER.x - 104, CRATER.z - 104, CRATER.x + 104, CRATER.z + 104])) {
    const [x, z, s] = cracked(X, Z, 3, 1043);
    const r = Math.hypot(x - CRATER.x, z - CRATER.z);
    if (r < 60 || inland[c] < 20) continue;
    for (const [at, out, up, half] of RIBS) {
      const off = Math.abs(((bearingOf(x, z) - at + 6 * fbm(x, z, 30, 1045) + 540) % 360) - 180) * (Math.PI / 180) * r;
      const thick = half * (1.15 - 0.55 * smooth(62, out, r));
      if (r > out || off > thick) continue;
      const h = up * (1 - smooth(66, out, r)) * (1 - (off / thick) ** 2) + s * 1.2 + 0.6;
      H[c] += h;
      if (h > 1.4) crag[c] = 1;
    }
  }
}

/** The open slopes, from the foot of the crater's walls to the shore, creased by the rain. */
function slopes({ inland, rocky, H }) {
  for (const [c, x, z] of cells()) {
    const d = inland[c];
    if (d <= 0) {
      H[c] = -9;
      continue;
    }
    const r = Math.hypot(x - CRATER.x, z - CRATER.z);
    const b = bearingOf(x, z);
    const out = Math.max(0, r - 64);
    const u = out / (out + d);
    const gully = noise(b / 9 + 0.6 * fbm(x, z, 30, 1031), r / 90, 1033) * 2 - 1;
    const mid = 4 * u * (1 - u);
    let h = 3 + 47 * (1 - u) ** 1.08 + 3.4 * gully * mid + 2.4 * mid * fbm(x, z, 26, 1035) + 0.9 * fbm(x, z, 60, 1037);
    // Knolls and dells low down, so that nobody sees far.
    h +=
      (3 * smooth(0.1, 0.6, fbm(x, z, 25, 1039, 2)) - 1.6 * smooth(0.2, 0.7, fbm(x + 70, z, 24, 1040, 2))) *
      smooth(0.3, 0.75, u);
    if (r < 70) h = lerp(FLOOR - 1, h, smooth(60, 70, r));
    const beach = d < 20 ? 0.1 + d * 0.07 : 1.5 + (d - 20) * 0.42;
    const cliff = d < 1.4 + 2 * noise(x / 6, z / 6, 1051) ? 0.6 : 4 + 4 * noise(x / 22, z / 22, 1053) + (d - 2) * 0.5;
    H[c] = Math.min(Math.max(h, 0.8), lerp(beach, cliff, smooth(0.35, 0.65, rocky[c] + 0.16 * fbm(x, z, 20, 1041))));
  }
}

/** The farmed slope on the wet side, in steps two metres high. */
export const FARMS = { x: -142, z: 4, a: 42, b: 44 };
export const farmed = (x, z) =>
  Math.hypot((x - FARMS.x) / FARMS.a, (z - FARMS.z) / FARMS.b) + 0.1 * fbm(x, z, 16, 1061);
function farms({ H, inland, steep }) {
  for (const [c, x, z] of cells([-200, -60, -84, 62])) {
    if (inland[c] < 12 || farmed(x, z) > 1) continue;
    // Smooth where there is a way up, a few strides wide.
    const way = Math.abs(((z + 200 + 3 * fbm(x, z, 20, 1063)) % 25) - 12.5) < 2.2;
    if (way) continue;
    const h = H[c] + 1.2 * fbm(x, z, 22, 1065);
    H[c] = Math.floor(h / 2) * 2 + 0.5;
    steep[c] = 2;
  }
}

/** Uneven six-sided cells about `size` across, as cooling lava cracks into: the middle of the one a point is in. */
function cracked(x, z, size, seed) {
  const rows = size * 0.866;
  const row = Math.round(z / rows);
  let best = Infinity;
  let to = null;
  for (let j = row - 1; j <= row + 1; j++) {
    const shift = j & 1 ? 0.5 : 0;
    const col = Math.round(x / size - shift);
    for (let i = col - 1; i <= col + 1; i++) {
      const a = (i + shift + 0.36 * (hash(i, j, seed) - 0.5)) * size;
      const b = (j + 0.36 * (hash(i, j, seed + 1) - 0.5)) * rows;
      const e = (x - a) ** 2 + (z - b) ** 2;
      if (e < best) {
        best = e;
        to = [a, b, hash(i, j, seed + 2)];
      }
    }
  }
  return to;
}

/** Where the rim is broken through, for a bridge to go over: bearing, and half how wide in metres. */
export const NOTCHES = [
  [0, 5.5],
  [180, 6],
];
/** The crater's wall: banded and steep inside, columns outside, and horns either side of the gap. */
function wall({ H, crag, inland }) {
  for (const [c, X, Z] of cells([CRATER.x - 74, CRATER.z - 74, CRATER.x + 74, CRATER.z + 74])) {
    if (inland[c] < 2) continue;
    const [x, z, s] = cracked(X, Z, 3, 1071);
    const r = Math.hypot(x - CRATER.x, z - CRATER.z);
    const b = bearingOf(x, z);
    const off = fromBreach(b);
    const rough = 2.6 * fbm(x, z, 17, 1073);
    if (r < 36 + rough * 0.6) {
      H[c] = FLOOR;
      continue;
    }
    // The gap: open ground from the floor to the slopes.
    const open = smooth(15, 21, off + 3 * fbm(x, z, 12, 1075));
    if (!open || r > 68) {
      if (r < 68) H[c] = lerp(FLOOR, H[c], smooth(56, 68, r));
      continue;
    }
    const top = crest(off);
    const up = top - FLOOR;
    // Teeth along the outside of the way round: highest at the back and in two horns by the gap.
    const horn = Math.exp(-(((off - 27) / 8) ** 2));
    const crown = smooth(80, 130, off);
    const teeth = smooth(0.42, 0.8, noise(b / 9, 3, 1077)) * (0.5 + 0.7 * noise(b / 23, 7, 1078));
    const spike = (21 * horn + (5 + 16 * crown) * teeth) * Math.exp(-(((r - 55.5 - rough * 0.3) / 3.6) ** 2));
    let h;
    if (r < 46.5) {
      // A bench part of the way up the inside, wide enough to stand on.
      const q = (r - 36) / 10.5 + 0.1 * rough;
      h = FLOOR + up * (q < 0.28 ? 0.14 : q < 0.62 ? 0.5 : q < 0.85 ? 0.8 : 1) + s * 1.4;
      crag[c] = 2;
    } else {
      const q = clamp((r - 57) / 8 + 0.07 * rough, 0, 1);
      h = lerp(top, H[c], q < 0.2 ? q * 0.6 : q < 0.55 ? 0.38 : q < 0.9 ? 0.7 : 1) + spike + s * 2.2 * (1 - q);
      crag[c] = 1;
      if (q === 1 && spike < 1) {
        crag[c] = 0;
        continue;
      }
    }
    for (const [at, half] of NOTCHES) {
      const [nx, nz] = round(at, r);
      const away = Math.hypot(X - nx, Z - nz) / half + 0.12 * fbm(X, Z, 5, 1079);
      if (away < 1)
        h = Math.min(
          h,
          r < 44 ? FLOOR + (r - 36) * 0.4 : r < 56 ? top - 13 : Math.max(H[c], top - 13 - (r - 56) * 2.2),
        );
    }
    H[c] = Math.max(H[c], h);
  }
}

/** Shoulders built out from the wall to stand things on: middle, half the size each way, and how high. */
export const SHOULDERS = [
  [-65.5, 1, 12.5, 23, 85, 3],
  [-34, 20, 6, 7, 84],
  [36, 7, 4, 4, 67],
  [-27, -84, 4, 6, 65],
  [12, 23, 4, 6, 78],
];
function shoulders({ H, crag, inland }) {
  for (const [x, z, a, b, y, ragged = 0] of SHOULDERS) {
    for (const [c, X, Z] of cells([x - a - 16, z - b - 16, x + a + 16, z + b + 16])) {
      if (inland[c] < 4) continue;
      const [cx, cz, s] = cracked(X, Z, 3, 1087);
      // The edge of a big one is broken away in places.
      const edge = Math.min(a - Math.abs(cx - x), b - Math.abs(cz - z));
      const on = Math.abs(X - x) < a && Math.abs(Z - z) < b && !(edge < ragged && s < 0.62);
      const q =
        Math.hypot(Math.max(0, Math.abs(cx - x) - a), Math.max(0, Math.abs(cz - z) - b)) + 1.5 * fbm(cx, cz, 9, 1088);
      if (Math.hypot(X - CRATER.x, Z - CRATER.z) < 46 && !on) continue;
      const h = on ? y : y - 1.5 - Math.max(0, q) ** 1.35 * 1.25 - s * 2.4;
      if (h <= H[c] && !on) continue;
      H[c] = h;
      crag[c] = on ? 0 : 1;
    }
  }
}

/** Tall columns by the sea, stepped down to the water like organ pipes. */
function columns({ H, crag, inland }) {
  for (const [a, b, reach, up] of ORGANS) {
    for (const [c, X, Z] of cells([a - reach * 1.4, b - reach * 1.4, a + reach * 1.4, b + reach * 1.4])) {
      if (inland[c] < 1) continue;
      const [x, z, s] = cracked(X, Z, 2.6, 1081);
      const q = Math.hypot(x - a, z - b) / reach + 0.34 * fbm(x, z, 11, 1083);
      if (q > 1) continue;
      const ridge = 0.45 + 0.75 * noise(x / 8, z / 8, 1085);
      H[c] = Math.max(1, Math.min(H[c], 3 + inland[c] * 0.5) + up * Math.min(1, (1 - q) * 1.7) * ridge + s * 1.8 - 1);
      crag[c] = 3;
    }
  }
}

export const lakeOff = (x, z) => (Math.hypot((x + 14) / 22, (z + 26) / 18) - 1) * 18 + 3 * fbm(x, z, 15, 1091);
/** The rock in the middle of the lake. */
export const ISLET = [-14, -26, 6.5];
/** The lake, the stream out of it, the pools it fills, and the lagoon. */
function water(g) {
  const { H, wet, flow, crag, inland, steep } = g;
  for (const [c, x, z] of cells([-52, -60, 24, 6])) {
    const q = lakeOff(x, z);
    if (q > 3 || crag[c]) continue;
    const isle = ISLET[2] - Math.hypot(x - ISLET[0], z - ISLET[1]) + 0.8 * fbm(x, z, 5, 1093);
    if (q > 0) H[c] = FLOOR;
    else if (isle > 0) H[c] = Math.min(LAKE + 1.1, LAKE - 0.4 + isle * 0.5);
    else {
      H[c] = LAKE - clamp(0.6 - q * 0.14, 0.6, 1.4);
      wet[c] = LAKE;
    }
    if (isle > -0.5 && isle <= 0) H[c] = LAKE - 0.4;
  }
  // Shelves for the hot pools, each a few metres under the last, with a lip of its own round it.
  const [dx, dz] = [Math.SQRT1_2, -Math.SQRT1_2];
  for (const [c, x, z] of cells([30, -136, 110, -60])) {
    let best = null;
    for (const [i, [a, b, , , n]] of POOLS.entries()) {
      const on = (x - a) * dx + (z - b) * dz;
      const off = (x - a) * -dz + (z - b) * dx;
      const next = POOLS[i + 1];
      const end = next ? Math.hypot(next[0] - a, next[1] - b) - 7 : 9;
      if (on > -7.4 + 1.2 * fbm(x, z, 7, 1095) + Math.abs(off) * 0.12 && on <= end + 3)
        best = { i, on, off, y: step(n) };
    }
    if (!best || Math.abs(best.off) > 30) continue;
    const [, , along, across] = POOLS[best.i];
    const side = smooth(across + 1.5, across + 12, Math.abs(best.off) + 2 * fbm(x, z, 9, 1097));
    H[c] = lerp(Math.ceil((best.y + 0.1) * 2) / 2, H[c], side);
    if (side < 0.5) steep[c] = 1;
    const q = Math.hypot(best.on / along, best.off / across) + 0.14 * fbm(x, z, 6, 1099);
    if (q < 0.94) {
      H[c] = Math.round(2 * (best.y - (q > 0.8 ? 0.4 : 0.9))) / 2;
      wet[c] = best.y;
    }
  }
  for (const [c, x, z] of cells(boxOf(BECK, 12))) {
    const m = near(BECK, x, z);
    const half = lerp(m.p[2], m.q[2], m.u) / 2;
    const q = m.off - half - 0.4 * fbm(x, z, 6, 1101);
    if (inland[c] <= 0 || !Number.isNaN(wet[c]) || q > 9) continue;
    const at = { x: lerp(m.p[0], m.q[0], m.u), z: lerp(m.p[1], m.q[1], m.u) };
    const [px, pz] = [at.x, at.z];
    let y;
    if (pz > -72) y = LAKE;
    else if (px + -pz < 197 && pz > -114) {
      const i = POOLS.findLastIndex(([a, b]) => (px - a) * dx + (pz - b) * dz > -7);
      y = step(POOLS[Math.max(0, i)][4]);
    } else y = Math.max(SEA, step(39 - Math.floor(Math.max(0, -pz - 119) * 0.95)));
    if (q <= 0 && lakeOff(x, z) > 0) {
      H[c] = Math.round(2 * (y - (q > -1 ? 0.4 : 0.9))) / 2;
      wet[c] = y;
      flow[c] = y === LAKE ? 1 : pz > -114 ? 2 : 3;
      crag[c] = steep[c] = 0;
    } else if (pz < -114 || pz > -72) H[c] = lerp(Math.ceil((y + 0.1) * 2) / 2, H[c], smooth(1, 9, q));
  }
  const [lx, lz, a, b] = LAGOON;
  for (const [c, x, z] of cells([lx - a - 9, lz - b - 9, lx + a + 9, lz + b + 9])) {
    const q = Math.hypot((x - lx) / a, (z - lz) / b) + 0.12 * fbm(x, z, 14, 1103);
    if (q > 1.3 || inland[c] < 0.5) continue;
    if (q > 1) H[c] = Math.min(H[c], 0.5 + (q - 1) * 9);
    else {
      H[c] = -Math.round(2 * clamp(1.5 + (1 - q) * 3, 1.5, 2.5)) / 2;
      wet[c] = SEA;
    }
  }
}

/** Beds for the lava, between banks it has built itself. */
function channels({ H, lava, inland, crag, steep }) {
  for (const [n, { keys, deep }] of FLOWS.entries()) {
    // Its bed goes down and never up.
    const floor = [];
    let y = Infinity;
    for (const [x, z] of keys) {
      const h = inland[cellOf(x, z)] > 0 ? H[cellOf(x, z)] : 0.5;
      floor.push((y = Math.min(y, h - deep * smooth(0, 14, Math.hypot(x - keys[0][0], z - keys[0][1])))));
    }
    const line = keys.map((k, i) => [...k, Math.max(0.5, floor[i])]);
    for (const [c, x, z] of cells(boxOf(line, 12))) {
      if (inland[c] < 0.5) continue;
      const m = near(line, x, z);
      const half = lerp(m.p[2], m.q[2], m.u) / 2;
      const q = m.off - half - 0.5 * fbm(x, z, 5, 1111);
      const bed = lerp(m.p[3], m.q[3], m.u);
      if (q <= 0) {
        H[c] = bed;
        lava[c] = n + 1;
        crag[c] = 0;
        steep[c] = 1;
      } else if (q < 6 && !crag[c]) {
        H[c] = Math.max(H[c], bed + 1) + 1.2 * (1 - smooth(1.5, 6, q));
        if (q < 2.5) steep[c] = 1;
      }
    }
  }
}

function press({ H, inland, steep, crag, wet, lava, trail }, { x: px, z: pz, a, b, y, skirt = 7, cut }) {
  if (y === undefined) {
    const lie = [];
    for (const [c] of cells([px - a, pz - b, px + a, pz + b])) lie.push(H[c]);
    lie.sort((p, q) => p - q);
    y = Math.round(lie[lie.length >> 1] * 2) / 2;
  }
  const reach = cut ? 1 : skirt;
  for (const [c, x, z] of cells([px - a - reach, pz - b - reach, px + a + reach, pz + b + reach])) {
    if (inland[c] < 1 || !Number.isNaN(wet[c]) || lava[c]) continue;
    const q = Math.hypot(Math.max(0, Math.abs(x - px) - a), Math.max(0, Math.abs(z - pz) - b));
    if (q > 0 && (crag[c] || trail[c] || cut)) continue;
    H[c] = lerp(y, H[c], smooth(0, reach, q));
    if (q < 1) steep[c] = crag[c] = 0;
  }
}

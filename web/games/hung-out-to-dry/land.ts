// The island: its ground, houses, bridge and washing lines. Server and browsers must agree on all of it, so it has luck
// only by seed.
// East is +x and south, where the fjord meets the sea, is +z. A unit is about a metre, and the sea is at 0.
import { clamp } from '../../kit/math.ts';

/** The ground is kept in squares of STEP, and everything outside them is open sea. */
export const SIZE = 1300;
export const CELLS = 400;
export const STEP = SIZE / CELLS;
export const HALF = SIZE / 2;
export const DEEP = -22;
export const rng = (s: number) => () => {
  s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
  return s / 4294967296;
};

// ---- noise ----
const dice = (() => {
  const r = rng(8);
  const d = new Float32Array(65536);
  for (let i = 0; i < d.length; i++) d[i] = r();
  return d;
})();
const at = (i: number, j: number) => dice[((i & 255) << 8) | (j & 255)];
function noise(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  let u = x - i;
  let v = z - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
/** Soft lumps, about 0 to 1. */
export function lumps(x: number, z: number) {
  let height = 0.5;
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    sum += height * noise(x, z);
    const turned = x * 1.6 - z * 1.2;
    z = x * 1.2 + z * 1.6;
    x = turned;
    height *= 0.5;
  }
  return sum;
}
function ridges(x: number, z: number) {
  let height = 0.55;
  let sum = 0;
  let weight = 1;
  for (let i = 0; i < 6; i++) {
    let ridge = 1 - Math.abs(2 * noise(x, z) - 1);
    ridge *= ridge * weight;
    weight = Math.min(1, ridge * 1.8);
    sum += height * ridge;
    const turned = x * 1.6 - z * 1.2;
    z = x * 1.2 + z * 1.6;
    x = turned;
    height *= 0.5;
  }
  return sum;
}
export const smooth = (a: number, b: number, x: number) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const hill = (x: number, z: number, atX: number, atZ: number, wide: number) =>
  Math.exp(-((x - atX) ** 2 + (z - atZ) ** 2) / (wide * wide));

// ---- ground ----
/** The middle of the fjord at this z. */
export const fjord = (z: number) => 45 * Math.sin((z - 560) * 0.0075 + 0.6) + 10;
function shape(x: number, z: number) {
  const wobble = lumps(x * 0.012, (z - 560) * 0.012) - 0.5;
  const out = Math.hypot(x / 1.25, z) + wobble * 190;
  const north = z - 560;
  let height = DEEP + 29 * smooth(470, 400, out);
  if (height > 0) {
    const mountains =
      210 * hill(x, north, -250, -560, 125) +
      150 * hill(x, north, -250, -310, 90) +
      300 * hill(x, north, 230, -690, 150) +
      120 * hill(x, north, 285, -370, 105) +
      190 * hill(x, north, -80, -880, 130);
    height +=
      mountains * (0.35 + 0.95 * ridges(x * 0.011 + 3, north * 0.011)) + (lumps(x * 0.04, north * 0.04) - 0.4) * 16;
  }
  return (
    height -
    Math.max(0, height - DEEP - 2) * smooth(82, 42, Math.abs(x - fjord(z)) + wobble * 30) * smooth(-240, -130, z)
  );
}
const ROW = CELLS + 1;
const grid = new Float32Array(ROW * ROW).fill(NaN);
/** The ground at a corner of the squares. Worked out when first asked for, so nobody has to wait for all of it. */
export function corner(i: number, j: number) {
  const at = j * ROW + i;
  const height = grid[at];
  // NaN is the only thing that isn't itself.
  return height === height ? height : (grid[at] = shape(i * STEP - HALF, j * STEP - HALF));
}
/** How high the ground is, or how deep the sea. */
export function ground(x: number, z: number) {
  const u = (x + HALF) / STEP;
  const v = (z + HALF) / STEP;
  if (!(u >= 0 && v >= 0 && u < CELLS && v < CELLS)) return DEEP;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const f = u - i;
  const g = v - j;
  return (
    (corner(i, j) * (1 - f) + corner(i + 1, j) * f) * (1 - g) +
    (corner(i, j + 1) * (1 - f) + corner(i + 1, j + 1) * f) * g
  );
}
/** What is there to land on: the ground, or the sea over it. */
export const surface = (x: number, z: number) => Math.max(0, ground(x, z));
/** The highest ground on the way from one place to another. */
export function highest(x: number, z: number, dx: number, dz: number, far: number, step = 12) {
  let h = 0;
  for (let d = 0; d <= far; d += step) h = Math.max(h, ground(x + dx * d, z + dz * d));
  return h;
}

/** Whether the land is between a place and the sun. */
export function shaded(x: number, y: number, z: number, [sx, sy, sz]: readonly [number, number, number]) {
  const flat = Math.hypot(sx, sz);
  const rise = sy / flat;
  for (let t = 8; t < 500; t *= 1.3) {
    const up = y + 1 + t * rise;
    if (up > 345) return false;
    if (ground(x + (sx / flat) * t, z + (sz / flat) * t) > up) return true;
  }
  return false;
}

// ---- what people built ----
export type House = { x: number; y: number; z: number; yaw: number; kind: number };
const HOUSE_R = 4.6;
const HOUSE_H = 8.5;
let village: House[] | null = null;
export function houses(): House[] {
  if (village) return village;
  const random = rng(31);
  const all: House[] = [];
  for (let tries = 0; tries < 1200 && all.length < 85; tries++) {
    const z = 410 - random() * 480;
    const side = random() < 0.5 ? -1 : 1;
    const x = fjord(z) + side * (62 + random() * 65);
    const yaw = random() * 0.7 + side * 1.4;
    const y = ground(x, z);
    if (y < 3 || y > 26 || Math.abs(ground(x + 4, z) - y) > 2.5 || all.some(h => Math.hypot(h.x - x, h.z - z) < 10))
      continue;
    // On a slope it is built up, or its windows and doors would be in the hill behind it.
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const high = Math.max(
      ...[-3, 3].flatMap(u => [-4, 4].map(v => ground(x + u * cos + v * sin, z - u * sin + v * cos))),
    );
    all.push({ x, y: Math.max(y - 1, high - 2.9), z, yaw, kind: all.length });
  }
  // Not where a pole for the washing stands, nor a pier of the bridge.
  const posts = [
    ...strung().flatMap(line => [line.a, line.b].map(([x, , z]) => ({ x, z, r: 5 }))),
    ...[-1, 1].map(side => ({ x: BRIDGE.x + side * (BRIDGE.reach - 3), z: BRIDGE.z, r: 9 })),
  ];
  return (village = all.filter(h => posts.every(post => Math.hypot(h.x - post.x, h.z - post.z) > post.r)));
}
/** Other buildings there are to fly into: round, `r` across and `h` high, from `y` up. */
type Stout = { x: number; y: number; z: number; r: number; h: number };
/** The church on the western headland, with its spire toward the fjord, and the lighthouse on the eastern. */
export const CHURCH = { x: -104, z: 372, yaw: 1.2, y: ground(-104, 372) - 0.4 };
export const LIGHT = { x: 78, z: 419, y: ground(78, 419) - 0.4 };
/**
 * A boathouse at the water's edge, and the jetty beside it. `yaw` is the way out to sea, and `far` how far the jetty
 * goes.
 */
export type Quay = { x: number; y: number; z: number; yaw: number; far: number };
let harbour: Quay[] | null = null;
export function quays(): Quay[] {
  if (harbour) return harbour;
  const random = rng(12);
  const all: Quay[] = [];
  for (let z = 392; z > -90; z -= 8) {
    for (const side of [-1, 1]) {
      const beach = z + random() * 9;
      const middle = fjord(beach);
      let out = 40;
      while (out < 90 && ground(middle + side * out, beach) < 0.5) out += 0.5;
      const x = middle + side * out;
      const slopeX = ground(x + 4, beach) - ground(x - 4, beach);
      const slopeZ = ground(x, beach + 4) - ground(x, beach - 4);
      const steep = Math.hypot(slopeX, slopeZ) || 1;
      const yaw = Math.atan2(-slopeX / steep, -slopeZ / steep);
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const backX = x - sin * 1.5;
      const backZ = beach - cos * 1.5;
      const y = ground(backX, backZ);
      // Only where the beach is gentle, the water beyond it is deep, and nobody lives or hangs washing already.
      if (
        out > 88 ||
        ground(x - sin * 5, beach - cos * 5) > 5.5 ||
        ground(x + sin * 16, beach + cos * 16) > -4 ||
        Math.abs(beach - BRIDGE.z) < 14
      )
        continue;
      if (
        houses().some(h => Math.hypot(h.x - backX, h.z - backZ) < 8.6) ||
        all.some(q => Math.hypot(q.x - backX, q.z - backZ) < 27)
      )
        continue;
      all.push({ x: backX, y: Math.max(0.2, y) - 0.3, z: backZ, yaw, far: 12 + random() * 6 });
    }
  }
  return (harbour = all);
}
let stout: Stout[] | null = null;
export const stouts = () =>
  (stout ??= [
    { ...CHURCH, r: 4.6, h: 10 },
    { x: CHURCH.x + Math.sin(CHURCH.yaw) * 5.6, y: CHURCH.y, z: CHURCH.z + Math.cos(CHURCH.yaw) * 5.6, r: 1.9, h: 22 },
    { ...LIGHT, r: 2, h: 17.5 },
    ...quays().map(q => ({ ...q, r: 3, h: 5.2 })),
  ]);
export type Box = { x: number; y: number; z: number; w: number; h: number; d: number };
export const BRIDGE = { z: 160, x: fjord(160), deck: 40, tower: 52, top: 72, reach: 115 };
/** The stairs up to either end of it, on the far side of the pier there, down to the ground at `foot`. */
export const stairs = [-1, 1].map(s => {
  const x = BRIDGE.x + s * (BRIDGE.reach + 1.2);
  const foot = ground(x, BRIDGE.z);
  return { side: s, foot, x, y: (BRIDGE.deck + foot) / 2, z: BRIDGE.z, w: 3, h: BRIDGE.deck - foot + 2, d: 7 };
});
/** Its deck, towers and piers. */
export const steel: readonly Box[] = [
  { x: BRIDGE.x, y: BRIDGE.deck, z: BRIDGE.z, w: BRIDGE.reach * 2, h: 1.6, d: 6 },
  ...[-1, 1].flatMap(s => [
    ...[-2.6, 2.6].map(q => ({ x: BRIDGE.x + s * BRIDGE.tower, y: 28, z: BRIDGE.z + q, w: 2, h: 90, d: 2 })),
    ...[62, 72].map(y => ({ x: BRIDGE.x + s * BRIDGE.tower, y, z: BRIDGE.z, w: 2, h: 2, d: 7 })),
    // A stone pier under either end.
    { x: BRIDGE.x + s * (BRIDGE.reach - 3), y: 21, z: BRIDGE.z, w: 5, h: 37, d: 7 },
  ]),
];
/** What there is of the bridge to fly into. Its cables are let off. */
export const beams: readonly Box[] = [...stairs, ...steel];
/** Whether something `r` across is in a building or the bridge. */
export function blocked(x: number, y: number, z: number, r: number) {
  for (const b of beams) {
    if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(y - b.y) < b.h / 2 + r && Math.abs(z - b.z) < b.d / 2 + r)
      return true;
  }
  if (y > 40 || Math.abs(x) > 260) return false;
  for (const h of houses()) {
    if (y < h.y + HOUSE_H && (x - h.x) ** 2 + (z - h.z) ** 2 < (HOUSE_R + r * 0.5) ** 2) return true;
  }
  for (const s of stouts()) {
    if (y < s.y + s.h && (x - s.x) ** 2 + (z - s.z) ** 2 < (s.r + r * 0.5) ** 2) return true;
  }
  return false;
}

// ---- washing lines and where to deliver ----
export type Peg = { id: number; x: number; y: number; z: number; kind: number };
/** A line between two poles, or masts, each pole standing at `foot`. */
export type Strung = {
  a: [x: number, y: number, z: number];
  b: [x: number, y: number, z: number];
  foot: [number, number];
  yaw: number;
  pegs: Peg[];
};
export const PEGS = 5;
/** Where the middle is, which way it runs, and how far it hangs above the highest ground under it. */
const LINES: readonly (readonly [x: number, z: number, way: number, up: number])[] = [
  [110, 320, 0.3, 15],
  [165, 270, 1.2, 16],
  [85, 235, 1.5, 17],
  [160, 130, 0.2, 18],
  [75, 80, 1.5, 16],
  [-125, 330, 0.4, 17],
  [-115, 225, 1.4, 18],
  [-85, 115, 1.5, 15],
  [-100, 20, 1.2, 18],
  [-75, -60, 1.5, 18],
  [fjord(300), 300, 1.5, 18],
  [fjord(90), 90, 0.1, 18],
  [fjord(10), 10, 1.4, 20],
  [fjord(-90), -90, 1.5, 18],
  [BRIDGE.x, BRIDGE.z, 0, 54],
  [10, -220, 0.4, 20],
  [220, 40, 0.8, 22],
  [-250, 300, 0.2, 20],
];
let hung: Strung[] | null = null;
export function strung(): Strung[] {
  return (hung ??= LINES.map(([x, z, way, up], line) => {
    const cos = Math.cos(way);
    const sin = Math.sin(way);
    const half = 24;
    const end = (part: number): [number, number] => [x + cos * half * part, z + sin * half * part];
    let top = 0;
    for (let part = -1.2; part <= 1.2; part += 0.2) top = Math.max(top, ground(...end(part)));
    const y = top + up;
    const [ax, az] = end(-1);
    const [bx, bz] = end(1);
    return {
      a: [ax, y + 1.6, az],
      b: [bx, y + 1.6, bz],
      foot: up > 40 ? [y - 14, y - 14] : [Math.max(-3, ground(ax, az)), Math.max(-3, ground(bx, bz))],
      yaw: -way,
      pegs: Array.from({ length: PEGS }, (_, i) => {
        const part = ((i - (PEGS - 1) / 2) / (PEGS - 1)) * 1.6;
        return {
          id: line * PEGS + i,
          x: x + cos * half * part,
          y: y + 1.6 - 1.4 * (1 - part * part),
          z: z + sin * half * part,
          kind: (line * 7 + i * 3) % KINDS,
        };
      }),
    };
  }));
}
export const pegs = () => strung().flatMap(s => s.pegs);
/**
 * Kinds of laundry, which are in line/cloth.ts. A line is sent as a digit for each piece, so there can't be more than
 * ten.
 */
export const KINDS = 10;
export type Spot = { x: number; y: number; z: number; yaw: number };
/** The hoop's places, all along the fjord. */
const SPOTS: readonly (readonly [x: number, z: number, up: number])[] = [
  [fjord(330), 330, 40],
  [fjord(60), 60, 36],
  [130, 300, 46],
  [BRIDGE.x, BRIDGE.z, 98],
  [-110, 60, 44],
  [fjord(-70), -70, 50],
  [85, 130, 44],
  [fjord(230), 230, 26],
];
/** How near its middle counts as through it. */
export const HOOP = 16;
let places: Spot[] | null = null;
export const spots = (): Spot[] =>
  (places ??= SPOTS.map(([x, z, up], i) => ({
    x,
    y: up > 90 ? up : Math.max(0, highest(x - 20, z, 1, 0, 40)) + up,
    z,
    yaw: [0, 0.2, 0.9, 0, 1.2, 0.1, 0.7, 0][i],
  })));
/** Where planes come in, and the way they face. */
const DOORS: readonly (readonly [x: number, z: number, yaw: number])[] = [
  [25, 520, 0],
  [-170, 420, -0.5],
  [230, 400, 0.6],
  [330, 120, 1.5],
  [-330, 190, -1.6],
  [-60, -380, 3.1],
  [130, -360, 3],
  [-350, -100, -2],
];
let doors_: Spot[] | null = null;
export const doors = (): Spot[] =>
  (doors_ ??= DOORS.map(([x, z, yaw]) => ({
    x,
    z,
    yaw,
    y: Math.max(75, highest(x, z, -Math.sin(yaw), -Math.cos(yaw), 150) + 30),
  })));

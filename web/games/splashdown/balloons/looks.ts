// What the cloth of each balloon looks like, out of cubes a good foot across, in the same blocks as the island and as
// the teapot at the balloon meet (visitors/models/balloons.ts).
// Each is a solid thing, told by what colour it is at a spot in it: metres to its right, up and back from the middle of
// its cloth, so that its face is toward -z. Only its skin is kept, so from the basket you look up into it.
import { hash } from '../../../engine/kit.ts';
import type { Design } from './designs.ts';

/** How big a cube is, and how far out the furthest of them may be: to the sides, down and up. */
export const CUBE = 0.4;
const WIDE = 9;
const DEEP = 5.5;
const TALL = 10;
type Skin = (x: number, y: number, z: number) => string | null;
const TAU = Math.PI * 2;
const { sqrt, abs, floor, atan2, max, min, hypot } = Math;
const RED = '#e2413a';
const ORANGE = '#f58a2c';
const GOLD = '#ffc93c';
const CREAM = '#fff1d6';
const WHITE = '#fffdf6';
const NAVY = '#22305e';
const BLUE = '#3a7bd5';
const SKY = '#7cc8ee';
const TEAL = '#2fa79b';
const GREEN = '#4f9d4b';
const PINE = '#2f6b45';
const LIME = '#a5cf4c';
const PLUM = '#7b3f8f';
const PINK = '#f47aa6';
const INK = '#26282f';
const BROWN = '#8a5a36';
const TAN = '#d9a870';
const SAND = '#ecd3a0';

/** How far round something is, in shares of a turn, a half being its face. */
const turn = (x: number, z: number) => (atan2(x, z) / TAU + 1) % 1;
/** The nth of some colours, round and round. */
const nth = (all: readonly string[], n: number) => all[((floor(n) % all.length) + all.length) % all.length];
/** From 0 up to 1 and down again, once for each whole number. */
const zig = (n: number) => abs((n - floor(n)) * 2 - 1);
const round = (x: number, y: number, z: number, a: number, b = a, c = a) => (x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2;
/** How wide a balloon that is only a balloon is, that high up: its mouth is at -5.2 and its crown at 5.6. */
function girth(y: number) {
  if (y > 5.6 || y < -5.25) return 0;
  if (y > 0.6) return 5 * sqrt(1 - ((y - 0.6) / 5) ** 2);
  const u = (0.6 - y) / 5.85;
  return 5 - 3.7 * u ** 1.5;
}
/** A plain one, coloured by how far round and how high. */
const plain =
  (paint: (a: number, y: number, x: number, z: number) => string): Skin =>
  (x, y, z) =>
    hypot(x, z) <= girth(y) + 0.05 ? (y < -4.7 ? INK : paint(turn(x, z), y, x, z)) : null;
/** The cloth under whatever a shaped one is, down to where the flame goes in. */
const neck = (x: number, y: number, z: number, top: number, wide: number, c: string) =>
  y < top && y > -5.25 && hypot(x, z) <= 1.3 + (wide - 1.3) * (1 - ((top - y) / (top + 5.25)) ** 0.8) + 0.05
    ? y < -4.7
      ? INK
      : c
    : null;
/** Whether a spot is in a flat round patch on whatever faces -z, as eyes are. */
const spot = (x: number, y: number, u: number, v: number, r: number) => hypot(x - u, y - v) <= r;

const SKINS: Record<Design, Skin> = {
  // Dawn from the mouth up, in points.
  sunrise: plain((a, y) => {
    const h = y + zig(a * 10) * 1.5;
    return h < -2.6
      ? PLUM
      : h < -1.1
        ? '#c2457c'
        : h < 0.4
          ? RED
          : h < 1.9
            ? ORANGE
            : h < 3.3
              ? GOLD
              : h < 4.7
                ? '#ffe48a'
                : CREAM;
  }),
  harlequin: plain((a, y) => {
    const u = floor(a * 9 + (y + 0.6) / 3.6 + 20);
    const v = floor(a * 9 - (y + 0.6) / 3.6 + 20);
    return y > 4.7 || y < -4 ? NAVY : nth((u - v) % 2 ? [TEAL, CREAM] : [RED, GOLD], floor((u + v) / 2));
  }),
  // The park service's own: hills and pines under a pale sky.
  ranger: plain((a, y) => {
    if (y > 4.6) return GOLD;
    if (y > 2.5) return PINE;
    if (y > 2) return GOLD;
    const pine = (n: number, foot: number, tall: number, wide: number) => {
      const d = (abs(((a * n) % 1) - 0.5) / n) * TAU * 5;
      const h = y - foot;
      return h > 0 && h < tall && d < (1 - h / tall) * wide + 0.2;
    };
    if (y < -2.4) return y < -3.4 ? BROWN : '#6f9a48';
    if (pine(8, -2.6, 3.4, 1.3)) return PINE;
    return y < -1.6 + zig(a * 4 + 0.3) * 3 ? '#8fb9bf' : CREAM;
  }),
  swirl: plain((a, y) => (y > 5.1 ? WHITE : nth([RED, ORANGE, GOLD, GREEN, BLUE, PLUM], a * 12 + y * 0.62 + 60))),
  // Somebody's grandmother has been busy.
  patchwork: plain((a, y) => {
    const n = floor(a * 12);
    const m = floor((y + 6) / 2.05);
    const u = abs(((a * 12) % 1) - 0.5);
    const v = abs((((y + 6) / 2.05) % 1) - 0.5);
    const all = [PINK, SKY, GOLD, LIME, CREAM, '#ff9d6e', '#b99be0', TEAL];
    const c = (n * 3 + m * 5 + floor(hash(n, m) * 3)) % 8;
    return hash(n + 9, m) > 0.55 && max(u, v) < 0.26 ? all[(c + 3) % 8] : all[c];
  }),
  starry: plain((a, y) => {
    if (
      abs(a - 0.5) < 0.17 &&
      round((a - 0.5) * 31, y - 1.4, 0, 2.3) <= 1 &&
      round((a - 0.535) * 31, y - 1.8, 0, 2) > 1
    )
      return '#ffe58a';
    const n = floor(a * 11);
    const m = floor((y + 6) / 2.2);
    const u = ((((a * 11) % 1) - 0.3 - hash(n, m) * 0.4) * TAU * 5) / 11;
    const v = ((((y + 6) / 2.2) % 1) - 0.3 - hash(m, n) * 0.4) * 2.2;
    const near = abs(u) + abs(v);
    return hash(n, m + 20) > 0.3 && abs(a - 0.5) > 0.14 && near < (hash(n + 5, m) > 0.6 ? 0.72 : 0.42)
      ? near < 0.4
        ? WHITE
        : GOLD
      : y < -3
        ? '#4a3f8c'
        : y < -0.6 + zig(a * 7)
          ? '#33408a'
          : NAVY;
  }),
  bee(x, y, z) {
    // Wings folded back along its sides, and feelers.
    for (const s of [-1, 1]) {
      if (round(x - s * 6.2, y - 2.9, z - 1.2, 2.5, 1.5, 1.1) <= 1)
        return round(x - s * 6.4, y - 2.9, 0, 1.7, 0.8, 1) <= 1 ? '#d7f1fa' : WHITE;
      if (y > 4 && y < 7.2 && hypot(x - s * (1.1 + (y - 4) * 0.35), z + 2.2) < 0.36) return INK;
      if (round(x - s * 2.3, y - 7.4, z + 2.2, 0.8) <= 1) return INK;
    }
    if (hypot(x, z) > girth(y) + 0.05) return null;
    if (y < -4.7) return INK;
    if (z < -2) {
      for (const s of [-1, 1]) {
        if (spot(x, y, s * 1.7 - 0.25, 2.4, 0.4)) return WHITE;
        if (spot(x, y, s * 1.7, 2, 1)) return INK;
        if (spot(x, y, s * 3.1, 0.5, 0.75)) return PINK;
      }
      if (abs(x) < 1.8 && y > -0.6 + x * x * 0.3 - 0.4 && y < 0.1 + x * x * 0.3 - 0.4) return INK;
    }
    return y > 0 && z < -1.2 ? GOLD : nth([GOLD, INK], (y + 7.4) / 1.6);
  },
  chequers: plain((a, y) => (y > 4.6 || y < -3.9 ? NAVY : (floor(a * 12) + floor((y + 8.1) / 2.15)) % 2 ? RED : WHITE)),
  pineapple(x, y, z) {
    // Leaves in three rings, each standing up straighter.
    const r = hypot(x, z);
    const a = turn(x, z);
    const up = y - 4.4;
    if (up > 0) {
      for (const [n, foot, long, out, c] of [
        [5, 0, 5.4, 0.5, '#6cbf4b'],
        [8, 0, 3.9, 1.9, GREEN],
        [10, -0.4, 2.7, 3.2, PINE],
      ] as const) {
        const u = (up - foot) / long;
        const at = 0.7 + out * u;
        if (
          u < 1 &&
          u > -0.2 &&
          r > at - 0.6 &&
          r < at + 0.45 &&
          (abs(((a * n) % 1) - 0.5) * r * TAU) / n < 0.95 * (1 - u * 0.85)
        )
          return c;
      }
    }
    if (round(x, y, z, 4.3, 5.1) > 1) return neck(x, y, z, -3.2, 2.9, TAN);
    // Dark glasses, as it has come out without a hat.
    if (z < -2) {
      for (const s of [-1, 1]) {
        if (abs(x - s * 1.55) < 1.15 && y > 0.6 && y < 2.1 && !(y < 1 && abs(x - s * 1.55) > 0.8))
          return y > 1.6 && x - s * 1.55 < -0.3 && x - s * 1.55 > -0.9 ? '#6f7f9f' : INK;
      }
      if (abs(x) < 3 && y > 1.6 && y < 2.1) return INK;
      if (abs(x) < 1.6 && abs(y + 1.4 - x * x * 0.32) < 0.3) return BROWN;
    }
    if (abs(y - 1.85) < 0.3 && x * x > 9) return INK;
    const u = a * 12 + y / 2.1;
    const v = a * 12 - y / 2.1 + 40;
    const edge = min(abs(u - Math.round(u)), abs(v - Math.round(v)));
    return edge < 0.13 ? '#c9812b' : abs((u % 1) - 0.5) < 0.17 && abs((v % 1) - 0.5) < 0.17 ? BROWN : '#ffc23a';
  },
  whale(x, y, z) {
    // Its tail comes up behind, and it blows.
    const t = z - 5;
    if (t > 0 && t < 5) {
      const up = t * t * 0.13;
      const thin = 2 - t * 0.28;
      if (round(x, y - 0.4 - up, 0, thin, thin * 0.9, 1) <= 1) return BLUE;
    }
    if (z > 7.6 && z < 9.6 && y > 2.6 && y < 3.9) {
      const u = abs(x);
      if (u < 4.4 && z > 7.9 + u * 0.1 - 0.4 && z < 9.7 - (u - 2.4) ** 2 * 0.22) return NAVY;
    }
    if (y > 3.6 && y < 7.4 && hypot(x, z + 2.4) < 0.4) return WHITE;
    if (y > 6.6 && y < 8.4) {
      const u = abs(x);
      const arch = 8 - (u - 1.4) ** 2 * 0.8;
      if (u < 2.9 && abs(z + 2.4) < 0.6 && abs(y - arch) < 0.6) return u > 2 ? SKY : WHITE;
    }
    for (const s of [-1, 1]) {
      if (
        x * s > 3 &&
        x * s < 6.6 &&
        abs(z + 0.6 - (x * s - 3) * 0.55) < 1.3 - (x * s - 3) * 0.2 &&
        abs(y + 2 + (x * s - 3) * 0.4) < 0.45
      )
        return NAVY;
    }
    if (round(x, y, z, 4.4, 4.1, 6.4) > 1) return neck(x, y, z, -2.6, 2.7, '#e3eef0');
    const belly = -0.6 - max(0, -z - 1) * 0.16;
    if (z < 0 && x * x > 6) {
      if (hypot(y - 0.7, z + 3.7) < 0.3) return WHITE;
      if (hypot(y - 0.4, z + 3.4) < 0.75) return INK;
    }
    if (abs(y - belly) < 0.3 && z < -1.2) return NAVY;
    return y < belly
      ? floor((x + 20) / 1) % 2
        ? '#dfeaec'
        : WHITE
      : hash(floor(x + 30), floor(y * 2 + 60), floor(z + 30)) > 0.93
        ? SKY
        : y > 2.6
          ? '#2f68ba'
          : BLUE;
  },
  owl(x, y, z) {
    for (const s of [-1, 1]) {
      // Tufts, and wings held close.
      if (
        y > 3.4 &&
        y < 7.6 &&
        abs(x - s * (2.7 + (y - 3.4) * 0.3)) < 1.35 - (y - 3.4) * 0.29 &&
        abs(z + 0.4) < 1.3 - (y - 3.4) * 0.24
      )
        return y > 5 ? BROWN : '#a9713f';
      if (round(x - s * 4.6, y + 0.6, z - 0.5, 1, 3.7, 2.7) <= 1)
        return nth(['#6f4527', BROWN], (y - abs(z) * 0.5) / 1 + 20);
    }
    if (round(x, y, z, 4.7, 5.3, 4.3) > 1) return neck(x, y, z, -3.4, 2.7, GOLD);
    if (z < 0) {
      if (abs(x) < 0.85 - (1.5 - y) * 0.2 && y < 1.7 && y > -0.6 && z < -2.6) return ORANGE;
      for (const s of [-1, 1]) {
        const d = hypot(x - s * 1.85, y - 1.9);
        if (spot(x, y, s * 1.6 - 0.3, 2.3, 0.4)) return WHITE;
        if (d < 0.8) return INK;
        if (d < 1.4) return GOLD;
        if (d < 2.05) return CREAM;
      }
      if (hypot(x, y + 2.2) < 3.1 && y < 0.2)
        return zig(x / 1.6 + 0.5) * 0.9 + y - floor((zig(x / 1.6 + 0.5) * 0.9 + y) / 1.4) * 1.4 < 0.55
          ? '#b98350'
          : SAND;
    }
    return hash(floor(x + 30), floor(y + 30), floor(z + 30)) > 0.8 ? '#a9713f' : BROWN;
  },
  // It got away from the meet.
  teapot(x, y, z) {
    if (round(x, y - 5.6, z, 0.95) <= 1) return GOLD;
    if (y > 3.2 && y < 4.8 && hypot(x, z) < 3.3 - (y - 3.2) * 1.2) return y < 3.7 ? GOLD : PINK;
    // Its spout, to the right, and its handle, to the left.
    if (x > 3.4 && x < 8.6 && abs(z) < 1.15 - (x - 3.4) * 0.1) {
      const mid = -1.4 + (x - 3.4) ** 1.7 * 0.27;
      if (abs(y - mid) < 1.4 - (x - 3.4) * 0.12) return x > 7.9 ? GOLD : PINK;
    }
    if (x < -3.4 && abs(z) < 0.6) {
      const d = hypot(x + 4.7, (y + 0.2) * 0.95);
      if (d > 1.7 && d < 2.75) return GOLD;
    }
    if (round(x, y, z, 4.9, 4.3, 4.9) > 1) return neck(x, y, z, -2.8, 3.1, PINK);
    const a = turn(x, z) * 10;
    const u = ((a % 1) - 0.5) * 3;
    const d = hypot(u, y);
    if (abs(y) < 1.6)
      return d < 0.4
        ? GOLD
        : d < 1.05
          ? floor(a) % 2
            ? RED
            : BLUE
          : abs(u) > 0.9 && y < -0.4 && y > -1
            ? GREEN
            : CREAM;
    return abs(y) < 2.1 ? GOLD : PINK;
  },
  trout(x, y, z) {
    // Swimming upwind with its mouth open.
    if (z > 5) {
      const t = z - 5;
      if (t < 4 && abs(x) < 0.55 && abs(y - 0.3) < 1.1 + t * 0.85 && !(t > 2.4 && abs(y - 0.3) < (t - 2.4) * 1.5))
        return floor(z * 2) % 2 ? '#d9824a' : ORANGE;
    }
    if (abs(x) < 0.45 && z > -1.6 && z < 2.6 && y > 3 && y < 6.4 - abs(z + 0.4) * 0.8)
      return floor(z + 20) % 2 ? '#7f9a4a' : '#6a8540';
    if (abs(x) < 0.45 && z > 4 && z < 5.2 && y > 1 && y < 3.8) return ORANGE;
    for (const s of [-1, 1]) {
      if (
        x * s > 2.4 &&
        x * s < 5.2 &&
        abs(z + 1.8 - (x * s - 2.4) * 0.7) < 1 &&
        abs(y + 1.7 + (x * s - 2.4) * 0.5) < 0.4
      )
        return ORANGE;
    }
    const fat = z < -1 ? 1 : max(0.3, 1 - ((z + 1) / 8.6) ** 2);
    if (z < -6.8 || z > 6.4 || round(x, y - 0.2, z < -1 ? z + 1 : 0, 3.3 * fat, 4.1 * fat, 5.8) > 1)
      return neck(x, y, z, -2.5, 2.5, CREAM);
    if (z < -5.3 && abs(y + 0.4) < (-z - 5.2) * 0.8) return RED;
    if (abs(x) > 1.2 && hypot(y - 1.4, z + 4.2) < 0.35) return INK;
    if (abs(x) > 1 && hypot(y - 1.4, z + 4.2) < 0.85) return GOLD;
    if (abs(z + 2.6 - abs(y - 0.2) * -0.18) < 0.3 && y < 2.6) return '#8c5a5a';
    if (abs(y - 0.2) < 0.8)
      return z < -2.8 ? '#f59a8c' : hash(floor(z * 1.3 + 40), floor(y + 40)) > 0.84 ? INK : '#ef6f86';
    if (y < -1.6) return CREAM;
    if (y < -0.6) return '#d5d9a2';
    return hash(floor(x * 1.2 + 40), floor(y * 1.2 + 40), floor(z * 1.2 + 40)) > 0.8
      ? INK
      : y > 2.4
        ? '#5f7a3a'
        : '#93ab55';
  },
  strawberry(x, y, z) {
    const r = hypot(x, z);
    const a = turn(x, z);
    if (y > 4 && y < 7.4 && hypot(x - (y - 4) * 0.22, z) < 0.55) return LIME;
    // Its leaves lie over the top of it, in points.
    const top = 4.7 - (r / 5) ** 2 * 1.5;
    const edge = zig(a * 7);
    if (r < 2 + edge * 3.3 && y < top + 0.75 && y > top - 0.4) return edge > 0.8 || r < 1 ? LIME : GREEN;
    const fat = y > 1.4 ? 4.95 * sqrt(max(0, 1 - ((y - 1.4) / 3.4) ** 2)) : 4.95 * (1 - ((1.4 - y) / 7.6) ** 1.7);
    if (y > 4.8 || y < -5.25 || r > fat + 0.05) return null;
    if (y < -4.7) return INK;
    const m = floor((y + 6) / 1.5);
    const n = 13 - (y < -2.4 ? 5 : y < -0.9 ? 2 : 0);
    const u = (a * n + (m % 2) / 2) % 1;
    const v = ((y + 6) / 1.5) % 1;
    return (abs(u - 0.5) * TAU * fat) / n < 0.26 && abs(v - 0.5) < 0.22 ? '#ffe17a' : y < -2.6 ? '#f0605a' : RED;
  },
  toadstool(x, y, z) {
    const r = hypot(x, z);
    const a = turn(x, z);
    if (y > -1.1 && round(x, y + 1, z, 5.3, 6.4) <= 1) {
      if (y < -0.5) return r > 4.8 ? RED : floor(a * 40) % 2 ? '#e9d3b0' : CREAM;
      // Spots of a size, wherever on the cap they are.
      for (const [n, up, big, by] of [
        [6, 1, 1.05, 0],
        [5, 3.2, 0.95, 0.5],
        [1, 5.4, 1.2, 0],
      ] as const) {
        const q = 5.3 * sqrt(max(0, 1 - ((up + 1) / 6.4) ** 2));
        const t = ((Math.round(a * n - by) + by) / n) * TAU;
        if (hypot(x - Math.sin(t) * q * (n > 1 ? 1 : 0), y - up, z - Math.cos(t) * q * (n > 1 ? 1 : 0)) < big)
          return WHITE;
      }
      return y < 0.2 ? '#c4342f' : RED;
    }
    if (y < -0.4 && y > -5.25 && r <= 2.5 - (y > -2 ? 0 : (-2 - y) * 0.36) + 0.05) {
      if (y < -4.7) return INK;
      // It has a face, and has seen a good deal.
      if (z < -1) {
        for (const s of [-1, 1]) {
          if (abs(x - s * 0.95) < 0.3 && y > -2.4 && y < -1.4) return INK;
        }
        if (abs(x) < 0.8 && abs(y + 3.1) < 0.3) return INK;
        for (const s of [-1, 1]) {
          if (abs(x - s * 1.7) < 0.4 && abs(y + 2.7) < 0.35) return PINK;
        }
      }
      return y > -1.4 && r > 2.2 ? '#e9d3b0' : CREAM;
    }
    return null;
  },
  bear(x, y, z) {
    for (const s of [-1, 1]) {
      const d = round(x - s * 3.7, y - 4.5, z, 1.7, 1.7, 1);
      if (d <= 1) return z < 0 && d < 0.4 ? TAN : BROWN;
    }
    // A nose to look down.
    if (round(x, y + 0.7, z + 4.2, 2.1, 1.65, 1.5) <= 1) {
      if (z < -4.6 && abs(x) < 1.05 - (0.5 - y) * 0.45 && y > -0.7) return INK;
      if (z < -4.6 && ((abs(x) < 0.3 && y > -1.6) || (abs(y + 1.65 - abs(x) * 0.3) < 0.3 && abs(x) < 1.1))) return INK;
      return SAND;
    }
    if (round(x, y - 0.3, z, 4.75, 4.6, 4.4) > 1)
      return y > -5.25 && y < -2.8
        ? neck(x, y, z, -2.8, 3.6, y > -4.2 ? (floor(turn(x, z) * 16) % 2 ? RED : WHITE) : RED)
        : null;
    if (z < 0) {
      for (const s of [-1, 1]) {
        if (spot(x, y, s * 1.95 - 0.25, 1.95, 0.35)) return WHITE;
        if (spot(x, y, s * 1.95, 1.6, 0.8)) return INK;
        if (abs(x - s * 2.1) < 0.7 && abs(y - 3.1 + (s * x - 2.1) * 0.35) < 0.28) return '#5e3a20';
        if (spot(x, y, s * 3.5, -0.6, 0.7)) return '#c07f5b';
      }
    }
    return y < -3.2 ? RED : hash(floor(x + 30), floor(y * 2 + 30), floor(z + 30)) > 0.85 ? '#7d4f2e' : BROWN;
  },
};

/** The two colours that say which one it is: for its flags, its trimmings and its place on the map. */
export const CLOTHS: Record<Design, readonly [string, string]> = {
  sunrise: [ORANGE, PLUM],
  harlequin: [RED, TEAL],
  ranger: [PINE, GOLD],
  swirl: [BLUE, RED],
  patchwork: [PINK, LIME],
  starry: [NAVY, GOLD],
  bee: [GOLD, INK],
  chequers: [RED, WHITE],
  pineapple: [GOLD, GREEN],
  whale: [BLUE, WHITE],
  owl: [BROWN, GOLD],
  teapot: [PINK, GOLD],
  trout: ['#93ab55', '#ef6f86'],
  strawberry: [RED, LIME],
  toadstool: [RED, CREAM],
  bear: [BROWN, RED],
};
/**
 * The cubes of one, five numbers each: where its middle is from the middle of the cloth, how much of the flame's light
 * gets to it, 0 to 1, and how bright it is next to the rest. Their colours come beside them.
 */
export type Cloth = { n: number; at: Float32Array; colours: string[] };
export const EACH_CUBE = 5;
const made = new Map<string, Cloth>();
export function clothOf(design: Design, cube = CUBE): Cloth {
  const key = design + cube;
  const had = made.get(key);
  if (had) return had;
  const skin = SKINS[design];
  const half = Math.ceil(WIDE / cube);
  const low = -Math.ceil(DEEP / cube);
  const high = Math.ceil(TALL / cube);
  const wide = half * 2;
  const layers = high - low;
  const all = new Array<string | null>(wide * wide * layers).fill(null);
  const o = (i: number, j: number, k: number) => (j * wide + k) * wide + i;
  const mid = (n: number) => (n + 0.5) * cube;
  for (let j = 0; j < layers; j++) {
    for (let k = 0; k < wide; k++) {
      for (let i = 0; i < wide; i++) all[o(i, j, k)] = skin(mid(i - half), mid(j + low), mid(k - half));
    }
  }
  const has = (i: number, j: number, k: number) =>
    i >= 0 && j >= 0 && k >= 0 && i < wide && k < wide && j < layers && all[o(i, j, k)] !== null;
  const at: number[] = [];
  const colours: string[] = [];
  for (let j = 0; j < layers; j++) {
    for (let k = 0; k < wide; k++) {
      for (let i = 0; i < wide; i++) {
        const c = all[o(i, j, k)];
        if (
          c === null ||
          (has(i - 1, j, k) &&
            has(i + 1, j, k) &&
            has(i, j - 1, k) &&
            has(i, j + 1, k) &&
            has(i, j, k - 1) &&
            has(i, j, k + 1))
        )
          continue;
        const x = mid(i - half);
        const y = mid(j + low);
        const z = mid(k - half);
        const r = hypot(x, z);
        // Its mouth is open.
        if (y < -4 && r < 1) continue;
        const up = (y + 5.2) / 10.8;
        at.push(x, y, z, min(1, max(0.25, 1.12 - up * 0.72)) * (r > 6.2 ? 0.45 : 1), 0.95 + hash(i, j, k) * 0.09);
        colours.push(c);
      }
    }
  }
  const cloth = { n: colours.length, at: Float32Array.from(at), colours };
  made.set(key, cloth);
  return cloth;
}

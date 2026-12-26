// Three wrecks on the bed off Splashdown's island, to swim into: a galleon, a bomber and a submarine. They stand at 0
// on level sand.
import { type Kit, type Opening, type Rect, type Side, cut, hash } from '../../../engine/kit.ts';
import { barrel, both, chestAt, word } from '../../../engine/pieces/parts.ts';
import {
  type At,
  CORAL,
  PATINA,
  RUST,
  TAU,
  WEED,
  barnacles,
  beam,
  cleared,
  coral,
  crystals,
  drift,
  drum,
  hanging,
  jar,
  log,
  pane,
  pool,
  round,
  weed,
} from './growth.ts';
import { piece } from './piece.ts';

const GILT = '#f2c14a';
const IRON = '#4b5563';
const INK = '#2d3142';
const OAK = ['#a06a44', '#8d5a3a', '#b07a50'];
const RIB = '#6f452f';
const DECK = ['#c79a68', '#b5875a', '#d3aa7a'];
const SAIL = ['#e9dfc6', '#d8ccae', '#f3ecd8'];
const LAMP = '#ffd98a';
/** Boards showing on a side of something wooden, or plates on something of iron, from `a` to `b` along it. */
function boards(
  k: Kit,
  side: Side,
  v: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  seed: number,
  cs: readonly string[] = OAK,
  skip: (u: number, y: number) => boolean = () => false,
  l = 2.2,
  h = 0.34,
) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  const rows = Math.floor((y1 - y0) / (h + 0.06));
  for (let j = 0; j < rows; j++) {
    for (let u = a + hash(j, seed, 271) * l, i = 0; u < b - 0.5; u += l * (1.1 + 0.9 * hash(i, seed + j, 272)), i++) {
      const w = Math.min(l * (0.6 + 0.4 * hash(i, seed + j, 273)), b - u - 0.05);
      const m = u + w / 2;
      const y = y0 + j * (h + 0.06) + 0.03;
      if (!skip(m, y))
        k.deco(along ? w : 0.07, h, along ? 0.07 : w, cs[(i + j) % cs.length], along ? m : s * v, y, along ? s * v : m);
    }
  }
}
const gun = (k: Kit, x: number, y: number, z: number, s: number) => {
  k.off(0.9, 0.44, 1.5, RIB, x, y, z);
  for (const i of both) {
    for (const j of both) k.deco(0.14, 0.42, 0.42, '#4a3222', x + i * 0.5, y - 0.02, z + j * 0.5);
  }
  k.deco(0.44, 0.44, 2.7, IRON, x, y + 0.46, z + s * 0.75);
  k.deco(0.56, 0.56, 0.3, IRON, x, y + 0.4, z + s * 2);
  k.deco(0.56, 0.56, 0.44, '#5d6878', x, y + 0.4, z - s * 0.5);
};

/**
 * A galleon broken in two, 34 m by 10, its stern to the west. The hold is open at the break. Swim along it, past the
 * guns, and up through a hatch into the captain's cabin, which has a door on deck and a stern window gone. A trap in
 * the cabin's
 * ceiling comes up under the poop, where there is still air. The mainmast stands to 11 m. In the other half the hold
 * leads to a hatch in the foredeck.
 */
piece('Landmarks', 'ground', 'Sunken galleon', {}, k => {
  const F = 0.5;
  const D = 3.3;
  const W = 4.2;
  const back = -13.2;
  const end = -1.6;
  cleared(k, [-16, -3, 14, 3]);
  cleared(k, [-6, 3, -3, 7]);
  // The stern half: its floor, the turn of the bilge, and the sides, with a port for each gun and one place stove in.
  k.span(-16.4, -0.8, -3.6, end, F, 3.6, OAK[1]);
  k.span(back - 0.3, F, -3.8, back, D - 0.3, 3.8, RIB);
  k.span(-16.4, F, -3.4, back - 0.3, D - 0.3, 3.4, OAK[1]);
  const mid = (back + end) / 2;
  const len = end - back;
  const ports = (l: number, us: number[]): Opening[] => us.map(u => [u, 1, 0.15, 1.15]);
  for (const s of both) {
    k.span(-16.4, F - 0.6, s > 0 ? 3.3 : -3.75, end, 0.8, s > 0 ? 3.75 : -3.3, OAK[2]);
    k.deco(14.7, 0.7, 0.12, OAK[0], -9, 0.5, s * 3.98, { rx: s * 0.8 });
    k.wall(
      'x',
      mid,
      s * (W - 0.17),
      len,
      D - 0.8,
      s > 0 ? [...ports(len, [-4.4, -1.4]), [2.6, 2.6, 0, 2.2]] : ports(len, [-4.4, -1.4, 1.6, 4.4]),
      OAK[0],
      0.8,
      0.34,
      RIB,
    );
    k.off(3.4, D - 0.8, 0.34, OAK[0], -14.8, 0.8, s * (W - 0.4));
    for (const [y, c, h] of [
      [2.98, GILT, 0.12],
      [2.4, PATINA[1], 0.5],
      [0.86, RIB, 0.16],
    ] as const) {
      for (const [a, b] of y > 2.5 || s < 0
        ? [[-13.1, end]]
        : [
            [-13.1, -6.2],
            [-3.4, end],
          ])
        k.deco(b - a, h, 0.1, c, (a + b) / 2, y, s * (W + 0.02));
    }
    for (const u of s > 0 ? [-11.8, -8.8] : [-11.8, -8.8, -5.8, -3]) {
      gun(k, u, F, s * 2.5, s);
      k.deco(1.1, 0.9, 0.1, PATINA[1], u, 1.96, s * (W + 0.32), { rx: -s * 1 });
    }
    boards(
      k,
      s > 0 ? 's' : 'n',
      W + 0.02,
      -13,
      end,
      1.2,
      2.4,
      3 + s,
      OAK,
      (u, y) =>
        ([-11.8, -8.8, ...(s < 0 ? [-5.8, -3] : [])].some(p => Math.abs(u - p) < 1.7) && y < 2.1) ||
        (s > 0 && u > -7.2 && u < -2.4),
      2,
    );
    // The bulwark, with gaps in it, and its rail.
    for (const [a, b] of s > 0
      ? [
          [-10, -7.6],
          [-4.4, end],
        ]
      : [
          [-10, -4.8],
          [-3.2, end],
        ]) {
      k.span(a, D, s > 0 ? W - 0.3 : -W, b, D + 0.8, s > 0 ? W : 0.3 - W, OAK[1], { off: true });
      k.deco(b - a + 0.1, 0.12, 0.44, GILT, (a + b) / 2, D + 0.78, s * (W - 0.15));
    }
  }
  const hatch: Rect = [-12.6, -1.1, -10.5, 1.1];
  const grating: Rect = [-9.3, -1.1, -7.2, 1.1];
  k.slab([-16.6, -W, end, W], D, DECK[0], [hatch, grating], 0.3);
  for (let i = 0; i < 10; i++) {
    for (const z of [-3.1, -1.9, 1.9, 3.1]) {
      if (hash(i, z * 10, 274) < 0.6 && i > 6 - 4 * hash(i, 3, 274))
        k.deco(1.3, 0.04, 0.9, DECK[1 + (i % 2)], -10 + i * 0.85, D, z);
    }
  }
  for (const s of both) {
    k.deco(2.3, 0.16, 0.14, RIB, -8.25, D, s * 1.15);
    k.deco(0.14, 0.16, 2.3, RIB, -8.25 + s * 1.1, D, 0);
  }
  beam(k, [-6.9, D + 0.1, -0.2], [-5.6, D + 0.5, -2.3], 2, 0.12, RIB);
  // Down in the hold: ribs, beams under the deck, and the cargo along its sides.
  for (let x = -12.4; x < -1.8; x += 2.1) {
    for (const s of both) {
      if (!(s > 0 && x > -7.3 && x < -2.3)) k.deco(0.26, D - 1.1, 0.22, RIB, x + 1.05, 0.8, s * (W - 0.44));
    }
    if (x < -12.6 || x > -10.4) k.deco(0.24, 0.24, 7.4, RIB, x, D - 0.54, 0);
  }
  for (const [x, z] of [
    [-10.4, -2.6],
    [-4.4, -2.7],
  ])
    barrel(k, x, z, F);
  k.crate(-7.3, -2.5, 1.1, F);
  k.crate(-2.5, 3.1, 1.2, F);
  barrel(k, -12.4, 2.5, F);
  for (let i = 0; i < 3; i++)
    k.deco(1.3, 0.1, 0.7, SAIL[i % 3], -9.6 + i * 0.05, 2.1 - Math.abs(i - 1) * -0.12, 2.9 - i * 0.3, {
      rx: 0.2 * (i - 1),
    });
  k.deco(0.3, 0.4, 0.3, LAMP, -10.4, 2.2, 1.4, { glow: true });
  k.deco(0.05, 0.4, 0.05, INK, -10.4, 2.6, 1.4);
  k.lamps.push({ x: -10.4, y: 2.1, z: 1.2, i: 3.6 });

  // The captain's cabin. Its door is to the deck and its middle window has gone.
  const E = -10.2;
  const C = 5.7;
  const P = C + 0.3;
  const S = -16.6;
  for (const s of both) {
    k.off(E - S, C - D, 0.34, OAK[0], (E + S) / 2, D, s * (W - 0.17));
    boards(k, s > 0 ? 's' : 'n', W + 0.02, S, E, D + 0.2, C - 0.2, 8 + s, OAK, () => false, 1.8);
    k.deco(E - S + 0.2, 0.16, 0.12, GILT, (E + S) / 2, D + 0.02, s * (W + 0.04));
    for (const x of [-15, -13.2, -11.6]) {
      k.deco(0.9, 1, 0.12, GILT, x, 4.1, s * (W + 0.02));
      k.deco(0.7, 0.8, 0.16, '#28465a', x, 4.2, s * (W + 0.02));
      k.deco(0.08, 0.84, 0.18, GILT, x, 4.18, s * (W + 0.02));
    }
  }
  k.wall(
    'z',
    E,
    0,
    2 * W - 0.68,
    C - D,
    [
      [2.3, 1.9, 0, 2.1],
      [-2.2, 0.9, 0.9, 1.7],
    ],
    OAK[0],
    D,
    0.3,
    GILT,
  );
  k.wall(
    'z',
    S + 0.15,
    0,
    2 * W - 0.68,
    C - D,
    [
      [0, 2.2, 0.25, 2.2],
      [-2.4, 1.3, 0.7, 1.9],
      [2.4, 1.3, 0.7, 1.9],
    ],
    OAK[2],
    D,
    0.3,
    GILT,
  );
  for (const s of both) {
    k.off(0.1, 1.2, 1.3, '#28465a', S + 0.15, D + 0.7, s * 2.4, { see: true });
    for (const z of [-0.3, 0.3]) k.deco(0.18, 1.2, 0.07, GILT, S + 0.12, D + 0.7, s * 2.4 + z);
    k.deco(0.18, 0.07, 1.3, GILT, S + 0.12, D + 1.26, s * 2.4);
  }
  k.deco(0.1, 2, 0.94, PATINA[1], E - 0.52, D + 0.02, 1.2, { ry: 0.5 });
  for (const s of both) {
    k.deco(2.3, 0.08, 0.12, GILT, -11.55, D, s * 1.16);
    k.deco(0.12, 0.08, 2.3, GILT, -11.55 + s * 1.1, D, 0);
  }
  // His table with a globe on it, his bed, and his chest among the gold.
  k.off(1.1, 0.8, 1.7, RIB, -13.5, D, 2.7);
  k.deco(1.3, 0.1, 1.9, OAK[2], -13.5, D + 0.8, 2.7);
  k.deco(0.9, 0.03, 1.1, SAIL[2], -13.5, D + 0.9, 2.6, { ry: 0.2 });
  k.deco(0.42, 0.42, 0.42, '#5fa9c9', -13.4, D + 1, 3.2, { ry: 0.5, rz: 0.4 });
  k.deco(0.5, 0.06, 0.5, GILT, -13.4, D + 1.16, 3.2, { rz: 0.4 });
  k.off(0.9, 0.5, 2, RIB, -15.7, D, -2.7);
  k.deco(0.86, 0.16, 1.9, CORAL[4], -15.7, D + 0.5, -2.7);
  k.deco(0.8, 0.2, 0.44, SAIL[2], -15.7, D + 0.64, -3.4);
  for (let i = 0; i < 16; i++)
    k.deco(
      0.3,
      0.1 + 0.16 * hash(i, 1, 275),
      0.3,
      i % 3 ? GILT : '#ffe08a',
      -13.6 + 2.2 * (hash(i, 2, 275) - 0.5),
      D,
      -3.2 + 1.2 * hash(i, 3, 275),
      { ry: i },
    );
  k.deco(0.3, 0.44, 0.3, LAMP, -12.7, C - 0.75, 1.6, { glow: true });
  k.deco(0.05, 0.32, 0.05, INK, -12.7, C - 0.32, 1.6);
  k.lamps.push({ x: -13.2, y: 5, z: 0, i: 5 });

  // Under the poop: air, a lantern still lit, and what is left of the captain.
  const trap: Rect = [-16, -0.1, -13.7, 2.1];
  const R = 7.95;
  k.slab([S - 0.3, -W, E + 0.1, W], P, DECK[1], [trap], P - C);
  k.box(0.6, 0.26, 2.2, DECK[2], -14, 5.54, 1);
  k.air(-16.55, C + 0.05, -3.85, -11.1, R + 0.1, 3.85);
  pool(k, -16, -0.1, -14.3, 2.1, C + 0.05, 3);
  for (const s of both) {
    k.off(5.5, R - P, 0.3, OAK[2], -13.85, P, s * 3.85);
    boards(k, s > 0 ? 's' : 'n', 4.01, -16.6, -11.2, P + 0.1, R - 0.2, 12 + s, OAK, () => false, 1.6);
    for (const x of [-15.2, -12.8]) {
      k.deco(0.8, 0.8, 0.1, GILT, x, 6.6, s * 4.02);
      k.deco(0.6, 0.6, 0.14, LAMP, x, 6.7, s * 4.02, { glow: true });
    }
  }
  k.off(0.3, R - P, 7.4, OAK[2], -11.1, P, 0);
  k.off(0.3, R - P, 7.4, OAK[2], S + 0.05, P, 0);
  k.off(6.2, 0.25, 8.4, DECK[1], -13.9, R, 0);
  for (let i = -2; i <= 2; i++) {
    k.deco(0.14, 1.1, 1.1, GILT, S - 0.12, 6.45, i * 1.45);
    k.deco(0.18, 0.9, 0.84, LAMP, S - 0.12, 6.55, i * 1.45, { glow: true });
    k.deco(0.22, 0.9, 0.08, RIB, S - 0.12, 6.55, i * 1.45);
    k.deco(0.22, 0.08, 0.84, RIB, S - 0.12, 6.96, i * 1.45);
  }
  k.off(0.8, 0.5, 0.7, RIB, -11.8, P, -2.8);
  k.deco(0.5, 0.7, 0.4, INK, -11.8, P + 0.5, -2.8);
  k.deco(0.4, 0.38, 0.38, '#f1ead8', -11.8, P + 1.2, -2.76);
  for (const s of both) {
    k.deco(0.1, 0.12, 0.06, INK, -11.8 + s * 0.09, P + 1.36, -2.56);
    k.deco(0.1, 0.1, 0.7, '#f1ead8', -11.8 + s * 0.28, P + 0.7, -2.5, { rx: 0.5 });
  }
  k.deco(0.8, 0.14, 0.5, INK, -11.8, P + 1.56, -2.8);
  k.deco(0.44, 0.2, 0.34, INK, -11.8, P + 1.66, -2.8);
  k.deco(0.16, 0.12, 0.05, '#fff', -11.8, P + 1.64, -2.53);
  k.off(1.2, 0.6, 0.6, RIB, -12.6, P, 3.2);
  jar(k, -12.7, P + 0.6, 3.2, 4);
  k.deco(0.3, 0.4, 0.3, LAMP, -13, R - 0.6, 0, { glow: true });
  k.deco(0.05, 0.24, 0.05, INK, -13, R - 0.24, 0);
  k.lamps.push({ x: -13, y: 7.2, z: 0, i: 5.5 });
  k.deco(1.8, 0.03, 2.4, '#b8433a', -12.8, P, 0.2);
  k.deco(1.4, 0.05, 2, GILT, -12.8, P - 0.01, 0.2);
  for (const s of both) {
    boards(k, s > 0 ? 's' : 'n', W - 0.22, -16.4, -13.2, 0.9, 1.9, 15 + s, OAK, () => false, 1.4);
    boards(k, s > 0 ? 'n' : 's', 3.69, -16.3, -11.4, P + 0.1, R - 0.3, 17 + s, OAK, () => false, 1.8);
    boards(k, s > 0 ? 'n' : 's', W - 0.35, S + 0.4, E - 0.3, D + 0.9, C - 0.2, 19 + s, OAK, () => false, 2);
    k.deco(3.3, 0.5, 0.12, INK, -14.8, 2.27, s * (W - 0.22));
    word(k, 'GOLDEN SNAIL', -14.8, 2.48, s * (W - 0.15), 0.066, GILT, s);
  }
  boards(k, 'e', -10.94, -3.7, 3.7, P + 0.1, R - 0.2, 21, OAK, (u, y) => Math.abs(u) < 1.6, 1.6);
  k.deco(0.12, 1.5, 1.5, GILT, -10.94, 6.2, 0, { rx: 0.785 });
  k.deco(0.16, 1.2, 1.2, LAMP, -10.94, 6.35, 0, { rx: 0.785, glow: true });
  for (const q of [0, 1.571]) k.deco(0.2, 1.5, 0.09, RIB, -10.94, 6.2, 0, { rx: q });
  boards(k, 'w', 16.62, -3.9, 3.9, 0.2, 2.1, 22, OAK, u => Math.abs(u) < 0.5, 1.8);
  // On top, three great lanterns and the wheel. Behind, the carved stern and its rudder.
  for (const z of [-2.6, 0, 2.6]) {
    const h = z ? 0 : 0.4;
    k.off(0.2, 0.7 + h, 0.2, GILT, -16.4, R + 0.25, z);
    k.deco(0.62, 0.8, 0.62, z > 0 ? '#5a6a70' : LAMP, -16.4, R + 0.95 + h, z, z > 0 ? {} : { glow: true });
    k.deco(0.8, 0.14, 0.8, GILT, -16.4, R + 0.9 + h, z);
    k.deco(0.8, 0.14, 0.8, GILT, -16.4, R + 1.75 + h, z);
    k.deco(0.3, 0.24, 0.3, GILT, -16.4, R + 1.88 + h, z);
  }
  for (const s of both) {
    k.off(3.4, 0.7, 0.24, OAK[1], -13.4, R + 0.25, s * 4);
    k.deco(3.5, 0.12, 0.36, GILT, -13.4, R + 0.92, s * 4);
  }
  for (let i = 0; i < 4; i++) k.deco(0.1, 1.5, 0.12, OAK[2], -11.5, R + 0.35, 0, { rx: (i * TAU) / 8 });
  k.off(0.3, 0.7, 0.3, RIB, -11.8, R + 0.25, 0);
  k.off(0.5, 4, 0.4, RIB, -16.7, -0.6, 0);
  k.deco(0.12, 0.3, 8.5, GILT, S - 0.06, 5.72, 0);
  k.deco(0.16, 0.9, 0.9, GILT, S - 0.06, 2.2, 0, { rx: 0.785 });
  for (const s of both) {
    for (let i = 0; i < 3; i++)
      k.deco(0.14, 0.16, 1.1, GILT, S - 0.02, 2.8 - i * 0.3, s * (1.4 + i * 0.7), { rx: s * 0.3 });
  }

  // The mainmast, its top still aloft, with a yard hanging askew and its sail in rags.
  const X = -5.4;
  round(k, X, F, 0, 9.6, 0.66, OAK[1], OAK[0]);
  k.deco(0.3, 1.2, 0.3, OAK[2], X, 9.9, 0);
  for (const y of [2.2, 5.2, 7.4]) k.deco(0.78, 0.18, 0.78, INK, X, y, 0);
  k.off(2, 0.2, 2, OAK[1], X, 9, 0);
  for (const s of both) {
    k.deco(2.1, 0.5, 0.12, OAK[2], X, 9.2, s);
    k.deco(0.12, 0.5, 2.1, OAK[2], X + s, 9.2, 0);
  }
  for (let i = 0; i < 3; i++)
    k.deco(0.7, 0.5 - i * 0.1, 0.05, CORAL[4], X + 0.45 + i * 0.66, 10.5 + 0.08 * i, 0, { breeze: 0.3 + i * 0.2 });
  beam(k, [X + 0.45, 7.3, -4.6], [X + 0.45, 8.5, 4.6], 0.32, 0.32, RIB, true);
  for (let i = 0; i < 9; i++) {
    const l = [3.2, 2.7, 0.9, 2.2, 3.4, 2.9, 0.5, 1.8, 2.8][i];
    const z = -4 + i;
    const y = 7.9 + z * 0.13;
    k.deco(0.08, l, 0.94, SAIL[i % 3], X + 0.6 + 0.04 * (i % 2), y - l, z, { breeze: [0.6, 0] });
  }
  for (const s of both) {
    beam(k, [X, 9, s * 0.3], [X - 0.6, D + 0.9, s * 4], 0.07, 0.07, SAIL[1]);
    beam(k, [X, 9, s * 0.3], [X + 1.4, D + 0.9, s * 4], 0.07, 0.07, SAIL[1]);
    for (let i = 1; i < 5; i++)
      k.deco(0.5 + i * 0.3, 0.05, 0.05, SAIL[1], X + 0.05 * i, 9 - i * 1.02, s * (0.3 + i * 0.78));
  }
  // Boards broken off along the break, and ribs that stand bare in the gap.
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1;
    const l = 0.4 + 1.3 * hash(i, 1, 276);
    const at = i < 12;
    k.deco(
      l,
      at ? 0.32 : 0.1,
      at ? 0.1 : 0.5,
      OAK[i % 3],
      end + l / 2 - 0.1,
      at ? 0.9 + Math.floor(i / 2) * 0.4 : i < 17 ? D - 0.2 : F - 0.16,
      at ? s * (W - 0.12) : -3.4 + 6.8 * hash(i, 2, 276),
      at ? { ry: -s * 0.06 } : { rz: -0.12 * hash(i, 3, 276) },
    );
  }
  for (const [x, h] of [
    [-0.5, 3],
    [1, 2.2],
  ]) {
    for (const s of both) {
      if (s > 0 && x > 0) continue;
      beam(k, [x, -0.2, s * 2.7], [x, 1.2, s * 3.9], 0.34, 0.34, RIB, true);
      beam(k, [x, 1.1, s * 3.9], [x + 0.1, h, s * 4.25], 0.3, 0.3, RIB, true);
    }
  }

  // The bow half, slewed round to the south a little and lying nose up.
  const Z = 0.75;
  const bow: [w: number, up: number][] = [
    [4.1, 0],
    [4.1, 0.16],
    [3.9, 0.34],
    [3.3, 0.54],
    [2.4, 0.76],
    [1.3, 1],
  ];
  const L = 1.95;
  const at = (i: number) => 3 + L * (i + 0.5);
  const way: Rect = [6.9, Z - 1.1, 9, Z + 1.1];
  bow.forEach(([w, up], i) => {
    const x = at(i);
    const f = 0.2 + up;
    const d = f + 2.9;
    const open = i === 1;
    k.box(L, f + 0.8, 2 * w - 1, OAK[1], x, -0.8, Z);
    for (const s of both) {
      k.off(L, 1.1, 0.64, OAK[2], x, f - 0.7, Z + s * (w - 0.58));
      if (open && s < 0) {
        k.off(L, 0.4, 0.34, OAK[0], x, d - 0.7, Z + s * (w - 0.17));
      } else {
        k.off(L, d - f - 0.7, 0.34, OAK[0], x, f + 0.4, Z + s * (w - 0.17));
        for (let j = 0; j < 4; j++) {
          if (hash(i * 4 + j, s + 2, 277) < 0.62)
            k.deco(L * 0.86, 0.34, 0.07, OAK[(i + j) % 3], x, f + 0.55 + j * 0.44, Z + s * (w + 0.02));
        }
      }
      k.deco(L + 0.02, 0.12, 0.12, GILT, x, d - 0.32, Z + s * (w + 0.02));
      if (i > 1) {
        k.off(L, 0.7, 0.26, OAK[1], x, d, Z + s * (w - 0.13));
        k.deco(L + 0.02, 0.12, 0.4, GILT, x, d + 0.68, Z + s * (w - 0.13));
      }
      k.deco(0.24, 2.3, 0.2, RIB, x - 0.8, f + 0.3, Z + s * (w - 0.42));
    }
    for (const [a, b, c, e] of cut([x - L / 2, Z - w, x + L / 2, Z + w], [way]))
      k.span(a, d - 0.3, b, c, d, e, DECK[i % 2]);
    if (i > 3) k.off(L, d - f - 0.3, 2 * w - 0.6, OAK[1], x, f, Z);
    if (i < 5) {
      const n = bow[i + 1][0];
      if (w - n > 0.3) {
        for (const s of both)
          k.off(0.3, d - f - 0.3, w - n + 0.1, OAK[2], x + L / 2 - 0.14, f, Z + s * ((w + n) / 2 - 0.1));
      }
    }
  });
  for (const s of both) {
    k.deco(2.3, 0.14, 0.14, RIB, 7.95, 3.6, Z + s * 1.15);
    k.deco(0.14, 0.14, 2.3, RIB, 7.95 + s * 1.1, 3.6, Z);
  }
  // The figurehead, a mermaid under the bowsprit, holding up a star.
  const V = 14.75;
  beam(k, [13.4, 4.7, Z], [17.1, 6.7, Z], 0.4, 0.4, RIB, true);
  k.deco(0.5, 0.24, 0.5, GILT, 16.2, 6.1, Z, { rz: 0.5 });
  k.deco(0.62, 1.1, 0.74, '#e8b48a', V + 0.4, 2.5, Z, { rz: -0.24 });
  k.deco(0.5, 0.56, 0.52, '#f0c49c', V + 0.78, 3.62, Z);
  k.deco(0.3, 0.26, 0.76, PATINA[2], V + 0.72, 3, Z, { rz: -0.24 });
  for (const s of both) {
    k.deco(0.06, 0.13, 0.1, INK, V + 1.03, 3.86, Z + s * 0.13);
    k.deco(0.44, 1.1, 0.16, GILT, V + 0.56, 3, Z + s * 0.34, { rz: -0.16 });
  }
  k.deco(0.06, 0.06, 0.2, '#c8584a', V + 1.03, 3.72, Z);
  k.deco(0.62, 0.2, 0.64, GILT, V + 0.76, 4.1, Z);
  k.deco(0.3, 0.6, 0.6, GILT, V + 0.46, 3.6, Z);
  for (let i = 0; i < 4; i++)
    k.deco(0.8 - i * 0.12, 0.74, 0.86 - i * 0.14, PATINA[i % 3], V + 0.18 - i * 0.18, 1.95 - i * 0.5, Z, { rz: -0.3 });
  k.deco(0.5, 0.2, 1.7, PATINA[2], V - 0.5, 0.3, Z, { rz: -0.5 });
  beam(k, [V + 0.6, 3.3, Z + 0.36], [V + 1.5, 4.3, Z + 0.5], 0.2, 0.2, '#e8b48a');
  beam(k, [V + 0.6, 3.2, Z - 0.36], [V + 0.1, 2.5, Z - 0.7], 0.2, 0.2, '#e8b48a');
  for (const q of [0, 0.785]) k.deco(0.44, 0.44, 0.14, GILT, V + 1.6, 4.3, Z + 0.52, { rz: q });
  // In that hold: a lantern, stores, and a net slung from the beams.
  for (const x of [4.9, 6.7, 9.3]) k.deco(0.22, 0.22, 6.6, RIB, x, x > 9 ? 3.2 : 2.86, Z);
  k.crate(4.2, Z + 2.8, 1.1, 0.2);
  k.crate(4.4, Z - 2.7, 0.9, 0.2);
  barrel(k, 8.1, Z + 2.4, 0.54);
  barrel(k, 9, Z + 2.2, 0.74);
  jar(k, 8.4, 0.54, Z - 2.4, 3);
  k.off(1.2, 0.5, 0.9, SAIL[1], 10.4, 0.74, Z - 1.9);
  k.deco(1, 0.3, 0.7, SAIL[0], 10.3, 1.2, Z - 1.9, { ry: 0.3 });
  for (let i = 0; i < 3; i++)
    k.deco(0.9 - i * 0.2, 0.12, 0.9 - i * 0.2, SAIL[i], 10.5, 0.74 + i * 0.12, Z + 1.6, { ry: i * 0.5 });
  k.deco(0.3, 0.4, 0.3, LAMP, 6.7, 2.36, Z + 1.7, { glow: true });
  k.deco(0.05, 0.2, 0.05, INK, 6.7, 2.72, Z + 1.7);
  k.lamps.push({ x: 6.9, y: 2.1, z: Z + 1.4, i: 3.6 });
  // The foremast went over the side into the gap, sail and all.
  round(k, 10.6, 3.2, Z, 2.2, 0.6, OAK[1], OAK[0]);
  k.deco(0.5, 0.6, 0.4, OAK[2], 10.7, 5.2, Z, { rz: 0.3 });
  log(k, [4.4, 3.55, 2.6], [-0.6, 0.35, 4.7], 0.56, OAK[1], true, OAK[0]);
  beam(k, [2.4, 1, 1.9], [0.8, 2.2, 5], 0.24, 0.24, RIB);
  for (let i = 0; i < 4; i++)
    k.deco(0.9, 0.08, 1.5 - 0.2 * i, SAIL[i % 3], 1.9 + i * 0.5, 0.06 + i * 0.06, 3.7 + 0.2 * (i % 2), {
      ry: 0.4 * i,
      rz: 0.1,
    });
  // What spilled out between the two halves.
  k.crate(2.2, -3.2, 1.2, 0);
  k.crate(0.2, 1.75, 0.9, 0);
  barrel(k, 1.3, -1.7, 0);
  k.deco(0.86, 0.8, 1.1, '#b07a44', 0.2, 0, -3.6, { ry: 0.6 });
  jar(k, 1.9, 0, 0.9, 1, true);
  jar(k, 2.6, 0, -1.2, 2);
  jar(k, -0.9, 0, 2.2, 5, true);
  for (let i = 0; i < 14; i++)
    k.deco(
      0.26,
      0.08,
      0.26,
      i % 3 ? GILT : '#ffe08a',
      0.9 + 2.4 * (hash(i, 1, 278) - 0.5),
      0,
      -0.3 + 2.2 * (hash(i, 2, 278) - 0.5),
      { ry: i },
    );
  beam(k, [2.5, 0.1, -4.4], [0.2, 0.5, -4.9], 0.44, 0.44, IRON);
  // Its anchor, out ahead.
  beam(k, [13.6, 0.1, 3.3], [15.6, 0.9, 4.2], 0.24, 0.24, IRON);
  beam(k, [13.2, 0.2, 4], [14, 0.2, 2.6], 0.3, 0.3, IRON);
  k.deco(0.5, 0.5, 0.12, IRON, 15.7, 0.7, 4.2, { ry: 0.5 });
  // Sand and growth.
  drift(k, -9.5, 4.8, 6, 2, 0.8, 1);
  drift(k, -7, -4.7, 9, 2, 0.7, 2);
  drift(k, 6, -4.2, 5, 1.8, 0.8, 3);
  for (const [x, z, h] of [
    [-13, 4.8, 2.4],
    [-3.4, 4.7, 1.6],
    [-14.6, -4.7, 2.8],
    [-4, -4.8, 2],
    [3.4, 4.9, 1.5],
    [9, 5, 2.6],
    [10.6, -3.4, 2.4],
    [12.6, 3.1, 1.6],
    [2.6, -4.6, 1.8],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 70));
  for (const [x, y, z] of [
    [-9.8, D, -3.2],
    [-3.2, D, 2.8],
    [-12, R + 0.25, 2.4],
    [5, 3.26, 2.6],
    [12, 4.8, 0.6],
  ])
    weed(k, x, y, z, 1.3, Math.round(x + 40), 3);
  for (const [x, y, z, s] of [
    [-2.4, D, -3, 0.8],
    [-6.6, D, 3.1, 0.7],
    [-15, R + 0.25, -2.2, 0.9],
    [4.2, 3.1, -1.6, 0.8],
    [11, 0, 4.4, 1],
    [-1.2, 0, -4.4, 0.9],
    [-16.2, 0, 3.8, 1],
    [8.6, 0, -3.8, 0.9],
    [3, 0.2, 0.4, 0.6],
  ])
    coral(k, x, y, z, s, Math.round(x * 5 + z * 3 + 120));
  for (const [s, v, u, y] of [
    ['s', W, -12, 1.2],
    ['n', W, -9.2, 1.4],
    ['s', W + Z, 5, 1],
    ['n', 3.4, 5.8, 1.2],
    ['n', W, -2.6, 1.8],
  ] as const)
    barnacles(k, s, v, u, y, 0.8, 8, Math.round(u + 30));
  hanging(k, 's', W, -9, 2.6, D + 0.2, 1.1, 41);
  hanging(k, 'n', W, -13.4, 3, P, 1.3, 42);
  hanging(k, 's', 4, -14, 2.4, R + 0.2, 1, 43);
  hanging(k, 'n', 0, X + 0.4, 0.8, 7.7, 1.2, 44);
  chestAt(k, -13.6, D, -2.4, 'wood');
  k.mark('loot', -12.4, P, 1.6);
  k.mark('loot', -8.2, F, 0.3);
  k.mark('loot', 9.6, 0.74, Z);
  k.mark('loot', 1, 0, -0.4);
});
const OLIVE = ['#93a274', '#82925f', '#a3b183'];
const BELLY = '#cfd6cf';
const ZINC = '#c3cf8e';
const INNER = '#a9b878';
const TYRE = '#3a3f4a';
/** Draws something that faces south, or north, and turns it to face east, or west. Only for what stands square. */
function sideways(k: Kit, draw: () => void) {
  const n = k.boxes.length;
  draw();
  for (const b of k.boxes.slice(n)) {
    const { x0, x1, z0, z1 } = b;
    b.x0 = z0;
    b.x1 = z1;
    b.z0 = -x1;
    b.z1 = -x0;
  }
}
/** An aeroplane's engine that points south, its front at `z`, with the blades of its propeller bent back. */
function engine(k: Kit, x: number, y: number, z: number, l: number, spin: number, lost = -1) {
  log(k, [x, y, z - l], [x, y, z - 0.5], 1.4, OLIVE[1], true, OLIVE[0]);
  drum(k, [x, y, z - 0.75], [x, y, z], 1.8, OLIVE[2], true);
  drum(k, [x, y, z - 0.2], [x, y, z + 0.03], 1.86, '#ffcf3f');
  drum(k, [x, y, z - 0.1], [x, y, z + 0.07], 1.5, INK);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.3;
    k.deco(0.26, 0.34, 0.16, i % 2 ? IRON : RUST[1], x + 0.42 * Math.cos(a), y + 0.42 * Math.sin(a) - 0.17, z + 0.12, {
      rz: a,
    });
  }
  log(k, [x, y, z], [x, y, z + 0.5], 0.42, IRON, false, '#8d97a8');
  log(k, [x, y, z + 0.4], [x, y, z + 0.66], 0.26, '#ffcf3f', false);
  for (let i = 0; i < 3; i++) {
    if (i === lost) continue;
    const a = spin + (i * TAU) / 3;
    const p = (r: number, back: number): At => [x + r * Math.cos(a), y + r * Math.sin(a), z + 0.36 - back];
    beam(k, p(0.1, 0), p(0.95, 0), 0.1, 0.32, TYRE);
    beam(k, p(0.88, 0), p(1.45, 0.42), 0.09, 0.32, TYRE);
    beam(k, p(1.4, 0.38), p(1.58, 0.66), 0.09, 0.3, '#ffcf3f');
  }
  for (const s of both) k.deco(0.12, 0.2, 1, RUST[0], x + s * 0.72, y - 0.3, z - 1.4);
}
/**
 * An old bomber standing on its wheels, 24 m by 20, its nose to the south and its tail in the sand. Come up through the
 * bomb bay, whose doors hang open, and go forward to the cockpit, where the canopy has slid back, and past the seats to
 * the glass nose,
 * which has lost a pane. Aft are the radio room and the two gunners' windows. Its west wing has snapped, and the rest
 * of it lies by.
 */
piece('Landmarks', 'ground', 'Sunken bomber', {}, k => {
  const T = 2.3;
  const NOSE = 2.5;
  const BAY = 2.3;
  const RADIO = 2.05;
  const WAIST = 1.8;
  const hole: Rect = [-1, 1, 1, 3.9];
  const top: Rect = [-0.97, 4.55, 0.97, 6.5];
  // One length of the body: walls, floor and roof, with its corners taken off outside and frames inside.
  const part = (
    z0: number,
    z1: number,
    F: number,
    e: Opening[],
    w: Opening[],
    floor: Rect[] = [],
    roof: Rect[] = [],
  ) => {
    const m = (z0 + z1) / 2;
    const l = z1 - z0;
    const open = (o: Opening[], u: number, y: number) =>
      o.some(([at, wide, a, b]) => Math.abs(u - m - at) < wide / 2 + 0.75 && y > F + a - 0.8 && y < F + b);
    k.slab([-1.5, z0, 1.5, z1], F, INNER, floor, 0.25);
    k.slab([-1.1, z0, 1.1, z1], F + T + 0.2, OLIVE[0], roof, 0.2);
    for (const s of both) {
      const o = s > 0 ? e : w;
      const ends = [z0, ...o.flatMap(([at, wide]) => [m + at - wide / 2, m + at + wide / 2]), z1];
      // The side leans in towards the top, in two walls and a skin over them.
      k.wall(
        'z',
        s * 1.4,
        m,
        l,
        T - 0.5,
        o.map(([at, wide, a, b]): Opening => [at, wide, a, Math.min(b, T - 0.5)]),
        OLIVE[0],
        F,
        0.2,
        ZINC,
      );
      k.wall(
        'z',
        s * 1.23,
        m,
        l,
        0.5,
        o.map(([at, wide, , b]): Opening => [at, wide, 0, b - T + 0.5]),
        OLIVE[0],
        F + T - 0.5,
        0.2,
        ZINC,
      );
      for (let i = 0; i < ends.length; i += 2)
        k.deco(0.12, 0.58, ends[i + 1] - ends[i], OLIVE[0], s * 1.38, F + T - 0.56, (ends[i] + ends[i + 1]) / 2, {
          rz: s * 0.3,
        });
      if (roof.length) k.deco(0.42, 0.12, l, OLIVE[0], s * 1.17, F + T + 0.04, m, { rz: -s * 0.6 });
      else k.deco(0.7, 0.12, l, OLIVE[0], s * 1.06, F + T + 0.12, m, { rz: -s * 0.7 });
      k.deco(0.68, 0.12, l, BELLY, s * 1.25, F - 0.44, m, { rz: s * 0.57 });
      boards(
        k,
        s > 0 ? 'e' : 'w',
        1.51,
        z0,
        z1,
        F + 0.4,
        F + T - 0.5,
        Math.round(z0 * 3 + 60 + s),
        [OLIVE[0], OLIVE[2], OLIVE[1], OLIVE[0], RUST[2], OLIVE[2]],
        (u, y) => open(o, u, y),
        1.5,
        0.62,
      );
      if (!o.length) k.deco(0.08, 0.5, l, BELLY, s * 1.5, F - 0.2, m);
      for (let z = z0 + 0.6; z < z1 - 0.3; z += 0.95) {
        if (!open(o, z, F + 1)) {
          k.deco(0.07, T - 0.5, 0.12, ZINC, s * 1.27, F, z);
          k.deco(0.07, 0.5, 0.12, ZINC, s * 1.1, F + T - 0.5, z);
        }
      }
    }
    if (!roof.length) {
      k.off(1.66, 0.24, l, OLIVE[1], 0, F + T + 0.2, m);
      for (let z = z0 + 0.6; z < z1 - 0.3; z += 0.95) k.deco(2.2, 0.07, 0.12, ZINC, 0, F + T - 0.07, z);
    }
    if (!floor.length) k.off(1.9, 0.3, l, BELLY, 0, F - 0.55, m);
  };
  part(4.4, 7.4, NOSE, [], [], [], [top]);
  part(0.2, 4.4, BAY, [], [], [hole]);
  part(-3.2, 0.2, RADIO, [], []);
  part(-6.8, -3.2, WAIST, [[-0.1, 2, 0.1, 2]], [[-0.1, 2, 0.1, 2]]);
  for (const [z, a, b] of [
    [4.4, BAY, NOSE],
    [0.2, RADIO, BAY],
    [-3.2, WAIST, RADIO],
  ]) {
    k.off(2.2, b - a, 0.2, INNER, 0, a + T, z);
    k.wall('x', 0, z, 2.7, T + 0.25, [[0, 2, b - a + 0.25, T + 0.25]], INNER, a - 0.25, 0.2, ZINC);
  }

  // The nose, ribs and glass. The pane to the west has gone.
  const G = '#dfe5d3';
  const N = NOSE;
  const z = 7.4;
  const y = 9.4;
  k.slab([-1.5, z, 1.5, y], N, INNER, [], 0.25);
  k.off(1.9, 0.3, 2, BELLY, 0, N - 0.55, 8.4);
  for (const s of both) k.deco(0.68, 0.12, 2, BELLY, s * 1.25, N - 0.44, 8.4, { rz: s * 0.57 });
  for (const [u, v] of [
    [z + 0.08, 0.16],
    [8.4, 0.1],
    [y - 0.02, 0.12],
  ]) {
    for (const s of both) {
      if (s < 0 && u === 8.4) continue;
      k.deco(0.14, T - 0.2, v, G, s * 1.43, N, u);
    }
    for (const s of both) k.deco(0.8, 0.14, v, G, s * 1.2, N + T - 0.05, u, { rz: -s * 0.62 });
    k.deco(1.9, 0.14, v, G, 0, N + T + 0.14, u);
  }
  for (const x of [-0.9, 0, 0.9]) k.deco(0.1, 0.12, 2, G, x, N + T + 0.13, 8.4);
  for (const s of both) {
    k.deco(0.12, 0.12, 2, G, s * 1.43, N + T - 0.24, 8.4);
    k.deco(0.16, 0.14, 2, OLIVE[1], s * 1.43, N, 8.4);
  }
  k.deco(0.12, 0.1, 2, G, 1.43, N + 1.05, 8.4);
  pane(k, 'z', 1.42, N, 8.4, 2, T, 1);
  pane(k, 'z', 1.42, N, 8.9, 1, T, 2);
  k.barrier(2.9, 0.2, 2, 0, N + T, 8.4);
  for (let i = 0; i < 3; i++)
    k.deco(0.1, 0.12 + 0.12 * i, 0.12, '#e9fbff', -1.43, N + 0.14, 7.62 + 0.7 * i, { rx: 0.7 });
  // Then in to its point, with a gun through it.
  k.off(2.2, 0.35, 0.7, OLIVE[1], 0, N - 0.1, 9.75);
  k.deco(1.7, 0.5, 0.8, BELLY, 0, N - 0.45, 9.5, { rx: -0.4 });
  for (const s of both) {
    for (const q of [0, 1])
      beam(k, [s * 1.43, N + (q ? T - 0.2 : 0.15), 9.4], [s * 0.9, N + (q ? 1.75 : 0.3), 10], 0.12, 0.12, G);
  }
  for (const [u, v] of [
    [0, 1.75],
    [0, 1],
    [0, 0.25],
  ])
    k.deco(1.9, 0.1, 0.1, G, u, N + v, 10);
  for (const x of [-0.9, 0, 0.9]) k.deco(0.1, 1.55, 0.1, G, x, N + 0.25, 10);
  for (const s of both) pane(k, 'z', s * 1.02, N + 0.25, 9.7, 0.6, 1.6, 3, 0.12, false);
  pane(k, 'x', 0, N + 0.25, 9.97, 2, 1.6, 4, 0.14);
  for (const s of both) k.barrier(0.5, T, 0.12, s * 1.2, N, 9.44);
  k.barrier(2.9, 0.4, 0.6, 0, N + 1.8, 9.7);
  log(k, [0.45, N + 0.62, 9.3], [0.62, N + 0.5, 10.7], 0.14, TYRE, false);

  // The cockpit: two seats, a wheel to each, and dials that still light up. The canopy over it is open at the back.
  for (const s of both) {
    k.off(0.62, 0.42, 0.6, '#8a5a3c', s * 0.97, N, 6.8);
    k.deco(0.6, 0.8, 0.16, '#a06a44', s * 0.97, N + 0.42, 6.55, { rx: -0.14 });
    k.deco(0.4, 0.2, 0.18, '#a06a44', s * 0.97, N + 1.2, 6.45);
    k.off(0.72, 0.5, 0.24, TYRE, s * 0.92, N + 0.75, 7.28);
    k.deco(0.5, 0.06, 0.06, INK, s * 0.94, N + 0.85, 7.02);
    k.deco(0.06, 0.22, 0.06, INK, s * 0.72, N + 0.85, 7.02);
    k.deco(0.06, 0.22, 0.06, INK, s * 1.16, N + 0.85, 7.02);
    k.deco(0.07, 0.6, 0.07, IRON, s * 0.94, N + 0.3, 7.08, { rx: 0.2 });
    for (let i = 0; i < 6; i++)
      k.deco(
        0.15,
        0.15,
        0.04,
        ['#ffd98a', '#7ff5e0', '#ffb45c'][(i + (s > 0 ? 1 : 0)) % 3],
        s * (0.68 + 0.23 * (i % 3)),
        N + 0.86 + 0.2 * Math.floor(i / 3),
        7.15,
        { glow: true },
      );
  }
  k.lamps.push({ x: 0, y: N + 1.5, z: 6.7, i: 4.5 });
  const K = N + T + 0.2;
  for (const s of both) {
    k.deco(0.12, 0.62, 0.12, G, s * 1.02, K, 6.62);
    beam(k, [s * 1.02, K + 0.62, 6.62], [s * 0.96, K + 0.05, 7.4], 0.1, 0.1, G);
    k.deco(0.1, 0.1, 0.3, G, s * 1.02, K + 0.56, 6.55);
    k.off(0.16, 0.16, 2, OLIVE[1], s * 1.07, K, 5.55);
    pane(k, 'z', s * 1.03, K, 6.85, 0.6, 0.66, 5, 0.12, false);
  }
  for (const x of [-0.34, 0.34]) beam(k, [x, K + 0.62, 6.62], [x, K + 0.05, 7.4], 0.08, 0.08, G);
  k.deco(2.14, 0.1, 0.12, G, 0, K + 0.58, 6.62);
  k.barrier(2, 0.6, 0.14, 0, K, 7.1);
  k.barrier(2.1, 0.1, 0.6, 0, K + 0.6, 6.85);
  k.deco(2.2, 0.1, 0.12, OLIVE[1], 0, K, 7.42);
  for (let i = 0; i < 2; i++) k.deco(0.05, 0.4, 0.04, '#e9fbff', -0.5 + i * 0.7, K + 0.14, 7.06, { rz: -0.7 });
  // What slid back: frames over the bay's roof.
  for (const u of [2.6, 3.5, 4.35]) {
    for (const s of both) k.deco(0.1, 0.56, 0.1, G, s * 0.98, K - 0.05, u);
    k.deco(2.06, 0.1, 0.1, G, 0, K + 0.5, u);
  }
  for (const x of [-0.98, 0, 0.98]) k.deco(0.1, 0.1, 1.85, G, x, K + 0.5, 3.48);
  k.barrier(2, 0.5, 1.8, 0, K + 0.1, 3.48);

  // The bay: its doors, hanging, and paint bombs on their racks. One got away.
  for (const s of both) {
    k.off(0.12, 1.1, 2.9, BELLY, s * 1.12, BAY - 1.33, 2.45);
    k.deco(0.18, 0.12, 2.9, IRON, s * 1.1, BAY - 0.3, 2.45);
    for (const u of [1.6, 3.3]) k.deco(0.06, 1.1, 0.12, ZINC, s * 1.04, BAY - 1.33, u);
    for (let i = 0; i < 2; i++) {
      const c = ['#f0503c', '#2f7de0', '#ffcf3f', '#4faa52'][i * 2 + (s > 0 ? 1 : 0)];
      const u = 1.75 + i * 1.4;
      log(k, [s * 1.1, 3.55, u - 0.5], [s * 1.1, 3.55, u + 0.35], 0.36, c, false);
      k.deco(0.22, 0.22, 0.16, c, s * 1.1, 3.44, u + 0.44);
      k.deco(0.42, 0.06, 0.24, IRON, s * 1.1, 3.52, u - 0.62);
      k.deco(0.06, 0.42, 0.24, IRON, s * 1.1, 3.34, u - 0.62);
      k.deco(0.4, 0.4, 0.1, '#f7f1e3', s * 1.1, 3.35, u - 0.05);
    }
  }
  log(k, [-1.9, 0.75, -0.6], [-1.7, 0.1, 0.2], 0.5, '#f0503c');
  k.deco(0.6, 0.6, 0.08, IRON, -1.94, 0.55, -0.72, { rx: 0.6 });
  for (let i = 0; i < 6; i++)
    k.deco(
      0.5 + 0.6 * hash(i, 1, 281),
      0.03,
      0.4 + 0.5 * hash(i, 2, 281),
      '#f0503c',
      -1.7 + 1.8 * (hash(i, 3, 281) - 0.5),
      0.01 + i * 0.004,
      0.4 + 1.6 * (hash(i, 4, 281) - 0.5),
      { ry: i },
    );
  // The radio room, its set still humming, and the waist with a gun at each window.
  k.off(0.36, 0.84, 1.5, '#7d8a5e', 1.13, RADIO, -1.5);
  k.off(0.3, 0.6, 1.1, IRON, 1.16, RADIO + 0.84, -1.5);
  for (let i = 0; i < 5; i++)
    k.deco(0.05, 0.14, 0.14, i % 2 ? '#7ff5e0' : LAMP, 1, RADIO + 1 + 0.2 * (i % 2), -1.95 + i * 0.22, { glow: true });
  k.deco(0.4, 0.36, 0.36, '#8a5a3c', 0.5, RADIO, -2.4, { ry: 0.4 });
  k.deco(0.05, 0.7, 1, '#f3ecd8', -1.27, RADIO + 0.9, -1.4);
  for (let i = 0; i < 4; i++)
    k.deco(0.03, 0.05, 0.2, i % 2 ? '#f0503c' : '#2f7de0', -1.23, RADIO + 1 + i * 0.13, -1.7 + i * 0.2, { rx: 0.4 });
  k.lamps.push({ x: 0.4, y: RADIO + 1.7, z: -1.6, i: 3.6 });
  for (const s of both) {
    log(k, [s * 0.95, WAIST + 0.95, -5.85], [s * 2.7, WAIST + 0.75, -6.05], 0.16, TYRE, false);
    k.deco(0.6, 0.26, 0.24, IRON, s * 1.05, WAIST + 0.82, -5.86);
  }
  k.off(0.34, 0.5, 0.6, '#7d8a5e', -1.12, WAIST, -3.7);
  for (let i = 0; i < 7; i++)
    k.deco(0.1, 0.07, 0.26, '#d9a441', -0.86 + 0.12 * i, WAIST + 0.44 - 0.07 * i, -3.7 + 0.04 * (i % 2));
  k.deco(1.9, 1.7, 0.1, ZINC, 0, WAIST + 0.2, -6.77);
  k.deco(1.6, 1.4, 0.14, INNER, 0, WAIST + 0.35, -6.77);
  k.deco(0.16, 0.3, 0.2, INK, 0.6, WAIST + 0.9, -6.72);
  for (const x of [-1, -0.7]) log(k, [x, WAIST + 0.05, -6.4], [x, WAIST + 0.8, -6.4], 0.24, '#ffcf3f', false);
  // Turrets, on its back and under its belly.
  {
    const u = -1.5;
    const h = RADIO + T + 0.4;
    round(k, 0, h, u, 0.24, 1.5, OLIVE[1], OLIVE[0]);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      beam(
        k,
        [0.66 * Math.cos(a), h + 0.2, u + 0.66 * Math.sin(a)],
        [0.36 * Math.cos(a), h + 0.82, u + 0.36 * Math.sin(a)],
        0.07,
        0.07,
        G,
      );
    }
    k.deco(0.8, 0.1, 0.8, G, 0, h + 0.8, u);
    k.barrier(1.1, 0.7, 1.1, 0, h + 0.2, u);
    for (const s of both) log(k, [s * 0.24, h + 0.45, u - 0.2], [s * 0.24, h + 0.85, u - 1.7], 0.13, TYRE, false);
  }
  k.off(1.1, 0.96, 1.1, BELLY, 0, 0.5, -1.5);
  for (const [a, b] of [
    [0.785, 0],
    [0, 0.785],
  ])
    k.deco(0.98, 0.9, 0.98, G, 0, 0.52, -1.5, { rx: a, rz: b });
  k.deco(0.5, 0.5, 0.1, '#28465a', 0, 0.72, -0.92);
  for (const s of both) log(k, [s * 0.36, 0.9, -1.1], [s * 0.36, 0.6, -0.1], 0.12, TYRE, false);

  // The tail: in to its end, a fin, and a tailplane that is short of one half.
  k.off(2.4, 2.1, 1.7, OLIVE[0], 0, 1.6, -7.65);
  k.off(1.6, 1.5, 1.6, OLIVE[0], 0, 1.9, -9.2);
  beam(k, [0, 4.25, -6.7], [0, 3.4, -10], 1.7, 0.16, OLIVE[1]);
  beam(k, [0, 1.25, -6.7], [0, 1.9, -10], 1.7, 0.16, BELLY);
  for (const s of both) {
    k.deco(0.16, 1.75, 3.4, OLIVE[s > 0 ? 2 : 0], s * 1.14, 1.9, -8.35, { ry: s * 0.19 });
    beam(k, [s * 1.2, 4, -6.75], [s * 0.72, 3.25, -10], 0.75, 0.12, OLIVE[1], false, { rx: 0 });
  }
  round(k, 0, 1.9, -10, 1.1, 0.9, G, '#28465a');
  log(k, [0, 2.4, -10], [0, 2.3, -10.4], 0.14, TYRE, false);
  k.off(0.3, 2.1, 1.6, OLIVE[0], 0, 3.4, -9.1);
  beam(k, [0, 3.9, -6.4], [0, 5.6, -8.5], 0.3, 0.3, OLIVE[1]);
  beam(k, [0, 3.7, -7], [0, 5, -8.6], 0.28, 0.9, OLIVE[0]);
  k.deco(0.26, 0.4, 1.3, OLIVE[2], 0, 5.45, -9.1);
  for (let i = 0; i < 4; i++)
    k.deco(0.34, 0.52, 0.5, i % 2 ? '#f0503c' : '#ffcf3f', 0, 3.5 + i * 0.53, -9.95 + 0.02 * i);
  beam(k, [0.5, 2.95, -9], [4.3, 3.1, -9.3], 1.5, 0.26, OLIVE[0], true);
  beam(k, [0.5, 2.95, -9.8], [4.2, 3.1, -9.9], 0.4, 0.14, '#ffcf3f', false, { rx: 0.3 });
  beam(k, [-0.5, 2.95, -9], [-2, 3, -9.1], 1.5, 0.26, OLIVE[0], true);
  for (let i = 0; i < 4; i++)
    k.deco(0.5, 0.08, 0.14, i % 2 ? IRON : RUST[0], -2.2, 2.9 + 0.05 * i, -9.6 + i * 0.35, { rz: 0.2 * i - 0.3 });
  beam(k, [-3.2, 0.15, -8.4], [-5.1, 0.35, -9.2], 1.4, 0.22, OLIVE[2], true);
  beam(k, [0, 1.8, -8.7], [0, 0.6, -9], 0.2, 0.2, IRON);
  drum(k, [-0.14, 0.4, -9], [0.14, 0.4, -9], 0.8, TYRE);

  // Its wings. East is whole. West is off beyond the first engine, and what came off lies in the sand with the other.
  const wing = (a: At, b: At, c = OLIVE[0], d = OLIVE[1]) => {
    const q = (p: At, v: number, h = 0): At => [p[0], p[1] + h, p[2] + v];
    beam(k, q(a, 0.95), q(b, 0.5), 2.1, 0.5, c, true);
    beam(k, q(a, -0.95, 0.02), q(b, -0.4, 0.02), 2.1, 0.42, c, true);
    for (const u of [0.25, 0.5, 0.75]) {
      const m = a.map((v, i) => v + (b[i] - v) * u);
      k.deco(0.08, 0.5, 3.6 - 0.6 * u, d, m[0], m[1] - 0.23, m[2], {
        rz: Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * Math.sign(b[0] - a[0]),
      });
    }
    beam(k, q(a, 2, 0), q(b, 1.52, 0), 0.4, 0.3, OLIVE[1]);
    return q;
  };
  const root: At = [1.4, 3.2, 1.95];
  const tip: At = [11.7, 3.75, 1.9];
  const stub: At = [-5.5, 3.42, 1.95];
  const q = wing(root, tip);
  k.deco(0.6, 0.3, 2.4, OLIVE[1], 11.75, 3.62, 1.95, { ry: 0.12 });
  beam(
    k,
    q([1.6, 3.12, 0], 0, -0.1).map((v, i) => (i === 2 ? -0.25 : v)) as unknown as At,
    [6.2, 3.3, -0.05],
    0.7,
    0.12,
    OLIVE[2],
    false,
    { rx: -0.35 },
  );
  beam(k, [6.5, 3.42, 0.05], [11.2, 3.68, 0.35], 0.6, 0.14, '#ffcf3f');
  k.deco(0.24, 0.2, 0.2, '#6ff0a0', 11.9, 3.7, 2.9, { glow: true });
  wing([-1.4, 3.2, 1.95], stub);
  beam(k, [-1.6, 3.05, -0.25], [-5.3, 3.25, -0.1], 0.7, 0.12, OLIVE[0], false, { rx: -0.35 });
  for (let i = 0; i < 9; i++)
    beam(
      k,
      [-5.3, 3.42 + 0.1 * ((i % 3) - 1), 0.3 + i * 0.42],
      [
        -5.8 - 0.8 * hash(i, 1, 282),
        3.3 + 0.5 * (hash(i, 2, 282) - 0.5),
        0.3 + i * 0.42 + 0.3 * (hash(i, 3, 282) - 0.5),
      ],
      i % 2 ? 0.34 : 0.14,
      i % 2 ? 0.05 : 0.14,
      i % 2 ? OLIVE[i % 3] : i % 4 ? IRON : RUST[0],
    );
  wing([-7, 0.75, 0.2], [-11.6, 0.2, -1.6]);
  for (let i = 0; i < 7; i++)
    beam(
      k,
      [-7.1, 0.72, -1 + i * 0.42],
      [-6.4 + 0.5 * hash(i, 4, 282), 0.95 + 0.5 * (hash(i, 5, 282) - 0.3), -0.9 + i * 0.42],
      i % 2 ? 0.3 : 0.12,
      i % 2 ? 0.05 : 0.12,
      i % 2 ? OLIVE[i % 3] : IRON,
    );
  k.deco(0.2, 0.2, 0.2, '#f0503c', -11.5, 0.5, -0.4);
  engine(k, 4.4, 3.1, 5.2, 2.9, 0.5);
  engine(k, 8.3, 3.3, 4.7, 2.8, 1.3);
  engine(k, -4.2, 3.1, 5.2, 2.9, 2, 1);
  engine(k, -9, 0.62, 4.6, 2.2, 0.3, 2);
  // Paint: a splash on each wing for a badge, and on the nose a shark's grin and a lucky duck.
  for (const [x, h, u, s] of [
    [10, 3.94, 1.9, 1.9],
    [-9.7, 0.7, -0.7, 1.7],
  ]) {
    const t = x > 0 ? 0.05 : 0.12;
    for (const a of [0, 0.785]) k.deco(s, 0.05, s, '#f7f1e3', x, h, u, { ry: a, rz: t });
    for (const a of [0.4, 1.18]) k.deco(s * 0.56, 0.06, s * 0.56, '#f0503c', x, h + 0.02, u, { ry: a, rz: t });
  }
  sideways(k, () => {
    for (const s of both) {
      const v = s * 1.56;
      const X = (u: number) => -u;
      for (let i = 0; i < 5; i++)
        k.deco(0.6, 0.36 + 0.12 * i, 0.07, '#d8392f', X(4.75 + i * 0.52), N - 0.1 - 0.06 * i, v);
      for (let i = 0; i < 5; i++) {
        k.deco(0.24, 0.24, 0.1, '#f7f1e3', X(4.75 + i * 0.52), N + 0.18 + 0.05 * i, v, { rz: 0.785 });
        if (i > 1) k.deco(0.22, 0.22, 0.1, '#f7f1e3', X(4.6 + i * 0.52), N - 0.14 - 0.05 * i, v, { rz: 0.785 });
      }
      k.deco(0.5, 0.42, 0.07, '#f7f1e3', X(6.75), N + 0.85, v);
      k.deco(0.2, 0.24, 0.1, INK, X(6.85), N + 0.9, v);
      k.deco(0.6, 0.1, 0.1, INK, X(6.75), N + 1.27, v, { rz: s * 0.22 });
      const D = X(5.35);
      k.deco(0.56, 0.34, 0.08, '#ffd23f', D, N + 0.95, v);
      k.deco(0.32, 0.32, 0.09, '#ffd23f', D - 0.3, N + 1.2, v);
      k.deco(0.2, 0.12, 0.1, '#ff8a2b', D - 0.54, N + 1.28, v);
      k.deco(0.07, 0.07, 0.12, INK, D - 0.34, N + 1.38, v);
      k.deco(0.3, 0.16, 0.1, '#f2b52a', D + 0.08, N + 1.06, v, { rz: 0.2 });
      word(k, 'LUCKY DUCK', X(5.75), N + 1.88, v, 0.052, '#f7f1e3', s);
    }
  });
  // Wheels, one leg of them bowed.
  for (const s of both) {
    const x = s * 4.3;
    beam(k, [x, 2.6, 3.6], [x + (s < 0 ? 0.3 : 0), 0.7, 3.8], 0.22, 0.22, IRON);
    beam(k, [x, 2.5, 2.4], [x + (s < 0 ? 0.3 : 0), 0.8, 3.7], 0.14, 0.14, IRON);
    const X = x + (s < 0 ? 0.3 : 0);
    drum(k, [X - 0.2, 0.62, 3.8], [X + 0.2, 0.62, 3.8], 1.4, TYRE, true);
    drum(k, [X - 0.24, 0.62, 3.8], [X + 0.24, 0.62, 3.8], 0.62, '#d5cbb4');
  }
  // Sand and growth.
  drift(k, 0.6, -8.6, 4.4, 2.6, 1.1, 1);
  drift(k, -9.6, -2.9, 4.4, 1.6, 0.6, 2);
  for (const [x, u, h] of [
    [-3, -8, 2.2],
    [2.9, -6.8, 1.8],
    [6.8, 0.6, 1.4],
    [-10.8, 1.4, 1.8],
    [-6.2, 4.6, 1.5],
    [3, 6.4, 1.1],
    [10.6, 3.6, 1.6],
    [-2.6, 2.4, 0.9],
  ])
    weed(k, x, 0, u, h, Math.round(x * 3 + 80));
  for (const [x, h, u, s] of [
    [-8, 0, -3.4, 1],
    [4.6, 0, -7.4, 0.9],
    [2.6, 3.42, 1, 0.6],
    [6.4, 3.66, 1.4, 0.7],
    [-3, 3.5, 1.4, 0.7],
    [0.4, 4.7, -4.6, 0.8],
    [-11.4, 0, 3, 0.9],
    [7.4, 0, 5.8, 0.7],
    [1.4, 0, 8.8, 0.8],
    [-10.4, 0.6, -1.4, 0.6],
  ])
    coral(k, x, h, u, s, Math.round(x * 5 + u * 3 + 110));
  hanging(k, 'n', 0.2, 8.6, 3.4, 3.4, 1.4, 51);
  hanging(k, 's', 3.9, 6.4, 1.6, 3.4, 1, 52);
  hanging(k, 'n', 0, -3.4, 2, 3.1, 1.1, 53);
  hanging(k, 'e', 1.5, -4.2, 1, 4, 1, 54);
  hanging(k, 'n', 9.4, 2.6, 2, 3, 1.2, 55);
  barnacles(k, 'e', 1.52, -1.4, 2.6, 0.8, 9, 56);
  barnacles(k, 'w', 1.52, 2, 2.7, 0.7, 8, 57);
  barnacles(k, 'w', 1.2, -7.6, 2.6, 0.6, 7, 58);
  barnacles(k, 's', 5.2, 4.4, 2.6, 0.5, 4, 59);
  k.mark('loot', 0, N, 8.4);
  k.mark('loot', -0.5, RADIO, -1.5);
  k.mark('loot', -6.1, 0, -1.2);
});
/**
 * A submarine that settled leaning to the north, 32 m by 7, its bow to the east. The hatch on its conning tower is
 * open, down to the control room, which is flooded, as is the hold under it. West of a shut door it is dry: come in by
 * the hole torn in its
 * south side, swim along under the deck and up through a hatch into the bunk room, with the engines and what the crew
 * left beyond. Eastward is the torpedo room, torn open to the north.
 */
piece('Landmarks', 'ground', 'Sunken submarine', {}, k => {
  const M = 2.75;
  const R = 3.3;
  const L = 0.12;
  const F = 0.5;
  const U = 2.9;
  const TOP = '#9db0ba';
  const TOP2 = '#8b9fab';
  const LOW = '#b4553d';
  const LOW2 = '#9c4733';
  const PALE = '#c4d0c0';
  const PALE2 = '#aebdad';
  const STEEL = '#76838f';
  const BRASSY = '#d9a441';
  const RED = '#e5483a';
  const gash = [-7.7, -5.2] as const;
  const torn = [7.9, 10.5] as const;
  cleared(k, [-12, -2, 12, 2]);
  cleared(k, [-8, 2, -5, 7]);
  cleared(k, [7, -7, 11, -2]);
  /** Drawn leaning as the boat does: y and z from the middle of its hull, up being its own. */
  const tilt = (
    w: number,
    h: number,
    d: number,
    c: string,
    x: number,
    y: number,
    z: number,
    f: NonNullable<Parameters<Kit['deco']>[7]> = {},
  ) =>
    k.deco(
      w,
      h,
      d,
      c,
      x,
      M + (y + h / 2) * Math.cos(L) + z * Math.sin(L) - h / 2,
      z * Math.cos(L) - (y + h / 2) * Math.sin(L),
      { ...f, rx: (f.rx ?? 0) - L },
    );
  const lean = (y: number) => -(y - M) * Math.tan(L);
  /** One of the sixteen plates round the hull, from one radius to another. The first is the one north of the top. */
  const plate = (i: number, x0: number, r0: number, x1: number, r1: number, c: string) => {
    const a = ((i + 0.5) * TAU) / 16 - L;
    const r = (r0 + r1) / 2 + 0.07;
    const l = Math.hypot(x1 - x0, r1 - r0);
    k.deco(l, 0.14, 0.415 * Math.max(r0, r1), c, (x0 + x1) / 2, M + r * Math.cos(a) - 0.07, r * Math.sin(a), {
      rx: a,
      rz: Math.atan2(r1 - r0, x1 - x0),
    });
  };
  const under = (i: number) => i > 3 && i < 12;
  const paint = (i: number, n: number) =>
    hash(i, n, 291) < 0.12 ? (under(i) ? RUST[0] : '#b39a86') : under(i) ? (n % 2 ? LOW : LOW2) : n % 2 ? TOP : TOP2;
  for (let i = 0; i < 16; i++) {
    if (i > 6 && i < 9) continue;
    const gaps =
      i === 4 || i === 5 ? [gash] : i > 9 && i < 13 ? [torn] : i === 0 || i === 15 ? [[2.9, 5.3] as const] : [];
    const runs: [number, number][] = [];
    let from = -12.4;
    for (const [a, b] of gaps) {
      runs.push([from, a]);
      from = b;
    }
    runs.push([from, 12.4]);
    for (const [a, b] of runs) {
      const n = Math.max(1, Math.round((b - a) / 3.7));
      for (let j = 0, u = a; j < n; j++) {
        const v = j === n - 1 ? b : u + ((b - a) / n) * (0.8 + 0.4 * hash(i, j, 292));
        plate(i, u, R, v, R, paint(i, j + i));
        u = v;
      }
    }
    // In to the bow, and to the stern.
    for (const [a, r, b, q] of [
      [12.4, R, 14.3, 2.75],
      [14.3, 2.75, 15.6, 1.6],
      [-13.5, 2.85, -12.4, R],
      [-14.5, 2.1, -13.5, 2.85],
      [-15.4, 1.1, -14.5, 2.1],
    ])
      plate(i, a, r, b, q, under(i) ? (i % 2 ? LOW : LOW2) : i % 2 ? TOP : TOP2);
  }
  drum(k, [15.4, M, 0], [15.85, M, 0], 2.7, TOP2);
  drum(k, [-15.7, M, 0], [-15.3, M, 0], 1.9, LOW2);
  for (const [x0, x1, h] of [
    [12.5, 13.4, 2],
    [13.4, 14.3, 1.85],
    [14.3, 15.5, 1.1],
    [-13.5, -12.5, 1.95],
    [-14.4, -13.5, 1.6],
  ])
    k.span(x0, M - h, -h, x1, M + h, h, STEEL, { off: true, hide: true });

  // Within: a wall each side in layers that keep to the round of the hull, a floor, a deck and a roof.
  const within: [y0: number, y1: number, a: number, b: number][] = [
    [F, 1.1, 2.15, 2.4],
    [1.1, 1.3, 2.15, 2.85],
    [1.3, 2, 2.6, 2.85],
    [2, 2.6, 2.6, 3.15],
    [2.6, 2.9, 2.6, 3.15],
    [2.9, 3.6, 2.6, 3.15],
    [3.6, 4.2, 2.6, 2.85],
    [4.2, 4.4, 2.15, 2.85],
    [4.4, 5, 2.15, 2.4],
  ];
  for (const s of both) {
    for (const [y0, y1, a, b] of within) {
      const [h0, h1] = s > 0 ? gash : torn;
      const open = y1 <= (s > 0 ? 2.61 : 3.61);
      for (const [x0, x1] of open
        ? [
            [-12.5, h0],
            [h1, 12.5],
          ]
        : [[-12.5, 12.5]])
        k.span(x0, y0, s > 0 ? a : -b, x1, y1, s > 0 ? b : -a, y0 < 1.3 || y0 === 4.2 ? PALE2 : PALE, { off: true });
    }
  }
  k.span(-12.5, 0.1, -2.2, 12.5, F, 2.2, STEEL);
  const hatch: Rect = [-4.2, -0.1, -1.5, 2.1];
  const down: Rect = [-0.1, 0, 2, 2.1];
  const shaft: Rect = [3.1, -1.35, 5.1, 0.75];
  k.slab([-12.5, -2.6, 6.4, 2.6], U, '#8d9a94', [hatch, down], 0.3);
  for (const [a, b, c, d] of cut([-12.5, -2.3, 12.5, 2.3], [shaft])) k.span(a, 5, b, c, 5.2, d, PALE2, { off: true });
  for (const [a, b, c, d] of cut([-12.4, -1.75, 12.4, 1], [shaft])) k.span(a, 5.2, b, c, 5.75, d, PALE2, { off: true });
  /** A wall across the boat, over one deck or the other, with a way through it or none. */
  const across = (x: number, deck: number, open: boolean, c = PALE) => {
    for (const [y0, y1, l] of deck
      ? [
          [U, 4.2, 5.2],
          [4.2, 5, 4.3],
        ]
      : [
          [F, 1.3, 4.3],
          [1.3, 2.6, 5.2],
        ])
      k.wall(
        'z',
        x,
        0,
        l,
        y1 - y0,
        open ? [[0, 1.9, 0, Math.min(y1, (deck ? U : F) + 2.06) - y0]] : [],
        c,
        y0,
        0.24,
        BRASSY,
      );
  };
  /** A watertight door, `z` its middle, that faces `s`: a wheel, and clips round it. */
  const door = (x: number, y: number, z: number, s: number, c = STEEL) => {
    k.deco(0.14, 1.7, 1.24, c, x, y, z);
    k.deco(0.16, 1.3, 1.5, c, x, y + 0.2, z);
    k.deco(0.2, 1.3, 0.9, PALE2, x, y + 0.2, z);
    const X = x + s * 0.2;
    drum(k, [X - 0.04, y + 0.95, z], [X + 0.04, y + 0.95, z], 0.6, RED);
    drum(k, [X - 0.06, y + 0.95, z], [X + 0.06, y + 0.95, z], 0.36, c);
    for (const q of [0, 1.047, 2.094]) k.deco(0.1, 0.54, 0.07, RED, X, y + 0.68, z, { rx: q });
    for (const e of both) {
      for (const h of [0.3, 1.25]) k.deco(0.26, 0.12, 0.26, BRASSY, x, y + h, z + e * 0.72);
    }
  };
  across(-12.38, 1, false);
  across(-7, 1, true);
  across(-0.6, 1, false);
  across(6.3, 1, true);
  across(6.3, 0, true);
  across(-8.1, 0, false);
  across(12.38, 0, false);
  across(12.38, 1, false);
  k.span(12.26, 2.6, -2.6, 12.5, 2.9, 2.6, PALE, { off: true });
  door(-0.44, U + 0.14, 0, 1);
  door(-0.76, U + 0.14, 0, -1);
  door(-7.24, U + 0.14, -1.72, -1);
  door(6.56, U + 0.14, -1.74, 1);
  for (const x of [-11, -9.4, -7.9, -5.6, -4.3, -1.4, 0.7, 2.6, 5.6, 7.6, 10.8]) {
    for (const s of both) {
      if (!(s < 0 && x > torn[0] && x < torn[1])) k.deco(0.16, 1.3, 0.1, PALE2, x, U, s * 2.57);
      k.deco(0.16, 0.6, 0.1, PALE2, x, 4.4, s * 2.12);
    }
    if (x < 2.7 || x > 5.4) k.deco(0.16, 0.12, 4.3, PALE2, x, 4.9, 0);
  }

  // Dry: a row of bunks, a table, and the hatch in the floor they are reached by.
  k.air(-12.38, 2.65, -2.72, -0.6, 4.3, 2.72);
  k.air(-12.38, 4.25, -2.28, -0.6, 5.1, 2.28);
  k.off(0.6, 0.26, 2.2, PALE2, -3.9, 2.44, 1);
  pool(k, -3.6, -0.1, -1.5, 2.1, 2.65, 7);
  for (const s of both) {
    k.deco(2.9, 0.05, 0.12, '#ffcf3f', -2.85, U, 1 + s * 1.16);
    k.deco(0.12, 0.05, 2.4, '#ffcf3f', -2.85 + s * 1.41, U, 1);
  }
  for (const x of [-5.7, -2.2]) {
    for (const y of [U + 0.35, U + 1.25]) {
      if (y < 4) k.off(2, 0.22, 0.85, STEEL, x, y, -2.16);
      else k.deco(2, 0.14, 0.72, STEEL, x, y, -1.86);
      const n = y < 4 ? 0 : 0.26;
      k.deco(1.9, 0.16, 0.76 - n * 0.4, y < 4 ? '#3f6fb0' : '#c2523f', x, y + (y < 4 ? 0.2 : 0.12), -2.14 + n);
      k.deco(0.44, 0.16, 0.6 - n * 0.4, '#f3ecd8', x - 0.7, y + (y < 4 ? 0.32 : 0.24), -2.14 + n);
    }
    for (const e of both) k.deco(0.08, 1.9, 0.08, BRASSY, x + e * 1.02, U, -1.72);
  }
  k.off(1.1, 0.7, 0.7, '#a06a44', -5.7, U, 2.2);
  k.deco(1.2, 0.08, 0.8, '#b07a50', -5.7, U + 0.7, 2.16);
  k.deco(0.22, 0.24, 0.22, '#f7f1e3', -5.9, U + 0.78, 2.1);
  k.deco(0.5, 0.03, 0.36, '#f3ecd8', -5.4, U + 0.78, 2.1, { ry: 0.3 });
  k.deco(0.6, 0.5, 0.05, '#f3ecd8', -5.6, U + 1.15, 2.57);
  k.deco(0.3, 0.3, 0.07, CORAL[1], -5.6, U + 1.25, 2.56);
  k.deco(0.4, 0.3, 0.4, '#5fa07a', -4.72, U, 2.2, { ry: 0.3 });
  for (const [x, c] of [
    [-1.05, '#ffcf3f'],
    [-0.95, '#ffb02e'],
  ] as const)
    k.deco(0.12, 1.1, 0.5, c, x, U + 0.7, -1.25 + (x + 1) * 3);
  k.deco(0.34, 0.16, 0.34, LAMP, -4.7, 4.84, 0, { glow: true });
  k.lamps.push({ x: -4.4, y: 4.6, z: 0, i: 5 });
  // The engines, one each side, and behind them somebody's chest.
  for (const s of both) {
    const z = s * 2.06;
    k.off(3.4, 1, 1.06, '#5f8f7c', -9.5, U, z);
    k.deco(3.5, 0.14, 1.1, BRASSY, -9.5, U + 0.12, z - s * 0.03);
    for (let i = 0; i < 5; i++) {
      const x = -10.8 + i * 0.65;
      k.deco(0.46, 0.4, 0.62, '#79a895', x, U + 1, z - s * 0.12);
      k.deco(0.2, 0.16, 0.2, RED, x, U + 1.4, z - s * 0.12);
      k.deco(0.3, 0.3, 0.08, STEEL, x, U + 0.45, z - s * 0.55);
    }
    log(k, [-11.2, U + 1.6, s * 1.96], [-7.6, U + 1.6, s * 1.96], 0.2, BRASSY, false);
    k.deco(0.1, 0.44, 0.44, '#f7f1e3', -7.72, U + 0.5, z - s * 0.2);
    k.deco(0.12, 0.2, 0.05, RED, -7.7, U + 0.7, z - s * 0.2, { rx: 0.6 });
  }
  for (let i = 0; i < 10; i++)
    k.deco(
      0.26,
      0.08 + 0.14 * hash(i, 1, 293),
      0.26,
      i % 3 ? GILT : '#ffe08a',
      -11.7 + 0.8 * (hash(i, 2, 293) - 0.3),
      U,
      2 * (hash(i, 3, 293) - 0.5) * 1.8,
      { ry: i },
    );
  k.deco(0.12, 0.4, 0.4, LAMP, -12.2, 4.3, 0, { glow: true });
  k.deco(0.1, 0.6, 0.6, BRASSY, -12.24, 4.2, 0);
  k.lamps.push({ x: -10.6, y: 4.5, z: 0, i: 5 });
  // Down under that deck: batteries along one side, pipes along the other.
  for (let i = 0; i < 6; i++) {
    const x = -7.3 + i * 1.12;
    k.off(0.98, 0.86, 0.8, i % 2 ? '#e0b13a' : '#c79a2f', x, F, -1.75);
    k.deco(0.2, 0.12, 0.2, RED, x - 0.24, F + 0.86, -1.6);
    k.deco(0.2, 0.12, 0.2, INK, x + 0.24, F + 0.86, -1.6);
  }
  for (const [y, c] of [
    [2.3, BRASSY],
    [2.02, PATINA[1]],
  ] as const) {
    for (const [a, b] of [[-7.9, 6.2]]) log(k, [a, y, -2.44], [b, y, -2.44], 0.2, c, false);
  }
  k.crate(4.9, 1.6, 0.9, F);
  barrel(k, 3.6, 1.7, F);
  jar(k, 3.4, F, -1.7, 3, true);
  k.deco(0.3, 0.16, 0.3, LAMP, -4.4, 2.46, -1.2, { glow: true });
  k.lamps.push({ x: -4.4, y: 2.2, z: -0.8, i: 3 });
  crystals(k, 5.6, F, -1.6, 0.8, 4);

  // The control room: dials and valves to the north, the green eye of the sonar, the wheel, the periscope, and the red
  // lamp still burning.
  k.off(2.9, 0.9, 0.6, STEEL, 1.5, U, -2.3);
  k.deco(3, 0.08, 0.7, BRASSY, 1.5, U + 0.9, -2.26);
  k.deco(3, 0.95, 0.12, '#4a5a66', 1.5, U + 1.1, -2.52, { rx: -0.1 });
  for (let i = 0; i < 10; i++) {
    const x = 0.3 + 0.6 * (i % 5);
    const y = U + 1.18 + 0.42 * Math.floor(i / 5);
    k.deco(0.36, 0.36, 0.06, BRASSY, x, y, -2.45);
    k.deco(0.26, 0.26, 0.09, i % 3 ? '#f3f6e4' : '#7ff5a0', x, y + 0.05, -2.45, { glow: true });
    k.deco(0.04, 0.16, 0.12, INK, x, y + 0.12, -2.45, { rz: i });
  }
  for (let i = 0; i < 6; i++) k.deco(0.1, 0.24, 0.1, i % 2 ? RED : BRASSY, 0.4 + i * 0.44, U + 0.94, -2.1, { rx: 0.4 });
  k.off(0.9, 1, 0.6, STEEL, 5.5, U, -2.28);
  k.deco(0.8, 0.8, 0.14, '#143a2c', 5.5, U + 0.98, -2.1, { rx: -0.3 });
  drum(k, [5.5, U + 1.38, -2.12], [5.5, U + 1.42, -2], 0.62, '#2fd47e');
  k.deco(0.04, 0.3, 0.06, '#d8ffe6', 5.56, U + 1.38, -1.97, { rz: -0.6, glow: true });
  k.deco(0.09, 0.09, 0.06, '#d8ffe6', 5.36, U + 1.5, -1.98, { glow: true });
  for (let i = 0; i < 4; i++) {
    const x = 2.7 + i * 0.86;
    const y = U + 0.7 + 0.5 * (i % 2);
    log(k, [x, U, 2.46], [x, 4.2, 2.46], 0.16, PATINA[i % 3], false);
    drum(k, [x, y, 2.18], [x, y, 2.26], 0.56, i % 2 ? BRASSY : RED);
    drum(k, [x, y, 2.16], [x, y, 2.28], 0.34, PALE);
    for (const q of [0, 1.571]) k.deco(0.08, 0.5, 0.09, i % 2 ? BRASSY : RED, x, y - 0.25, 2.22, { rz: q });
  }
  log(k, [2.2, 4.44, 1.98], [6.2, 4.44, 1.98], 0.18, BRASSY, false);
  k.off(0.34, 2.1, 0.34, BRASSY, 2.55, U, -1.5);
  k.deco(0.5, 0.5, 0.5, INK, 2.55, U + 1.1, -1.5);
  for (const s of both) k.deco(0.1, 0.1, 0.5, INK, 2.55, U + 1.2, -1.5 + s * 0.4);
  k.deco(0.5, 0.22, 0.44, RED, 0.9, 4.72, -0.6, { glow: true });
  k.deco(0.6, 0.08, 0.54, INK, 0.9, 4.92, -0.6);
  k.lamps.push({ x: 0.9, y: 4.5, z: -0.6, i: 5, halo: '#ff5a48' });
  for (const s of both) {
    k.deco(2.3, 0.05, 0.12, '#ffcf3f', 0.95, U, 1.05 + s * 1.11);
    k.deco(0.12, 0.05, 2.3, '#ffcf3f', 0.95 + s * 1.11, U, 1.05);
  }

  // The torpedo room, as high as the boat: four tubes, and torpedoes on their racks.
  const fish = (a: At, b: At, c: string) => {
    log(k, a, b, 0.66, c, true);
    const e = (t: number): At => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    log(k, e(0.98), e(1.07), 0.5, '#f0503c', false);
    log(k, e(0.8), e(0.83), 0.7, '#ffcf3f', false);
    log(k, e(-0.05), e(0.02), 0.44, IRON, false);
    for (const q of [0.785, 2.356])
      k.deco(0.3, 0.8, 0.07, IRON, e(-0.03)[0], e(-0.03)[1] - 0.4, e(-0.03)[2], { rx: q });
  };
  fish([7, 2.02, 2.1], [11.3, 2.02, 2.1], '#7fa08c');
  fish([7.2, 3.02, 2.1], [11.5, 3.02, 2.1], '#8fb09c');
  for (const x of [7.7, 10.7]) {
    k.deco(0.2, 3.1, 0.14, STEEL, x, 0.5, 1.72);
    for (const y of [1.56, 2.56]) k.deco(0.24, 0.14, 0.9, BRASSY, x, y, 2.1);
  }
  fish([10.9, 0.62, -3.9], [14, 0.24, -5], '#7fa08c');
  for (const s of both) {
    for (const y of [1.7, 3.6]) {
      drum(k, [12.1, y, s * 1.05], [12.3, y, s * 1.05], 1.24, BRASSY);
      if (s < 0 && y > 3) {
        drum(k, [12.06, y, -1.05], [12.2, y, -1.05], 0.96, INK);
      } else {
        drum(k, [12, y, s * 1.05], [12.2, y, s * 1.05], 0.98, STEEL);
        for (const q of [0.4, 1.97]) k.deco(0.08, 0.7, 0.1, RED, 11.96, y - 0.35, s * 1.05, { rx: q });
      }
      drum(k, [14.7, y * 0.7 + 0.8, s * 0.95], [15.1 - Math.abs(y - 2.65) * 0.3, y * 0.7 + 0.8, s * 0.95], 0.8, INK);
    }
  }
  beam(k, [7, 4.75, 0], [12.2, 4.75, 0], 0.16, 0.2, BRASSY);
  for (let i = 0; i < 5; i++) k.deco(0.12, 0.2, 0.06, IRON, 11.2, 4.5 - i * 0.2, 0.6, { ry: (i % 2) * 1.571 });
  k.deco(0.36, 0.16, 0.36, LAMP, 11.1, 4.8, -0.9, { glow: true });
  k.lamps.push({ x: 10.6, y: 4.2, z: -0.6, i: 4.5 });

  // Its edges where it is torn, curled outwards.
  for (const [s, [a, b], top] of [
    [1, gash, 2.7],
    [-1, torn, 3.7],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      for (const e of both) {
        const y = 0.5 + (i * (top - 0.4)) / 6;
        const q = 0.5 + 0.7 * hash(i, e + 5, 294);
        k.deco(
          q,
          0.44,
          0.09,
          [LOW, LOW2, RUST[2]][i % 3],
          (e < 0 ? a : b) - e * 0.02,
          y,
          s * (3 + 0.1 * (i % 2) - Math.abs(y - 2.4) * 0.16),
          { ry: s * e * 0.9, rz: 0.3 * (hash(i, e, 294) - 0.5) },
        );
      }
    }
    for (let i = 0; i < 5; i++)
      k.deco(
        0.42,
        0.3 + 0.4 * hash(i, s + 3, 295),
        0.09,
        [LOW, RUST[1], LOW2][i % 3],
        a + 0.3 + (i * (b - a - 0.4)) / 4,
        top - 0.15,
        s * (R - 0.1),
        { rx: s * -0.7 },
      );
  }

  // On top: its long deck, a gun, and the conning tower.
  for (const [a, b] of [
    [-11.6, 1.4],
    [6.2, 13.4],
  ]) {
    const l = b - a;
    const x = (a + b) / 2;
    tilt(l, 0.5, 2.3, STEEL, x, 3.02, 0);
    tilt(l + 0.2, 0.1, 2.5, '#5f6d7a', x, 3.5, 0);
    for (let u = a + 0.5; u < b - 0.3; u += 1.1) {
      tilt(0.6, 0.12, 0.08, INK, u, 3.24, 1.15);
      tilt(0.6, 0.12, 0.08, INK, u, 3.24, -1.15);
      if (hash(Math.round(u * 5), 1, 296) < 0.6) tilt(0.9, 0.03, 2.1, '#6d7c89', u, 3.6, 0);
    }
    k.span(a, 5.7, -1.45, b, 6.25, 0.6, STEEL, { off: true, hide: true });
  }
  for (const [x, z] of [
    [-10.6, 0.7],
    [-7.4, -0.7],
  ]) {
    tilt(0.7, 0.05, 0.7, BRASSY, x, 3.6, z);
    tilt(0.5, 0.09, 0.5, STEEL, x, 3.6, z);
  }
  {
    const x = 8.4;
    const z = lean(6.3);
    k.off(0.9, 0.7, 0.9, STEEL, x, 6.15, z);
    tilt(1.3, 0.5, 0.7, TOP, x, 4.3, 0);
    log(k, [x + 0.3, 7.15, z - 0.1], [x + 3, 7.7, z - 0.16], 0.26, IRON, false);
    log(k, [x + 2.8, 7.66, z - 0.15], [x + 3.1, 7.73, z - 0.17], 0.36, IRON, false);
    tilt(0.12, 1, 1.5, TOP2, x + 0.5, 3.9, 0);
    for (const s of both)
      drum(k, [x - 0.2, 6.9, z + s * 0.62 - 0.05], [x - 0.2, 6.9, z + s * 0.62 + 0.05], 0.5, BRASSY);
  }
  // The tower leans, so what can be touched of it goes up in steps inside its sides.
  const wall = '#a9bbc4';
  const trim = '#8398a4';
  for (const s of both) {
    tilt(2.4, 2.75, 0.4, wall, 4.1, 3, s * 1.27);
    tilt(0.4, 2.75, 2.9, wall, 4.1 + s * 1.22, 3, 0);
  }
  for (let i = 0; i < 3; i++) {
    const y = 5.75 + i * 0.85;
    const z = lean(y + 0.42);
    for (const s of both) {
      k.off(2.7, 0.86, 0.2, wall, 4.1, y, z + s * 1.27, { hide: true });
      k.off(0.2, 0.86, 2.7, wall, 4.1 + s * 1.22, y, z, { hide: true });
    }
    k.off(1.9, 0.86 - +(i > 1) * 0.5, 1.6, wall, 1.6, y, z, { hide: true });
    k.off(0.9, 0.86, 1.4, wall, 6, y, z, { hide: true });
  }
  tilt(1, 2.75, 2.1, wall, 5.9, 3, 0);
  tilt(1.3, 2.75, 1.3, trim, 6.4, 3, 0, { ry: 0 });
  tilt(2.4, 2.1, 2.3, wall, 1.6, 3, 0);
  tilt(0.8, 2.1, 1.4, trim, 0.4, 3, 0);
  for (const s of both) {
    tilt(2.9, 0.16, 0.6, trim, 4.1, 5.7, s * 1.32);
    tilt(0.6, 0.16, 3.1, trim, 4.1 + s * 1.28, 5.7, 0);
  }
  tilt(1.2, 0.16, 2.3, trim, 6, 5.7, 0);
  tilt(3.2, 0.12, 2.6, trim, 1.4, 5.06, 0);
  for (const x of [0, 1, 2]) {
    for (const s of both) tilt(0.07, 0.9, 0.07, '#f7f1e3', x, 5.1, s * 1.2);
  }
  for (const s of both) {
    for (const y of [5.5, 5.95]) tilt(2.7, 0.07, 0.07, '#f7f1e3', 1.3, y, s * 1.2);
  }
  for (const y of [5.5, 5.95]) tilt(0.07, 0.07, 2.4, '#f7f1e3', -0.05, y, 0);
  {
    const z = lean(8.2);
    k.off(0.5, 0.6, 0.5, STEEL, 1, 7.9, z);
    for (const s of both) log(k, [1.2, 8.6, z + s * 0.14], [-0.7, 9.1, z + s * 0.14], 0.12, IRON, false);
  }
  // Its hatch, thrown back, and the ladder down.
  {
    const z = lean(9.4);
    drum(k, [2.66, 9.55, z], [2.86, 9.55, z], 2, STEEL);
    drum(k, [2.8, 9.55, z], [2.92, 9.55, z], 1.5, PALE);
    drum(k, [2.9, 9.55, z], [3, 9.55, z], 0.7, RED);
    drum(k, [2.9, 9.55, z], [3.02, 9.55, z], 0.44, PALE);
    k.off(0.16, 1.7, 1.5, STEEL, 2.76, 8.7, z, { hide: true });
  }
  for (let y = 0.2; y < 3; y += 0.36) tilt(0.07, 0.07, 0.7, BRASSY, 5.02, y + 2.6, 0);
  for (const s of both) tilt(0.07, 3.2, 0.07, BRASSY, 5.02, 2.6, s * 0.36);
  for (const [x, h, c] of [
    [2.2, 1.1, STEEL],
    [5.9, 1.7, STEEL],
  ] as const) {
    tilt(0.34, h, 0.34, c, x, 5.6, 0);
    tilt(0.24, h * 0.5, 0.24, '#8d97a8', x, 5.6 + h, 0);
    tilt(0.5, 0.36, 0.36, c, x + 0.1, 5.5 + h * 1.5, 0);
    tilt(0.06, 0.24, 0.24, '#7ff5e0', x + 0.36, 5.56 + h * 1.5, 0, { glow: true });
  }
  for (const s of both) {
    const n = k.boxes.length;
    word(k, '07', 4.1, 0, 0, 0.26, '#f7f1e3', s, {}, 0.08);
    for (const b of k.boxes.slice(n)) {
      const h = (b.y0 + b.y1) / 2 + 4.4;
      const y = M + h * Math.cos(L) + s * 1.49 * Math.sin(L);
      const z = s * 1.49 * Math.cos(L) - h * Math.sin(L);
      const q = (b.y1 - b.y0) / 2;
      const t = (b.z1 - b.z0) / 2;
      b.y0 = y - q;
      b.y1 = y + q;
      b.z0 = z - t;
      b.z1 = z + t;
      b.rx = -L;
    }
  }
  beam(k, [6.6, 8.3, lean(8.3)], [13.2, 6.4, lean(6.4)], 0.05, 0.05, IRON);
  beam(k, [0, 8.1, lean(8.1)], [-11.4, 6.4, lean(6.4)], 0.05, 0.05, IRON);
  for (let i = 0; i < 4; i++)
    beam(
      k,
      [8 + i * 1.3, 7.88 - i * 0.37, lean(7.6 - i * 0.37)],
      [8 + i * 1.3, 7.2 - i * 0.37, lean(7.6 - i * 0.37)],
      0.3,
      0.05,
      WEED[i % 4],
      false,
      { breeze: [0.4, 0] },
    );
  // Its planes, rudder and screws.
  for (const s of both) {
    beam(k, [12.6, M - 0.1, s * 2.7], [12.4, M - 0.1 + (s < 0 ? 0.6 : -0.6), s * 4], 1.3, 0.16, TOP2);
    beam(k, [-13.6, M, s * 2], [-13.9, M, s * 3.4], 1.2, 0.18, LOW);
    const z = s * 1.3;
    const y = 1.5;
    log(k, [-15.3, y, z], [-13.4, y, z], 0.26, BRASSY, false);
    drum(k, [-15.7, y, z], [-15.2, y, z], 0.44, BRASSY);
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + 0.4 + s * 0.3;
      k.deco(
        0.1,
        1,
        0.42,
        i === 1 && s > 0 ? RUST[1] : BRASSY,
        -15.45,
        y + 0.55 * Math.cos(a) - 0.5,
        z + 0.55 * Math.sin(a),
        { rx: a, ry: 0 },
      );
    }
  }
  tilt(1.2, 2.6, 0.24, TOP2, -15.2, 0.4, 0);
  tilt(1.1, 1.6, 0.22, LOW, -15.4, -2.8, 0);
  tilt(0.4, 0.4, 0.4, '#6ff0a0', -14.9, 2.9, 0, { glow: true });

  // Sand and growth.
  drift(k, -10.8, 3.8, 5, 2.8, 1, 1);
  drift(k, -4, -4, 9, 2.8, 0.9, 2);
  drift(k, 3, 3.9, 7.4, 2.6, 0.8, 3);
  drift(k, 14, 2.6, 3.4, 3, 1, 4);
  drift(k, -14, -2.8, 3, 3, 0.9, 5);
  for (const [x, z, h] of [
    [-12.6, 3.6, 2.4],
    [-9, 4.1, 1.5],
    [-2.6, 3.9, 1.7],
    [1.8, 4.2, 2.2],
    [7.2, 3.8, 1.5],
    [12.6, 3.3, 2.4],
    [6, -3.9, 1.8],
    [-1, -4.2, 2.2],
    [-8, -4, 2.8],
    [13.4, -3, 1.5],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 90));
  for (const [x, y, z, s] of [
    [-9, 6.2, -0.7, 0.8],
    [-3.4, 6.24, -0.2, 0.9],
    [11.6, 6.2, -0.6, 0.7],
    [0.6, 0, 4, 1],
    [-4.8, 0, 4.3, 0.8],
    [9.6, 0, 4, 0.9],
    [-11, 0, -3.8, 1],
    [3, 0, -4, 0.8],
    [7, 0, -4.3, 0.7],
    [-0.8, 6.24, -0.8, 0.6],
  ])
    coral(k, x, y, z, s, Math.round(x * 5 + z * 3 + 130));
  for (const [s, v, u, y] of [
    ['s', 3.24, -2, 2.2],
    ['s', 3.24, 3.4, 3],
    ['s', 3.1, 10.8, 1.8],
    ['n', 3.24, -5, 2.4],
    ['n', 3.24, 2, 2.8],
    ['s', 3.24, -10, 2.6],
  ] as const)
    barnacles(k, s, v, u, y, 0.8, 9, Math.round(u + 60));
  hanging(k, 's', 0.75, -8, 3, 6.2, 1, 61);
  hanging(k, 's', 0.75, 10.6, 2.6, 6.2, 1.1, 62);
  hanging(k, 'n', 1.6, -4.4, 3.4, 6.2, 1.2, 63);
  hanging(k, 's', 0.9, 1.4, 1.8, 7.7, 1.4, 64);
  hanging(k, 'n', 1.8, 4.2, 1.8, 8.2, 1.2, 65);
  chestAt(k, -11.55, U, 0, 'wood', true);
  k.mark('loot', -5.4, U, 0.9);
  k.mark('loot', 3.6, U, 1.2);
  k.mark('loot', 11.1, F, -0.7);
  k.mark('loot', 0.6, F, -1.2);
});

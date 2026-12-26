// The laboratory on the bed off Splashdown's island: domes of glass with air in them. It stands on legs, its floor 3 m
// over level sand at 0.
import { type Kit, type Rect, hash, type Side } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import {
  type At,
  CORAL,
  TAU,
  barnacles,
  beam,
  bed,
  coral,
  drift,
  drum,
  log,
  pane,
  pool,
  round,
  weed,
} from './growth.ts';
import { piece } from './piece.ts';

const HULL = '#eef3f5';
const HULL2 = '#d6e0e4';
const RIBS = '#f7fbfc';
const TRIM = '#ff8a3d';
const TEAL = '#2bb3b1';
const FLOOR = ['#c3cfd3', '#b4c2c7'];
const STEEL = '#8396a0';
const INK = '#2d3142';
const WARM = '#ffe2a0';
const RED = '#e5483a';
const LEAF = ['#3f9148', '#66bd5c', '#4faa52', '#8fcf5a'];
const YELLOW = '#ffcf3f';
/** The floor, and where the water stands in it. */
const F = 3;
const WET = 2.65;
const DOOR = 2.3;
/** Which of the eight ways a side is, going round from the east towards the south. */
const WAY: Record<Side, number> = { e: 0, s: 2, w: 4, n: 6 };

/**
 * A dome over a floor with eight sides, `R` from its middle to each and `h` high, with doorways to the sides named and
 * pools in its floor. The air is in five boxes, as the water is only drawn right about the six rooms that are nearest,
 * and so what stops anybody inside is glass in steps, with more of it out to the sides that can be seen.
 */
function dome(k: Kit, x: number, z: number, R: number, h: number, doors: Side[], holes: Rect[] = [], seed = 1) {
  const at = (i: number, r: number, y: number): At => {
    const a = ((i - 0.5) * TAU) / 8;
    const q = r / Math.cos(TAU / 16);
    return [x + q * Math.cos(a), y, z + q * Math.sin(a)];
  };
  const mid = (i: number, r: number, y: number): At => {
    const a = (i * TAU) / 8;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  };
  const A = 0.414 * R;
  const B = 0.707 * R;
  const top = F + Math.max(2.45, 0.62 * h);
  const y0 = holes.length ? WET : F - 0.1;
  const G = 0.24;
  const glass = (x0: number, z0: number, x1: number, z1: number, from = F - 0.1, to = top + 0.1) =>
    k.barrier(x1 - x0, to - from, z1 - z0, x + (x0 + x1) / 2, from, z + (z0 + z1) / 2);
  // Each a strip from west to east: how far along z, and how far each way along x. Over it is a pane that nobody sees.
  for (const [a, b, u] of [
    [-R, -B, A],
    [-B, -A, B],
    [-A, A, R],
    [A, B, B],
    [B, R, A],
  ]) {
    k.air(x - u, y0, z + a, x + u, top + 0.05, z + b);
    k.slab([x - u, z + a, x + u, z + b], F, FLOOR[0], holes, 0.4);
    glass(-u, a, u, b, top, top + 0.2);
  }
  k.barrier(1.3 * R, F + h - top, 1.3 * R, x, top, z);
  for (const e of both) {
    for (const s of both) {
      const box = (p: number, q: number, r: number, t: number) =>
        glass(Math.min(e * p, e * r), Math.min(s * q, s * t), Math.max(e * p, e * r), Math.max(s * q, s * t));
      const n = 0.1465 * R;
      box(B - G / 2, A - G / 2, R + G / 2, A + G / 2);
      box(B - G / 2, A, B + G / 2, B + G / 2);
      box(A - G / 2, B - G / 2, B, B + G / 2);
      box(A - G / 2, B, A + G / 2, R + G / 2);
      box(B, A, B + n, A + n);
      box(A, B, A + n, B + n);
    }
  }
  // The four flat sides, where the doors are.
  for (const [side, e, ns] of [
    ['e', 1, 0],
    ['w', -1, 0],
    ['s', 1, 1],
    ['n', -1, 1],
  ] as const) {
    for (const [p, q, from] of doors.includes(side)
      ? [
          [-A, -1.12, F - 0.1],
          [1.12, A, F - 0.1],
          [-1.12, 1.12, F + DOOR],
        ]
      : [[-A, A, F - 0.1]]) {
      const v = e * R;
      if (ns) glass(p, v - G / 2, q, v + G / 2, from);
      else glass(v - G / 2, p, v + G / 2, q, from);
    }
  }
  // The frame, which bends in as it goes up, and a sill all round.
  const bend: [r: number, y: number][] = [
    [1, 0.3],
    [1, 0.33 * h],
    [0.92, 0.58 * h],
    [0.7, 0.82 * h],
    [0.28, h],
  ];
  for (let i = 0; i < 8; i++) {
    const door = doors.some(d => WAY[d] === i);
    beam(k, at(i, R - 0.7, F - 0.22), at(i + 1, R - 0.7, F - 0.22), 1.6, 0.4, FLOOR[i % 2]);
    beam(k, at(i, R + 0.06, F - 0.12), at(i + 1, R + 0.06, F - 0.12), 0.34, 0.9, HULL);
    beam(k, at(i, R + 0.1, F - 0.18), at(i + 1, R + 0.1, F - 0.18), 0.34, 0.22, TRIM);
    for (let j = 0; j < 4; j++) {
      const [p, a] = bend[j];
      const [q, b] = bend[j + 1];
      beam(k, at(i, p * R, F + a), at(i, q * R, F + b), 0.2, 0.2, RIBS);
      if (j && !(door && j === 1)) beam(k, at(i, p * R, F + a), at(i + 1, p * R, F + a), 0.14, 0.14, RIBS);
      if (R > 5 && (j > 1 || !door)) beam(k, mid(i, p * R, F + a), mid(i, q * R, F + b), 0.09, 0.09, HULL2);
    }
    // Glints on the glass.
    if (!door) {
      for (const e of R > 5 ? [0, 1] : [0]) {
        const c = mid(i, R * 0.99, F + 0.26 * h + e * 0.1);
        const a = (i * TAU) / 8;
        const w = (hash(i, seed, 301) - 0.5) * R * 0.3 + e * 0.24;
        k.deco(0.04, 0.7 - 0.3 * e, 0.05, '#e9fbff', c[0] - Math.sin(a) * w, c[1], c[2] + Math.cos(a) * w, {
          ry: -a,
          rx: 0.6,
        });
      }
    }
  }
  drum(k, [x, F + h - 0.06, z], [x, F + h + 0.16, z], 0.62 * R, HULL);
  drum(k, [x, F + h + 0.1, z], [x, F + h + 0.24, z], 0.62 * R - 0.4, TRIM);
}
/** A way from one dome to the next along an axis, glass on hoops, 2.4 m wide. */
function tube(k: Kit, ax: 'x' | 'z', v: number, a: number, b: number) {
  const m = (a + b) / 2;
  const l = b - a;
  const on = (u: number, w: number): [number, number] => (ax === 'x' ? [u, v + w] : [v + w, u]);
  const bar = (n: number, h: number, t: number, c: string, u: number, y: number, w: number, solid = false) => {
    const [x, z] = on(u, w);
    return solid
      ? k.off(ax === 'x' ? n : t, h, ax === 'x' ? t : n, c, x, y, z)
      : k.deco(ax === 'x' ? n : t, h, ax === 'x' ? t : n, c, x, y, z);
  };
  bar(l, 0.4, 2.9, FLOOR[1], m, F - 0.4, 0, true);
  bar(l, 0.3, 2.2, HULL2, m, F - 0.65, 0);
  for (const s of both) {
    bar(l, 0.5, 0.3, HULL, m, F - 0.3, s * 1.42);
    bar(l, 0.16, 0.34, TRIM, m, F - 0.26, s * 1.44);
    bar(l, 0.04, 0.12, YELLOW, m, F, s * 0.98);
    const [x, z] = on(m, s * 1.32);
    k.barrier(ax === 'x' ? l : 0.24, 2.6, ax === 'x' ? 0.24 : l, x, F, z);
    bar(l, 0.1, 0.1, RIBS, m, F + 1.1, s * 1.36);
    bar(l, 0.12, 0.12, RIBS, m, F + 1.86, s * 1.34);
    bar(l, 0.1, 0.1, RIBS, m, F + 2.5, s * 0.66);
  }
  {
    const [x, z] = on(m, 0);
    k.barrier(ax === 'x' ? l : 2.8, 0.2, ax === 'x' ? 2.8 : l, x, F + 2.55, z);
    if (ax === 'x') k.air(a, F - 0.1, v - 1.32, b, F + 2.65, v + 1.32);
    else k.air(v - 1.32, F - 0.1, a, v + 1.32, F + 2.65, b);
  }
  for (let i = 0, n = Math.max(1, Math.round(l / 1.3)); i <= n; i++) {
    const u = a + 0.12 + ((l - 0.24) * i) / n;
    const end = i === 0 || i === n;
    const c = end ? HULL : RIBS;
    const t = end ? 0.34 : 0.13;
    const p = (w: number, y: number): At => {
      const [x, z] = on(u, w);
      return [x, y, z];
    };
    for (const s of both) {
      beam(k, p(s * 1.38, F), p(s * 1.38, F + 1.9), t, end ? 0.24 : 0.13, c);
      beam(k, p(s * 1.38, F + 1.86), p(s * 0.66, F + 2.56), t, end ? 0.24 : 0.13, c);
    }
    beam(k, p(-0.7, F + 2.55), p(0.7, F + 2.55), t, end ? 0.24 : 0.13, c);
  }
}
/** A leg with its foot in the sand. */
const leg = (k: Kit, x: number, z: number, top = F - 0.4) => {
  const g = bed(k, x, z);
  round(k, x, g, z, top - g, 0.5, HULL2, HULL);
  k.footing(1.2, 0.24, 1.2, STEEL, x, g, z);
  k.deco(1, 0.3, 1, STEEL, x, g, z, { ry: TAU / 8 });
  k.deco(0.62, 0.24, 0.62, TRIM, x, 1.3, z);
  k.deco(0.7, 0.3, 0.7, HULL2, x, top - 0.3, z);
};
/** A screen that is on, looking along x or z the way `s` says, with something to see on it. */
function screen(
  k: Kit,
  ax: 'x' | 'z',
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: string,
  s: number,
  seed: number,
) {
  const on = (l: number, t: number, H: number, col: string, u: number, Y: number, v: number, glow = true) =>
    ax === 'z'
      ? k.deco(l, H, t, col, x + u, Y, z + s * v, { glow })
      : k.deco(t, H, l, col, x + s * v, Y, z + u, { glow });
  on(w + 0.16, 0.1, h + 0.16, INK, 0, y - 0.08, 0, false);
  on(w, 0.1, h, c, 0, y, 0.03);
  for (let i = 0; i < 5; i++) {
    const q = h * (0.15 + 0.6 * hash(i, seed, 302));
    on(w * 0.1, 0.1, q, '#f3fbff', w * (i - 2) * 0.18, y + h * 0.08, 0.06);
  }
}

/**
 * Five rooms under the sea, 34 m by 28, that hold air. The middle dome has a pool in its floor to come up in, from the
 * open water underneath. West of it is the control room, north a greenhouse, south where they sleep, and east a dock
 * with a pool of its own
 * beside the sub. Its lamps show from far off. A dish listens to the sea by the north-west corner.
 */
piece('Landmarks', 'ground', 'Sea lab', {}, k => {
  const M = 5.4;
  const moon: Rect = [-1.7, -1.7, 1.7, 1.7];
  const dock: Rect = [8, -1.2, 10.8, 1.2];
  // The middle dome, its pool lit from under the rim, and stripes round that to mind.
  dome(k, 0, 0, M, 4.7, ['e', 'n', 's', 'w'], [moon], 1);
  for (const s of both) {
    k.off(0.5, 0.26, 3.4, FLOOR[1], s * 1.45, 2.46, 0);
    k.deco(3.9, 0.3, 0.24, HULL, 0, 2.36, s * 1.82);
    k.deco(0.24, 0.3, 3.9, HULL, s * 1.82, 2.36, 0);
    k.deco(3.5, 0.1, 0.12, '#dffcff', 0, 2.5, s * 1.66, { glow: true });
    k.deco(0.12, 0.1, 3.5, '#dffcff', s * 1.66, 2.42, 0, { glow: true });
  }
  pool(k, -1.2, -1.7, 1.2, 1.7, WET, 5);
  for (let i = 0; i < 9; i++) {
    for (const s of both) {
      const u = -1.76 + i * 0.44;
      const c = i % 2 ? INK : YELLOW;
      k.deco(0.44, 0.05, 0.26, c, u, F, s * 1.84);
      k.deco(0.26, 0.05, 0.44, c, s * 1.84, F, u);
    }
  }
  k.lamps.push({ x: 0, y: 2, z: 0, i: 6 }, { x: 0, y: F + 3.9, z: 0, i: 8 });
  for (const s of both) {
    for (const e of both) {
      leg(k, s * 3.9, e * 2.2);
      beam(k, [s * 3.9, 0.7, e * 2.2], [s * 2.3, 2.5, e * 2.2], 0.16, 0.16, STEEL);
      k.deco(0.44, 0.14, 0.44, WARM, s * 2.9, 2.46, e * 3.6, { glow: true });
    }
  }
  // A crane over the pool with a cage on its hook, tanks of air on a rack, suits on their pegs, and a sign over each
  // door.
  round(k, -2.9, F, -2.9, 3, 0.42, YELLOW, YELLOW);
  k.deco(0.7, 0.3, 0.7, STEEL, -2.9, F, -2.9);
  beam(k, [-3.2, F + 2.95, -3.2], [-0.6, F + 3.5, -0.6], 0.3, 0.3, YELLOW);
  beam(k, [-2.9, F + 1.7, -2.9], [-1.7, F + 3.1, -1.7], 0.18, 0.18, STEEL);
  k.deco(0.05, 0.9, 0.05, INK, -0.6, F + 2.6, -0.6);
  drum(k, [-0.72, F + 2.6, -0.6], [-0.48, F + 2.6, -0.6], 0.36, RED);
  k.off(1.7, 0.3, 0.6, STEEL, 3, F, -3.2);
  for (let i = 0; i < 4; i++) {
    const x = 2.4 + i * 0.4;
    k.off(0.32, 1, 0.32, [YELLOW, TRIM][i % 2], x, F + 0.3, -3.2);
    k.deco(0.3, 1, 0.3, [YELLOW, TRIM][i % 2], x, F + 0.3, -3.2, { ry: TAU / 8 });
    k.deco(0.14, 0.2, 0.14, INK, x, F + 1.3, -3.2);
  }
  k.deco(1.8, 0.1, 0.1, STEEL, 3, F + 0.95, -3);
  beam(k, [-4.1, F + 1.95, 1.9], [-2, F + 1.95, 4], 0.1, 0.1, STEEL);
  for (let i = 0; i < 3; i++) {
    const x = -3.75 + i * 0.7;
    const z = 2.25 + i * 0.7;
    const c = [TEAL, INK, TRIM][i];
    const y = F + 0.4;
    k.deco(0.5, 0.8, 0.26, c, x, y + 0.6, z, { ry: -0.785 });
    for (const s of both) {
      k.deco(0.2, 0.7, 0.22, c, x + s * 0.1, y, z + s * 0.1, { ry: -0.785 });
      k.deco(0.14, 0.66, 0.18, c, x + s * 0.24, y + 0.66, z + s * 0.24, { ry: -0.785 });
    }
    k.deco(0.32, 0.18, 0.08, '#9fe6ff', x + 0.14, y + 1.52, z - 0.14, { ry: -0.785 });
  }
  k.off(1.5, 0.8, 0.7, HULL2, 3, F, 3.1);
  k.deco(1.6, 0.08, 0.8, TEAL, 3, F + 0.8, 3.1);
  for (let i = 0; i < 4; i++) {
    k.deco(0.16, 0.34, 0.16, ['#7ff5a0', '#ff9ec4', '#7fd8ff', '#ffd98a'][i], 2.5 + i * 0.32, F + 0.88, 3.1, {
      glow: true,
    });
    k.deco(0.1, 0.1, 0.1, RIBS, 2.5 + i * 0.32, F + 1.22, 3.1);
  }
  const sign: Record<Side, [w: number, h: number, c: string, x: number, y: number, turn?: number][]> = {
    w: [
      [0.7, 0.42, INK, 0, 0],
      [0.5, 0.06, '#7ff5a0', 0, 0.12, 0.5],
      [0.3, 0.06, '#7ff5a0', 0.1, 0.24],
    ],
    e: [
      [0.8, 0.24, YELLOW, 0, 0.04],
      [0.22, 0.18, YELLOW, 0, 0.26],
      [0.14, 0.14, INK, 0.22, 0.1],
    ],
    n: [
      [0.08, 0.4, RIBS, 0, 0],
      [0.26, 0.26, LEAF[1], -0.16, 0.18, 0.785],
      [0.3, 0.3, LEAF[3], 0.18, 0.12, 0.785],
    ],
    s: [
      [0.8, 0.12, RIBS, 0, 0.04],
      [0.24, 0.12, YELLOW, -0.26, 0.16],
      [0.5, 0.1, TEAL, 0.12, 0.16],
    ],
  };
  for (const d of ['w', 'e', 'n', 's'] as const) {
    const from = k.boxes.length;
    const s = d === 'n' || d === 'w' ? 1 : -1;
    k.deco(2.6, 0.56, 0.14, [TEAL, TRIM][+(d === 'n' || d === 's')], 0, F + 2.32, -s * 4.98);
    for (const [w, h, c, x, y, turn = 0] of sign[d]) k.deco(w, h, 0.1, c, x, F + 2.38 + y, -s * 4.9, { rz: turn });
    for (const e of both) k.deco(0.22, 2.4, 0.3, HULL, e * 1.16, F, -s * 5.12);
    if (d === 'e' || d === 'w') {
      for (const b of k.boxes.slice(from)) {
        const { x0, x1, z0, z1 } = b;
        b.x0 = z0;
        b.x1 = z1;
        b.z0 = -x1;
        b.z1 = -x0;
      }
    }
  }
  // Its mast, whose light can be seen a long way off.
  {
    const y = F + 4.9;
    round(k, 0, y, 0, 1.4, 0.4, HULL, HULL2);
    for (let i = 0; i < 3; i++) k.deco(0.44, 0.24, 0.44, TRIM, 0, y + 0.1 + i * 0.44, 0);
    k.deco(0.8, 0.6, 0.8, WARM, 0, y + 1.4, 0, { glow: true });
    k.deco(0.7, 0.56, 0.7, WARM, 0, y + 1.42, 0, { glow: true, ry: TAU / 8 });
    k.off(0.96, 0.14, 0.96, HULL, 0, y + 2, 0);
    for (const s of both) {
      k.deco(0.07, 0.62, 0.07, HULL, s * 0.42, y + 1.4, 0.42);
      k.deco(0.07, 0.62, 0.07, HULL, s * 0.42, y + 1.4, -0.42);
    }
    k.lamps.push({ x: 0, y: y + 2.4, z: 0, i: 6 });
  }

  // The control room: screens round the west of it, and the sea bed drawn in light on a table.
  const W = -12.4;
  dome(k, W, 0, 4.2, 3.6, ['e'], [], 2);
  tube(k, 'x', 0, W + 4.2, -M);
  for (const s of both) {
    for (const x of [W - 2.6, W + 2.4]) leg(k, x, s * 2.3);
  }
  k.off(0.8, 0.85, 3, HULL, W - 3.3, F, 0);
  k.deco(0.9, 0.1, 3.1, TEAL, W - 3.25, F + 0.85, 0);
  for (let i = -1; i <= 1; i++) {
    screen(k, 'x', W - 3.5, F + 1.15, i * 1.02, 0.86, 0.6, ['#1fbf9a', '#2f8fd6', '#e08a2f'][i + 1], 1, i + 5);
    for (let j = 0; j < 4; j++)
      k.deco(0.12, 0.06, 0.12, [RED, YELLOW, '#7ff5a0', TEAL][j], W - 3.02, F + 0.93, i * 1.02 - 0.3 + j * 0.2, {
        glow: true,
      });
  }
  for (const s of both) {
    k.off(1.8, 0.85, 0.7, HULL, W - 1, F, s * 3.2);
    k.deco(1.9, 0.1, 0.8, TEAL, W - 1, F + 0.85, s * 3.16);
    screen(k, 'z', W - 1.45, F + 1.15, s * 3.36, 0.8, 0.6, s > 0 ? '#8f6fe0' : '#1fbf9a', -s, 9 + s);
    screen(k, 'z', W - 0.5, F + 1.15, s * 3.36, 0.8, 0.6, s > 0 ? '#1fbf9a' : '#d85f7a', -s, 12 + s);
    k.off(0.5, 0.5, 0.5, INK, W - 2.2, F, s * 1.05);
    k.deco(0.12, 0.8, 0.5, TRIM, W - 1.92, F + 0.4, s * 1.05);
  }
  round(k, W + 0.4, F, 0, 0.75, 1.5, HULL2, HULL);
  drum(k, [W + 0.4, F + 0.72, 0], [W + 0.4, F + 0.86, 0], 1.8, INK);
  drum(k, [W + 0.4, F + 0.84, 0], [W + 0.4, F + 0.89, 0], 1.6, '#1b6f8f');
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = 0.62 * Math.sqrt(i / 12);
    k.deco(
      0.2,
      0.06 + 0.34 * hash(i, 1, 303) * (1 - r),
      0.2,
      i % 3 ? '#7ff5e0' : '#d8ffe6',
      W + 0.4 + r * Math.cos(a),
      F + 0.88,
      r * Math.sin(a),
      { glow: true, ry: a },
    );
  }
  k.deco(0.5, 0.12, 0.5, WARM, W, F + 3.4, 0, { glow: true });
  k.lamps.push({ x: W, y: F + 2.9, z: 0, i: 6 });

  // The greenhouse: beds of earth down both sides, a tree at the end, and lamps for them to grow by.
  const N = -10;
  dome(k, 0, N, 3.8, 3.6, ['s'], [], 3);
  tube(k, 'z', 0, N + 3.8, -M);
  for (const s of both) {
    for (const z of [N - 2.2, N + 2]) leg(k, s * 2.3, z);
  }
  for (const s of both) {
    const x = s * 2.35;
    k.off(1.1, 0.5, 3.2, TRIM, x, F, N);
    k.deco(0.96, 0.1, 3.06, '#6b4a33', x, F + 0.44, N);
    k.deco(0.12, 0.12, 3.3, HULL, x - s * 0.55, F + 0.42, N);
    for (let i = 0; i < 4; i++) {
      const z = N - 1.2 + i * 0.8;
      const y = F + 0.5;
      if (s > 0) {
        k.deco(0.06, 1.3, 0.06, '#c79a68', x, y, z);
        for (let j = 0; j < 3; j++) {
          k.deco(0.5 - j * 0.08, 0.26, 0.44, LEAF[(i + j) % 4], x, y + 0.2 + j * 0.36, z, { ry: i + j });
          k.deco(
            0.16,
            0.16,
            0.16,
            i % 2 ? RED : TRIM,
            x - 0.2 + 0.36 * hash(i, j, 304),
            y + 0.26 + j * 0.34,
            z + (j % 2 ? 0.22 : -0.22),
          );
        }
      } else if (i % 2) {
        k.deco(0.08, 1.2, 0.08, LEAF[0], x, y, z);
        drum(k, [x + 0.05, y + 1.3, z], [x + 0.15, y + 1.32, z], 0.6, YELLOW);
        drum(k, [x + 0.13, y + 1.31, z], [x + 0.19, y + 1.32, z], 0.28, '#7a4a2a');
        k.deco(0.44, 0.06, 0.2, LEAF[1], x, y + 0.6, z, { rz: 0.4 });
      } else {
        k.deco(0.62, 0.34, 0.6, TRIM, x, y - 0.02, z, { ry: 0.3 });
        k.deco(0.5, 0.4, 0.5, '#ff9f4f', x, y - 0.02, z, { ry: 1.08 });
        k.deco(0.09, 0.2, 0.09, LEAF[0], x, y + 0.36, z);
        k.deco(0.6, 0.06, 0.3, LEAF[2], x + 0.3, y, z + 0.4, { ry: 0.8 });
      }
    }
    k.deco(0.14, 0.1, 2.6, '#ff9ae0', s * 1.7, F + 2.5, N, { glow: true });
    k.deco(0.24, 0.06, 2.7, HULL, s * 1.7, F + 2.6, N);
  }
  k.off(1.4, 0.5, 0.9, TRIM, 0, F, N - 3);
  k.deco(1.26, 0.08, 0.76, '#6b4a33', 0, F + 0.46, N - 3);
  beam(k, [0, F + 0.4, N - 3], [0.1, F + 2.3, N - 2.5], 0.24, 0.24, '#a06a44');
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    beam(
      k,
      [0.1, F + 2.25, N - 2.5],
      [0.1 + 1.1 * Math.cos(a), F + 1.95 + 0.3 * (i % 2), N - 2.5 + 0.95 * Math.sin(a)],
      0.36,
      0.06,
      LEAF[i % 4],
    );
  }
  for (let i = 0; i < 4; i++)
    k.deco(0.12, 0.34, 0.12, YELLOW, 0.1 + 0.16 * Math.cos(i * 1.6), F + 1.8, N - 2.4 + 0.16 * Math.sin(i * 1.6), {
      rz: 0.2,
    });
  k.lamps.push({ x: 0, y: F + 2.7, z: N, i: 6 });

  // Where they sleep, eat and keep a goldfish.
  const S = 10;
  dome(k, 0, S, 3.8, 3.6, ['n'], [], 4);
  tube(k, 'z', 0, M, S - 3.8);
  for (const s of both) {
    for (const z of [S - 2, S + 2.2]) leg(k, s * 2.3, z);
  }
  for (const s of both) {
    const x = s * 2.75;
    k.off(0.95, 0.4, 2.1, HULL2, x, F, S - 0.3);
    for (const y of [F + 0.4, F + 1.45]) {
      k.deco(0.95, 0.12, 2.1, HULL, x, y - 0.1, S - 0.3);
      k.deco(0.88, 0.18, 2, [TEAL, TRIM, CORAL[2], '#3f6fb0'][+(s > 0) * 2 + +(y > F + 1)], x, y, S - 0.3);
      k.deco(0.7, 0.18, 0.42, '#fffdf4', x, y + 0.12, S - 1);
    }
    for (const z of [S - 1.34, S + 0.74]) k.deco(0.09, 1.95, 0.09, STEEL, x - s * 0.45, F, z);
  }
  round(k, 0, F, S + 2.2, 0.72, 0.5, HULL2, STEEL);
  drum(k, [0, F + 0.7, S + 2.2], [0, F + 0.8, S + 2.2], 1.4, '#b07a50');
  drum(k, [0, F + 0.8, S + 2.2], [0, F + 1.16, S + 2.2], 0.5, '#8fe0f0');
  k.deco(0.22, 0.14, 0.09, TRIM, 0, F + 0.94, S + 1.94);
  k.deco(0.1, 0.16, 0.06, '#ffb45c', 0.14, F + 0.93, S + 1.94);
  for (const s of both) k.deco(0.2, 0.2, 0.2, [RED, TEAL][+(s > 0)], s * 0.5, F + 0.8, S + 2.1);
  k.off(1.7, 0.45, 0.6, CORAL[4], 0, F, S + 3.28);
  k.deco(1.7, 0.5, 0.2, CORAL[4], 0, F + 0.45, S + 3.5);
  for (const s of both) k.deco(0.44, 0.4, 0.16, YELLOW, s * 0.5, F + 0.45, S + 3.34, { rx: 0.2, rz: 0.2 * s });
  k.deco(1.9, 0.04, 1.5, TEAL, 0, F, S);
  k.deco(1.5, 0.05, 1.1, '#8fe0d8', 0, F, S);
  k.deco(0.5, 0.12, 0.5, WARM, 0, F + 3.4, S, { glow: true });
  k.lamps.push({ x: 0, y: F + 2.8, z: S, i: 6 });

  // The dock, a room of steel with round windows and a pool by the sub.
  const D0 = 6.7;
  const D1 = 11.4;
  const DZ = 2.4;
  const dm = (D0 + D1) / 2;
  tube(k, 'x', 0, M, D0);
  k.slab([D0 - 0.15, -DZ - 0.15, D1 + 0.15, DZ + 0.15], F, FLOOR[0], [dock], 0.4);
  k.off(0.6, 0.26, 2.4, FLOOR[1], 8.3, 2.46, 0);
  pool(k, 8.6, -1.2, 10.8, 1.2, WET, 6);
  k.air(D0, WET, -DZ, D1, F + 2.7, DZ);
  for (const s of both) {
    k.wall(
      'x',
      dm,
      s * DZ,
      D1 - D0 + 0.3,
      2.6,
      [
        [-1.2, 1.2, 0.8, 2],
        [1.2, 1.2, 0.8, 2],
      ],
      HULL,
      F,
      0.3,
      TRIM,
    );
    for (const u of [-1.2, 1.2]) {
      pane(k, 'x', dm + u, F + 0.8, s * DZ, 1.2, 1.2, 7 + u, 0.16);
      for (const e of both) {
        for (const f of both)
          k.deco(0.5, 0.16, 0.4, HULL, dm + u + e * 0.52, F + 1.32 + f * 0.52, s * DZ, { rz: -e * f * 0.785 });
      }
    }
    k.deco(D1 - D0 + 0.4, 0.2, 0.4, TRIM, dm, F - 0.1, s * DZ);
    beam(k, [D0 - 0.15, F + 2.78, s * 2.1], [D1 + 0.15, F + 2.78, s * 2.1], 0.7, 0.16, HULL2, false, { rx: s * 0.6 });
  }
  k.wall('z', D0, 0, 2 * DZ - 0.3, 2.6, [[0, 2.24, 0, DOOR]], HULL, F, 0.3, TRIM);
  k.wall('z', D1, 0, 2 * DZ - 0.3, 2.6, [[0, 2.6, 0.7, 2.1]], HULL, F, 0.3, TRIM);
  pane(k, 'z', D1, F + 0.7, 0, 2.6, 1.4, 9);
  k.deco(0.12, 1.4, 0.12, HULL, D1, F + 0.7, 0);
  k.off(D1 - D0 + 0.3, 0.2, 2 * DZ + 0.3, HULL2, dm, F + 2.6, 0);
  k.off(D1 - D0 - 0.2, 0.2, 3.6, HULL, dm, F + 2.8, 0);
  for (const s of both) {
    for (const x of [D0 + 0.6, D1 - 0.6]) leg(k, x, s * 1.9);
  }
  for (const s of both) {
    k.deco(3.1, 0.05, 0.16, YELLOW, 9.4, F, s * 1.3);
    k.deco(0.12, 0.16, 2.6, '#dffcff', 9.4 + s * 1.44, 2.42, 0, { glow: true });
  }
  k.deco(0.16, 0.05, 2.76, YELLOW, 7.9, F, 0);
  k.off(0.5, 1.1, 0.5, TEAL, 7.2, F, -1.9);
  k.deco(0.54, 0.3, 0.1, YELLOW, 7.2, F + 0.66, -1.64);
  for (let i = 0; i < 3; i++) k.deco(0.1, 0.3, 0.1, i % 2 ? RED : YELLOW, 7.9 + 0.3 * i, F + 1.5, 2.2, { rz: 0.2 });
  k.deco(0.5, 0.12, 0.5, WARM, 9, F + 2.5, 0, { glow: true });
  k.lamps.push({ x: 9, y: F + 2.1, z: 0, i: 5 });
  // Arms that hold the sub, with a hose to fill it, and lights along its berth.
  for (const s of both) {
    beam(k, [11.4, 2.7, s * 2], [12.4, 2.5, s * 2.2], 0.3, 0.3, YELLOW, true);
    k.deco(0.3, 0.8, 0.5, INK, 12.5, 2.1, s * 2.2);
    for (const x of [12.4, 15.8]) {
      k.off(0.24, 0.5, 0.24, STEEL, x, 0, s * 3.2);
      k.deco(0.34, 0.3, 0.34, s > 0 ? '#7ff5a0' : '#ff7f87', x, 0.5, s * 3.2, { glow: true });
    }
  }
  for (let i = 0; i < 6; i++)
    beam(
      k,
      [11.5 + i * 0.22, 4 - [0, 0.5, 0.85, 1, 0.95, 0.7][i], -1.1],
      [11.72 + i * 0.22, 4 - [0.5, 0.85, 1, 0.95, 0.7, 0.4][i], -1.1],
      0.14,
      0.14,
      TRIM,
    );
  for (let i = 0; i < 5; i++) k.deco(0.5, 0.05, 0.16, YELLOW, 14, 0, -2.8 + i * 1.4);

  // Outside: a dish that listens, tanks, an old diver, and the coral they are bringing up from little.
  {
    const x = -9;
    const z = -9.2;
    round(k, x, -0.6, z, 2.5, 0.6, STEEL, HULL2);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.4;
      beam(
        k,
        [x, 1.3, z],
        [x + 1.5 * Math.cos(a), bed(k, x + 1.5 * Math.cos(a), z + 1.5 * Math.sin(a)), z + 1.5 * Math.sin(a)],
        0.2,
        0.2,
        STEEL,
      );
    }
    const o: At = [x, 2.4, z];
    const d = [-0.42, 0.78, -0.46];
    const p = (t: number): At => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    drum(k, p(-0.3), p(0.2), 1.3, STEEL);
    drum(k, p(0.15), p(0.42), 2.9, HULL2);
    drum(k, p(0.4), p(0.66), 4, HULL);
    drum(k, p(0.6), p(0.72), 3.2, TEAL);
    drum(k, p(0.66), p(0.76), 1.8, '#8fe0d8');
    beam(k, p(0.6), p(2), 0.14, 0.14, STEEL);
    drum(k, p(1.9), p(2.2), 0.6, TRIM);
    k.deco(0.3, 0.3, 0.3, WARM, p(2.35)[0], p(2.35)[1] - 0.15, p(2.35)[2], { glow: true });
    k.off(1.9, 0.6, 1.9, HULL, x, 2.4, z, { hide: true });
  }
  for (const [x, z, c] of [
    [7.6, 8.4, YELLOW],
    [9.4, 8.8, HULL2],
  ] as const) {
    drum(k, [x, 0.3, z], [x, 2.9, z], 1.5, c);
    k.off(1.3, 2.6, 1.3, c, x, 0.3, z, { hide: true });
    k.footing(1.7, 0.3, 1.7, STEEL, x, 0, z);
    drum(k, [x, 2.86, z], [x, 3.12, z], 1.2, c);
    k.deco(0.3, 0.3, 0.3, RED, x, 3.1, z);
    for (const y of [0.7, 1.9]) drum(k, [x, y, z], [x, y + 0.16, z], 1.58, INK);
  }
  log(k, [7.6, 0.6, 7.4], [6.2, 0.6, 3.4], 0.2, TRIM, false);
  log(k, [6.2, 0.6, 3.4], [6.2, 2.7, 2.6], 0.2, TRIM, false);
  {
    const x = -7.4;
    const z = 7.4;
    k.off(0.9, 1, 0.6, '#b98352', x, 0.9, z);
    k.deco(1.3, 0.24, 0.7, '#a87444', x, 1.6, z);
    for (const s of both) {
      k.off(0.36, 0.9, 0.44, '#b98352', x + s * 0.24, 0, z);
      k.deco(0.46, 0.2, 0.66, STEEL, x + s * 0.25, 0, z + 0.08);
      beam(k, [x + s * 0.55, 1.75, z], [x + s * (s > 0 ? 1 : 0.8), s > 0 ? 2.5 : 1, z + 0.2], 0.32, 0.32, '#b98352');
    }
    k.off(0.74, 0.7, 0.74, '#d9a441', x, 1.9, z);
    k.deco(0.72, 0.72, 0.72, '#d9a441', x, 1.89, z, { ry: TAU / 8 });
    k.deco(0.44, 0.4, 0.1, '#28465a', x, 2.04, z + 0.38);
    k.deco(0.52, 0.07, 0.14, '#f2c14a', x, 2.21, z + 0.38);
    k.deco(0.07, 0.44, 0.14, '#f2c14a', x, 2.02, z + 0.38);
    k.deco(0.9, 0.12, 0.9, '#f2c14a', x, 1.86, z);
    weed(k, x - 0.9, 0, z - 0.5, 1.3, 5);
  }
  for (let i = 0; i < 4; i++) {
    const x = 6.8 + (i % 2) * 1.7;
    const z = -9.6 + Math.floor(i / 2) * 1.7;
    k.footing(1, 0.3, 1, HULL2, x, 0, z);
    k.deco(1.06, 0.1, 1.06, TRIM, x, 0.12, z);
    coral(k, x, 0.32, z, 0.35 + 0.1 * i, i * 7 + 3);
    k.deco(0.05, 0.9, 0.05, STEEL, x + 0.44, 0.2, z + 0.44);
    k.deco(0.26, 0.18, 0.04, [RED, YELLOW, TEAL][i % 3], x + 0.56, 0.9, z + 0.44);
  }
  for (const [x, z] of [
    [-6.8, -5.8],
    [-6.2, 6],
    [5.6, 5.4],
    [5, -6],
  ]) {
    round(k, x, -0.6, z, 2.1, 0.24, STEEL, STEEL);
    k.deco(0.6, 0.4, 0.5, INK, x, 1.4, z, { ry: Math.atan2(-x, -z) });
    k.deco(0.48, 0.3, 0.54, WARM, x, 1.45, z, { ry: Math.atan2(-x, -z), glow: true });
  }
  for (const [a, b] of [
    [
      [-3.9, 0.12, -2.4],
      [-8.4, 0.1, -8.6],
    ],
    [
      [3.9, 0.12, -2.4],
      [6.2, 0.1, -7.6],
    ],
    [
      [-3.9, 0.12, 2.4],
      [-7, 0.1, 6.8],
    ],
  ] as const)
    log(k, a, b, 0.16, INK, false);

  // A little growth: they do scrub it.
  drift(k, -12.2, 3.4, 4, 2, 0.6, 1);
  drift(k, 3.4, 12.4, 3.4, 2, 0.6, 2);
  drift(k, -3, -12.6, 3, 2, 0.6, 3);
  for (const [x, z, h] of [
    [-15.4, 3.4, 2],
    [-14.8, -4.4, 1.6],
    [4.6, 12.6, 1.8],
    [-4.6, 12, 1.4],
    [4.4, -13, 1.9],
    [-4.8, -12, 1.4],
    [15.6, 5.4, 1.6],
    [12.4, -5.4, 1.4],
    [-6, 3.8, 1.1],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 100));
  for (const [x, z, s] of [
    [-16, -1, 0.9],
    [-10.4, 5.4, 0.7],
    [2.4, 13.4, 0.8],
    [11, 6, 1],
    [15.4, -5.6, 0.9],
    [-5, -7.6, 0.6],
    [3.4, -7.4, 0.7],
  ])
    coral(k, x, 0, z, s, Math.round(x * 5 + z * 3 + 140));
  for (const [x, z] of [
    [3.9, 2.2],
    [-3.9, -2.2],
    [W - 2.6, 2.3],
  ])
    barnacles(k, 's', z + 0.27, x, 0.9, 0.3, 5, Math.round(x + 70));
  k.mark('craft', 14, 1.5, 0, { is: 'sub' });
  k.mark('loot', 0, F, 3.7);
  k.mark('loot', 0, F, -3.7);
  k.mark('loot', W - 1.6, F, 0);
  k.mark('loot', 0, F, S + 0.6);
  k.mark('loot', 7.3, F, 1.5);
});

// What the laboratory on the sea bed is put together from: domes of glass with air in them, the ways between them, the
// legs they stand on and the screens inside.
import { hash, type Kit, type Rect, type Side } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { type At, beam, bed, drum, round, TAU } from '../growth.ts';

export const HULL = '#eef3f5';
export const HULL2 = '#d6e0e4';
export const RIBS = '#f7fbfc';
export const TRIM = '#ff8a3d';
export const TILES = ['#c3cfd3', '#b4c2c7'];
export const STEEL = '#8396a0';
export const INK = '#2d3142';
export const YELLOW = '#ffcf3f';
/** How high the floor is, and where the water stands in it. */
export const FLOOR = 3;
export const WET = 2.65;
export const DOOR = 2.3;
/** Which of the eight ways a side is, going round from the east towards the south. */
const WAY: Record<Side, number> = { e: 0, s: 2, w: 4, n: 6 };

/**
 * A dome over a floor with eight sides, `R` from its middle to each and `h` high, with doorways to the sides named and
 * pools in its floor. The air is in five boxes, as the water is only drawn right about the six rooms that are nearest,
 * and so what stops anybody inside is glass in steps, with more of it out to the sides that can be seen.
 */
export function dome(
  k: Kit,
  x: number,
  z: number,
  radius: number,
  height: number,
  doors: Side[],
  holes: Rect[] = [],
  seed = 1,
) {
  const at = (i: number, r: number, y: number): At => {
    const a = ((i - 0.5) * TAU) / 8;
    const q = r / Math.cos(TAU / 16);
    return [x + q * Math.cos(a), y, z + q * Math.sin(a)];
  };
  const mid = (i: number, r: number, y: number): At => {
    const a = (i * TAU) / 8;
    return [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  };
  const nearCorner = 0.414 * radius;
  const farCorner = 0.707 * radius;
  const ceiling = FLOOR + Math.max(2.45, 0.62 * height);
  const lowest = holes.length ? WET : FLOOR - 0.1;
  const thick = 0.24;
  const glass = (x0: number, z0: number, x1: number, z1: number, from = FLOOR - 0.1, to = ceiling + 0.1) =>
    k.barrier(x1 - x0, to - from, z1 - z0, x + (x0 + x1) / 2, from, z + (z0 + z1) / 2);
  // Each a strip from west to east: how far along z, and how far each way along x. Over it is a pane that nobody sees.
  for (const [a, b, u] of [
    [-radius, -farCorner, nearCorner],
    [-farCorner, -nearCorner, farCorner],
    [-nearCorner, nearCorner, radius],
    [nearCorner, farCorner, farCorner],
    [farCorner, radius, nearCorner],
  ]) {
    k.air(x - u, lowest, z + a, x + u, ceiling + 0.05, z + b);
    k.slab([x - u, z + a, x + u, z + b], FLOOR, TILES[0], holes, 0.4);
    glass(-u, a, u, b, ceiling, ceiling + 0.2);
  }
  k.barrier(1.3 * radius, FLOOR + height - ceiling, 1.3 * radius, x, ceiling, z);
  for (const e of both) {
    for (const side of both) {
      const box = (p: number, q: number, r: number, t: number) =>
        glass(
          Math.min(e * p, e * r),
          Math.min(side * q, side * t),
          Math.max(e * p, e * r),
          Math.max(side * q, side * t),
        );
      const bulge = 0.1465 * radius;
      box(farCorner - thick / 2, nearCorner - thick / 2, radius + thick / 2, nearCorner + thick / 2);
      box(farCorner - thick / 2, nearCorner, farCorner + thick / 2, farCorner + thick / 2);
      box(nearCorner - thick / 2, farCorner - thick / 2, farCorner, farCorner + thick / 2);
      box(nearCorner - thick / 2, farCorner, nearCorner + thick / 2, radius + thick / 2);
      box(farCorner, nearCorner, farCorner + bulge, nearCorner + bulge);
      box(nearCorner, farCorner, nearCorner + bulge, farCorner + bulge);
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
          [-nearCorner, -1.12, FLOOR - 0.1],
          [1.12, nearCorner, FLOOR - 0.1],
          [-1.12, 1.12, FLOOR + DOOR],
        ]
      : [[-nearCorner, nearCorner, FLOOR - 0.1]]) {
      const out = e * radius;
      if (ns) glass(p, out - thick / 2, q, out + thick / 2, from);
      else glass(out - thick / 2, p, out + thick / 2, q, from);
    }
  }
  // The frame, which bends in as it goes up, and a sill all round.
  const bend: [r: number, y: number][] = [
    [1, 0.3],
    [1, 0.33 * height],
    [0.92, 0.58 * height],
    [0.7, 0.82 * height],
    [0.28, height],
  ];
  for (let i = 0; i < 8; i++) {
    const door = doors.some(d => WAY[d] === i);
    beam(k, at(i, radius - 0.7, FLOOR - 0.22), at(i + 1, radius - 0.7, FLOOR - 0.22), 1.6, 0.4, TILES[i % 2]);
    beam(k, at(i, radius + 0.06, FLOOR - 0.12), at(i + 1, radius + 0.06, FLOOR - 0.12), 0.34, 0.9, HULL);
    beam(k, at(i, radius + 0.1, FLOOR - 0.18), at(i + 1, radius + 0.1, FLOOR - 0.18), 0.34, 0.22, TRIM);
    for (let j = 0; j < 4; j++) {
      const [r, up] = bend[j];
      const [nextR, nextUp] = bend[j + 1];
      beam(k, at(i, r * radius, FLOOR + up), at(i, nextR * radius, FLOOR + nextUp), 0.2, 0.2, RIBS);
      if (j && !(door && j === 1))
        beam(k, at(i, r * radius, FLOOR + up), at(i + 1, r * radius, FLOOR + up), 0.14, 0.14, RIBS);
      if (radius > 5 && (j > 1 || !door))
        beam(k, mid(i, r * radius, FLOOR + up), mid(i, nextR * radius, FLOOR + nextUp), 0.09, 0.09, HULL2);
    }
    // Glints on the glass.
    if (!door) {
      for (const e of radius > 5 ? [0, 1] : [0]) {
        const c = mid(i, radius * 0.99, FLOOR + 0.26 * height + e * 0.1);
        const a = (i * TAU) / 8;
        const w = (hash(i, seed, 301) - 0.5) * radius * 0.3 + e * 0.24;
        k.deco(0.04, 0.7 - 0.3 * e, 0.05, '#e9fbff', c[0] - Math.sin(a) * w, c[1], c[2] + Math.cos(a) * w, {
          ry: -a,
          rx: 0.6,
        });
      }
    }
  }
  drum(k, [x, FLOOR + height - 0.06, z], [x, FLOOR + height + 0.16, z], 0.62 * radius, HULL);
  drum(k, [x, FLOOR + height + 0.1, z], [x, FLOOR + height + 0.24, z], 0.62 * radius - 0.4, TRIM);
}

/** A way from one dome to the next along an axis, glass on hoops, 2.4 m wide. */
export function tube(k: Kit, ax: 'x' | 'z', across: number, a: number, b: number) {
  const middle = (a + b) / 2;
  const length = b - a;
  const on = (u: number, w: number): [number, number] => (ax === 'x' ? [u, across + w] : [across + w, u]);
  const bar = (n: number, h: number, t: number, colour: string, u: number, y: number, w: number, solid = false) => {
    const [x, z] = on(u, w);
    return solid
      ? k.off(ax === 'x' ? n : t, h, ax === 'x' ? t : n, colour, x, y, z)
      : k.deco(ax === 'x' ? n : t, h, ax === 'x' ? t : n, colour, x, y, z);
  };
  bar(length, 0.4, 2.9, TILES[1], middle, FLOOR - 0.4, 0, true);
  bar(length, 0.3, 2.2, HULL2, middle, FLOOR - 0.65, 0);
  for (const side of both) {
    bar(length, 0.5, 0.3, HULL, middle, FLOOR - 0.3, side * 1.42);
    bar(length, 0.16, 0.34, TRIM, middle, FLOOR - 0.26, side * 1.44);
    bar(length, 0.04, 0.12, YELLOW, middle, FLOOR, side * 0.98);
    const [x, z] = on(middle, side * 1.32);
    k.barrier(ax === 'x' ? length : 0.24, 2.6, ax === 'x' ? 0.24 : length, x, FLOOR, z);
    bar(length, 0.1, 0.1, RIBS, middle, FLOOR + 1.1, side * 1.36);
    bar(length, 0.12, 0.12, RIBS, middle, FLOOR + 1.86, side * 1.34);
    bar(length, 0.1, 0.1, RIBS, middle, FLOOR + 2.5, side * 0.66);
  }
  {
    const [x, z] = on(middle, 0);
    k.barrier(ax === 'x' ? length : 2.8, 0.2, ax === 'x' ? 2.8 : length, x, FLOOR + 2.55, z);
    if (ax === 'x') k.air(a, FLOOR - 0.1, across - 1.32, b, FLOOR + 2.65, across + 1.32);
    else k.air(across - 1.32, FLOOR - 0.1, a, across + 1.32, FLOOR + 2.65, b);
  }
  for (let i = 0, n = Math.max(1, Math.round(length / 1.3)); i <= n; i++) {
    const u = a + 0.12 + ((length - 0.24) * i) / n;
    const end = i === 0 || i === n;
    const colour = end ? HULL : RIBS;
    const thick = end ? 0.34 : 0.13;
    const at = (w: number, y: number): At => {
      const [x, z] = on(u, w);
      return [x, y, z];
    };
    for (const side of both) {
      beam(k, at(side * 1.38, FLOOR), at(side * 1.38, FLOOR + 1.9), thick, end ? 0.24 : 0.13, colour);
      beam(k, at(side * 1.38, FLOOR + 1.86), at(side * 0.66, FLOOR + 2.56), thick, end ? 0.24 : 0.13, colour);
    }
    beam(k, at(-0.7, FLOOR + 2.55), at(0.7, FLOOR + 2.55), thick, end ? 0.24 : 0.13, colour);
  }
}

/** A leg with its foot in the sand. */
export const leg = (k: Kit, x: number, z: number, top = FLOOR - 0.4) => {
  const ground = bed(k, x, z);
  round(k, x, ground, z, top - ground, 0.5, HULL2, HULL);
  k.footing(1.2, 0.24, 1.2, STEEL, x, ground, z);
  k.deco(1, 0.3, 1, STEEL, x, ground, z, { ry: TAU / 8 });
  k.deco(0.62, 0.24, 0.62, TRIM, x, 1.3, z);
  k.deco(0.7, 0.3, 0.7, HULL2, x, top - 0.3, z);
};

/** A screen that is on, looking along x or z the way `facing` says, with something to see on it. */
export function screen(
  k: Kit,
  ax: 'x' | 'z',
  { x, y, z, w, h, c, facing, seed }: Record<'x' | 'y' | 'z' | 'w' | 'h' | 'facing' | 'seed', number> & { c: string },
) {
  const on = (l: number, t: number, H: number, col: string, u: number, Y: number, v: number, glow = true) =>
    ax === 'z'
      ? k.deco(l, H, t, col, x + u, Y, z + facing * v, { glow })
      : k.deco(t, H, l, col, x + facing * v, Y, z + u, { glow });
  on(w + 0.16, 0.1, h + 0.16, INK, 0, y - 0.08, 0, false);
  on(w, 0.1, h, c, 0, y, 0.03);
  for (let i = 0; i < 5; i++) {
    const q = h * (0.15 + 0.6 * hash(i, seed, 302));
    on(w * 0.1, 0.1, q, '#f3fbff', w * (i - 2) * 0.18, y + h * 0.08, 0.06);
  }
}

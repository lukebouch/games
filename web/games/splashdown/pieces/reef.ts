// What grows on the sea bed off Splashdown's island, at 0, one plant or shell at a time. The gardens and forests of it
// are in reef/, and what lives in them is splashdown/sea/life.ts.
import type { Kit } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';

export const TAU = Math.PI * 2;
export const pick = <T>(l: readonly T[], r: number) => l[Math.floor(r * l.length) % l.length];
export type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
/** A colour, and the paler one of its tips and ridges. */
type Pair = readonly [body: string, tip: string];
export type Place = {
  x: number;
  z: number;
  /** The bed there. */ g: number;
  /** How big. */ s: number;
  c: Pair;
  /** Chance of its own. */ r: (n: number) => number;
};

/** Colours that still sing through blue water. Deep down it is the tips that do, by their own light. */
export const LOOKS = {
  bright: {
    coral: [
      ['#ff5d8f', '#ffc2d6'],
      ['#ff8a3d', '#ffd999'],
      ['#ffc93a', '#fff3b0'],
      ['#9a5cf0', '#dcc0ff'],
      ['#2fcab2', '#b8fff2'],
      ['#ff4f5e', '#ffc3b5'],
      ['#7fd63f', '#e2ffa6'],
      ['#3f8cff', '#bcdcff'],
    ],
    rock: ['#8f84a6', '#7b7394', '#a498b6'],
    crust: ['#ef8fb4', '#f2b56a', '#b99af0'],
    weed: ['#4fb56a', '#77cc5c'],
    glow: false,
  },
  pale: {
    coral: [
      ['#f6bccb', '#fff1f4'],
      ['#fbdcae', '#fffaf0'],
      ['#cdbff2', '#f7f2ff'],
      ['#b4e8d8', '#f1fffa'],
      ['#f2ecdc', '#ffffff'],
      ['#ffad94', '#ffe9e0'],
      ['#a9d3f5', '#eff8ff'],
    ],
    rock: ['#b9b5bd', '#a7a3ae', '#cbc7cc'],
    crust: ['#f3d6de', '#efe6cf', '#d9d3ee'],
    weed: ['#9fcfa4', '#b9dba0'],
    glow: false,
  },
  deep: {
    coral: [
      ['#43389a', '#5cf2ff'],
      ['#7a2f8c', '#ff7ae4'],
      ['#1f5c7c', '#7dffc6'],
      ['#7c3f5e', '#ffbe55'],
      ['#2c4596', '#9db4ff'],
      ['#553684', '#dc94ff'],
    ],
    rock: ['#3f4464', '#343a58', '#4b5072'],
    crust: ['#3c7f9a', '#6f4a94', '#2f6f7c'],
    weed: ['#1f7a72', '#2c9a80'],
    glow: true,
  },
} as const;
export type Look = {
  coral: readonly Pair[];
  rock: readonly string[];
  crust: readonly string[];
  weed: readonly string[];
  glow: boolean;
};

/** A stick from a point, `l` long, leaning over by `lean` towards `a`. Gives where it ends. */
export function stick(
  k: Kit,
  x: number,
  y: number,
  z: number,
  a: number,
  lean: number,
  l: number,
  t: number,
  c: string,
  f: Flags = {},
): [number, number, number] {
  const dx = Math.cos(a) * Math.sin(lean) * l;
  const dy = Math.cos(lean) * l;
  const dz = Math.sin(a) * Math.sin(lean) * l;
  k.deco(t, l, t, c, x + dx / 2, y + dy / 2 - l / 2, z + dz / 2, { ry: -a, rz: -lean, ...f });
  return [x + dx, y + dy, z + dz];
}

/** Antlers, each forked, with bright points. */
export function stag(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags, n = 6) {
  const t = 0.1 + 0.07 * s;
  if (s > 1.7) k.off(0.55, s * 0.5, 0.55, c[0], x, g - 0.2, z);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r(i) * 0.8;
    const lean = i ? 0.35 + 0.45 * r(i + 10) : 0.1;
    const l = s * (0.6 + 0.3 * r(i + 20));
    const [X, Y, Z] = stick(k, x, g - 0.1, z, a, lean, l, t, c[0]);
    for (const e of both) {
      const [u, v, w] = stick(
        k,
        X,
        Y - t * 0.4,
        Z,
        a + e * 0.75,
        Math.max(0.1, lean + e * 0.28),
        l * (0.42 + 0.2 * r(i * 2 + e + 30)),
        t * 0.76,
        c[0],
      );
      k.deco(t * 0.82, t * 0.9, t * 0.82, c[1], u, v - t * 0.4, w, { ry: a, ...tip });
    }
  }
}

/** A flat fan of lace across the current. */
export function fan(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags) {
  const ry = r(1) * Math.PI;
  const wide = [0.5, 1.05, 1.4, 1.3, 0.8];
  const h = s * 0.25;
  k.deco(0.14, s * 0.5, 0.14, c[0], x, g - 0.15, z, { ry });
  wide.forEach((w, i) =>
    k.deco(w * s * 0.78, h - 0.05, 0.07, c[0], x, g + s * 0.24 + i * h, z, { ry, breeze: [i * 0.18, i * 0.18 + 0.18] }),
  );
  for (let i = -3; i <= 3; i++) {
    const lean = i * 0.24;
    const l = s * (1.36 - 0.07 * i * i);
    const u = (Math.sin(lean) * l) / 2;
    k.deco(
      0.06,
      l,
      0.11,
      c[1],
      x + u * Math.cos(ry),
      g + s * 0.14 + ((Math.cos(lean) - 1) * l) / 2,
      z - u * Math.sin(ry),
      { ry, rz: -lean, breeze: [0, 0.75], ...tip },
    );
  }
}

/** Pipes in a bunch, open at the top. The tall ones are solid. */
export function tubes(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags, n = 6) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(1);
    const d = i ? s * (0.24 + 0.12 * r(i + 2)) : 0;
    const h = s * (i ? 0.45 + 0.6 * r(i + 12) : 1.1);
    const w = 0.2 + 0.13 * s * (0.7 + 0.4 * r(i + 22));
    const X = x + Math.cos(a) * d;
    const Z = z + Math.sin(a) * d;
    if (s > 1.5 && h > 1) k.off(w, h + 0.2, w, c[0], X, g - 0.2, Z);
    else k.deco(w, h + 0.2, w, c[0], X, g - 0.2, Z);
    k.deco(w + 0.1, 0.13, w + 0.1, c[1], X, g + h - 0.08, Z, tip);
    k.deco(w * 0.62, 0.02, w * 0.62, '#2a1c3a', X, g + h + 0.045, Z);
  }
}

/** Arms that wave, round a mouth. Little fish live in them. */
export function anemone(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags) {
  k.deco(s * 0.62, s * 0.36 + 0.1, s * 0.62, c[0], x, g - 0.1, z);
  k.deco(s * 0.44, 0.04, s * 0.44, '#fff0d6', x, g + s * 0.36 - 0.02, z);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.3 * r(i);
    const lean = i % 2 ? 0.95 : 0.45;
    const l = s * (0.42 + 0.14 * r(i + 20));
    const [X, Y, Z] = stick(
      k,
      x + Math.cos(a) * s * 0.24,
      g + s * 0.3,
      z + Math.sin(a) * s * 0.24,
      a,
      lean,
      l,
      0.075 * s + 0.03,
      c[0],
      { breeze: [0, 0.9] },
    );
    k.deco(0.11 * s + 0.04, 0.11 * s + 0.04, 0.11 * s + 0.04, c[1], X, Y - 0.05, Z, { breeze: 0.9, ...tip });
  }
}

export function starfish(k: Kit, x: number, y: number, z: number, s: number, c: Pair, turn = 0) {
  k.deco(s * 0.42, 0.1, s * 0.42, c[0], x, y, z, { ry: turn });
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * TAU;
    k.deco(s * 0.52, 0.085, s * 0.2, c[0], x + Math.cos(a) * s * 0.34, y, z + Math.sin(a) * s * 0.34, { ry: -a });
    k.deco(s * 0.3, 0.1, s * 0.06, c[1], x + Math.cos(a) * s * 0.32, y, z + Math.sin(a) * s * 0.32, { ry: -a });
  }
}

export function urchin(k: Kit, { x, z, g, s, r }: Place, c: string) {
  const b = 0.2 + 0.1 * s;
  k.deco(b, b * 0.8, b, c, x, g, z, { ry: 0.4 });
  for (let i = 0; i < 10; i++)
    stick(k, x, g + b * 0.4, z, i * 2.4 + r(1), 0.15 + 1.25 * (i / 10), b * 1.35, 0.035, i % 3 ? c : '#8f7fd0');
}

export function shell(k: Kit, { x, z, g, r }: Place, c: Pair) {
  const a = r(1) * TAU;
  const X = Math.cos(a);
  const Z = Math.sin(a);
  if (r(2) < 0.5) {
    k.deco(0.42, 0.06, 0.3, c[1], x, g, z, { ry: -a, rz: 0.18 });
    k.deco(0.3, 0.07, 0.36, c[0], x + X * 0.03, g + 0.03, z + Z * 0.03, { ry: -a, rz: 0.18 });
    k.deco(0.12, 0.08, 0.14, c[1], x - X * 0.22, g, z - Z * 0.22, { ry: -a });
  } else {
    for (let i = 0; i < 4; i++)
      k.deco(0.1, 0.26 - i * 0.055, 0.26 - i * 0.055, i % 2 ? c[1] : c[0], x + X * i * 0.095, g, z + Z * i * 0.095, {
        ry: -a,
      });
  }
}

export const tuft = (k: Kit, { x, z, g, s, r }: Place, cs: readonly string[]) => {
  for (let i = 0; i < 6; i++) {
    const X = x + 0.5 * (r(i + 12) - 0.5);
    const Z = z + 0.5 * (r(i + 19) - 0.5);
    k.deco(
      0.11,
      s * (0.4 + 0.5 * r(i + 5)),
      0.04,
      cs[i % cs.length],
      X,
      Math.min(g, k.surface(X, Z, 'point')) - 0.08,
      Z,
      { ry: i, rz: 0.5 * (r(i + 26) - 0.5), breeze: [0, 1] },
    );
  }
};

/** A lump of rock whose top is crusted with colour. Solid. */
export const lump = (
  k: Kit,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  c: string,
  crust?: string,
) => {
  k.off(w, h, d, c, x, y, z);
  if (crust) {
    k.deco(w * 0.84, 0.09, d * 0.9, crust, x + w * 0.03, y + h - 0.02, z);
    k.deco(w * 0.4, 0.34, 0.09, crust, x - w * 0.16, y + h - 0.32, z + d / 2 + 0.02);
  }
};

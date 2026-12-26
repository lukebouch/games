// What grows on the sea bed off Splashdown's island, at 0: gardens of coral, forests of kelp, and a clam as big as a
// bed. What lives in them is splashdown/sea/life.ts.
import { type Kit, hash, spin } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { choice, num } from '../../../engine/pieces/piece.ts';
import { home } from './homes.ts';
import { piece } from './piece.ts';

export const TAU = Math.PI * 2;
export const pick = <T>(l: readonly T[], r: number) => l[Math.floor(r * l.length) % l.length];
type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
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

/** Round and folded like a brain, with paler ridges wandering over it. Solid. */
function brain(k: Kit, { x, z, g, s, c, r }: Place) {
  const y = g - 0.3;
  const h = s * 0.66 + 0.3;
  k.off(s, h * 0.6, s * 0.62, c[0], x, y, z);
  k.off(s * 0.62, h * 0.6 - 0.01, s, c[0], x, y, z);
  k.off(s * 0.8, h * 0.84, s * 0.66, c[0], x, y, z);
  k.off(s * 0.66, h * 0.84 - 0.01, s * 0.8, c[0], x, y, z);
  k.off(s * 0.56, h * 0.16, s * 0.56, c[0], x, y + h * 0.84, z);
  k.deco(s * 0.82, h * 0.6 - 0.02, s * 0.82, c[0], x, y, z, { ry: Math.PI / 4 });
  k.deco(s * 0.62, h * 0.86, s * 0.62, c[0], x, y, z, { ry: Math.PI / 4 });
  for (let i = -1; i <= 1; i++)
    k.deco(
      s * (0.56 - 0.1 * Math.abs(i)),
      0.06,
      s * 0.06,
      c[1],
      x + s * 0.04 * (r(i + 3) - 0.5),
      y + h - 0.03,
      z + i * s * 0.17,
      { ry: 0.7 * (r(i + 8) - 0.5) },
    );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3 * (r(i + 14) - 0.5);
    const up = i % 2;
    const d = s * (up ? 0.42 : 0.5);
    k.deco(
      0.07,
      h * (up ? 0.26 : 0.36),
      s * 0.07,
      c[1],
      x + Math.cos(a) * d,
      y + h * (up ? 0.58 : 0.22),
      z + Math.sin(a) * d,
      { ry: -a, rz: 0.3 },
    );
  }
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
/** A plate on a stalk, wide enough to lie under. A big one has another over it. Solid. */
function table(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags) {
  const plate = (X: number, y: number, Z: number, w: number) => {
    k.off(w, 0.24, w * 0.7, c[0], X, y, Z);
    k.off(w * 0.7, 0.23, w, c[0], X, y, Z);
    k.off(w * 0.5, 0.26, w * 0.5, c[0], X, y - 0.26, Z);
    for (const e of both) {
      k.deco(w * 0.7, 0.12, 0.1, c[1], X, y + 0.08, Z + e * w * 0.5, tip);
      k.deco(0.1, 0.12, w * 0.7, c[1], X + e * w * 0.5, y + 0.08, Z, tip);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const d = w * 0.42 * Math.sqrt((i + 0.5) / 9);
      const t = 0.13 + 0.12 * r(i + 40);
      k.deco(
        t,
        0.16 + 0.22 * r(i + 50),
        t,
        i % 3 ? c[0] : c[1],
        X + Math.cos(a) * d,
        y + 0.22,
        Z + Math.sin(a) * d,
        i % 3 ? {} : tip,
      );
    }
  };
  const h = 1.35 + s * 0.28;
  k.off(0.6 + s * 0.08, h + 0.3, 0.6 + s * 0.08, c[0], x, g - 0.3, z);
  plate(x, g + h, z, s);
  if (s > 2.7) {
    const a = r(3) * TAU;
    const d = s * 0.2;
    k.off(0.45, 1, 0.45, c[0], x + Math.cos(a) * d, g + h + 0.2, z + Math.sin(a) * d);
    plate(x + Math.cos(a) * d, g + h + 1.05, z + Math.sin(a) * d, s * 0.62);
  }
}
/** Columns side by side, the tallest over twice as high as you. Solid. */
function pillars(k: Kit, { x, z, g, s, c, r }: Place, tip: Flags) {
  for (let i = 0; i < 4; i++) {
    const a = i * 2.1 + r(1) * 3;
    const d = i ? s * 0.27 : 0;
    const w = s * (i ? 0.3 : 0.36);
    const h = s * (i ? 0.7 + 0.55 * r(i + 5) : 1.6);
    const X = x + Math.cos(a) * d;
    const Z = z + Math.sin(a) * d;
    k.off(w, h * 0.55 + 0.3, w, c[0], X, g - 0.3, Z);
    k.off(w * 1.14, h * 0.3, w * 1.14, c[0], X, g + h * 0.5, Z);
    k.off(w * 0.76, h * 0.25, w * 0.76, c[0], X, g + h * 0.78, Z);
    k.deco(w * 0.5, 0.12, w * 0.5, c[1], X, g + h * 1.03 - 0.02, Z, tip);
    for (let j = 0; j < 5; j++) {
      const b = j * 1.9 + i;
      const y = g + h * (0.1 + 0.16 * j);
      const t = 0.12 + 0.05 * s;
      k.deco(t, t, t, c[1], X + Math.cos(b) * w * 0.55, y, Z + Math.sin(b) * w * 0.55, { ry: b, ...tip });
    }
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
/** A barrel you could hide a chest in, ribbed, and dark inside. Solid round its rim. */
function barrel(k: Kit, { x, z, g, s, c }: Place, tip: Flags) {
  const h = s * 1.05;
  const t = s * 0.16;
  const w = s * 0.5;
  const out = s / 2 - t / 2;
  const d = s * 0.335;
  for (const e of both) {
    k.off(w, h + 0.3, t, c[0], x, g - 0.3, z + e * out);
    k.off(t, h + 0.3, w, c[0], x + e * out, g - 0.3, z);
    k.deco(w * 0.9, 0.12, t + 0.05, c[1], x, g + h - 0.05, z + e * out, tip);
    k.deco(t + 0.05, 0.12, w * 0.9, c[1], x + e * out, g + h - 0.05, z, tip);
  }
  for (const e of both) {
    for (const q of both) {
      k.off(t * 1.3, h + 0.2, t * 1.3, c[0], x + e * d, g - 0.3, z + q * d);
      k.deco(s * 0.36, h + 0.28, t, c[0], x + e * d * 1.05, g - 0.3, z + q * d * 1.05, { ry: (e * q * Math.PI) / 4 });
      k.deco(s * 0.34, 0.12, t + 0.05, c[1], x + e * d * 1.05, g + h - 0.04, z + q * d * 1.05, {
        ry: (e * q * Math.PI) / 4,
        ...tip,
      });
    }
  }
  k.off(s * 0.6, h * 0.45 + 0.3, s * 0.6, '#33213f', x, g - 0.3, z);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    k.deco(0.09, h - 0.12, 0.1, c[1], x + Math.cos(a) * s * 0.49, g - 0.05, z + Math.sin(a) * s * 0.49, {
      ry: -a,
      rz: 0.06,
    });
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
  for (let i = 0; i < 6; i++)
    k.deco(
      0.11,
      s * (0.4 + 0.5 * r(i + 5)),
      0.04,
      cs[i % cs.length],
      x + 0.5 * (r(i + 12) - 0.5),
      g - 0.08,
      z + 0.5 * (r(i + 19) - 0.5),
      { ry: i, rz: 0.5 * (r(i + 26) - 0.5), breeze: [0, 1] },
    );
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
/**
 * A knoll of rock grown over with coral, with a way through it to swim or a shelf to lie under. `turn` is in quarters.
 */
function knoll(k: Kit, { x, z, g, s, r }: Place, L: Look, turn: number, tip: Flags) {
  const at = (u: number, v: number) => {
    const [a, b] = spin(u, v, turn);
    return [x + a, z + b] as const;
  };
  const crust = (n: number) => pick(L.crust, r(n + 90));
  const rock = (w: number, h: number, d: number, u: number, y: number, v: number, c: string, top?: string) => {
    const [X, Z] = at(u * s, v);
    lump(k, turn % 2 ? d : w * s, h, turn % 2 ? w * s : d, X, g + y, Z, c, top);
  };
  const spot = (u: number, v: number, y: number, size: number, n: number): Place => {
    const [X, Z] = at(u * s, v);
    return { x: X, z: Z, g: g + y, s: size, c: pick(L.coral, r(n)), r: m => r(n * 31 + m) };
  };
  const [a, b, c] = L.rock;
  const weed = (u: number, v: number, top: number, n: number) => {
    const [X, Z] = at(u * s, v);
    const l = 0.35 + 0.7 * r(n);
    k.deco(0.15, l, 0.05, L.weed[n % 2], X, g + top - l, Z, { ry: n, breeze: [0.9, 0] });
  };
  if (r(1) < 0.6) {
    // Two legs and what lies across them, with room between to swim through side by side.
    for (const e of both) {
      rock(1.7, 1.2, 2.3, e * 2.35, -0.4, 0.15 * e, a);
      rock(1.4, 1.1, 1.8, e * 2.25, 0.8, -0.1, c);
      rock(1.6, 0.9, 2, e * 2.15, 1.8, 0.05 * e, b);
      rock(0.95, 0.8, 1.3, e * 3.3, -0.3, -0.45 * e, c, crust(e + 1));
    }
    rock(2.3, 0.85, 2.2, -2, 2.6, 0.1, c, crust(3));
    rock(2.2, 0.75, 1.9, 0.1, 2.55, -0.1, a);
    rock(2.2, 1, 2.3, 2, 2.6, 0, b, crust(4));
    rock(2, 0.55, 1.6, 0.1, 3.25, 0, c, crust(5));
    fan(k, spot(-0.3, 0.3, 3.75, 1.35, 3), tip);
    stag(k, spot(2.3, -0.3, 3.55, 1, 4), tip, 5);
    brain(k, spot(-2.2, -0.2, 3.4, 1.15, 5));
    tubes(k, spot(1.4, 0.6, 3.55, 0.8, 6), tip, 5);
    anemone(k, spot(-1.3, 0.7, 3.4, 0.7, 7), tip);
    fan(k, spot(-2.9, 0.4, 3.4, 0.9, 8), tip);
    tubes(k, spot(3.3, -0.45, 0.45, 0.7, 9), tip, 4);
    stag(k, spot(-3.3, 0.45, 0.45, 0.7, 10), tip, 4);
    for (let i = 0; i < 7; i++) weed((i - 3) * 0.45, 0.9 * (r(i + 60) - 0.5), 2.58, i + 65);
  } else {
    rock(3.2, 1.2, 1.7, 0, -0.4, -1, a);
    rock(2.7, 1.2, 1.5, 0.25, 0.8, -1.1, c);
    rock(2, 0.7, 3.2, -1.1, 1.8, -0.3, b, crust(3));
    rock(2.1, 0.8, 2.8, 0.9, 1.75, -0.5, a, crust(4));
    rock(1.9, 0.6, 1.7, 0.2, 2.45, -1, c, crust(5));
    rock(0.9, 0.7, 1, -1.9, -0.3, 0.7, b, crust(6));
    table(k, { ...spot(0.4, -1, 2, 1.8, 3) }, tip);
    fan(k, spot(-1.4, -0.2, 2.5, 1.35, 4), tip);
    anemone(k, spot(1.4, 0.4, 2.55, 0.85, 5), tip);
    tubes(k, spot(-1.6, 0.8, 2.5, 0.75, 6), tip, 5);
    stag(k, spot(1.6, -1, 2.55, 0.9, 7), tip, 5);
    brain(k, spot(-1.9, 0.7, 0.35, 0.7, 8));
    for (let i = 0; i < 6; i++) weed((i - 2.5) * 0.7, 0.75 + 0.3 * r(i + 60), 1.82, i + 65);
  }
}

/**
 * Coral of every shape inside `r` metres, thickest in the middle: it grows crowded on heads of rock with sand between
 * them to swim along, and in all but the smallest some of the rocks have a way through or a shelf to lie under.
 * The highest of it is about 6 m over the bed.
 */
piece(
  'Nature and rock',
  'ground',
  'Coral garden',
  { r: num(10, 3, 26, 1), look: choice('bright', 'bright', 'pale', 'deep'), seed: num(1, 0, 99, 1) },
  (k, { r: R, look, seed }) => {
    const L: Look = LOOKS[look];
    const tip: Flags = L.glow ? { glow: true } : {};
    const roll = (i: number, n: number) => hash(i + 100 * n, seed, 201);
    const heads: { x: number; z: number; r: number }[] = [];
    let homes = 0;
    let lamps = 0;
    const spot = (x: number, z: number, s: number, n: number, up = 0): Place => ({
      x,
      z,
      g: k.surface(x, z, 'point') + up,
      s,
      c: pick(L.coral, roll(n, 3)),
      r: m => hash(n * 64 + m, seed, 203),
    });
    const small = (p: Place, kind: number) => {
      if (kind === 0) fan(k, { ...p, s: p.s * 1.3 }, tip);
      else if (kind === 1) tubes(k, p, tip, 5);
      else if (kind === 2) {
        anemone(k, p, tip);
        if (homes++ < 3) home(k, 'anemone', p.s, 0.8, p.s, p.x, p.g + p.s * 0.45, p.z);
      } else if (kind === 3) stag(k, p, tip, 5);
      else if (kind === 4) brain(k, { ...p, s: p.s * 0.8 });
      else fan(k, p, tip);
    };
    const lying = (p: Place, kind: number) => {
      if (kind < 3) tuft(k, p, L.weed);
      else if (kind === 3) starfish(k, p.x, p.g, p.z, 0.7 + 0.3 * p.r(9), p.c, p.r(8) * 3);
      else if (kind === 4) urchin(k, p, L.glow ? '#5a4bb0' : '#3a2a4e');
      else if (kind === 5) shell(k, p, p.c);
      else if (kind === 6) {
        k.deco(0.7 * p.s, 0.35, 0.55 * p.s, L.rock[0], p.x, p.g - 0.1, p.z, { ry: p.r(3) });
        k.deco(0.3, 0.12, 0.26, pick(L.crust, p.r(4)), p.x, p.g + 0.22, p.z, { ry: p.r(5) });
      } else {
        k.deco(1.1 * p.s, 0.05, 0.9 * p.s, '#fbeec6', p.x, p.g - 0.01, p.z, { ry: p.r(3) * 2 });
      }
    };
    // Heads of rock, the first and biggest in the middle, never so close that nobody gets between them.
    const most = Math.max(1, Math.min(24, Math.round((R * R) / 9)));
    const knolls = R < 6 ? 0 : Math.max(1, Math.round(R / 5));
    for (let i = 0; heads.length < most && i < most * 24; i++) {
      const r = heads.length < knolls ? 3 : Math.min(R * 0.5, 1.45 + 0.75 * roll(i, 10));
      const a = roll(i, 11) * TAU;
      const d = heads.length ? Math.max(0, R - r - 0.5) * roll(i, 12) ** 0.62 : R * 0.12;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (heads.every(q => Math.hypot(x - q.x, z - q.z) > r + q.r + 0.35)) heads.push({ x, z, r });
    }
    heads.forEach(({ x, z, r }, n) => {
      const p = spot(x, z, 1, n);
      const turn = Math.floor(p.r(0) * 4);
      const rocky = r === 3;
      let up = 0;
      if (rocky) {
        knoll(k, { ...p, s: 0.92 + 0.16 * p.r(2) }, L, turn, tip);
      } else {
        // A low head, stepped, with the biggest coral on its top.
        up = 0.35 + 0.45 * p.r(2);
        const wide = r * 0.72;
        k.off(wide * 2, up * 0.6 + 0.6, wide * 1.4, L.rock[1], x, p.g - 0.6, z);
        k.off(wide * 1.4, up * 0.6 + 0.59, wide * 2, L.rock[0], x, p.g - 0.6, z);
        lump(k, wide * 1.36, up + 0.6, wide * 1.24, x + 0.1, p.g - 0.6, z - 0.1, L.rock[2], pick(L.crust, p.r(5)));
        const big = { ...p, g: p.g + up - 0.05, s: r * (0.72 + 0.3 * p.r(3)) };
        const kind = (n + seed) % 5;
        if (kind === 0) table(k, { ...big, s: r * 1.35 }, tip);
        else if (kind === 1) brain(k, big);
        else if (kind === 2) pillars(k, { ...big, s: r * 0.95 }, tip);
        else if (kind === 3) stag(k, { ...big, s: r * 0.95 }, tip, 8);
        else barrel(k, { ...big, s: 1.1 + r * 0.2 }, tip);
      }
      if (L.glow && lamps++ < 9) k.lamps.push({ x, y: p.g + 1.9, z, i: 6, halo: p.c[1] });
      // Crowded round it, the middling ones and then what is small.
      const ring = Math.round(r * 2.8);
      for (let i = 0; i < ring; i++) {
        const id = n * 16 + i + 40;
        const a = ((i + 0.6 * roll(id, 13)) / ring) * TAU;
        const d = r * (rocky ? 0.96 + 0.2 * roll(id, 14) : 0.76 + 0.2 * roll(id, 14));
        small(
          spot(
            x + Math.cos(a) * d,
            z + Math.sin(a) * d,
            0.7 + 0.55 * roll(id, 15),
            id,
            rocky ? 0 : Math.max(0, (0.9 * r - d) * 0.5),
          ),
          (id * 5 + n) % 6,
        );
      }
      for (let i = 0; i < ring; i++) {
        const id = n * 16 + i + 600;
        const a = ((i + 0.5) / ring) * TAU + 0.5 * roll(id, 16);
        const d = r * (1.12 + 0.3 * roll(id, 17));
        lying(
          spot(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6 + 0.5 * roll(id, 18), id),
          Math.floor(roll(id, 19) * 8),
        );
      }
    });
    // And a little on the sand out to the edge.
    for (let i = 0; i < Math.min(110, 8 + (R * R) / 2.6); i++) {
      const a = roll(i, 20) * TAU;
      const d = R * Math.sqrt(roll(i, 21));
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (heads.every(q => Math.hypot(x - q.x, z - q.z) > q.r * 0.9)) {
        const p = spot(x, z, 0.6 + 0.6 * roll(i, 22), i + 1200);
        if (i % 4) lying(p, i % 8);
        else small(p, (i / 4) % 6);
      }
    }
    home(k, 'reef', R * 2, 3, R * 2);
  },
);

const KELP = ['#b9bf43', '#d3c44e', '#98b244', '#e3bb52', '#a9a63a'];
const STEM = '#8f8c3a';
/**
 * Kelp in rows with lanes between, up to `h` metres high, to hide in. The swell rocks each row a little after the last.
 * A clearing or two in it, with something lying there.
 */
piece(
  'Nature and rock',
  'ground',
  'Kelp forest',
  { w: num(20, 6, 60, 1), d: num(20, 6, 60, 1), h: num(8, 2, 14, 0.5), seed: num(1, 0, 99, 1) },
  (k, { w, d, h, seed }) => {
    // However big it is there are at most two hundred or so plants, farther apart in a big one.
    const r = (i: number, n: number) => hash(i, n + seed * 13, 221);
    const step = Math.max(1.75, Math.sqrt((w * d) / 190 / 1.9));
    const rows = Math.max(2, Math.round(d / Math.max(3.4, step * 1.5)));
    const gap = d / rows;
    const small = w * d < 900;
    const holes: [number, number, number][] = Array.from({ length: w * d > 700 ? 2 : w * d > 150 ? 1 : 0 }, (_, i) => [
      (r(i, 1) - 0.5) * w * 0.5,
      (r(i, 2) - 0.5) * d * 0.5,
      2.7 + r(i, 3),
    ]);
    // One lane crosses all the others.
    const lane = (r(0, 4) - 0.5) * w * 0.4;
    for (let j = 0; j < rows; j++) {
      const z0 = (j + 0.5) * gap - d / 2;
      const plants: { x: number; z: number; g: number; h: number; r: (n: number) => number }[] = [];
      for (let i = 0; i < Math.floor(w / step); i++) {
        const q = (n: number) => r(i + j * 97, n);
        const x = (i + 0.5) * step - w / 2 + (q(5) - 0.5) * step * 0.7;
        const z = z0 + (q(6) - 0.5) * 1.2;
        if (
          q(7) < 0.08 ||
          Math.abs(x - lane + Math.sin(z * 0.4)) < 1.3 ||
          holes.some(([a, b, c]) => Math.hypot(x - a, z - b) < c)
        )
          continue;
        plants.push({ x, z, g: k.surface(x, z, 'point'), h: h * (0.7 + 0.3 * q(8)), r: n => q(n + 10) });
      }
      if (!plants.length) continue;
      // Robots see no farther into it than people do.
      for (const p of plants) {
        k.veil(1.2, p.h * 0.94, 1.2, KELP[0], p.x, p.g, p.z, { hide: true });
        for (let i = 0; i < 3; i++) stick(k, p.x, p.g + 0.25, p.z, i * 2.1 + p.x, 1.1, 0.55, 0.13, '#5b5a2c');
      }
      k.moving(
        {
          kind: 'rock',
          axis: 'along',
          x: 0,
          y: plants.reduce((a, p) => a + p.g, 0) / plants.length,
          z: z0,
          yaw: 0,
          swing: Math.min(0.08, 0.5 / h),
          rate: 0.62,
          phase: j * 0.55,
        },
        () => {
          for (const p of plants) {
            const n = Math.max(3, Math.min(small ? 9 : 7, Math.round(p.h / 0.95)));
            const bend = 0.5 * (p.r(1) - 0.5);
            const flow = seed * 1.7 + 0.5 * (p.r(3) - 0.5);
            for (let i = 0; i < 2; i++)
              k.deco(0.13, p.h / 2 + 0.2, 0.13, STEM, p.x + bend * (i - 0.2), p.g - 0.1 + (i * p.h) / 2, p.z, {
                rz: ((i ? -1 : 1) * bend * 0.4) / p.h,
                ry: p.r(2),
              });
            for (let i = 0; i < n; i++) {
              // The blades grow to one side and the other, and all stream off the way the water goes: narrow where each
              // leaves its bladder, widest in the middle, and bowing over to a thin tip. Longest half way up.
              const u = (i + 0.5) / n;
              const a = flow + (i % 2 ? 1 : -1) * (0.35 + 0.95 * p.r(i + 4));
              const l = (0.95 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.1))) * (1 + 0.03 * h);
              const x = p.x + bend * u;
              const c = pick(KELP, p.r(i + 20));
              const ca = Math.cos(a);
              const sa = Math.sin(a);
              let lean = 0.45 + 0.4 * p.r(i + 30);
              let out = 0.05;
              let y = p.g + p.h * u;
              if (i % 2) k.deco(0.17, 0.2, 0.17, '#f0d56a', x + ca * 0.12, y - 0.1, p.z + sa * 0.12, { ry: a });
              for (const [long, wide] of [
                [0.34, 0.17],
                [0.62, 0.3],
                [0.56, 0.15],
              ]) {
                const m = l * long;
                const o = out + (Math.sin(lean) * m) / 2;
                k.deco(wide * 0.2, m + 0.03, wide, c, x + ca * o, y + (Math.cos(lean) * m) / 2 - m / 2, p.z + sa * o, {
                  ry: -a,
                  rz: -lean,
                });
                out += Math.sin(lean) * m;
                y += Math.cos(lean) * m;
                lean += 0.5;
              }
            }
            // A crown spread out flat, as it is under the surface.
            for (let i = 0; i < 3; i++) {
              const a = flow + (i - 1) * 0.8;
              k.deco(
                1.3,
                0.05,
                0.26,
                pick(KELP, p.r(i + 40)),
                p.x + bend + 0.55 * Math.cos(a),
                p.g + p.h - 0.05 + i * 0.07,
                p.z + 0.55 * Math.sin(a),
                { ry: -a, rz: -0.15 },
              );
            }
          }
        },
      );
    }
    // Under it, short weed along the lanes, and in each clearing a rock with something on it.
    for (let i = 0; i < Math.min(50, (w * d) / 10); i++) {
      const x = (r(i, 30) - 0.5) * w;
      const z = (r(i, 31) - 0.5) * d;
      tuft(k, { x, z, g: k.surface(x, z, 'point'), s: 0.7 + 0.5 * r(i, 32), c: ['', ''], r: n => r(i * 32 + n, 33) }, [
        '#7d9a3c',
        '#9db14a',
        '#5f8f52',
      ]);
    }
    holes.forEach(([x, z], i) => {
      const g = k.surface(x, z, 'point');
      const p: Place = { x, z, g: g + 0.55, s: 1, c: pick(LOOKS.bright.coral, r(i, 40)), r: n => r(n + i * 50, 41) };
      lump(k, 1.7, 1, 1.4, x, g - 0.45, z, LOOKS.bright.rock[1], LOOKS.bright.crust[i]);
      k.deco(1.1, 0.5, 1.7, LOOKS.bright.rock[0], x + 0.3, g - 0.25, z, { ry: 0.5 });
      if (i) {
        starfish(k, x - 0.3, g + 0.6, z, 0.9, p.c, 1);
        urchin(k, { ...p, x: x + 0.5, z: z + 0.3 }, '#3a2a4e');
      } else {
        anemone(k, p, {});
        home(k, 'anemone', 1, 0.8, 1, x, g + 1, z);
      }
      for (let n = 0; n < 3; n++) {
        const a = n * 2.1 + i;
        const q = { ...p, x: x + 1.7 * Math.cos(a), z: z + 1.7 * Math.sin(a) };
        shell(
          k,
          { ...q, g: k.surface(q.x, q.z, 'point'), r: m => r(m + n * 9, 42) },
          pick(LOOKS.bright.coral, r(n, 43)),
        );
      }
    });
    home(k, 'kelp', w, h, d);
  },
);

/**
 * A clam as big as a bed, its lid slowly rising and sinking, and in its lips a pearl, with whatever lies before it. Its
 * mouth is to the south. 4 m by 3.
 */
piece('Nature and rock', 'ground', 'Giant clam', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const [lip, spots] = pick(
    [
      ['#7a4fe0', '#5cf2ff'],
      ['#12b3a4', '#fff27a'],
      ['#e0468f', '#8ff0ff'],
      ['#2f7be8', '#c8ff7a'],
    ] as const,
    hash(seed, 1, 231),
  );
  const SHELL = ['#f3e6d6', '#dcc6ba', '#c9b1ae'];
  const g = k.surface(0, 0);
  const HINGE = -0.95;
  // The lower half: a solid bowl inside seven broad flutes.
  k.off(2.1, 0.72, 1.7, SHELL[1], 0, g - 0.3, 0);
  k.deco(2.2, 0.12, 1.5, '#fdf3ea', 0, g + 0.38, -0.05);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36;
    const X = Math.sin(a);
    const Z = Math.cos(a);
    k.deco(0.72, 0.5, 1.3, SHELL[i & 1], X * 1.1, g - 0.08, Z * 1.1 + HINGE, { ry: a, rx: -0.12 });
    k.deco(0.56, 0.62, 0.34, SHELL[i & 1 ? 0 : 1], X * 1.78, g - 0.02, Z * 1.78 + HINGE, { ry: a, rx: 0.3 });
    // Its lips, frilled between the flutes and lit with spots.
    k.deco(0.68, 0.24, 0.44, lip, X * 1.52, g + 0.44, Z * 1.52 + HINGE, { ry: a + (i & 1 ? 0.22 : -0.22) });
    for (const [q, d, s] of [
      [0.08, 1.56, 0.12],
      [-0.12, 1.43, 0.08],
    ])
      k.deco(s, 0.05, s, spots, Math.sin(a + q) * d, g + 0.67, Math.cos(a + q) * d + HINGE, { ry: a, glow: true });
  }
  k.deco(1.5, 0.5, 0.4, SHELL[2], 0, g - 0.02, HINGE - 0.12);
  // The pearl.
  for (const [w, h, d, c] of [
    [0.34, 0.34, 0.58, '#fff6fb'],
    [0.34, 0.58, 0.34, '#ffeaf6'],
    [0.58, 0.34, 0.34, '#fff6fb'],
    [0.46, 0.46, 0.34, '#f3f1ff'],
    [0.34, 0.46, 0.46, '#f3f1ff'],
    [0.46, 0.34, 0.46, '#ffeaf6'],
  ] as const)
    k.deco(w, h, d, c, 0, g + 0.78 - h / 2, -0.4, { ry: 0.4, glow: true });
  k.lamps.push({ x: 0, y: g + 1.1, z: 0.1, i: 7, halo: '#ffe3f4' });
  // The lid, hinged at the back.
  const open = 0.82;
  const y0 = g + 0.42;
  k.moving({ kind: 'rock', axis: 'along', x: 0, y: y0, z: HINGE, yaw: 0, swing: 0.13, rate: 0.5, phase: seed }, () => {
    const flap = (w: number, h: number, l: number, c: string, a: number, out: number, up: number, more: Flags = {}) => {
      const u = Math.sin(a) * out;
      const v = Math.cos(a) * out;
      k.deco(
        w,
        h,
        l,
        c,
        u,
        y0 + v * Math.sin(open) + up * Math.cos(open) - h / 2,
        HINGE + v * Math.cos(open) - up * Math.sin(open),
        { ry: a, rx: -open, ...more },
      );
    };
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.36;
      flap(0.74, 0.2, 1.5, SHELL[i & 1], a, 1, 0.2);
      flap(0.58, 0.3, 0.44, SHELL[i & 1 ? 0 : 1], a, 1.76, 0.12);
      flap(0.66, 0.2, 0.42, lip, a + 0.03, 1.52, 0);
      flap(0.12, 0.05, 0.12, spots, a + 0.06, 1.5, -0.12, { glow: true });
    }
    flap(1.9, 0.08, 1.3, '#fdf3ea', 0, 0.8, 0.09);
    flap(1.4, 0.3, 0.5, SHELL[2], 0, 0.1, 0.1);
  });
  // Weed and little corals about its foot.
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + 0.2 + i * 0.68;
    const x = Math.cos(a) * 1.9;
    const z = Math.sin(a) * 1.45 - 0.1;
    const p: Place = {
      x,
      z,
      g: k.surface(x, z, 'point'),
      s: 0.6 + 0.2 * hash(i, seed, 232),
      c: pick(LOOKS.bright.coral, hash(i, seed, 233)),
      r: n => hash(n, i + seed, 234),
    };
    if (i % 2) stag(k, p, {}, 4);
    else tuft(k, p, LOOKS.bright.weed);
  }
  home(k, 'clam', 3, 1.5, 3);
  k.mark('loot', 0, g + 0.5, 0.3);
});

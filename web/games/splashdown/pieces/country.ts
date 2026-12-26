// A whole country's land in one piece: any coast, slope, cliff and river, a metre at a time. Splashdown's island stands
// on one, drawn by scripts/splashdown-island/land.mjs.
import { hash } from '../../../engine/kit.ts';
import { colour, data, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
/**
 * Packs rows of whole numbers for `drawn-land`: how each differs from the one north of it, as runs of `count` and
 * `change`.
 */
export function pack(rows: ArrayLike<number>[]): string[] {
  const n = (v: number): string => {
    let s = '';
    do {
      s = DIGITS[(v % 31) + (s ? 31 : 0)] + s;
      v = Math.floor(v / 31);
    } while (v);
    return s;
  };
  return rows.map((row, k) => {
    let out = '';
    for (let i = 0; i < row.length;) {
      const at = (j: number) => row[j] - (k ? rows[k - 1][j] : 0);
      const v = at(i);
      let j = i + 1;
      while (j < row.length && at(j) === v) j++;
      out += n(j - i) + n(v < 0 ? -v * 2 - 1 : v * 2);
      i = j;
    }
    return out;
  });
}
export function unpack(rows: readonly string[], w: number): Int16Array {
  const out = new Int16Array(rows.length * w);
  rows.forEach((s, k) => {
    let p = 0;
    let i = 0;
    // A digit of 31 or more has another after it.
    const next = () => {
      let v = 0;
      for (;;) {
        const q = DIGITS.indexOf(s[p++]);
        if (q < 0) throw new Error('This land is written wrongly');
        v = v * 31 + (q % 31);
        if (q < 31) return v;
      }
    };
    while (p < s.length) {
      const n = next();
      const z = next();
      const v = z % 2 ? -(z + 1) / 2 : z / 2;
      for (const e = Math.min(w, i + n); i < e; i++) out[k * w + i] = v + (k ? out[(k - 1) * w + i] : 0);
    }
  });
  return out;
}
/**
 * Land drawn a column at a time, round its middle, `w` across. It is the whole of a map's land, so no other landform
 * goes with it.
 * `heights` are in half metres and `cover` is which of `colours` each column is, 0 for the map's own grass, both
 * packed. Slopes up to half
 * a metre a metre are the lie of the land, and anything steeper is a cliff of its soil. `water` is still water, x0, z0,
 * x1, z1 and its
 * height, or running water with which way it runs and how far off its middle that is. `falls` are white water from one
 * level to the next:
 * middle, w, d, top and height. `rock` marks the columns, packed too, whose cliffs show layers of `strata`, each `bed`
 * metres thick,
 * level all over the map as real ones are. Those marked 2 are plain `snow` down their sides, and those marked 3 are
 * layers of `stone`.
 */
piece(
  'Landforms',
  'ground',
  'Drawn land',
  {
    w: num(8, 2, 1000, 2),
    heights: data(),
    cover: data(),
    colours: data(),
    water: data(),
    falls: data(),
    foam: colour('#f4fdff'),
    rock: data(),
    strata: data(),
    stone: data(),
    bed: num(1.5, 0.5, 6, 0.5),
    snow: colour('#e8eff7'),
  },
  (k, v) => {
    const { w } = v;
    const heights = v.heights as string[];
    const d = heights.length;
    if (!d) return;
    const h = unpack(heights, w);
    const cover = unpack(v.cover as string[], w);
    const colours = v.colours as string[];
    const hw = w / 2;
    const hd = d / 2;
    k.form(
      0,
      (x, z, was) => {
        const i = Math.floor(x + hw);
        const j = Math.floor(z + hd);
        return i < 0 || j < 0 || i >= w || j >= d ? was : Math.max(0, h[j * w + i] / 2);
      },
      [-hw, -hd, hw, hd],
    );
    for (let j = 0; j < d; j++) {
      for (let i = 0; i < w; i++) {
        const c = j * w + i;
        const x = i - hw;
        const z = j - hd;
        const y = h[c] / 2;
        if (k.surface(x, z) !== y) k.dig(x, z, x + 1, z + 1, y);
        if (cover[c]) k.tint(x, z, x + 1, z + 1, colours[cover[c] - 1]);
      }
    }
    for (const [x0, z0, x1, z1, y, dx, dz, off] of v.water as number[][])
      k.water(x0, z0, x1, z1, y, dx === undefined ? undefined : [dx, dz, off]);
    for (const [x, z, a, b, y, t] of v.falls as number[][])
      k.deco(a, t, b, v.foam, x, y, z, { breeze: 0.1 + 0.2 * hash(x, z) });
    if (!v.rock.length) return;
    // Thin sheets over the faces of a cliff, each as long as the face goes on at the same heights.
    const rock = unpack(v.rock as string[], w);
    const strata = v.strata as string[];
    const stone = v.stone as string[];
    const T = 0.06;
    const IN = 0.35;
    const LEAST = [0, 2, 1, 3];
    const face = (c: number, n: number) =>
      rock[c] && n >= 0 && n < h.length && h[c] - h[n] >= LEAST[rock[c]]
        ? (h[c] * 1000 + Math.max(h[n], -4) + 100) * 4 + rock[c]
        : 0;
    const sheet = (key: number, put: (y0: number, y1: number, c: string) => void) => {
      const kind = key % 4;
      const k2 = (key - kind) / 4;
      const of = kind === 3 ? stone : strata;
      const top = Math.floor(k2 / 1000) / 2 - IN;
      const low = ((k2 % 1000) - 100) / 2;
      if (kind === 2) {
        put(low, top, v.snow);
        return;
      }
      const bed = kind === 3 ? v.bed * 2 : v.bed;
      for (let y = low; y < top;) {
        const i = Math.floor(y / bed + 1e-6);
        const to = Math.min(top, (i + 1) * bed);
        put(y, to, of[((i % of.length) + of.length) % of.length]);
        y = to;
      }
    };
    for (const s of [-1, 1]) {
      for (let j = 0; j < d; j++) {
        for (let i = 0; i < w;) {
          const c = j * w + i;
          const key = face(c, c + s * w);
          let e = i + 1;
          if (key) {
            while (e < w && face(c + e - i, c + e - i + s * w) === key) e++;
            const z = j - hd + (s > 0 ? 1 : 0);
            sheet(key, (y0, y1, q) => k.deco(e - i, y1 - y0, T, q, (i + e) / 2 - hw, y0, z + (s * T) / 2));
          }
          i = e;
        }
      }
      for (let i = 0; i < w; i++) {
        for (let j = 0; j < d;) {
          const at = (r: number) => (i + s < 0 || i + s >= w ? 0 : face(r * w + i, r * w + i + s));
          const key = at(j);
          let e = j + 1;
          if (key) {
            while (e < d && at(e) === key) e++;
            const x = i - hw + (s > 0 ? 1 : 0);
            sheet(key, (y0, y1, q) => k.deco(T, y1 - y0, e - j, q, x + (s * T) / 2, y0, (j + e) / 2 - hd));
          }
          j = e;
        }
      }
    }
  },
);

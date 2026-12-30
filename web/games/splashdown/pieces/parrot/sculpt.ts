// Carving big shapes out of blocks: a rule says what is where, and as few boxes as cover it are put down.
import { hash, type Kit } from '../../../../engine/kit.ts';

export { hash };
export type Range = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Rows of numbers by their first, read off anywhere between: how wide something is at each height, say. */
export function table(rows: readonly (readonly number[])[]) {
  return (at: number): number[] => {
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < at) i++;
    const [a, b] = [rows[i - 1], rows[i]];
    const t = smooth(0, 1, (at - a[0]) / (b[0] - a[0]));
    return a.slice(1).map((v, j) => lerp(v, b[j + 1], t));
  };
}

const HIDDEN = 1;
/**
 * Fills a range with blocks of the size `cell`. `at` is asked about the middle of each and gives its colour, or '' for
 * none. Nobody is meant to stand on it, except on blocks whose colour ends in '!'. What is walled in on all sides goes
 * along with whatever is beside it, whatever colour that is.
 */
export function sculpt(
  k: Kit,
  [x0, y0, z0, x1, y1, z1]: Range,
  [cx, cy, cz]: readonly [number, number, number],
  at: (x: number, y: number, z: number) => string,
) {
  const nx = Math.round((x1 - x0) / cx);
  const ny = Math.round((y1 - y0) / cy);
  const nz = Math.round((z1 - z0) / cz);
  const names = ['', ''];
  const ids = new Map<string, number>();
  const cells = new Uint16Array(nx * ny * nz);
  const of = (i: number, j: number, l: number) => (j * nz + l) * nx + i;
  for (let j = 0; j < ny; j++) {
    for (let l = 0; l < nz; l++) {
      for (let i = 0; i < nx; i++) {
        const c = at(x0 + (i + 0.5) * cx, y0 + (j + 0.5) * cy, z0 + (l + 0.5) * cz);
        if (!c) continue;
        let n = ids.get(c);
        if (n === undefined) {
          n = names.push(c) - 1;
          ids.set(c, n);
        }
        cells[of(i, j, l)] = n;
      }
    }
  }
  const full = cells.slice();
  for (let j = 1; j < ny - 1; j++) {
    for (let l = 1; l < nz - 1; l++) {
      for (let i = 1; i < nx - 1; i++) {
        const n = of(i, j, l);
        if (
          full[n] &&
          full[n - 1] &&
          full[n + 1] &&
          full[n - nx] &&
          full[n + nx] &&
          full[n - nx * nz] &&
          full[n + nx * nz]
        )
          cells[n] = HIDDEN;
      }
    }
  }
  const done = new Uint8Array(cells.length);
  for (let j = 0; j < ny; j++) {
    for (let l = 0; l < nz; l++) {
      for (let i = 0; i < nx; i++) {
        const n = of(i, j, l);
        const is = cells[n];
        if (is <= HIDDEN || done[n]) continue;
        const ok = (a: number, b: number, c: number) => {
          const m = of(a, b, c);
          return !done[m] && (cells[m] === is || cells[m] === HIDDEN);
        };
        let i1 = i + 1;
        while (i1 < nx && ok(i1, j, l)) i1++;
        let l1 = l + 1;
        const row = (b: number, c: number) => {
          for (let a = i; a < i1; a++) if (!ok(a, b, c)) return false;
          return true;
        };
        while (l1 < nz && row(j, l1)) l1++;
        let j1 = j + 1;
        const sheet = (b: number) => {
          for (let c = l; c < l1; c++) if (!row(b, c)) return false;
          return true;
        };
        while (j1 < ny && sheet(j1)) j1++;
        for (let b = j; b < j1; b++) {
          for (let c = l; c < l1; c++) for (let a = i; a < i1; a++) done[of(a, b, c)] = 1;
        }
        const name = names[is];
        const walk = name.endsWith('!');
        k.span(
          x0 + i * cx,
          y0 + j * cy,
          z0 + l * cz,
          x0 + i1 * cx,
          y0 + j1 * cy,
          z0 + l1 * cz,
          walk ? name.slice(0, -1) : name,
          walk ? {} : { off: true },
        );
      }
    }
  }
}

/** Steps one after another between two heights round a middle, each a box down to `deep` under itself. */
export function spiral(
  k: Kit,
  o: {
    x?: number;
    z?: number;
    r: number;
    r1?: number;
    w: number;
    from: number;
    to: number;
    y0: number;
    y1: number;
    c: readonly string[];
    deep?: number;
  },
) {
  const { x = 0, z = 0, r, r1 = r, w, from, to, y0, y1, c, deep = 0.5 } = o;
  const n = Math.max(1, Math.round(Math.abs(y1 - y0) / 0.5));
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 1) * (y1 - y0)) / n;
    const long = (Math.abs(to - from) * r) / n;
    // Two squares to a step, so that there is floor all the way round a bend.
    for (const h of [0.25, 0.75]) {
      const a = from + ((to - from) * (i + h)) / n;
      const s = Math.max(w * 0.92, long * 0.8);
      const q = lerp(r, r1, ((i + h) / n) ** 3);
      k.box(s, deep, s, c[i % c.length], x + q * Math.cos(a), y - deep - (h > 0.5 ? 0.004 : 0), z + q * Math.sin(a));
    }
  }
}

// The island as an animal knows it, a metre at a time: how high the ground is, how much room there is over and around
// it, what grows on it and where water stands.
// The server finds ways over it and browsers stand feet on it, from the same world, so both know the same ground. Made
// once for each world.
import { watersAt, type World } from '../../../engine/world.ts';
import { inTheWay } from '../railway/line.ts';

/** What the ground is made of. */
export const OTHER = 0;
export const GRASS = 1;
export const WOODS = 2;
export const ROCK = 3;
export const SNOW = 4;
export const SAND = 5;
export const DESERT = 6;
const CAPS: Record<string, number> = {
  '#8fcb57': GRASS,
  '#8dc958': GRASS,
  '#84c050': GRASS,
  '#74b54c': GRASS,
  '#97b565': GRASS,
  '#b9c572': GRASS,
  '#628f48': WOODS,
  '#6fa24c': WOODS,
  '#7d9a4a': WOODS,
  '#8f6b45': WOODS,
  '#8e929c': ROCK,
  '#787d89': ROCK,
  '#9a9ea8': ROCK,
  '#b9b4a8': ROCK,
  '#6c717c': ROCK,
  '#b4b2ae': ROCK,
  '#c6c4be': ROCK,
  '#a8a67c': ROCK,
  '#f4f8fc': SNOW,
  '#dfe9f3': SNOW,
  '#f0d9a0': SAND,
  '#e6cb8e': SAND,
  '#d8c08a': SAND,
  '#e2a86a': DESERT,
  '#efcb98': DESERT,
  '#bd6038': DESERT,
  '#cb7246': DESERT,
  '#cdbd72': DESERT,
  '#b9b56c': DESERT,
};
/** Nothing stands over a floor in here, as far as anyone looks up. */
const OPEN = 255;
/** How far a floor may be raised by what lies on the ground, in metres: a log, a doorstep, a plank. */
const LITTLE = 0.65;
/** The most of one step an animal's own ground may differ from the next metre's before it is an edge. */
export const EDGE = 0.6;
/** How far from anything in the way is looked, in metres. */
const WIDEST = 6;

export type Land = {
  w: number;
  d: number;
  /** How high the floor of each metre is, row by row from the northwest corner as in the world's terrain. */ y: Float32Array;
  /** Clear space over it, in tenths of a metre, up to OPEN. */ head: Uint8Array;
  /** How many metres it is to the nearest wall, trunk or edge, or to the railway: 0 on one. */ wide: Uint8Array;
  /** The same with the railway only as so much ground, for whatever somebody takes across it. */ open: Uint8Array;
  /** How high water stands there, or far below everything where there is none. */ water: Float32Array;
  /** What it is made of. */ of: Uint8Array;
  /** 1 where something tall grows that can be walked through, such as corn. */ thick: Uint8Array;
};
const DRY = -1000;

const known = new WeakMap<object, Land>();
export function landOf(w: World): Land {
  // Copies of a world share its grid, and one with visitors on it has another of its own.
  let l = known.get(w.grid);
  if (!l) {
    l =
      w.under && w.under.grid !== w.grid && w.boxes.length >= w.under.boxes.length
        ? patch(w, landOf(w.under))
        : survey(w);
    known.set(w.grid, l);
  }
  return l;
}
/** Updates only the cells touched by boxes added on top of `w.under`, leaving the rest of `base` as it is. */
function patch(w: World, base: Land): Land {
  const W = w.w;
  const D = w.d;
  const hw = W / 2;
  const hd = D / 2;
  const { start, ids, b } = w.grid;
  const { h } = w.terrain;
  const from = w.under!.boxes.length;
  const y = base.y.slice();
  const head = base.head.slice();
  const wide = base.wide.slice();
  const open = base.open.slice();
  const water = base.water.slice();
  const thick = base.thick.slice();
  const rects: [x0: number, z0: number, x1: number, z1: number][] = [];
  for (let i = from; i < w.boxes.length; i++) {
    const o = w.boxes[i];
    if ((o.deco || o.hide) && !o.form) {
      const x = Math.floor((o.x0 + o.x1 + W) / 2);
      const z = Math.floor((o.z0 + o.z1 + D) / 2);
      const c = z * W + x;
      if (x >= 0 && z >= 0 && x < W && z < D && o.y0 < h[c] + 1.2 && o.y1 > h[c] + 1.1) thick[c] = 1;
    }
    if (o.deco) continue;
    const x0 = Math.max(0, Math.floor(o.x0 + hw - 0.01));
    const x1 = Math.min(W - 1, Math.floor(o.x1 + hw + 0.01));
    const z0 = Math.max(0, Math.floor(o.z0 + hd - 0.01));
    const z1 = Math.min(D - 1, Math.floor(o.z1 + hd + 0.01));
    if (x0 > x1 || z0 > z1) continue;
    rects.push([x0, z0, x1, z1]);
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const c = z * W + x;
        let top = h[c];
        let over = Infinity;
        for (let go = 0; go < 2; go++) {
          for (let j = start[c]; j < start[c + 1]; j++) {
            const p = ids[j] * 6;
            const y1 = b[p + 4];
            if (b[p + 1] <= top + 0.3 && y1 > top && y1 <= h[c] + LITTLE) top = y1;
          }
        }
        for (let j = start[c]; j < start[c + 1]; j++) {
          const p = ids[j] * 6;
          if (b[p + 4] > top + 0.02 && b[p + 1] < over) over = b[p + 1];
        }
        y[c] = top;
        head[c] = Math.max(0, Math.min(OPEN, Math.floor((over - top) * 10 + 0.001)));
        let wy = DRY;
        for (const q of watersAt(w, x + 0.5 - hw, z + 0.5 - hd)) {
          if (
            x >= Math.floor(q.x0 + hw) &&
            x < q.x1 + hw &&
            z >= Math.floor(q.z0 + hd) &&
            z < q.z1 + hd &&
            top < q.y &&
            q.y > wy &&
            (q.deep || top > q.y - 1.5)
          )
            wy = q.y;
        }
        water[c] = wy;
      }
    }
  }
  if (w.water !== w.under!.water) {
    const oldW = w.under!.water;
    const changedWater = w.water.filter((q, i) => q !== oldW[i]).concat(oldW.filter((q, i) => q !== w.water[i]));
    for (const q of changedWater) {
      const x0 = Math.max(0, Math.floor(q.x0 + hw));
      const x1 = Math.min(W - 1, Math.ceil(q.x1 + hw) - 1);
      const z0 = Math.max(0, Math.floor(q.z0 + hd));
      const z1 = Math.min(D - 1, Math.ceil(q.z1 + hd) - 1);
      if (x0 > x1 || z0 > z1) continue;
      rects.push([x0, z0, x1, z1]);
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const c = z * W + x;
          const top = y[c];
          let wy = DRY;
          for (const p of watersAt(w, x + 0.5 - hw, z + 0.5 - hd)) {
            if (
              x >= Math.floor(p.x0 + hw) &&
              x < p.x1 + hw &&
              z >= Math.floor(p.z0 + hd) &&
              z < p.z1 + hd &&
              top < p.y &&
              p.y > wy &&
              (p.deep || top > p.y - 1.5)
            )
              wy = p.y;
          }
          water[c] = wy;
        }
      }
    }
  }
  const pad = WIDEST + 1;
  // Merge overlapping padded rects so overlapping boxes are only reset and spread once, with exact results.
  const merged: [x0: number, z0: number, x1: number, z1: number][] = [];
  for (const [rx0, rz0, rx1, rz1] of rects) {
    let x0 = Math.max(0, rx0 - pad);
    let z0 = Math.max(0, rz0 - pad);
    let x1 = Math.min(W - 1, rx1 + pad);
    let z1 = Math.min(D - 1, rz1 + pad);
    for (let i = merged.length - 1; i >= 0; i--) {
      const m = merged[i];
      if (x0 <= m[2] + 1 && x1 >= m[0] - 1 && z0 <= m[3] + 1 && z1 >= m[1] - 1) {
        if (m[0] < x0) x0 = m[0];
        if (m[1] < z0) z0 = m[1];
        if (m[2] > x1) x1 = m[2];
        if (m[3] > z1) z1 = m[3];
        merged.splice(i, 1);
      }
    }
    merged.push([x0, z0, x1, z1]);
  }
  for (const [x0, z0, x1, z1] of merged) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const c = z * W + x;
        const edge = (o: number) => Math.abs(y[o] - y[c]) > EDGE && !(water[c] > y[c] && water[o] > y[o]);
        const blocked =
          x === 0 ||
          z === 0 ||
          x === W - 1 ||
          z === D - 1 ||
          head[c] < 22 ||
          edge(c - 1) ||
          edge(c + 1) ||
          edge(c - W) ||
          edge(c + W);
        open[c] = blocked ? 0 : WIDEST;
        wide[c] = blocked || inTheWay(x + 0.5 - hw, y[c], z + 0.5 - hd) ? 0 : WIDEST;
      }
    }
    spreadRect(wide, W, Math.max(1, x0), Math.max(1, z0), Math.min(W - 2, x1), Math.min(D - 2, z1));
    spreadRect(open, W, Math.max(1, x0), Math.max(1, z0), Math.min(W - 2, x1), Math.min(D - 2, z1));
  }
  return { w: W, d: D, y, head, wide, open, water, of: base.of, thick };
}
function spreadRect(wide: Uint8Array, W: number, x0: number, z0: number, x1: number, z1: number): void {
  const near = (c: number, o: number) => {
    if (wide[o] + 1 < wide[c]) wide[c] = wide[o] + 1;
  };
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      const c = z * W + x;
      near(c, c - 1);
      near(c, c - W);
      near(c, c - W - 1);
      near(c, c - W + 1);
    }
  }
  for (let z = z1; z >= z0; z--) {
    for (let x = x1; x >= x0; x--) {
      const c = z * W + x;
      near(c, c + 1);
      near(c, c + W);
      near(c, c + W + 1);
      near(c, c + W - 1);
    }
  }
}
function survey(w: World): Land {
  const W = w.w;
  const D = w.d;
  const n = W * D;
  const { start, ids, b } = w.grid;
  const { h, cap } = w.terrain;
  const y = new Float32Array(n);
  const head = new Uint8Array(n);
  const wide = new Uint8Array(n).fill(WIDEST);
  const water = new Float32Array(n).fill(DRY);
  const of = new Uint8Array(n);
  const thick = new Uint8Array(n);
  for (const o of w.boxes) {
    if ((!o.deco && !o.hide) || o.form) continue;
    const x = Math.floor((o.x0 + o.x1 + W) / 2);
    const z = Math.floor((o.z0 + o.z1 + D) / 2);
    const c = z * W + x;
    if (x >= 0 && z >= 0 && x < W && z < D && o.y0 < h[c] + 1.2 && o.y1 > h[c] + 1.1) thick[c] = 1;
  }
  for (let c = 0; c < n; c++) {
    let top = h[c];
    let over = Infinity;
    // Twice over, as one thing may lie on another.
    for (let go = 0; go < 2; go++) {
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        const y1 = b[o + 4];
        if (b[o + 1] <= top + 0.3 && y1 > top && y1 <= h[c] + LITTLE) top = y1;
      }
    }
    for (let j = start[c]; j < start[c + 1]; j++) {
      const o = ids[j] * 6;
      if (b[o + 4] > top + 0.02 && b[o + 1] < over) over = b[o + 1];
    }
    y[c] = top;
    head[c] = Math.max(0, Math.min(OPEN, Math.floor((over - top) * 10 + 0.001)));
    of[c] = CAPS[cap[c]] ?? OTHER;
  }
  for (const q of w.water) {
    for (let z = Math.max(0, Math.floor(q.z0 + D / 2)); z < Math.min(D, q.z1 + D / 2); z++) {
      for (let x = Math.max(0, Math.floor(q.x0 + W / 2)); x < Math.min(W, q.x1 + W / 2); x++) {
        const c = z * W + x;
        if (y[c] < q.y && q.y > water[c] && (q.deep || y[c] > q.y - 1.5)) water[c] = q.y;
      }
    }
  }
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const c = z * W + x;
      // Under water a drop is only deeper water.
      const edge = (o: number) => Math.abs(y[o] - y[c]) > EDGE && !(water[c] > y[c] && water[o] > y[o]);
      if (
        x === 0 ||
        z === 0 ||
        x === W - 1 ||
        z === D - 1 ||
        head[c] < 22 ||
        edge(c - 1) ||
        edge(c + 1) ||
        edge(c - W) ||
        edge(c + W)
      )
        wide[c] = 0;
    }
  }
  const open = wide.slice();
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      if (inTheWay(x + 0.5 - W / 2, y[z * W + x], z + 0.5 - D / 2)) wide[z * W + x] = 0;
    }
  }
  spread(wide, W, D);
  spread(open, W, D);
  return { w: W, d: D, y, head, wide, open, water, of, thick };
}
/** Down and back up again, each metre one further from the nearest thing than its nearest neighbour. */
function spread(wide: Uint8Array, W: number, D: number): void {
  const near = (c: number, o: number) => {
    if (wide[o] + 1 < wide[c]) wide[c] = wide[o] + 1;
  };
  for (let z = 1; z < D - 1; z++) {
    for (let x = 1; x < W - 1; x++) {
      const c = z * W + x;
      near(c, c - 1);
      near(c, c - W);
      near(c, c - W - 1);
      near(c, c - W + 1);
    }
  }
  for (let z = D - 2; z > 0; z--) {
    for (let x = W - 2; x > 0; x--) {
      const c = z * W + x;
      near(c, c + 1);
      near(c, c + W);
      near(c, c + W + 1);
      near(c, c + W - 1);
    }
  }
}

/**
 * The same land with more standing on it, to plan ways round: each at x, z and so many metres to every side. Where the
 * ground is stays the same, so that nobody else need know.
 */
export function around(
  l: Land,
  things: Iterable<readonly [x: number, z: number, r: number, ...rest: number[]]>,
  but: (x: number, z: number) => boolean,
): Land {
  const wide = l.wide.slice();
  const head = l.head.slice();
  for (const [x, z, r] of things) {
    if (but(x, z)) continue;
    for (let k = -WIDEST; k <= WIDEST; k++) {
      for (let i = -WIDEST; i <= WIDEST; i++) {
        const c = cellAt(l, x + i, z + k);
        if (c < 0) continue;
        // From the nearest edge of that metre to the nearest of what stands there.
        const dx = Math.max(0, Math.abs(Math.floor(x + i) + 0.5 - x) - 0.5);
        const dz = Math.max(0, Math.abs(Math.floor(z + k) + 0.5 - z) - 0.5);
        const n = Math.max(0, Math.ceil(Math.sqrt(dx * dx + dz * dz) - r));
        if (n < wide[c]) wide[c] = n;
        if (!n) head[c] = 0;
      }
    }
  }
  return { ...l, wide, head };
}

/** Which metre a place is in, or -1 off the island. */
export function cellAt(l: Land, x: number, z: number): number {
  const i = Math.floor(x + l.w / 2);
  const k = Math.floor(z + l.d / 2);
  return i < 0 || k < 0 || i >= l.w || k >= l.d ? -1 : k * l.w + i;
}
export const floorAt = (l: Land, x: number, z: number): number => {
  const c = cellAt(l, x, z);
  return c < 0 ? 0 : l.y[c];
};
/** How deep water is there, or 0 where it is dry. */
export const depthAt = (l: Land, c: number): number => (c < 0 ? 0 : Math.max(0, l.water[c] - l.y[c]));

/**
 * What an animal needs of the ground: metres to each side, tenths of a metre overhead, how high a step it takes, and
 * how deep it wades. One that swims keeps `float` metres of itself under water and may go anywhere there is some, or
 * only where it is `least` metres deep. One with `rails` goes over the railway, which nothing does by itself.
 */
export type Needs = {
  wide: number;
  tall: number;
  step: number;
  wade: number;
  float?: number;
  least?: number;
  rails?: boolean;
};
export const can = (l: Land, n: Needs, c: number): boolean =>
  c >= 0 &&
  l.head[c] >= n.tall &&
  (n.rails ? l.open : l.wide)[c] >= n.wide &&
  (n.float !== undefined ? n.least === undefined || depthAt(l, c) >= n.least : depthAt(l, c) <= n.wade);
/** Where its feet or its belly are there. */
export function restAt(l: Land, n: Needs, x: number, z: number): number {
  const c = cellAt(l, x, z);
  if (c < 0) return 0;
  const y = l.y[c];
  return n.float !== undefined && l.water[c] - n.float > y ? l.water[c] - n.float : y;
}
/**
 * How far of the way from one place straight to another it can walk, 0 to 1, looking at every metre the line so much as
 * touches.
 */
export function walks(l: Land, n: Needs, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const sx = dx > 0 ? 1 : -1;
  const sz = dz > 0 ? 1 : -1;
  const tx = dx ? 1 / Math.abs(dx) : Infinity;
  const tz = dz ? 1 / Math.abs(dz) : Infinity;
  const endx = Math.floor(x1);
  const endz = Math.floor(z1);
  let i = Math.floor(x0);
  let k = Math.floor(z0);
  let nx = dx ? (sx > 0 ? i + 1 - x0 : x0 - i) * tx : Infinity;
  let nz = dz ? (sz > 0 ? k + 1 - z0 : z0 - k) * tz : Infinity;
  let y = restAt(l, n, x0, z0);
  // One line of metres after another until the one it ends in, which on the very line between two is the one to the
  // south or east of it.
  while (i !== endx || k !== endz) {
    const east = k === endz || (i !== endx && nx < nz);
    const t = east ? nx : nz;
    if (east) {
      i += sx;
      nx += tx;
    } else {
      k += sz;
      nz += tz;
    }
    const next = restAt(l, n, i + 0.5, k + 0.5);
    if (!can(l, n, cellAt(l, i + 0.5, k + 0.5)) || Math.abs(next - y) > n.step)
      return Math.max(0, t - 0.02 * Math.min(tx, tz));
    y = next;
  }
  return 1;
}
/** A place in tenths of a metre, as acts have it (way.ts), rounded without ever leaving the metre it is in. */
export const tenths = (at: number): number => {
  const n = Math.round(at * 10);
  return Math.floor(n / 10) === Math.floor(at) ? n : Math.floor(at) * 10 + 9;
};

// ---- Further than a straight line

/** How many metres across the ground looked at for a way round is, and how many of them are looked at. */
const SPAN = 112;
const MOST = 3600;
const from = new Int32Array(SPAN * SPAN);
const cost = new Float32Array(SPAN * SPAN);
const heap = new Int32Array(MOST * 8 + 8);
const rank = new Float32Array(MOST * 8 + 8);
/**
 * Of each metre looked at, which search last came to it, which last worked out whether it can be stood on, and that:
 * how high, or NaN if it can't. Older than this search, they count for nothing, so nothing has to be cleared for each.
 */
const come = new Uint32Array(SPAN * SPAN);
const felt = new Uint32Array(SPAN * SPAN);
const foot = new Float64Array(SPAN * SPAN);
let search = 0;
const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DZ = [0, 0, 1, -1, 1, -1, 1, -1];
/**
 * The corners of a way there, the last of them the place itself, or null if there is none near by. At most `most` of
 * them.
 */
export function route(l: Land, n: Needs, x0: number, z0: number, x1: number, z1: number, most = 8): number[] | null {
  if (walks(l, n, x0, z0, x1, z1) === 1) return [x1, z1];
  const ox = Math.floor((x0 + x1) / 2 + l.w / 2) - SPAN / 2;
  const oz = Math.floor((z0 + z1) / 2 + l.d / 2) - SPAN / 2;
  const sx = Math.floor(x0 + l.w / 2) - ox;
  const sz = Math.floor(z0 + l.d / 2) - oz;
  const gx = Math.floor(x1 + l.w / 2) - ox;
  const gz = Math.floor(z1 + l.d / 2) - oz;
  if (sx < 1 || sz < 1 || gx < 1 || gz < 1 || sx > SPAN - 2 || sz > SPAN - 2 || gx > SPAN - 2 || gz > SPAN - 2)
    return null;
  const goal = gz * SPAN + gx;
  const first = sz * SPAN + sx;
  const { w: W, d: D, y: floor, water } = l;
  const float = n.float ?? 0;
  const swims = n.float !== undefined;
  const step = n.step;
  const cell = (i: number) => {
    const x = (i % SPAN) + ox;
    const z = ((i / SPAN) | 0) + oz;
    return x < 0 || z < 0 || x >= W || z >= D ? -1 : z * W + x;
  };
  if (!can(l, n, cell(goal))) return null;
  if (++search > 0xfffffff0) {
    come.fill(0);
    felt.fill(0);
    search = 1;
  }
  const now = search;
  const heightOf = (c: number) => (swims && water[c] - float > floor[c] ? water[c] - float : floor[c]);
  const feel = (i: number) => {
    felt[i] = now;
    const c = cell(i);
    return (foot[i] = can(l, n, c) ? heightOf(c) : NaN);
  };
  let size = 0;
  const push = (i: number, r: number) => {
    let a = size++;
    while (a) {
      const p = (a - 1) >> 1;
      if (rank[p] <= r) break;
      heap[a] = heap[p];
      rank[a] = rank[p];
      a = p;
    }
    heap[a] = i;
    rank[a] = r;
  };
  const pop = () => {
    const top = heap[0];
    const i = heap[--size];
    const r = rank[size];
    let a = 0;
    for (;;) {
      let k = a * 2 + 1;
      if (k >= size) break;
      if (k + 1 < size && rank[k + 1] < rank[k]) k++;
      if (rank[k] >= r) break;
      heap[a] = heap[k];
      rank[a] = rank[k];
      a = k;
    }
    heap[a] = i;
    rank[a] = r;
    return top;
  };
  const left = (x: number, z: number) => {
    const a = x > gx ? x - gx : gx - x;
    const b = z > gz ? z - gz : gz - z;
    return a > b ? a + 0.42 * b : b + 0.42 * a;
  };
  cost[first] = 0;
  from[first] = -1;
  come[first] = now;
  push(first, left(sx, sz));
  for (let seen = 0; size && seen < MOST; seen++) {
    const i = pop();
    if (i === goal) break;
    // Where it sets off from may be somewhere it couldn't go.
    const x = i % SPAN;
    const z = (i / SPAN) | 0;
    const here = i === first ? heightOf(cell(i)) : foot[i];
    const so = cost[i];
    for (let a = 0; a < 8; a++) {
      const dx = DX[a];
      const dz = DZ[a];
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 1 || nz < 1 || nx > SPAN - 2 || nz > SPAN - 2) continue;
      const j = nz * SPAN + nx;
      const all = so + (a < 4 ? 1 : 1.42);
      if (come[j] === now && all >= cost[j]) continue;
      // Where it can't stand is NaN, which is within a step of nothing.
      const h = felt[j] === now ? foot[j] : feel(j);
      if (!(Math.abs(h - here) <= step)) continue;
      // Not across a corner, nor past one that is a step too high or too low for it: setting off from anywhere but the
      // middle of a metre, it goes over one of the two beside it.
      if (a > 3) {
        const p = i + dx;
        const q = i + dz * SPAN;
        const b = felt[p] === now ? foot[p] : feel(p);
        if (!(Math.abs(b - here) <= step && Math.abs(b - h) <= step)) continue;
        const c = felt[q] === now ? foot[q] : feel(q);
        if (!(Math.abs(c - here) <= step && Math.abs(c - h) <= step)) continue;
      }
      cost[j] = all;
      from[j] = i;
      come[j] = now;
      push(j, all + left(nx, nz));
    }
  }
  if (come[goal] !== now) return null;
  const back: number[] = [];
  for (let i = goal; i >= 0; i = from[i]) back.push(i);
  back.reverse();
  // Pulled tight: from each corner straight to the furthest metre it can walk to.
  const out: number[] = [];
  const at = (i: number): [number, number] =>
    i === back.length - 1
      ? [x1, z1]
      : [(back[i] % SPAN) + ox + 0.5 - l.w / 2, Math.floor(back[i] / SPAN) + oz + 0.5 - l.d / 2];
  let x = x0;
  let z = z0;
  for (let i = 0; i < back.length - 1;) {
    let next = i + 1;
    for (let far = Math.min(back.length - 1, i + 40); far > next; far -= far - next > 8 ? 4 : 1) {
      const [tx, tz] = at(far);
      if (walks(l, n, x, z, tx, tz) === 1) {
        next = far;
        break;
      }
    }
    [x, z] = at(next);
    out.push(x, z);
    i = next;
    if (out.length >= most * 2) break;
  }
  return out;
}

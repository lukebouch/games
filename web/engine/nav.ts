// Works out where feet can get to, with the real limits of physics.ts. Robots find their way with it, and tests check
// the maps with it. It is slow work, so a match does it in slices.
import * as G from './numbers.ts';
import * as K from './control.ts';
import { airy, AFLOAT, type Base, isLarge, type Ladder, liftAt, lieAt, overlaps, type World } from './world.ts';
import { type Body, fits } from './body.ts';

export type Move = 'walk' | 'jump' | 'drop' | 'ladder' | 'leap' | 'lift';
const MOVES: Move[] = ['walk', 'jump', 'drop', 'ladder', 'leap', 'lift'];
const WALK = 0;
const HOP = 1;
const DROP = 2;
const LADDER = 3;
const LEAP = 4;
const LIFT = 5;
/** Standing places on a grid, and the ways between them: those out of i are to[first[i]] to to[first[i + 1] - 1]. */
export type Nav = {
  world: World;
  cell: number;
  nx: number;
  nz: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  /** Only room to crouch, only meant as scenery, and in water deep enough to wade. */
  low: Uint8Array;
  off: Uint8Array;
  wet: Uint8Array;
  /** Nodes of a grid column, lowest first: column[c] to column[c + 1] - 1. */
  column: Int32Array;
  first: Int32Array;
  to: Int32Array;
  kind: Uint8Array;
  cost: Float64Array;
  via: Int32Array;
  /** Only by crouching. */
  duck: Uint8Array;
  /**
   * For one match with more on its map than the map has: the map's own nav, all of whose ways this one shares, and
   * which of its places are built over (nav.ts over).
   */
  of?: Nav;
  shut?: Uint8Array;
};
const R = G.HALF;
const E = 1e-4;
const EPS = 1e-6;
/** How much dearer a step in water is than one on dry ground. */
const WADING = 2.5;
const lim = (v: number, hi: number) => (v < 0 ? 0 : v > hi ? hi : v);

/** How high deep water stands over each metre of the field, or nothing where no water is deep. */
function drownedCells(w: World): Float32Array | null {
  if (!w.water.some(q => q.deep)) return null;
  const top = new Float32Array(w.w * w.d).fill(-Infinity);
  for (const q of w.water) {
    if (q.deep) {
      for (let z = Math.max(0, q.z0 + w.d / 2); z < Math.min(w.d, q.z1 + w.d / 2); z++) {
        for (let x = Math.max(0, q.x0 + w.w / 2); x < Math.min(w.w, q.x1 + w.w / 2); x++) {
          const c = Math.floor(z) * w.w + Math.floor(x);
          if (w.terrain.h[c] < q.y) top[c] = q.y;
        }
      }
    }
  }
  return top;
}
const drowned = (top: Float32Array, w: World, x: number, y: number, z: number) => {
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return i >= 0 && k >= 0 && i < w.w && k < w.d && top[k * w.w + i] - y > AFLOAT && !airy(w, x, y + 0.01, z);
};

const drain = <T>(it: Generator<void, T>): T => {
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
};
export const buildNav = (world: World, cell = 0.5): Nav => drain(navSteps(world, cell));
/** Stops often, to be carried on with later. */
export function* navSteps(world: World, cell = 0.5): Generator<void, Nav> {
  const w = world;
  const W = w.w;
  const D = w.d;
  const hw = W / 2;
  const hd = D / 2;
  const nx = Math.floor((W - 2 * G.EDGE) / cell) + 1;
  const nz = Math.floor((D - 2 * G.EDGE) / cell) + 1;
  const ox = (-(nx - 1) * cell) / 2;
  const oz = (-(nz - 1) * cell) / 2;
  const cols = nx * nz;
  const { start, ids, b } = w.grid;
  const terrainH = w.terrain.h;
  const lifts = w.lifts ?? [];
  const hasLifts = lifts.length > 0;
  const boxOff = new Uint8Array(w.boxes.length);
  for (let q = 0; q < w.boxes.length; q++) {
    if (w.boxes[q].off) boxOff[q] = 1;
  }
  yield;

  let nodeCap = Math.max(16, Math.ceil(cols * 1.25));
  let n = 0;
  let X = new Float64Array(nodeCap);
  let Y = new Float64Array(nodeCap);
  let Z = new Float64Array(nodeCap);
  let low = new Uint8Array(nodeCap);
  let off = new Uint8Array(nodeCap);
  const column = new Int32Array(cols + 1);
  const growNodes = () => {
    nodeCap = Math.ceil(nodeCap * 1.5);
    const nx_ = new Float64Array(nodeCap);
    nx_.set(X);
    X = nx_;
    const ny_ = new Float64Array(nodeCap);
    ny_.set(Y);
    Y = ny_;
    const nz_ = new Float64Array(nodeCap);
    nz_.set(Z);
    Z = nz_;
    const nl_ = new Uint8Array(nodeCap);
    nl_.set(low);
    low = nl_;
    const no_ = new Uint8Array(nodeCap);
    no_.set(off);
    off = no_;
  };

  // Reusable scratch buffers for columns that touch boxes or lifts.
  let topCap = 64;
  let topY = new Float64Array(topCap);
  let topOff = new Uint8Array(topCap);
  let boxCap = 64;
  let boxY0 = new Float64Array(boxCap);
  let boxY1 = new Float64Array(boxCap);
  const growTops = () => {
    topCap *= 2;
    const ty = new Float64Array(topCap);
    ty.set(topY);
    topY = ty;
    const to_ = new Uint8Array(topCap);
    to_.set(topOff);
    topOff = to_;
  };
  const growBoxBuf = () => {
    boxCap *= 2;
    const b0 = new Float64Array(boxCap);
    b0.set(boxY0);
    boxY0 = b0;
    const b1 = new Float64Array(boxCap);
    b1.set(boxY1);
    boxY1 = b1;
  };
  const liftCols = hasLifts ? new Uint8Array(cols) : null;

  // Nobody walks on the bed of deep water, so there is nowhere to stand there: robots keep to the shallows.
  const abyss = drownedCells(w);
  yield;
  const buildNodeRow = (k: number) => {
    const z = oz + k * cell;
    const k0 = Math.max(0, Math.floor(z - R + hd + E));
    const k1 = Math.min(D - 1, Math.floor(z + R + hd - E));
    const ovK0 = lim(Math.floor(z - R + EPS + hd), D - 1);
    const ovK1 = lim(Math.floor(z + R - EPS + hd), D - 1);
    const zLoE = z - R + E;
    const zHiE = z + R - E;
    const zLo = z - R + EPS;
    const zHi = z + R - EPS;
    const rowCol = k * nx;
    for (let i = 0; i < nx; i++) {
      const col = rowCol + i;
      const x = ox + i * cell;
      const i0 = Math.max(0, Math.floor(x - R + hw + E));
      const i1 = Math.min(W - 1, Math.floor(x + R + hw - E));
      const ovI0 = lim(Math.floor(x - R + EPS + hw), W - 1);
      const ovI1 = lim(Math.floor(x + R - EPS + hw), W - 1);

      let inLift = false;
      if (hasLifts) {
        for (let l = 0; l < lifts.length; l++) {
          const lf = lifts[l];
          if (x > lf.x0 && x < lf.x1 && z > lf.z0 && z < lf.z1) {
            inLift = true;
            liftCols![col] = 1;
            break;
          }
        }
      }

      let hasBox = false;
      let maxH = -Infinity;
      let minH = Infinity;
      for (let kk = ovK0; kk <= ovK1; kk++) {
        const row = kk * W;
        for (let ii = ovI0; ii <= ovI1; ii++) {
          const c = row + ii;
          const h = terrainH[c];
          if (h > maxH) maxH = h;
          if (h < minH) minH = h;
          if (start[c] < start[c + 1]) hasBox = true;
        }
      }

      if (
        !hasBox &&
        !inLift &&
        i0 === ovI0 &&
        i1 === ovI1 &&
        k0 === ovK0 &&
        k1 === ovK1 &&
        (minH === maxH || maxH - minH > EPS)
      ) {
        // Open terrain with no boxes or lifts: only maxH fits, and it always fits standing.
        if (abyss && drowned(abyss, w, x, maxH, z)) {
          column[col + 1] = n;
          continue;
        }
        if (n === nodeCap) growNodes();
        X[n] = x;
        Y[n] = maxH;
        Z[n] = z;
        low[n] = 0;
        off[n] = 0;
        n++;
      } else {
        const xLoE = x - R + E;
        const xHiE = x + R - E;
        const xLo = x - R + EPS;
        const xHi = x + R - EPS;
        let topLen = 0;
        let boxLen = 0;
        const putTop = (y: number, o: number) => {
          for (let t = 0; t < topLen; t++) {
            if (topY[t] === y) {
              if (!o) topOff[t] = 0;
              return;
            }
          }
          if (topLen === topCap) growTops();
          topY[topLen] = y;
          topOff[topLen] = o;
          topLen++;
        };
        for (let kk = ovK0; kk <= ovK1; kk++) {
          const row = kk * W;
          const inK = kk >= k0 && kk <= k1;
          for (let ii = ovI0; ii <= ovI1; ii++) {
            const c = row + ii;
            const inCand = inK && ii >= i0 && ii <= i1;
            if (inCand) putTop(terrainH[c], 0);
            for (let j = start[c], end = start[c + 1]; j < end; j++) {
              const q = ids[j];
              const o = q * 6;
              const bx0 = b[o];
              const bx1 = b[o + 3];
              const bz0 = b[o + 2];
              const bz1 = b[o + 5];
              if (xLo < bx1 && xHi > bx0 && zLo < bz1 && zHi > bz0) {
                if (boxLen === boxCap) growBoxBuf();
                boxY0[boxLen] = b[o + 1];
                boxY1[boxLen] = b[o + 4];
                boxLen++;
              }
              if (inCand && xLoE < bx1 && xHiE > bx0 && zLoE < bz1 && zHiE > bz0) {
                putTop(b[o + 4], boxOff[q]);
              }
            }
          }
        }
        // In an elevator, every stop is somewhere to stand.
        if (inLift) {
          for (let l = 0; l < lifts.length; l++) {
            const lf = lifts[l];
            if (x > lf.x0 && x < lf.x1 && z > lf.z0 && z < lf.z1) {
              for (let s = 0; s < lf.stops.length; s++) putTop(lf.stops[s], 0);
            }
          }
        }
        // Insertion-sort candidate heights ascending.
        for (let t = 1; t < topLen; t++) {
          const ty = topY[t];
          const to_ = topOff[t];
          let p = t - 1;
          while (p >= 0 && topY[p] > ty) {
            topY[p + 1] = topY[p];
            topOff[p + 1] = topOff[p];
            p--;
          }
          topY[p + 1] = ty;
          topOff[p + 1] = to_;
        }
        for (let t = 0; t < topLen; t++) {
          const y = topY[t];
          const y0 = y + EPS;
          if (y0 < maxH) continue;
          const y1Tall = y + G.TALL - EPS;
          const y1Low = y + G.LOW - EPS;
          let tall = true;
          let fitsLow = true;
          for (let m = 0; m < boxLen; m++) {
            if (y0 < boxY1[m]) {
              const by0 = boxY0[m];
              if (y1Low > by0) {
                fitsLow = false;
                break;
              }
              if (y1Tall > by0) tall = false;
            }
          }
          if (!fitsLow || (abyss && drowned(abyss, w, x, y, z))) continue;
          if (n === nodeCap) growNodes();
          X[n] = x;
          Y[n] = y;
          Z[n] = z;
          low[n] = tall ? 0 : 1;
          off[n] = topOff[t];
          n++;
        }
      }
      column[col + 1] = n;
    }
  };
  for (let k = 0; k < nz; k++) {
    buildNodeRow(k);
    yield;
  }

  const first = new Int32Array(n + 1);
  // Millions of links on a large field. Write straight into the final buffers so
  // growing five JS arrays and then copying them doesn't exhaust the server heap.
  let edges = 0;
  let capacity = Math.max(16, Math.ceil(n * 9));
  let to = new Int32Array(capacity);
  let kind = new Uint8Array(capacity);
  let cost = new Float64Array(capacity);
  let via = new Int32Array(capacity);
  let duck = new Uint8Array(capacity);
  function grow() {
    // Ladders and jumps can give a node more than eight neighbours.
    capacity += Math.ceil(capacity / 4);
    const next = new Int32Array(capacity);
    next.set(to);
    to = next;
    const moves = new Uint8Array(capacity);
    moves.set(kind);
    kind = moves;
    const costs = new Float64Array(capacity);
    costs.set(cost);
    cost = costs;
    const ladders = new Int32Array(capacity);
    ladders.set(via);
    via = ladders;
    const crouch = new Uint8Array(capacity);
    crouch.set(duck);
    duck = crouch;
  }

  const tops: number[] = [];
  let ladderCols: Map<number, number[]> | null = null;
  if (w.ladders.length) {
    ladderCols = new Map();
    for (let l = 0; l < w.ladders.length; l++) {
      yield;
      const q = w.ladders[l];
      tops.push(ladderTop(w, q, X, Y, Z, low, column, nx, nz, ox, oz, cell));
      const mx = (q.x0 + q.x1) / 2;
      const mz = (q.z0 + q.z1) / 2;
      const li0 = Math.max(0, Math.floor((mx - 0.8 - ox) / cell) - 1);
      const li1 = Math.min(nx - 1, Math.ceil((mx + 0.8 - ox) / cell) + 1);
      const lk0 = Math.max(0, Math.floor((mz - 0.8 - oz) / cell) - 1);
      const lk1 = Math.min(nz - 1, Math.ceil((mz + 0.8 - oz) / cell) + 1);
      for (let ck = lk0; ck <= lk1; ck++) {
        const cz = oz + ck * cell;
        if (Math.abs(cz - mz) > 0.8) continue;
        for (let ci = li0; ci <= li1; ci++) {
          const cx = ox + ci * cell;
          if (Math.abs(cx - mx) > 0.8) continue;
          const cc = ck * nx + ci;
          let list = ladderCols.get(cc);
          if (!list) ladderCols.set(cc, (list = []));
          list.push(l);
        }
      }
    }
  }

  const wet = new Uint8Array(n);
  if (w.water.length) {
    const waterDone = new Uint8Array(n);
    for (let wi = 0; wi < w.water.length; wi++) {
      if ((wi & 31) === 31) yield;
      const q = w.water[wi];
      const wi0 = Math.max(0, Math.floor((q.x0 - ox) / cell) - 1);
      const wi1 = Math.min(nx - 1, Math.ceil((q.x1 - ox) / cell) + 1);
      const wk0 = Math.max(0, Math.floor((q.z0 - oz) / cell) - 1);
      const wk1 = Math.min(nz - 1, Math.ceil((q.z1 - oz) / cell) + 1);
      for (let ck = wk0; ck <= wk1; ck++) {
        // The sea has as many rows as the field.
        if ((ck & 31) === 31) yield;
        const cz = oz + ck * cell;
        if (cz < q.z0 || cz >= q.z1) continue;
        const tk = Math.floor(cz + hd);
        const tkIn = tk >= 0 && tk < D;
        const rowCol = ck * nx;
        const rowT = tk * W;
        for (let ci = wi0; ci <= wi1; ci++) {
          const cx = ox + ci * cell;
          if (cx < q.x0 || cx >= q.x1) continue;
          const ti = Math.floor(cx + hw);
          const gh = tkIn && ti >= 0 && ti < W ? terrainH[rowT + ti] : 0;
          if (gh >= q.y) continue;
          const cc = rowCol + ci;
          for (let a = column[cc]; a < column[cc + 1]; a++) {
            if (!waterDone[a] && Y[a] < q.y && Y[a] > q.y - 1.5) {
              waterDone[a] = 1;
              if (q.y - Y[a] > 0.1) wet[a] = 1;
            }
          }
        }
      }
    }
  }

  // Classify 1 m terrain cells whose 3x3 neighbourhood has no boxes (1) and uniform height (2).
  let openFlag: Uint8Array | null = null;
  if (cell <= 0.5 && !hasLifts) {
    openFlag = new Uint8Array(W * D);
    for (let tk = 1; tk < D - 1; tk++) {
      if ((tk & 31) === 31) yield;
      const row = tk * W;
      for (let ti = 1; ti < W - 1; ti++) {
        const h0 = terrainH[row + ti];
        let hasBox = false;
        let flat = true;
        for (let dk = -1; dk <= 1; dk++) {
          const r = (tk + dk) * W;
          for (let di = -1; di <= 1; di++) {
            const c = r + ti + di;
            if (start[c] < start[c + 1]) {
              hasBox = true;
              break;
            }
            if (terrainH[c] !== h0) flat = false;
          }
          if (hasBox) break;
        }
        if (!hasBox) openFlag[row + ti] = flat ? 2 : 1;
      }
    }
  }

  /** Returns 2 if TALL fits along [ax,az]->[bx,bz] at y0, 1 if only LOW fits, 0 if blocked. */
  const clearH = (ax: number, az: number, bx: number, bz: number, y0: number): number => {
    const x0 = (ax < bx ? ax : bx) - R + EPS;
    const x1 = (ax > bx ? ax : bx) + R - EPS;
    const z0 = (az < bz ? az : bz) - R + EPS;
    const z1 = (az > bz ? az : bz) + R - EPS;
    const yy0 = y0 + EPS;
    const yy1Low = y0 + G.LOW - EPS;
    const yy1Tall = y0 + G.TALL - EPS;
    const gi0 = lim(Math.floor(x0 + hw), W - 1);
    const gi1 = lim(Math.floor(x1 + hw), W - 1);
    const gk0 = lim(Math.floor(z0 + hd), D - 1);
    const gk1 = lim(Math.floor(z1 + hd), D - 1);
    let res = 2;
    for (let gk = gk0; gk <= gk1; gk++) {
      const row = gk * W;
      for (let gi = gi0; gi <= gi1; gi++) {
        const c = row + gi;
        if (yy0 < terrainH[c]) return 0;
        for (let j = start[c], end = start[c + 1]; j < end; j++) {
          const o = ids[j] * 6;
          if (x0 < b[o + 3] && x1 > b[o] && yy0 < b[o + 4] && z0 < b[o + 5] && z1 > b[o + 2]) {
            const by0 = b[o + 1];
            if (yy1Low > by0) return 0;
            if (yy1Tall > by0) res = 1;
          }
        }
      }
    }
    return res;
  };
  /** Nothing in the way for a body crouched anywhere along a straight line at a height. */
  const clear = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number): boolean => {
    const x0 = (ax < bx ? ax : bx) - R + EPS;
    const x1 = (ax > bx ? ax : bx) + R - EPS;
    const z0 = (az < bz ? az : bz) - R + EPS;
    const z1 = (az > bz ? az : bz) + R - EPS;
    const yy0 = y0 + EPS;
    const yy1 = y1 - EPS;
    const gi0 = lim(Math.floor(x0 + hw), W - 1);
    const gi1 = lim(Math.floor(x1 + hw), W - 1);
    const gk0 = lim(Math.floor(z0 + hd), D - 1);
    const gk1 = lim(Math.floor(z1 + hd), D - 1);
    for (let gk = gk0; gk <= gk1; gk++) {
      const row = gk * W;
      for (let gi = gi0; gi <= gi1; gi++) {
        const c = row + gi;
        if (yy0 < terrainH[c]) return false;
        for (let j = start[c], end = start[c + 1]; j < end; j++) {
          const o = ids[j] * 6;
          if (x0 < b[o + 3] && x1 > b[o] && yy0 < b[o + 4] && yy1 > b[o + 1] && z0 < b[o + 5] && z1 > b[o + 2])
            return false;
        }
      }
    }
    return true;
  };
  const clearTerrain = (ax: number, az: number, bx: number, bz: number, y0: number): boolean => {
    const x0 = (ax < bx ? ax : bx) - R + EPS;
    const x1 = (ax > bx ? ax : bx) + R - EPS;
    const z0 = (az < bz ? az : bz) - R + EPS;
    const z1 = (az > bz ? az : bz) + R - EPS;
    const yy0 = y0 + EPS;
    const gi0 = lim(Math.floor(x0 + hw), W - 1);
    const gi1 = lim(Math.floor(x1 + hw), W - 1);
    const gk0 = lim(Math.floor(z0 + hd), D - 1);
    const gk1 = lim(Math.floor(z1 + hd), D - 1);
    for (let gk = gk0; gk <= gk1; gk++) {
      const row = gk * W;
      for (let gi = gi0; gi <= gi1; gi++) {
        if (yy0 < terrainH[row + gi]) return false;
      }
    }
    return true;
  };

  /** Whether there is something to stand on in that column between two heights. */
  const held = (c: number, y0: number, y1: number): boolean => {
    for (let q = column[c]; q < column[c + 1]; q++) {
      if (Y[q] > y0 - E && Y[q] < y1 + E) return true;
    }
    return false;
  };
  /**
   * Whether a step up or down across a corner can fall down a hole to either side of it, so that it has to be gone
   * round square.
   */
  const hollow = (i: number, k: number, ni: number, nk: number, y: number, yq: number): boolean => {
    const y0 = y < yq ? y : yq;
    const y1 = y > yq ? y : yq;
    return y1 - y0 > E && !(held(k * nx + ni, y0, y1) && held(nk * nx + i, y0, y1));
  };

  const cellDiag = cell * Math.SQRT2;
  const incLeap = cell <= 2 * R;
  const snugArr = new Uint8Array(n);
  yield;

  const buildEdgeRow = (k: number) => {
    const rowCol = k * nx;
    const z = oz + k * cell;
    const tk = Math.floor(z + hd);
    const interiorK = k > 0 && k < nz - 1;
    for (let i = 0; i < nx; i++) {
      const col = rowCol + i;
      const a0 = column[col];
      const a1 = column[col + 1];
      if (a0 === a1) continue;
      const x = ox + i * cell;
      const ti = Math.floor(x + hw);
      const oflag = openFlag && tk >= 0 && tk < D && ti >= 0 && ti < W ? openFlag[tk * W + ti] : 0;
      const colLadders = ladderCols ? ladderCols.get(col) : undefined;
      const colLift = liftCols ? liftCols[col] : 0;

      // Fast path 1: completely flat, box-free 3x3 neighbourhood in interior of grid.
      if (oflag === 2 && interiorK && i > 0 && i < nx - 1 && a1 - a0 === 1 && !low[a0]) {
        const a = a0;
        first[a] = edges;
        if (edges + 8 > capacity) grow();
        for (let di = -1; di <= 1; di++) {
          for (let dk = -1; dk <= 1; dk++) {
            if (!di && !dk) continue;
            const q = column[(k + dk) * nx + i + di];
            const len = di && dk ? cellDiag : cell;
            to[edges] = q;
            kind[edges] = WALK;
            cost[edges] = wet[q] ? len * WADING : len;
            via[edges] = -1;
            duck[edges] = 0;
            edges++;
          }
        }
        snugArr[a] = 0;
        if (colLadders) {
          const y = Y[a];
          for (let li = 0; li < colLadders.length; li++) {
            const l = colLadders[li];
            const q = w.ladders[l];
            if (y > q.y1 - G.STEP_UP || y < q.y0 - 0.6) continue;
            const [cx, cz] = foot(q);
            const t = tops[l];
            if (t >= 0 && clear(x, z, cx, cz, y + 0.02, y + G.LOW) && fits(w, cx, y + 0.02, cz, q.y1 - y + G.LOW)) {
              if (edges === capacity) grow();
              to[edges] = t;
              kind[edges] = LADDER;
              cost[edges] = (q.y1 - y) * 2;
              via[edges] = l;
              duck[edges] = 0;
              edges++;
            }
          }
        }
        continue;
      }

      // Fast path 2: box-free 3x3 neighbourhood (e.g. bare hills), no lifts.
      if (oflag === 1 && a1 - a0 === 1 && !low[a0]) {
        const a = a0;
        const y = Y[a];
        first[a] = edges;
        let flatWalk = 0;
        for (let di = -1; di <= 1; di++) {
          const ni = i + di;
          if (ni < 0 || ni >= nx) continue;
          const bx = ox + ni * cell;
          for (let dk = -1; dk <= 1; dk++) {
            if (!di && !dk) continue;
            const nk = k + dk;
            if (nk < 0 || nk >= nz) continue;
            const nc = nk * nx + ni;
            const diag = !!(di && dk);
            const len = diag ? cellDiag : cell;
            const bz = oz + nk * cell;
            let fell = false;
            let level = false;
            for (let q = column[nc + 1] - 1; q >= column[nc]; q--) {
              const yq = Y[q];
              const dy = yq - y;
              if (dy > G.JUMP_UP) continue;
              let m = -1;
              if (Math.abs(dy) <= G.STEP_UP + E) {
                const t = y > yq ? y : yq;
                const s = y + G.STEP_UP;
                if (clearTerrain(x, z, bx, bz, t) || (!diag && clearTerrain(x, z, bx, bz, s))) m = WALK;
              } else if (dy < 0 && !fell && !diag && clearTerrain(x, z, bx, bz, y)) {
                m = DROP;
              }
              if (m === WALK && diag && hollow(i, k, ni, nk, y, yq)) m = -1;
              if (m === WALK) {
                if (edges === capacity) grow();
                to[edges] = q;
                kind[edges] = WALK;
                cost[edges] = wet[q] ? len * WADING : len;
                via[edges] = -1;
                duck[edges] = 0;
                edges++;
                level = true;
                if (Math.abs(dy) < 0.3) flatWalk++;
              } else if (m === DROP) {
                if (edges === capacity) grow();
                to[edges] = q;
                kind[edges] = DROP;
                cost[edges] = len + Math.min(3, -dy * 0.3);
                via[edges] = -1;
                duck[edges] = 0;
                edges++;
                fell = true;
              } else if (!diag && Math.abs(dy) <= G.JUMP_UP) {
                if (clearTerrain(x, z, bx, bz, y + G.JUMP_UP)) {
                  if (edges === capacity) grow();
                  to[edges] = q;
                  kind[edges] = HOP;
                  cost[edges] = len + 1.7;
                  via[edges] = -1;
                  duck[edges] = 0;
                  edges++;
                }
              }
            }
            if (diag || level) continue;
            const ly0 = y + G.JUMP_UP;
            const ly1 = ly0 + G.LOW;
            let px = x;
            let pz = z;
            for (let m = 2; m * cell <= 3.5; m++) {
              const ci = i + di * m;
              const ck = k + dk * m;
              if (ci < 0 || ck < 0 || ci >= nx || ck >= nz) break;
              const cx = ox + ci * cell;
              const cz = oz + ck * cell;
              if (!clear(px, pz, cx, cz, ly0, ly1)) break;
              if (incLeap) {
                px = cx;
                pz = cz;
              }
              const cc = ck * nx + ci;
              for (let q = column[cc + 1] - 1; q >= column[cc]; q--) {
                const yq = Y[q];
                if (yq > ly0) continue;
                const needTop = (y > yq ? y : yq) + G.LOW;
                if (needTop <= yq + (low[q] ? G.LOW : G.TALL) || clear(cx, cz, cx, cz, yq, needTop)) {
                  if (edges === capacity) grow();
                  to[edges] = q;
                  kind[edges] = LEAP;
                  cost[edges] = m * cell * 3 + 2;
                  via[edges] = -1;
                  duck[edges] = 1;
                  edges++;
                  break;
                }
              }
            }
          }
        }
        snugArr[a] = flatWalk >= 8 ? 0 : 8 - flatWalk;
        if (colLadders) {
          for (let li = 0; li < colLadders.length; li++) {
            const l = colLadders[li];
            const q = w.ladders[l];
            if (y > q.y1 - G.STEP_UP || y < q.y0 - 0.6) continue;
            const [cx, cz] = foot(q);
            const t = tops[l];
            if (t >= 0 && clear(x, z, cx, cz, y + 0.02, y + G.LOW) && fits(w, cx, y + 0.02, cz, q.y1 - y + G.LOW)) {
              if (edges === capacity) grow();
              to[edges] = t;
              kind[edges] = LADDER;
              cost[edges] = (q.y1 - y) * 2;
              via[edges] = l;
              duck[edges] = 0;
              edges++;
            }
          }
        }
        continue;
      }

      // General path: columns near boxes, lifts, or map borders.
      for (let a = a0; a < a1; a++) {
        first[a] = edges;
        const y = Y[a];
        const lowA = low[a];
        const lift = colLift ? liftAt(w, x, y, z) : null;
        let up = -1;
        let hop = lowA || lift ? 0 : -1;
        let flatWalk = 0;
        for (let di = -1; di <= 1; di++) {
          const ni = i + di;
          if (ni < 0 || ni >= nx) continue;
          const bx = ox + ni * cell;
          for (let dk = -1; dk <= 1; dk++) {
            if (!di && !dk) continue;
            const nk = k + dk;
            if (nk < 0 || nk >= nz) continue;
            const nc = nk * nx + ni;
            const diag = !!(di && dk);
            const len = diag ? cellDiag : cell;
            const bz = oz + nk * cell;
            const nLiftCol = liftCols ? liftCols[nc] : 0;
            let fell = false;
            let level = false;
            for (let q = column[nc + 1] - 1; q >= column[nc]; q--) {
              const yq = Y[q];
              const dy = yq - y;
              const lowQ = low[q];
              const slow = lowA || lowQ ? 2 : 1;
              if (dy > G.JUMP_UP) continue;
              // Nobody falls in an elevator, or drops into one: it holds them at its stops.
              if ((lift || (nLiftCol && liftAt(w, bx, yq, bz))) && Math.abs(dy) > G.STEP_UP + E) continue;
              const qKnownTop = yq + (lowQ ? G.LOW : G.TALL);
              let m = -1;
              let bent = false;
              if (Math.abs(dy) <= G.STEP_UP + E) {
                const t = y > yq ? y : yq;
                const ch = clearH(x, z, bx, bz, t);
                if (ch === 2) {
                  m = WALK;
                } else {
                  // Try step-up at TALL first (since TALL beats bent LOW).
                  let stepH = 0;
                  if (!diag) {
                    const s = y + G.STEP_UP;
                    if (up < 0) up = clear(x, z, x, z, s, s + G.LOW) ? 1 : 0;
                    if (up) stepH = clearH(x, z, bx, bz, s);
                    if (stepH === 2 && (s + G.TALL <= qKnownTop || clear(bx, bz, bx, bz, yq, s + G.TALL))) m = WALK;
                  }
                  if (m < 0) {
                    bent = true;
                    if (ch === 1) m = WALK;
                    else if (stepH >= 1) {
                      const s = y + G.STEP_UP;
                      if (s + G.LOW <= qKnownTop || clear(bx, bz, bx, bz, yq, s + G.LOW)) m = WALK;
                    }
                  }
                }
                if (m === WALK && diag && hollow(i, k, ni, nk, y, yq)) m = -1;
              } else if (dy < 0 && !fell && !diag) {
                const ch = clearH(x, z, bx, bz, y);
                if (ch === 2 && (y + G.TALL <= qKnownTop || clear(bx, bz, bx, bz, yq, y + G.TALL))) m = DROP;
                else if (ch >= 1) {
                  bent = true;
                  if (y + G.LOW <= qKnownTop || clear(bx, bz, bx, bz, yq, y + G.LOW)) m = DROP;
                }
              }
              // Wading is slow and in the open, so worth going round.
              if (m === WALK) {
                if (edges === capacity) grow();
                to[edges] = q;
                kind[edges] = WALK;
                cost[edges] = len * (bent ? 2 : slow) * (wet[q] ? WADING : 1);
                via[edges] = -1;
                duck[edges] = bent || lowA || lowQ ? 1 : 0;
                edges++;
                level = true;
                if (Math.abs(dy) < 0.3) flatWalk++;
              } else if (m === DROP) {
                if (edges === capacity) grow();
                to[edges] = q;
                kind[edges] = DROP;
                cost[edges] = len + Math.min(3, -dy * 0.3);
                via[edges] = -1;
                duck[edges] = bent || lowA || lowQ ? 1 : 0;
                edges++;
                fell = true;
              } else if (!diag && Math.abs(dy) <= G.JUMP_UP) {
                if (hop < 0) hop = clear(x, z, x, z, y + G.JUMP_UP, y + G.JUMP_UP + G.LOW) ? 1 : 0;
                if (hop) {
                  const s = y + G.JUMP_UP;
                  const ch = clearH(x, z, bx, bz, s);
                  if (ch === 2 && (s + G.TALL <= qKnownTop || clear(bx, bz, bx, bz, yq, s + G.TALL))) {
                    if (edges === capacity) grow();
                    to[edges] = q;
                    kind[edges] = HOP;
                    cost[edges] = len + 1.7;
                    via[edges] = -1;
                    duck[edges] = lowA || lowQ ? 1 : 0;
                    edges++;
                  } else if (ch >= 1 && (s + G.LOW <= qKnownTop || clear(bx, bz, bx, bz, yq, s + G.LOW))) {
                    if (edges === capacity) grow();
                    to[edges] = q;
                    kind[edges] = HOP;
                    cost[edges] = len + 2;
                    via[edges] = -1;
                    duck[edges] = 1;
                    edges++;
                  }
                }
              }
            }
            // Off an edge at a run. Only counted when looking for places nobody can get back from.
            if (diag || level || lowA || lift) continue;
            const ly0 = y + G.JUMP_UP;
            const ly1 = ly0 + G.LOW;
            if (hop < 0) hop = clear(x, z, x, z, ly0, ly1) ? 1 : 0;
            if (!hop) continue;
            let px = x;
            let pz = z;
            for (let m = 2; m * cell <= 3.5; m++) {
              const ci = i + di * m;
              const ck = k + dk * m;
              if (ci < 0 || ck < 0 || ci >= nx || ck >= nz) break;
              const cx = ox + ci * cell;
              const cz = oz + ck * cell;
              if (!clear(px, pz, cx, cz, ly0, ly1)) break;
              if (incLeap) {
                px = cx;
                pz = cz;
              }
              const cc = ck * nx + ci;
              for (let q = column[cc + 1] - 1; q >= column[cc]; q--) {
                const yq = Y[q];
                if (yq > ly0) continue;
                const needTop = (y > yq ? y : yq) + G.LOW;
                if (needTop <= yq + (low[q] ? G.LOW : G.TALL) || clear(cx, cz, cx, cz, yq, needTop)) {
                  if (edges === capacity) grow();
                  to[edges] = q;
                  kind[edges] = LEAP;
                  cost[edges] = m * cell * 3 + 2;
                  via[edges] = -1;
                  duck[edges] = 1;
                  edges++;
                  break;
                }
              }
            }
          }
        }
        snugArr[a] = flatWalk >= 8 ? 0 : 8 - flatWalk;
        // Up or down an elevator to its other stops, from right where they stand.
        if (lift) {
          for (let q = a0; q < a1; q++) {
            if (q !== a && lift.stops.includes(Y[q]) && y !== Y[q]) {
              if (edges === capacity) grow();
              to[edges] = q;
              kind[edges] = LIFT;
              cost[edges] = liftCost(y, Y[q]);
              via[edges] = -1;
              duck[edges] = lowA || low[q] ? 1 : 0;
              edges++;
            }
          }
        }
        if (colLadders && !lowA) {
          for (let li = 0; li < colLadders.length; li++) {
            const l = colLadders[li];
            const q = w.ladders[l];
            if (y > q.y1 - G.STEP_UP || y < q.y0 - 0.6) continue;
            const [cx, cz] = foot(q);
            const t = tops[l];
            if (t >= 0 && clear(x, z, cx, cz, y + 0.02, y + G.LOW) && fits(w, cx, y + 0.02, cz, q.y1 - y + G.LOW)) {
              if (edges === capacity) grow();
              to[edges] = t;
              kind[edges] = LADDER;
              cost[edges] = (q.y1 - y) * 2;
              via[edges] = l;
              duck[edges] = low[t] ? 1 : 0;
              edges++;
            }
          }
        }
      }
    }
  };
  for (let k = 0; k < nz; k++) {
    buildEdgeRow(k);
    yield;
  }
  first[n] = edges;
  yield;
  const nav: Nav = {
    world,
    cell,
    nx,
    nz,
    x: X.subarray(0, n),
    y: Y.subarray(0, n),
    z: Z.subarray(0, n),
    low: low.subarray(0, n),
    off: off.subarray(0, n),
    wet,
    column,
    first,
    to: to.subarray(0, edges),
    kind: kind.subarray(0, edges),
    cost: cost.subarray(0, edges),
    via: via.subarray(0, edges),
    duck: duck.subarray(0, edges),
  };
  snugs.set(nav, snugArr);
  return nav;
}
/** What going between two stops costs, as the distance a runner covers in the time, and a little for the wait. */
const liftCost = (a: number, b: number) => (Math.abs(b - a) / G.LIFT) * G.RUN + 2;
/** Where a body stands against the rungs. */
const foot = (l: Ladder): [number, number] => [
  l.nx > 0 ? l.x0 + R + 0.005 : l.nx < 0 ? l.x1 - R - 0.005 : (l.x0 + l.x1) / 2,
  l.nz > 0 ? l.z0 + R + 0.005 : l.nz < 0 ? l.z1 - R - 0.005 : (l.z0 + l.z1) / 2,
];
function ladderTop(
  w: World,
  l: Ladder,
  X: Float64Array,
  Y: Float64Array,
  Z: Float64Array,
  low: Uint8Array,
  column: Int32Array,
  nx: number,
  nz: number,
  ox: number,
  oz: number,
  cell: number,
) {
  const [fx, fz] = foot(l);
  const ci = Math.round((fx - ox) / cell);
  const ck = Math.round((fz - oz) / cell);
  const rad = Math.ceil(1.6 / cell) + 1;
  const k0 = Math.max(0, ck - rad);
  const k1 = Math.min(nz - 1, ck + rad);
  const i0 = Math.max(0, ci - rad);
  const i1 = Math.min(nx - 1, ci + rad);
  let best = -1;
  let at = 1.6;
  for (let k = k0; k <= k1; k++) {
    const row = k * nx;
    for (let i = i0; i <= i1; i++) {
      const col = row + i;
      for (let q = column[col]; q < column[col + 1]; q++) {
        if (low[q] || Math.abs(Y[q] - l.y1) > G.STEP_UP) continue;
        const along = -((X[q] - fx) * l.nx + (Z[q] - fz) * l.nz);
        const across = l.nx ? Math.abs(Z[q] - fz) : Math.abs(X[q] - fx);
        if (along < 0.3 || across > 0.5 || along + across >= at) continue;
        // Straight over the top of the rungs.
        if (
          overlaps(
            w,
            Math.min(X[q], fx) - R,
            Math.max(Y[q], l.y1),
            Math.min(Z[q], fz) - R,
            Math.max(X[q], fx) + R,
            l.y1 + G.TALL - 0.6,
            Math.max(Z[q], fz) + R,
          )
        )
          continue;
        at = along + across;
        best = q;
      }
    }
  }
  return best;
}

/**
 * The node feet at a place are standing on, or the nearest within a metre or so, of those `ok` allows if given. -1 if
 * there is none.
 */
export function nodeAt(n: Nav, x: number, y: number, z: number, reach = 1.5, ok?: Uint8Array): number {
  const ox = (-(n.nx - 1) * n.cell) / 2;
  const oz = (-(n.nz - 1) * n.cell) / 2;
  const ci = Math.round((x - ox) / n.cell);
  const ck = Math.round((z - oz) / n.cell);
  const r = Math.ceil(reach / n.cell);
  let best = -1;
  let at = Infinity;
  for (let k = Math.max(0, ck - r); k <= Math.min(n.nz - 1, ck + r); k++) {
    for (let i = Math.max(0, ci - r); i <= Math.min(n.nx - 1, ci + r); i++) {
      for (let q = n.column[k * n.nx + i]; q < n.column[k * n.nx + i + 1]; q++) {
        const up = n.y[q] - y;
        const d = Math.hypot(n.x[q] - x, n.z[q] - z) + Math.abs(up) * (up > G.STEP_UP ? 6 : up < -2.5 ? 4 : 1.2);
        if (d < at && Math.abs(up) < 6 && (!ok || ok[q]) && !n.shut?.[q]) {
          at = d;
          best = q;
        }
      }
    }
  }
  return best;
}
/** The nodes of the grid column at a place, as the first and one past the last, or none off the grid. */
export function columnAt(n: Nav, x: number, z: number): [number, number] {
  const ox = (-(n.nx - 1) * n.cell) / 2;
  const oz = (-(n.nz - 1) * n.cell) / 2;
  const i = Math.round((x - ox) / n.cell);
  const k = Math.round((z - oz) / n.cell);
  if (i < 0 || k < 0 || i >= n.nx || k >= n.nz) return [0, 0];
  return [n.column[k * n.nx + i], n.column[k * n.nx + i + 1]];
}
/**
 * Ways into each node, kept as ways out of it are: those into i come from[first[i]] to from[first[i + 1] - 1]. Running
 * jumps left out. Made once for every room.
 */
type Back = { first: Int32Array; from: Int32Array };
const backs = new WeakMap<Nav, Back>();
function* backSteps(n: Nav): Generator<void, Back> {
  if (n.of) return yield* backSteps(n.of);
  const had = backs.get(n);
  if (had) return had;
  const len = n.x.length;
  const eLen = n.to.length;
  const to = n.to;
  const kind = n.kind;
  const nFirst = n.first;
  const first = new Int32Array(len + 1);
  for (let e = 0; e < eLen; e++) {
    if (kind[e] !== LEAP) first[to[e] + 1]++;
    if ((e & 65535) === 65535) yield;
  }
  for (let i = 1; i <= len; i++) first[i] += first[i - 1];
  yield;
  const from = new Int32Array(first[len]);
  const at = first.slice();
  for (let i = 0; i < len; i++) {
    if ((i & 16383) === 16383) yield;
    for (let e = nFirst[i], end = nFirst[i + 1]; e < end; e++) {
      if (kind[e] !== LEAP) from[at[to[e]]++] = i;
    }
  }
  const b = { first, from };
  backs.set(n, b);
  return b;
}
/**
 * For a ring with its middle at `x`, `z`: from each node, the furthest from the middle that the way in to it on foot
 * has to go, at least, or Infinity where there is none. Never less than how far the node is itself. Up on a ledge whose
 * only way down is outside, that is further than it looks.
 */
export function* outwardSteps(n: Nav, x: number, z: number): Generator<void, Float32Array> {
  const back = yield* backSteps(n);
  const nx = n.x;
  const nz = n.z;
  const len = nx.length;
  const built = n.shut;
  const out = new Float32Array(len).fill(Infinity);
  const bFirst = back.first;
  const bFrom = back.from;
  // Metre by metre outwards, so each node is first reached the least far out it can be.
  const buckets: number[][] = [];
  for (let r = 1; r <= 8 && !buckets.length; r += 1.5) {
    for (let a = -r; a <= r; a += n.cell) {
      for (let b = -r; b <= r; b += n.cell) {
        const [s, e] = columnAt(n, x + a, z + b);
        for (let i = s; i < e; i++) {
          if (n.off[i]) continue;
          const dx = nx[i] - x;
          const dz = nz[i] - z;
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d <= r) {
            out[i] = d;
            (buckets[d | 0] ??= []).push(i);
          }
        }
      }
    }
  }
  let k = 0;
  for (let d = 0; d < buckets.length; d++) {
    const list = buckets[d];
    if (!list) continue;
    for (let j = 0; j < list.length; j++) {
      const i = list[j];
      const o = out[i];
      if ((o | 0) !== d) continue;
      if ((++k & 4095) === 0) yield;
      for (let e = bFirst[i], end = bFirst[i + 1]; e < end; e++) {
        const t = bFrom[e];
        const dx = nx[t] - x;
        const dz = nz[t] - z;
        const ft = Math.sqrt(dx * dx + dz * dz);
        if (built?.[t]) continue;
        const v = Math.fround(o > ft ? o : ft);
        if (v < out[t]) {
          out[t] = v;
          (buckets[v | 0] ??= []).push(t);
        }
      }
    }
  }
  return out;
}
/**
 * Everywhere that can be got to, or with `back` everywhere one can get here from. `leaps` counts running jumps over
 * gaps too.
 */
export function flood(n: Nav, from: number[], { back = false, leaps = false } = {}): Uint8Array {
  const len = n.x.length;
  const seen = new Uint8Array(len);
  const stack = new Int32Array(len);
  let sp = 0;
  for (let i = 0; i < from.length; i++) {
    const v = from[i];
    if (v >= 0 && !seen[v]) {
      seen[v] = 1;
      stack[sp++] = v;
    }
  }
  if (!back) {
    const first = n.first;
    const to = n.to;
    const kind = n.kind;
    if (leaps) {
      while (sp) {
        const i = stack[--sp];
        for (let e = first[i], end = first[i + 1]; e < end; e++) {
          const t = to[e];
          if (!seen[t]) {
            seen[t] = 1;
            stack[sp++] = t;
          }
        }
      }
    } else {
      while (sp) {
        const i = stack[--sp];
        for (let e = first[i], end = first[i + 1]; e < end; e++) {
          if (kind[e] !== LEAP) {
            const t = to[e];
            if (!seen[t]) {
              seen[t] = 1;
              stack[sp++] = t;
            }
          }
        }
      }
    }
  } else if (!leaps) {
    const b = drain(backSteps(n));
    const first = b.first;
    const to = b.from;
    while (sp) {
      const i = stack[--sp];
      for (let e = first[i], end = first[i + 1]; e < end; e++) {
        const t = to[e];
        if (!seen[t]) {
          seen[t] = 1;
          stack[sp++] = t;
        }
      }
    }
  } else {
    const first = new Int32Array(len + 1);
    const to = new Int32Array(n.to.length);
    const nTo = n.to;
    const nFirst = n.first;
    for (let e = 0; e < nTo.length; e++) first[nTo[e] + 1]++;
    for (let i = 1; i <= len; i++) first[i] += first[i - 1];
    const at = first.slice();
    for (let i = 0; i < len; i++) {
      for (let e = nFirst[i], end = nFirst[i + 1]; e < end; e++) to[at[nTo[e]]++] = i;
    }
    while (sp) {
      const i = stack[--sp];
      for (let e = first[i], end = first[i + 1]; e < end; e++) {
        const t = to[e];
        if (!seen[t]) {
          seen[t] = 1;
          stack[sp++] = t;
        }
      }
    }
  }
  return seen;
}

/** A patch of places to stand, as its middle, how many nodes it has and its bounds. */
export type Patch = { x: number; y: number; z: number; n: number; x0: number; x1: number; z0: number; z1: number };
export type Report = {
  nodes: number;
  reached: number;
  /** Reached, of all the places meant for walking. */
  fraction: number;
  /** Places that look walkable but can't be reached from every spawn. */
  unreachable: Patch[];
  /** Places one can get into, even with a running jump, but never back out to a spawn. */
  traps: Patch[];
  /** Ladders, by index, that lead nowhere or can't be climbed. */
  ladders: number[];
  spawns: string[];
  /** By level (under, ground, up) and 8 m square. */
  areas: { level: string; x: number; z: number; n: number; reached: number; fraction: number }[];
};
/** Looks a map over. Patches of fewer than `min` nodes are only ledges and don't count. */
export function check(
  world: World,
  { cell = 0.5, min = 4, nav = buildNav(world, cell) }: { cell?: number; min?: number; nav?: Nav } = {},
): Report {
  const n = nav;
  const spawns: string[] = [];
  const starts: number[] = [];
  const which: number[] = [];
  for (const [i, s] of world.spawns.entries()) {
    const at = nodeAt(n, s.x, s.y, s.z, 0.75);
    if (!fits(world, s.x, s.y, s.z)) spawns.push(`spawn ${i} at ${s.x}, ${s.y}, ${s.z} is inside something`);
    else if (!overlaps(world, s.x - R, s.y - 0.1, s.z - R, s.x + R, s.y, s.z + R))
      spawns.push(`spawn ${i} at ${s.x}, ${s.y}, ${s.z} is in the air`);
    if (Math.abs(s.x) > world.w / 2 - G.EDGE || Math.abs(s.z) > world.d / 2 - G.EDGE)
      spawns.push(`spawn ${i} is outside`);
    if (at < 0) {
      spawns.push(`spawn ${i} at ${s.x}, ${s.y}, ${s.z} has nowhere to stand`);
    } else {
      starts.push(at);
      which.push(i);
    }
  }
  const reach = flood(n, starts);
  const home = flood(n, starts, { back: true });
  const loose = flood(n, starts, { leaps: true });
  const one = starts.length ? flood(n, [starts[0]]) : reach;
  for (const [i, s] of starts.entries()) {
    if (!one[s]) spawns.push(`spawn ${which[i]} can't be reached from the first`);
  }
  const lost: number[] = [];
  const stuck: number[] = [];
  const areas = new Map<string, Report['areas'][number]>();
  let nodes = 0;
  let reached = 0;
  for (let i = 0; i < n.x.length; i++) {
    if (loose[i] && !home[i]) stuck.push(i);
    if (n.off[i]) continue;
    nodes++;
    reached += reach[i];
    if (!reach[i]) lost.push(i);
    const up = n.y[i] - lieAt(world, n.x[i], n.z[i]);
    const level = up < -1.3 ? 'under' : up > 1.3 ? 'up' : 'ground';
    const x = Math.floor(n.x[i] / 8) * 8;
    const z = Math.floor(n.z[i] / 8) * 8;
    const k = `${level} ${x} ${z}`;
    const a = areas.get(k) ?? { level, x, z, n: 0, reached: 0, fraction: 0 };
    a.n++;
    a.reached += reach[i];
    a.fraction = a.reached / a.n;
    areas.set(k, a);
  }
  const used = new Set<number>();
  for (let e = 0; e < n.to.length; e++) {
    if (n.kind[e] === LADDER && reach[n.to[e]]) used.add(n.via[e]);
  }
  return {
    nodes,
    reached,
    fraction: nodes ? reached / nodes : 0,
    unreachable: patches(n, lost, min),
    traps: patches(n, stuck, 1),
    ladders: world.ladders.map((_, i) => i).filter(i => !used.has(i)),
    spawns,
    areas: [...areas.values()],
  };
}
/** Gathers nodes that touch, so a whole unreachable roof is one line of a report. */
function patches(n: Nav, list: number[], min: number): Patch[] {
  const left = new Set(list);
  const out: Patch[] = [];
  for (const s of list) {
    if (!left.delete(s)) continue;
    const q = [s];
    const p: Patch = { x: 0, y: n.y[s], z: 0, n: 0, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    while (q.length) {
      const i = q.pop()!;
      const ci = Math.round(n.x[i] / n.cell + (n.nx - 1) / 2);
      const ck = Math.round(n.z[i] / n.cell + (n.nz - 1) / 2);
      p.n++;
      p.x0 = Math.min(p.x0, n.x[i]);
      p.x1 = Math.max(p.x1, n.x[i]);
      p.z0 = Math.min(p.z0, n.z[i]);
      p.z1 = Math.max(p.z1, n.z[i]);
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (ci + a < 0 || ck + b < 0 || ci + a >= n.nx || ck + b >= n.nz) continue;
        const c = (ck + b) * n.nx + ci + a;
        for (let j = n.column[c]; j < n.column[c + 1]; j++) {
          if (left.has(j) && Math.abs(n.y[j] - n.y[i]) <= G.STEP_UP) {
            left.delete(j);
            q.push(j);
          }
        }
      }
    }
    p.x = (p.x0 + p.x1) / 2;
    p.z = (p.z0 + p.z1) / 2;
    if (p.n >= min) out.push(p);
  }
  return out.sort((a, b) => b.n - a.n);
}
/** One line per problem, or an empty list. */
export function problems(r: Report): string[] {
  const at = (p: Patch) =>
    `(${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)}), ${p.n} spots within x ${p.x0.toFixed(1)} to ${p.x1.toFixed(1)}, z ${p.z0.toFixed(1)} to ${p.z1.toFixed(1)}`;
  return [
    ...r.spawns,
    ...r.ladders.map(i => `ladder ${i} can't be climbed`),
    ...r.unreachable.map(p => `unreachable: ${at(p)}`),
    ...r.traps.map(p => `trap: ${at(p)}`),
  ];
}

/** A place to head for, and how to get there from the one before. */
export type Way = { x: number; y: number; z: number; by: Move; low: boolean; ladder: Ladder | null };
/** The quickest way between two nodes, or null. Never leaps. */
export const path = (n: Nav, from: number, to: number): Way[] | null => {
  let s = syncScratches.get(n);
  if (!s) syncScratches.set(n, (s = scratch(n)));
  return drain(pathSteps(n, from, to, s));
};
const syncScratches = new WeakMap<Nav, Scratch>();

/** Coarse graph of strongly-connected walkable regions inside C x C grid chunks, for fast corridor-guided A*. */
type Regions = {
  count: number;
  regionOf: Int32Array;
  x: Float64Array;
  z: Float64Array;
  /** Representative open standing node near each region's centroid. */
  rep: Int32Array;
  baseMask: Uint8Array;
  first: Int32Array;
  to: Int32Array;
  cost: Float64Array;
};
type CoarseScratch = {
  g: Float64Array;
  came: Int32Array;
  done: Uint8Array;
  stamp: Uint32Array;
  gen: number;
  corridor: Uint32Array;
  cGen: number;
  heap: Int32Array;
  heapF: Float64Array;
  pathBuf: Int32Array;
};
const REGION_CHUNK = 8;
const REGION_MIN_NODES = 4096;
const regionsMap = new WeakMap<Nav, Regions>();

function coarseScratch(count: number): CoarseScratch {
  return {
    g: new Float64Array(count),
    came: new Int32Array(count),
    done: new Uint8Array(count),
    stamp: new Uint32Array(count),
    gen: 0,
    corridor: new Uint32Array(count),
    cGen: 0,
    heap: new Int32Array(Math.min(count, 2048) + 64),
    heapF: new Float64Array(Math.min(count, 2048) + 64),
    pathBuf: new Int32Array(512),
  };
}

/**
 * Builds the coarse region graph in slices. Each region is strongly connected by symmetric WALK edges of uniform
 * low/wet/base properties inside one chunk.
 */
function* regionSteps(n: Nav): Generator<void, Regions> {
  if (n.of) return yield* regionSteps(n.of);
  const had = regionsMap.get(n);
  if (had) return had;
  const len = n.x.length;
  const nx = n.x;
  const ny = n.y;
  const nz = n.z;
  const low = n.low;
  const wet = n.wet;
  const first = n.first;
  const to = n.to;
  const kind = n.kind;
  const cost = n.cost;
  const duck = n.duck;
  const column = n.column;
  const gridNx = n.nx;
  const gridNz = n.nz;
  const cnx = Math.ceil(gridNx / REGION_CHUNK);
  const bases = n.world.bases;
  const nBases = bases.length;

  const chunkOf = new Int32Array(len);
  const tagOf = new Uint8Array(len);
  const buildTags = (kStart: number, kEnd: number) => {
    for (let k = kStart; k < kEnd; k++) {
      const ck = (k / REGION_CHUNK) | 0;
      const row = k * gridNx;
      const cRow = ck * cnx;
      for (let i = 0; i < gridNx; i++) {
        const col = row + i;
        const a0 = column[col];
        const a1 = column[col + 1];
        if (a0 === a1) continue;
        const ch = cRow + ((i / REGION_CHUNK) | 0);
        for (let a = a0; a < a1; a++) {
          chunkOf[a] = ch;
          let mask = 0;
          if (nBases) {
            const x = nx[a];
            const y = ny[a];
            const z = nz[a];
            for (let b = 0; b < nBases; b++) {
              const q = bases[b];
              if (x > q.x0 - R && x < q.x1 + R && z > q.z0 - R && z < q.z1 + R && y > q.y0 - 0.5 && y < q.y1)
                mask |= 1 << q.side;
            }
          }
          tagOf[a] = low[a] | (wet[a] << 1) | (mask << 2);
        }
      }
    }
  };
  for (let k = 0; k < gridNz; k += 8) {
    buildTags(k, Math.min(gridNz, k + 8));
    yield;
  }

  const regionOf = new Int32Array(len).fill(-1);
  const nodeNext = new Int32Array(len);
  const snugArr = snugOf(n);
  const offArr = n.off;
  let rCap = Math.max(64, Math.ceil(len / 32));
  let rCount = 0;
  let regHead = new Int32Array(rCap);
  let regX = new Float64Array(rCap);
  let regZ = new Float64Array(rCap);
  let regRep = new Int32Array(rCap);
  let regBase = new Uint8Array(rCap);
  let regFactor = new Float32Array(rCap);
  const growReg = () => {
    rCap *= 2;
    const nh = new Int32Array(rCap);
    nh.set(regHead);
    regHead = nh;
    const rx = new Float64Array(rCap);
    rx.set(regX);
    regX = rx;
    const rz = new Float64Array(rCap);
    rz.set(regZ);
    regZ = rz;
    const rp = new Int32Array(rCap);
    rp.set(regRep);
    regRep = rp;
    const rb = new Uint8Array(rCap);
    rb.set(regBase);
    regBase = rb;
    const rf = new Float32Array(rCap);
    rf.set(regFactor);
    regFactor = rf;
  };
  let bfsQ = new Int32Array(256);

  const floodRegions = (aStart: number, aEnd: number) => {
    for (let a = aStart; a < aEnd; a++) {
      if (regionOf[a] !== -1) continue;
      if (rCount === rCap) growReg();
      const r = rCount++;
      const ch = chunkOf[a];
      const tg = tagOf[a];
      const allowDuck = low[a];
      regionOf[a] = r;
      nodeNext[a] = -1;
      let headNode = a;
      let qh = 0;
      let qt = 1;
      bfsQ[0] = a;
      let sx = nx[a];
      let sz = nz[a];
      while (qh < qt) {
        const u = bfsQ[qh++];
        for (let e = first[u], end = first[u + 1]; e < end; e++) {
          if (kind[e] !== WALK) continue;
          if (duck[e] && !allowDuck) continue;
          const v = to[e];
          if (regionOf[v] !== -1 || chunkOf[v] !== ch || tagOf[v] !== tg) continue;
          // Require symmetric WALK so every region is strictly strongly connected.
          let sym = false;
          for (let re = first[v], rend = first[v + 1]; re < rend; re++) {
            if (to[re] === u && kind[re] === WALK && (!duck[re] || allowDuck)) {
              sym = true;
              break;
            }
          }
          if (!sym) continue;
          regionOf[v] = r;
          nodeNext[v] = headNode;
          headNode = v;
          if (qt === bfsQ.length) {
            const nq = new Int32Array(bfsQ.length * 2);
            nq.set(bfsQ);
            bfsQ = nq;
          }
          bfsQ[qt++] = v;
          sx += nx[v];
          sz += nz[v];
        }
      }
      const cx = sx / qt;
      const cz = sz / qt;
      regHead[r] = headNode;
      regX[r] = cx;
      regZ[r] = cz;
      regBase[r] = tg >> 2;
      regFactor[r] = (allowDuck ? 2 : 1) * (wet[a] ? WADING : 1);
      // Pick the most open node closest to the region's centroid as its representative waypoint.
      let bestU = a;
      let bestScore = Infinity;
      for (let q = 0; q < qt; q++) {
        const u = bfsQ[q];
        const dx = nx[u] - cx;
        const dz = nz[u] - cz;
        const sc = (offArr[u] ? 1000 : 0) + snugArr[u] * 100 + dx * dx + dz * dz;
        if (sc < bestScore) {
          bestScore = sc;
          bestU = u;
        }
      }
      regRep[r] = bestU;
    }
  };
  for (let a = 0; a < len; a += 2048) {
    floodRegions(a, Math.min(len, a + 2048));
    yield;
  }

  // Pass 2: build deduplicated directed inter-region edges and reverse adjacency.
  const rFirst = new Int32Array(rCount + 1);
  let eCap = Math.max(64, rCount * 8);
  let rEdges = 0;
  let rTo = new Int32Array(eCap);
  let rCost = new Float64Array(eCap);
  const growREdges = () => {
    eCap = Math.ceil(eCap * 1.5);
    const nt = new Int32Array(eCap);
    nt.set(rTo);
    rTo = nt;
    const nc = new Float64Array(eCap);
    nc.set(rCost);
    rCost = nc;
  };
  const seen = new Int32Array(rCount);
  const edgeAt = new Int32Array(rCount);
  const cell = n.cell;

  const buildCoarseEdges = (rStart: number, rEnd: number) => {
    for (let r = rStart; r < rEnd; r++) {
      rFirst[r] = rEdges;
      const mark = r + 1;
      const rx = regX[r];
      const rz = regZ[r];
      const rf = regFactor[r];
      const eStart = rEdges;
      for (let u = regHead[r]; u !== -1; u = nodeNext[u]) {
        const lowU = low[u];
        for (let e = first[u], end = first[u + 1]; e < end; e++) {
          const k = kind[e];
          if (k === LEAP) continue;
          const v = to[e];
          const rb = regionOf[v];
          if (rb === r) continue;
          let extra = 0;
          if (k === WALK) extra = duck[e] && !lowU && !low[v] ? 1 : 0;
          else if (k === HOP || k === DROP) {
            const ex = cost[e] - cell;
            extra = ex > 0 ? ex : 0;
          } else {
            extra = cost[e];
          }
          if (seen[rb] !== mark) {
            seen[rb] = mark;
            if (rEdges === eCap) growREdges();
            edgeAt[rb] = rEdges;
            rTo[rEdges] = rb;
            rCost[rEdges] = extra;
            rEdges++;
          } else {
            const idx = edgeAt[rb];
            if (extra < rCost[idx]) rCost[idx] = extra;
          }
        }
      }
      for (let idx = eStart; idx < rEdges; idx++) {
        const rb = rTo[idx];
        const dx = regX[rb] - rx;
        const dz = regZ[rb] - rz;
        rCost[idx] += Math.sqrt(dx * dx + dz * dz) * 0.5 * (rf + regFactor[rb]);
      }
    }
  };
  for (let r = 0; r < rCount; r += 256) {
    buildCoarseEdges(r, Math.min(rCount, r + 256));
    yield;
  }
  rFirst[rCount] = rEdges;

  const reg: Regions = {
    count: rCount,
    regionOf,
    x: regX.subarray(0, rCount),
    z: regZ.subarray(0, rCount),
    rep: regRep.subarray(0, rCount),
    baseMask: regBase.subarray(0, rCount),
    first: rFirst,
    to: rTo.subarray(0, rEdges),
    cost: rCost.subarray(0, rEdges),
  };
  regionsMap.set(n, reg);
  return reg;
}

/**
 * Runs coarse A* on `reg` from `startR` to `goalR` in slices, writing the forward region sequence into
 * `cs.pathBuf[0..pLen-1]`. Returns `pLen`, or 0 if unreachable.
 */
function* findCoarsePath(
  reg: Regions,
  cs: CoarseScratch,
  startR: number,
  goalR: number,
  shutMask: number,
  hasKeep: boolean,
  kx: number,
  kz: number,
  kr2: number,
): Generator<void, number> {
  const { x, z, baseMask, first, to, cost } = reg;
  const { g, came, done, stamp } = cs;
  if (++cs.gen > 0xfffffff0) {
    stamp.fill(0);
    cs.gen = 1;
  }
  const gen = cs.gen;
  const gx = x[goalR];
  const gz = z[goalR];

  let heap = cs.heap;
  let heapF = cs.heapF;
  let hLen = 0;
  const push = (node: number, nf: number) => {
    if (hLen === heap.length) {
      const nh = new Int32Array(heap.length * 2);
      nh.set(heap);
      heap = cs.heap = nh;
      const nfh = new Float64Array(heapF.length * 2);
      nfh.set(heapF);
      heapF = cs.heapF = nfh;
    }
    let k = hLen++;
    while (k > 0) {
      const p = (k - 1) >> 2;
      if (heapF[p] <= nf) break;
      heap[k] = heap[p];
      heapF[k] = heapF[p];
      k = p;
    }
    heap[k] = node;
    heapF[k] = nf;
  };
  const pop = (): number => {
    const top = heap[0];
    const lastN = heap[--hLen];
    const lastF = heapF[hLen];
    if (hLen > 0) {
      let k = 0;
      for (;;) {
        const c1 = (k << 2) + 1;
        if (c1 >= hLen) break;
        let m = c1;
        let mf = heapF[c1];
        const c2 = c1 + 1;
        if (c2 < hLen) {
          const f2 = heapF[c2];
          if (f2 < mf) {
            mf = f2;
            m = c2;
          }
          const c3 = c1 + 2;
          if (c3 < hLen) {
            const f3 = heapF[c3];
            if (f3 < mf) {
              mf = f3;
              m = c3;
            }
            const c4 = c1 + 3;
            if (c4 < hLen) {
              const f4 = heapF[c4];
              if (f4 < mf) {
                mf = f4;
                m = c4;
              }
            }
          }
        }
        if (lastF <= mf) break;
        heap[k] = heap[m];
        heapF[k] = mf;
        k = m;
      }
      heap[k] = lastN;
      heapF[k] = lastF;
    }
    return top;
  };

  stamp[startR] = gen;
  g[startR] = 0;
  came[startR] = -1;
  done[startR] = 0;
  {
    const dx = x[startR] - gx;
    const dz = z[startR] - gz;
    push(startR, Math.sqrt(dx * dx + dz * dz));
  }

  let reached = startR === goalR;
  for (let k = 1; hLen > 0; k++) {
    if ((k & 511) === 0) yield;
    const i = pop();
    if (i === goalR) {
      reached = true;
      break;
    }
    if (done[i]) continue;
    done[i] = 1;
    const gi = g[i];
    for (let e = first[i], end = first[i + 1]; e < end; e++) {
      const t = to[e];
      if ((baseMask[t] & shutMask) !== 0) continue;
      const st = stamp[t] === gen;
      if (st && done[t]) continue;
      let ec = cost[e];
      if (hasKeep) {
        const dx = x[t] - kx;
        const dz = z[t] - kz;
        if (dx * dx + dz * dz > kr2) ec *= 1 + OUTSIDE;
      }
      const c = gi + ec;
      if (st && c >= g[t]) continue;
      stamp[t] = gen;
      done[t] = 0;
      g[t] = c;
      came[t] = i;
      const dx = x[t] - gx;
      const dz = z[t] - gz;
      push(t, c + Math.sqrt(dx * dx + dz * dz));
    }
  }
  if (!reached) return 0;

  let pLen = 0;
  let pBuf = cs.pathBuf;
  for (let r = goalR; r !== -1; r = came[r]) {
    if (pLen === pBuf.length) {
      const np = new Int32Array(pBuf.length * 2);
      np.set(pBuf);
      pBuf = cs.pathBuf = np;
    }
    pBuf[pLen++] = r;
    if (r === startR) break;
  }
  // Reverse in place so pBuf[0] === startR and pBuf[pLen - 1] === goalR.
  for (let l = 0, r = pLen - 1; l < r; l++, r--) {
    const tmp = pBuf[l];
    pBuf[l] = pBuf[r];
    pBuf[r] = tmp;
  }
  return pLen;
}

/** Marks the sub-corridor `pBuf[i0..i1]` + 1-hop neighbour halo and returns the corridor generation stamp. */
function markSubCorridor(reg: Regions, cs: CoarseScratch, i0: number, i1: number, shutMask: number): number {
  const { baseMask, first, to } = reg;
  const { corridor, pathBuf } = cs;
  if (++cs.cGen > 0xfffffff0) {
    corridor.fill(0);
    cs.cGen = 1;
  }
  const cGen = cs.cGen;
  for (let p = i0; p <= i1; p++) {
    const r = pathBuf[p];
    corridor[r] = cGen;
    for (let e = first[r], end = first[r + 1]; e < end; e++) {
      const nb = to[e];
      if ((baseMask[nb] & shutMask) === 0) corridor[nb] = cGen;
    }
  }
  return cGen;
}

/**
 * Space for one search at a time, which is a lot to make for each. What is in it for a node only counts if its `stamp`
 * matches this search's `gen`, so nothing has to be cleared between searches.
 */
export type Scratch = {
  g: Float64Array;
  came: Int32Array;
  cameNode: Int32Array;
  stamp: Uint32Array;
  gen: number;
  heap: Int32Array;
  heapF: Float64Array;
  coarse?: CoarseScratch;
};
export const scratch = (n: Nav): Scratch => ({
  g: new Float64Array(n.x.length),
  came: new Int32Array(n.x.length),
  cameNode: new Int32Array(n.x.length),
  stamp: new Uint32Array(n.x.length),
  gen: 0,
  heap: new Int32Array(4096),
  heapF: new Float64Array(4096),
});
/**
 * Looks through at most `most` nodes, and gives up after that. With `keep`, a circle, ways that go outside it cost
 * more, so they keep in it where they can.
 */
export function* pathSteps(
  n: Nav,
  from: number,
  to: number,
  s = scratch(n),
  side = -1,
  most = Infinity,
  keep: { x: number; z: number; r: number } | null = null,
): Generator<void, Way[] | null> {
  if (from < 0 || to < 0) return null;
  if (from === to) return [];
  const nx = n.x;
  const ny = n.y;
  const nz = n.z;
  const first = n.first;
  const toArr = n.to;
  const kind = n.kind;
  const cost = n.cost;
  const duck = n.duck;
  const via = n.via;
  const ladders = n.world.ladders;
  const lowArr = n.low;
  const offArr = n.off;
  const wetArr = n.wet;
  const snugArr = snugOf(n);
  // The other side's base, and as near as a body gets to it.
  const shut = side < 0 ? [] : n.world.bases.filter(q => q.side !== side);
  const shutLen = shut.length;
  const hasKeep = keep !== null;
  const kx = keep ? keep.x : 0;
  const kz = keep ? keep.z : 0;
  const kr2 = keep ? keep.r * keep.r : 0;
  // Over long ways it needn't be quite the quickest, or finding it takes too long, the more so as keeping off walls
  // makes for more to look through.
  const keen = isLarge(n.world) ? 1.25 : 1;
  const { g, came, cameNode, stamp } = s;
  const built = n.shut ?? null;

  let count = 0;
  // Runs fine A* from `segFrom` until reaching `segTo` (or any valid node in `targetR` when `targetR >= 0`),
  // appending raw Way[] to `out` and returning the reached node index (or -1 on failure/cap).
  const runSegment = function* (
    segFrom: number,
    segTo: number,
    out: Way[],
    regionOf: Int32Array | null,
    corridor: Uint32Array | null,
    cGen: number,
    targetR = -1,
    needOpen = false,
    aimX = nx[segTo],
    aimZ = nz[segTo],
  ): Generator<void, number> {
    if (segFrom === segTo) return segFrom;
    const dx0 = nx[segFrom] - aimX;
    const dz0 = nz[segFrom] - aimZ;
    if (s.gen > 0xfffffff0) {
      stamp.fill(0);
      s.gen = 0;
    }
    const openGen = s.gen + 1;
    const closedGen = s.gen + 2;
    s.gen = closedGen;

    let heap = s.heap;
    let heapF = s.heapF;
    let hLen = 1;
    stamp[segFrom] = openGen;
    g[segFrom] = 0;
    came[segFrom] = -1;
    cameNode[segFrom] = -1;
    heap[0] = segFrom;
    heapF[0] = keen * Math.sqrt(dx0 * dx0 + dz0 * dz0);
    let reached = -1;

    // Run A* in batches inside a plain non-generator function so V8 compiles the inner loop cleanly.
    const runBatch = (batch: number): number => {
      let steps = 0;
      while (hLen > 0) {
        const i = heap[0];
        const lastN = heap[--hLen];
        const lastF = heapF[hLen];
        if (hLen > 0) {
          let k = 0;
          for (;;) {
            const c1 = (k << 2) + 1;
            if (c1 >= hLen) break;
            let m = c1;
            let mf = heapF[c1];
            const c2 = c1 + 1;
            if (c2 < hLen) {
              const f2 = heapF[c2];
              if (f2 < mf) {
                mf = f2;
                m = c2;
              }
              const c3 = c1 + 2;
              if (c3 < hLen) {
                const f3 = heapF[c3];
                if (f3 < mf) {
                  mf = f3;
                  m = c3;
                }
                const c4 = c1 + 3;
                if (c4 < hLen) {
                  const f4 = heapF[c4];
                  if (f4 < mf) {
                    mf = f4;
                    m = c4;
                  }
                }
              }
            }
            if (lastF <= mf) break;
            heap[k] = heap[m];
            heapF[k] = mf;
            k = m;
          }
          heap[k] = lastN;
          heapF[k] = lastF;
        }

        if (
          targetR >= 0
            ? regionOf![i] === targetR && (!needOpen || (!lowArr[i] && !offArr[i] && !wetArr[i] && snugArr[i] === 0))
            : i === segTo
        ) {
          reached = i;
          return 1;
        }
        if (stamp[i] === closedGen) continue;
        stamp[i] = closedGen;
        if (++count > most) return -1;

        const gi = g[i];
        for (let e = first[i], end = first[i + 1]; e < end; e++) {
          const ek = kind[e];
          if (ek === LEAP) continue;
          const t = toArr[e];
          if (corridor !== null && corridor[regionOf![t]] !== cGen) continue;
          const st = stamp[t];
          if (st === closedGen || (built !== null && built[t])) continue;
          // A little dearer close to walls, so ways keep off them and round corners rather than scrape them.
          const ec = cost[e];
          let c = gi + ec + (ek === WALK ? TIGHT * snugArr[t] : 0);
          if (hasKeep) {
            const dkx = nx[t] - kx;
            const dkz = nz[t] - kz;
            if (dkx * dkx + dkz * dkz > kr2) c += ec * OUTSIDE;
          }
          if (st === openGen && c >= g[t]) continue;
          if (shutLen > 0) {
            const tx = nx[t];
            const ty = ny[t];
            const tz = nz[t];
            let blocked = false;
            for (let b = 0; b < shutLen; b++) {
              const q = shut[b];
              if (tx > q.x0 - R && tx < q.x1 + R && tz > q.z0 - R && tz < q.z1 + R && ty > q.y0 - 0.5 && ty < q.y1) {
                blocked = true;
                break;
              }
            }
            if (blocked) continue;
          }
          stamp[t] = openGen;
          g[t] = c;
          came[t] = e;
          cameNode[t] = i;
          const dx = nx[t] - aimX;
          const dz = nz[t] - aimZ;
          const nf = c + keen * Math.sqrt(dx * dx + dz * dz);
          if (hLen === heap.length) {
            const nh = new Int32Array(heap.length * 2);
            nh.set(heap);
            heap = s.heap = nh;
            const nfh = new Float64Array(heapF.length * 2);
            nfh.set(heapF);
            heapF = s.heapF = nfh;
          }
          let k = hLen++;
          while (k > 0) {
            const p = (k - 1) >> 2;
            if (heapF[p] <= nf) break;
            heap[k] = heap[p];
            heapF[k] = heapF[p];
            k = p;
          }
          heap[k] = t;
          heapF[k] = nf;
        }
        if (++steps >= batch) return 0;
      }
      return 1;
    };

    for (;;) {
      const res = runBatch(256);
      if (res < 0) return -1;
      if (res > 0) break;
      yield;
    }

    if (reached < 0) return -1;
    const baseLen = out.length;
    for (let i = reached; i !== segFrom; i = cameNode[i]) {
      const e = came[i];
      out.push({
        x: nx[i],
        y: ny[i],
        z: nz[i],
        by: MOVES[kind[e]],
        low: !!duck[e],
        ladder: via[e] >= 0 ? ladders[via[e]] : null,
      });
    }
    for (let l = baseLen, r = out.length - 1; l < r; l++, r--) {
      const tmp = out[l];
      out[l] = out[r];
      out[r] = tmp;
    }
    return reached;
  };

  const dx0 = nx[from] - nx[to];
  const dz0 = nz[from] - nz[to];
  const straightDist = Math.sqrt(dx0 * dx0 + dz0 * dz0);

  // Hierarchical corridor-segmented search on larger maps: coarse A* picks the globally optimal macro route,
  // open dry stretches glide across via straight() in O(1), and obstructed spans run short fine A* sub-searches.
  if (nx.length >= REGION_MIN_NODES && (straightDist >= 12 || hasKeep) && most >= 500) {
    const reg = regionsMap.get(n.of ?? n) ?? (yield* regionSteps(n));
    const startR = reg.regionOf[from];
    const goalR = reg.regionOf[to];
    let shutMask = 0;
    for (let b = 0; b < shutLen; b++) shutMask |= 1 << shut[b].side;
    if ((reg.baseMask[goalR] & shutMask) !== 0) return null;
    if (startR !== goalR) {
      let cs = s.coarse;
      if (!cs || cs.corridor.length !== reg.count) s.coarse = cs = coarseScratch(reg.count);
      const pLen = yield* findCoarsePath(reg, cs, startR, goalR, shutMask, hasKeep, kx, kz, kr2);
      if (!pLen) return null;

      const pBuf = cs.pathBuf;
      const regRep = reg.rep;
      const regOf = reg.regionOf;
      const regX = reg.x;
      const regZ = reg.z;
      const isOpenRep = (u: number) => !lowArr[u] && !offArr[u] && !wetArr[u] && snugArr[u] === 0;
      const inKeepNode = (u: number) => {
        if (!hasKeep) return true;
        const dkx = nx[u] - kx;
        const dkz = nz[u] - kz;
        return dkx * dkx + dkz * dkz <= kr2;
      };

      const raw: Way[] = [];
      let curNode = from;
      let curIdx = 0;
      let paused = 0;
      while (curNode !== to) {
        // A long way is many short searches, none of them long enough to pause by itself.
        if (count - paused >= 256) {
          paused = count;
          yield;
        }
        // 1. Try greedy straight-line dry walk from an open standing node to the furthest open region ahead (up to 16
        // m).
        // With `keep`, allow gliding inside the circle, into it, or along outside segments, but never jumping out from
        // inside.
        let jumped = false;
        if (isOpenRep(curNode)) {
          const curIn = inKeepNode(curNode);
          const maxK = curIdx + 5 < pLen - 1 ? curIdx + 5 : pLen - 1;
          const ax = nx[curNode];
          const ay = ny[curNode];
          const az = nz[curNode];
          for (let k = maxK; k > curIdx; k--) {
            const isEnd = k === pLen - 1;
            const cand = isEnd ? to : regRep[pBuf[k]];
            if (cand === curNode || !isOpenRep(cand)) continue;
            if (curIn && !inKeepNode(cand)) continue;
            const dx = nx[cand] - ax;
            const dz = nz[cand] - az;
            if (dx * dx + dz * dz > 256) continue;
            if (straight(n, { x: ax, y: ay, z: az }, { x: nx[cand], y: ny[cand], z: nz[cand] }, shut, snugArr, true)) {
              raw.push({ x: nx[cand], y: ny[cand], z: nz[cand], by: 'walk', low: false, ladder: null });
              curNode = cand;
              curIdx = k;
              jumped = true;
              break;
            }
          }
        }
        if (jumped) continue;

        // 2. Obstructed span: run fine A* inside a short sub-corridor and stop at the optimal entry into the target
        // region
        // (aimed toward the next region beyond it so we never detour to a chunk centroid).
        let subIdx = curIdx + 2 < pLen - 1 ? curIdx + 2 : pLen - 1;
        const capIdx = curIdx + 6 < pLen - 1 ? curIdx + 6 : pLen - 1;
        while (subIdx < capIdx && !isOpenRep(regRep[pBuf[subIdx]])) subIdx++;
        const isFinal = subIdx === pLen - 1;
        const targetR = isFinal ? -1 : pBuf[subIdx];
        const needOpen = !isFinal && isOpenRep(regRep[targetR]);
        const aimR = isFinal ? -1 : subIdx + 1 < pLen - 1 ? pBuf[subIdx + 1] : -1;
        const aimX = isFinal ? nx[to] : aimR >= 0 ? regX[aimR] : nx[to];
        const aimZ = isFinal ? nz[to] : aimR >= 0 ? regZ[aimR] : nz[to];
        const cGen = markSubCorridor(reg, cs, curIdx, subIdx, shutMask);
        const landed = yield* runSegment(
          curNode,
          isFinal ? to : regRep[targetR],
          raw,
          regOf,
          cs.corridor,
          cGen,
          targetR,
          needOpen,
          aimX,
          aimZ,
        );
        if (landed < 0) {
          // The rough way was worked out without what this match has built on it, so go round that with the whole field
          // to look in.
          if (built === null || (yield* runSegment(curNode, to, raw, null, null, 0)) < 0) return null;
          break;
        }
        curNode = landed;
        curIdx = subIdx;
      }
      return yield* straighten(n, from, raw, shut, snugArr);
    }
  }

  // Short path, small map, or tight `most` cap: direct fine A*.
  const raw: Way[] = [];
  if ((yield* runSegment(from, to, raw, null, null, 0)) < 0) return null;
  return yield* straighten(n, from, raw, shut, snugArr);
}

type Spot = { x: number; y: number; z: number };
/** How much dearer a step outside a circle to keep in is, as a share of what it would cost. */
const OUTSIDE = 3;
/** Extra cost for each way on foot missing from a node, as next to a wall or an edge. */
const TIGHT = 0.07;
const snugs = new WeakMap<Nav, Uint8Array>();
/** How many of the eight ways on foot are missing from each node, precomputed during buildNav (or lazily once). */
function snugOf(n: Nav): Uint8Array {
  if (n.of) return snugOf(n.of);
  let s = snugs.get(n);
  if (!s) {
    const len = n.x.length;
    const first = n.first;
    const to = n.to;
    const kind = n.kind;
    const ny = n.y;
    s = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      const yi = ny[i];
      let k = 0;
      for (let e = first[i], end = first[i + 1]; e < end; e++) {
        if (kind[e] === WALK && Math.abs(ny[to[e]] - yi) < 0.3) k++;
      }
      s[i] = k >= 8 ? 0 : 8 - k;
    }
    snugs.set(n, s);
  }
  return s;
}
/**
 * Whether a body can walk straight from `a` to `b`: standing room at every grid point round the line, no step bigger
 * than a stair, and kept out of `shut` (and `wet` when `dry`).
 */
function straight(n: Nav, a: Spot, b: Spot, shut: Base[], snugArr: Uint8Array, dry = false): boolean {
  const cell = n.cell;
  const nxGrid = n.nx;
  const nzGrid = n.nz;
  const ox = (-(nxGrid - 1) * cell) / 2;
  const oz = (-(nzGrid - 1) * cell) / 2;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const steps = Math.max(1, Math.ceil(d / (cell / 2)));
  const colArr = n.column;
  const ny = n.y;
  const low = n.low;
  const off = n.off;
  const wet = n.wet;
  const shutLen = shut.length;
  const invCell = 1 / cell;
  let y = a.y;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = a.x + dx * t;
    const z = a.z + dz * t;
    const gi = (x - ox) * invCell;
    const gk = (z - oz) * invCell;
    const i0 = Math.floor(gi + E);
    const k0 = Math.floor(gk + E);
    const farI = Math.abs(gi - i0) >= E;
    const farK = Math.abs(gk - k0) >= E;
    const mid = t * d > 0.6 && (1 - t) * d > 0.6;
    if (i0 < 0 || k0 < 0 || (farI ? i0 + 1 : i0) >= nxGrid || (farK ? k0 + 1 : k0) >= nzGrid) return false;
    // A body anywhere in a cell fits if it fits at all four of its corners, as a cell is no wider than a body.
    const row0 = k0 * nxGrid;
    let q = -1;
    for (let p = colArr[row0 + i0], end = colArr[row0 + i0 + 1]; p < end; p++) {
      if (Math.abs(ny[p] - y) <= G.STEP_UP + E && !low[p] && !off[p]) {
        q = p;
        break;
      }
    }
    if (q < 0 || (dry && wet[q]) || (mid && snugArr[q] > 1)) return false;
    let top = ny[q];
    if (farI) {
      q = -1;
      for (let p = colArr[row0 + i0 + 1], end = colArr[row0 + i0 + 2]; p < end; p++) {
        if (Math.abs(ny[p] - y) <= G.STEP_UP + E && !low[p] && !off[p]) {
          q = p;
          break;
        }
      }
      if (q < 0 || (dry && wet[q]) || (mid && snugArr[q] > 1)) return false;
      if (ny[q] > top) top = ny[q];
    }
    if (farK) {
      const row1 = row0 + nxGrid;
      q = -1;
      for (let p = colArr[row1 + i0], end = colArr[row1 + i0 + 1]; p < end; p++) {
        if (Math.abs(ny[p] - y) <= G.STEP_UP + E && !low[p] && !off[p]) {
          q = p;
          break;
        }
      }
      if (q < 0 || (dry && wet[q]) || (mid && snugArr[q] > 1)) return false;
      if (ny[q] > top) top = ny[q];
      if (farI) {
        q = -1;
        for (let p = colArr[row1 + i0 + 1], end = colArr[row1 + i0 + 2]; p < end; p++) {
          if (Math.abs(ny[p] - y) <= G.STEP_UP + E && !low[p] && !off[p]) {
            q = p;
            break;
          }
        }
        if (q < 0 || (dry && wet[q]) || (mid && snugArr[q] > 1)) return false;
        if (ny[q] > top) top = ny[q];
      }
    }
    if (Math.abs(top - y) > G.STEP_UP + E) return false;
    y = top;
    for (let bi = 0; bi < shutLen; bi++) {
      const sq = shut[bi];
      if (x > sq.x0 - R && x < sq.x1 + R && z > sq.z0 - R && z < sq.z1 + R && y > sq.y0 - 0.5 && y < sq.y1)
        return false;
    }
  }
  return Math.abs(y - b.y) <= G.STEP_UP + E;
}
/**
 * Cuts out the grid's zigzags: on foot they go straight to the furthest way they can walk to directly. Jumps, drops,
 * ladders and crawling are kept as they are.
 */
function* straighten(n: Nav, from: number, ways: Way[], shut: Base[], snugArr: Uint8Array): Generator<void, Way[]> {
  const out: Way[] = [];
  const wLen = ways.length;
  const plain = (w: Way) => w.by === 'walk' && !w.low && !w.ladder;
  let a: Spot = { x: n.x[from], y: n.y[from], z: n.z[from] };
  let low = !!n.low[from];
  for (let i = 0, k = 1; i < wLen; k++) {
    let j = i;
    if ((k & 7) === 0) yield;
    // The last step before a jump, a drop or a crawl is kept, so they come up to it square on as the grid has it.
    if (plain(ways[i]) && !low) {
      const cap = i + 31 < wLen - 1 ? i + 31 : wLen - 1;
      let maxK = i;
      while (maxK < cap && plain(ways[maxK + 1]) && (maxK + 2 >= wLen || plain(ways[maxK + 2]))) maxK++;
      // Step by 4: mathematically identical to scanning k <= j + 4, with ~4x fewer straight() calls on open runs.
      while (j < maxK) {
        const hi = j + 4 < maxK ? j + 4 : maxK;
        let hit = -1;
        for (let k = hi; k > j; k--) {
          if (straight(n, a, ways[k], shut, snugArr)) {
            hit = k;
            break;
          }
        }
        if (hit < 0) break;
        j = hit;
      }
    }
    out.push(ways[j]);
    a = ways[j];
    low = ways[j].low;
    i = j + 1;
  }
  return out;
}

/** Further than this from the next way, a walker heads straight at it. */
const STRAIGHT = 0.7;
/**
 * Walks a body somewhere by giving the controls for each tick, like a player would. Pass a yaw to look somewhere else
 * on the way, and add FIRE and pitch as you please.
 */
export class Walker {
  readonly nav: Nav;
  /** What is left of the way. */
  ways: Way[] = [];
  protected goal = -1;
  private best = Infinity;
  private slow = 0;
  private back = 0;
  private tries = 0;
  private last = { x: 0, z: 0 };
  constructor(nav: Nav) {
    this.nav = nav;
  }
  get arrived() {
    return this.goal >= 0 && !this.ways.length;
  }
  /** False if there is no way there. */
  go(b: Body, x: number, y: number, z: number): boolean {
    return this.goTo(b, nodeAt(this.nav, x, y, z));
  }
  goTo(b: Body, node: number): boolean {
    const p = path(this.nav, nodeAt(this.nav, b.x, b.y, b.z), node);
    return this.set(b, node, p);
  }
  protected set(b: Body, node: number, p: Way[] | null): boolean {
    this.goal = p ? node : -1;
    this.ways = p ?? [];
    this.best = Infinity;
    this.slow = 0;
    this.last = { x: b.x, z: b.z };
    return !!p;
  }
  control(b: Body, yaw?: number): K.Control {
    let t = this.ways[0];
    const far = (q: Way) => Math.hypot(q.x - b.x, q.z - b.z);
    // Through corners a little early, but exactly onto the far side of a jump or a drop.
    while (
      t &&
      far(t) < (this.ways[1]?.by === 'walk' ? 0.18 : 0.08) &&
      Math.abs(t.y - b.y) < (t.by === 'walk' ? 0.6 : 0.3) &&
      (b.ground || t.by === 'walk')
    ) {
      this.last = t;
      this.ways.shift();
      this.best = Infinity;
      this.slow = 0;
      t = this.ways[0];
    }
    if (!t) return K.tidy({ ...K.IDLE, yaw: yaw ?? 0 });
    let tx = t.x;
    let tz = t.z;
    let buttons = 0;
    const rung = t.ladder && b.y < t.ladder.y1 - 0.1 ? t.ladder : null;
    if (rung) {
      // Line up with the rungs, then lean on them.
      const [fx, fz] = foot(rung);
      const off = rung.nx ? Math.abs(b.z - fz) : Math.abs(b.x - fx);
      tx = fx - (off < 0.15 ? rung.nx : 0);
      tz = fz - (off < 0.15 ? rung.nz : 0);
    }
    // In an elevator: up or down until level with the floor wanted, and there it stops by itself.
    if (t.by === 'lift') buttons |= b.y < t.y - 0.05 ? K.JUMP : b.y > t.y + 0.05 ? K.CROUCH : 0;
    const down = t.by === 'drop' && b.y > t.y + 0.1;
    if (down && b.climb) {
      buttons |= K.CROUCH;
      tx = b.x;
      tz = b.z;
    } else if (down && b.ground) {
      tx += Math.sign(Math.round((t.x - this.last.x) * 4)) * 0.2;
      tz += Math.sign(Math.round((t.z - this.last.z) * 4)) * 0.2;
    }
    const gap = far(t) + Math.abs(t.y - b.y) * 0.5;
    if (gap < this.best - 0.02) {
      this.best = gap;
      this.slow = 0;
    }
    // Not getting anywhere: back off and think again.
    else if (++this.slow > 60) {
      this.back = 8 + (++this.tries % 5) * 6;
      this.slow = 0;
    }
    if (this.back > 0) {
      if (--this.back === 0 && this.goal >= 0) {
        // In the air there may be nowhere to start from, and then they keep to the way they had until they land.
        const { goal, ways } = this;
        if (!this.goTo(b, goal)) {
          this.goal = goal;
          this.ways = ways;
        }
      }
      tx = 2 * b.x - tx;
      tz = 2 * b.z - tz;
    }
    const careful = t.by !== 'walk' || this.ways[1]?.by !== 'walk';
    const k = t.ladder || (t.by === 'jump' && !b.ground) ? 10 : careful ? 2.5 : 8;
    if (t.low || (this.ways[1]?.low && far(t) < 0.6)) buttons |= K.CROUCH;
    if (t.by === 'jump' && b.ground && far(t) < 1.2) buttons |= K.JUMP;
    // Harder while crouched, which is slow, or an edge is never quite stepped off.
    const push = buttons & K.CROUCH && b.ground ? G.TUCK / G.CROUCH : 1;
    let wx: number, wz: number;
    if (careful || rung || this.back > 0 || far(t) < STRAIGHT) {
      // Each axis by itself, so being a hair out of line with a gap is soon put right.
      const pull = (d: number) =>
        Math.abs(d) < 1e-4 ? 0 : Math.sign(d) * Math.max(0.02 * push, Math.min(1, Math.abs(d) * k * push));
      wx = pull(tx - b.x);
      wz = pull(tz - b.z);
    } else {
      // On foot along a long stretch, straight at it rather than first one way and then the other.
      const dx = tx - b.x;
      const dz = tz - b.z;
      const l = Math.hypot(dx, dz);
      wx = dx / l;
      wz = dz / l;
    }
    const len = Math.hypot(wx, wz);
    const look = yaw ?? (this.slow > 10 || !len ? 0 : Math.atan2(-wx, -wz));
    const s = Math.sin(look);
    const c = Math.cos(look);
    if (len > 1) {
      wx /= len;
      wz /= len;
    }
    return K.tidy({ b: buttons, side: wx * c - wz * s, fwd: -wx * s - wz * c, yaw: look, pitch: 0 });
  }
}

/** What robots share about a map. */
export type Guide = {
  nav: Nav;
  /** Places out of the water that can be got to and back from, by level: under the ground, on it and above it. */ under: number[];
  ground: number[];
  up: number[];
  /** Where they can be sent. */ good: Uint8Array;
  /** The same with only what the map itself has on it. */ was?: Uint8Array;
};
// Worlds live for the life of the server. Keep builds alive between lobby ticks,
// but let the last match holding a guide release it when it ends.
const guides = new WeakMap<World, WeakRef<Guide>>();
const preparing = new Map<
  World,
  { it: Generator<void, Guide> | null; done: Guide | null; wait: number; last: number }
>();
function* guideSteps(w: World): Generator<void, Guide> {
  const nav = yield* navSteps(w);
  const starts: number[] = [];
  yield;
  // A field nobody starts on foot in has only places scattered over it.
  for (const s of w.spawns.length ? w.spawns : w.scattered) starts.push(nodeAt(nav, s.x, s.y, s.z));
  const reach = yield* floodSteps(nav, starts);
  const home = yield* floodSteps(nav, starts, true);
  if (nav.x.length >= REGION_MIN_NODES) yield* regionSteps(nav);
  const len = nav.x.length;
  const nx = nav.x;
  const ny = nav.y;
  const nz = nav.z;
  const off = nav.off;
  const low = nav.low;
  const wet = nav.wet;
  const under: number[] = [];
  const ground: number[] = [];
  const up: number[] = [];
  const good = new Uint8Array(len);
  const bases = w.bases;
  const nBases = bases.length;
  const lie = w.terrain.lie;
  const W = w.w;
  const D = w.d;
  const hw = W / 2;
  const hd = D / 2;
  for (let i = 0; i < len; i++) {
    if ((i & 16383) === 16383) yield;
    if (!reach[i] || !home[i]) continue;
    const x = nx[i];
    const y = ny[i];
    const z = nz[i];
    let inBase = false;
    for (let b = 0; b < nBases; b++) {
      const q = bases[b];
      if (x > q.x0 - R && x < q.x1 + R && z > q.z0 - R && z < q.z1 + R && y > q.y0 - 0.5 && y < q.y1) {
        inBase = true;
        break;
      }
    }
    if (inBase) continue;
    good[i] = 1;
    if (!off[i] && !low[i] && !wet[i]) {
      let ly = 0;
      if (lie) {
        const gi = Math.floor(x + hw);
        const gk = Math.floor(z + hd);
        if (gi >= 0 && gk >= 0 && gi < W && gk < D) ly = lie[gk * W + gi];
      }
      const h = y - ly;
      if (h < -1.3) under.push(i);
      else if (h > 1.3) up.push(i);
      else ground.push(i);
    }
  }
  return { nav, under, ground, up, good };
}
function* floodSteps(n: Nav, from: number[], back = false): Generator<void, Uint8Array> {
  const len = n.x.length;
  const it = new Uint8Array(len);
  const stack = new Int32Array(len);
  let sp = 0;
  for (let i = 0; i < from.length; i++) {
    const v = from[i];
    if (v >= 0 && !it[v]) {
      it[v] = 1;
      stack[sp++] = v;
    }
  }
  if (!back) {
    const first = n.first;
    const to = n.to;
    const kind = n.kind;
    for (let k = 0; sp;) {
      const i = stack[--sp];
      if ((++k & 4095) === 0) yield;
      for (let e = first[i], end = first[i + 1]; e < end; e++) {
        if (kind[e] !== LEAP) {
          const t = to[e];
          if (!it[t]) {
            it[t] = 1;
            stack[sp++] = t;
          }
        }
      }
    }
  } else {
    const b = yield* backSteps(n);
    const first = b.first;
    const to = b.from;
    for (let k = 0; sp;) {
      const i = stack[--sp];
      if ((++k & 4095) === 0) yield;
      for (let e = first[i], end = first[i + 1]; e < end; e++) {
        const t = to[e];
        if (!it[t]) {
          it[t] = 1;
          stack[sp++] = t;
        }
      }
    }
  }
  return it;
}
const overs = new WeakMap<World, Guide>();
/** How far under a floor laid for one match the ground may be for it to be what they walk on instead, in metres. */
const UNDER = 2.2;
/**
 * The guide to a map with more on it for one match. All it has of its own is which places are built over, so that
 * robots go round and between. They don't climb on any of it.
 */
function over(w: World, g: Guide): Guide {
  const n = g.nav;
  const { start, ids, b } = w.grid;
  const new0 = w.under!.boxes.length;
  const shut = new Uint8Array(n.x.length);
  const good = g.good.slice();
  const off = n.off.slice();
  const y = w.floors ? n.y.slice() : n.y;
  const wet = w.floors ? n.wet.slice() : n.wet;
  const ox = (-(n.nx - 1) * n.cell) / 2;
  const oz = (-(n.nz - 1) * n.cell) / 2;
  const seen = new Set<number>();
  const close = (q: number) => {
    shut[q] = off[q] = 1;
    good[q] = 0;
  };
  // What there was to stand on under a new floor is on it now, and out of bounds where there is a hole in it.
  for (const f of w.floors ?? []) {
    for (
      let k = Math.max(0, Math.floor((f.z0 - oz) / n.cell)),
        k1 = Math.min(n.nz - 1, Math.ceil((f.z1 - oz) / n.cell)),
        i0 = Math.max(0, Math.floor((f.x0 - ox) / n.cell)),
        i1 = Math.min(n.nx - 1, Math.ceil((f.x1 - ox) / n.cell));
      k <= k1 && i0 <= i1;
      k++
    ) {
      for (let q = n.column[k * n.nx + i0]; q < n.column[k * n.nx + i1 + 1]; q++) {
        if (n.x[q] > f.x0 && n.x[q] < f.x1 && n.z[q] > f.z0 && n.z[q] < f.z1 && y[q] > f.y0 - UNDER && y[q] < f.y1) {
          y[q] = f.y1;
          wet[q] = 0;
          if (!overlaps(w, n.x[q] - R, f.y1 - 0.1, n.z[q] - R, n.x[q] + R, f.y1, n.z[q] + R)) close(q);
        }
      }
    }
  }
  for (let c = 0; c < w.w * w.d; c++) {
    for (let j = start[c + 1] - 1; j >= start[c] && ids[j] >= new0; j--) seen.add(ids[j]);
  }
  for (const id of seen) {
    const o = id * 6;
    const i1 = Math.min(n.nx - 1, Math.floor((b[o + 3] + R - ox) / n.cell));
    const k1 = Math.min(n.nz - 1, Math.floor((b[o + 5] + R - oz) / n.cell));
    for (let k = Math.max(0, Math.ceil((b[o + 2] - R - oz) / n.cell)); k <= k1; k++) {
      for (let i = Math.max(0, Math.ceil((b[o] - R - ox) / n.cell)); i <= i1; i++) {
        for (let q = n.column[k * n.nx + i]; q < n.column[k * n.nx + i + 1]; q++) {
          if (shut[q] || overlaps(w, n.x[q] - R, y[q], n.z[q] - R, n.x[q] + R, y[q] + G.TALL, n.z[q] + R)) close(q);
        }
      }
    }
  }
  for (const p of w.posts ?? []) {
    const r = p.r + R;
    const i1 = Math.min(n.nx - 1, Math.floor((p.x + r - ox) / n.cell));
    const k1 = Math.min(n.nz - 1, Math.floor((p.z + r - oz) / n.cell));
    for (let k = Math.max(0, Math.ceil((p.z - r - oz) / n.cell)); k <= k1; k++) {
      for (let i = Math.max(0, Math.ceil((p.x - r - ox) / n.cell)); i <= i1; i++) {
        for (let q = n.column[k * n.nx + i]; q < n.column[k * n.nx + i + 1]; q++) {
          if (Math.hypot(n.x[q] - p.x, n.z[q] - p.z) < r && y[q] < p.y1 && y[q] + G.TALL > p.y0) close(q);
        }
      }
    }
  }
  return { ...g, nav: { ...n, y, wet, world: w, off, of: n, shut }, good, was: g.good };
}
/**
 * Keeps the robots of one match, whose own `g` is, out of wherever between `x0`, `z0` and `x1`, `z1` `fills` says
 * something has come to stand, and gives back what lets them in again once it has gone.
 */
export function block(
  { nav: n, good, was }: Guide,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  fills: (x: number, y: number, z: number) => boolean,
): () => void {
  const { shut, off, of } = n;
  const all: number[] = [];
  if (!shut || !of || !was) return () => {};
  const ox = (-(n.nx - 1) * n.cell) / 2;
  const oz = (-(n.nz - 1) * n.cell) / 2;
  const i1 = Math.min(n.nx - 1, Math.floor((x1 - ox) / n.cell));
  const k1 = Math.min(n.nz - 1, Math.floor((z1 - oz) / n.cell));
  for (let k = Math.max(0, Math.ceil((z0 - oz) / n.cell)); k <= k1; k++) {
    for (let i = Math.max(0, Math.ceil((x0 - ox) / n.cell)); i <= i1; i++) {
      for (let q = n.column[k * n.nx + i]; q < n.column[k * n.nx + i + 1]; q++) {
        // Something else may stand there already, so each is counted.
        if (shut[q] < 255 && fills(n.x[q], n.y[q], n.z[q])) {
          all.push(q);
          shut[q]++;
          off[q] = 1;
          good[q] = 0;
        }
      }
    }
  }
  return () => {
    for (const q of all) {
      if (!--shut[q]) {
        off[q] = of.off[q];
        good[q] = was[q];
      }
    }
  };
}
/** The guide to a map, made once for every room and worked on for at most `ms` at a time. Null until it is finished. */
export function guideOf(w: World, ms: number): Guide | null {
  if (w.under) {
    let o = overs.get(w);
    if (!o) {
      const g = guideOf(w.under, ms);
      if (g) overs.set(w, (o = over(w, g)));
    }
    return o ?? null;
  }
  const t = performance.now();
  for (const [world, job] of preparing) {
    if (world !== w && t - job.last > 1000) preparing.delete(world);
  }
  let g = preparing.get(w);
  if (!g) {
    const done = guides.get(w)?.deref() ?? null;
    preparing.set(w, (g = { it: done ? null : guideSteps(w), done, wait: 0, last: t }));
  }
  g.last = t;
  if (g.done) return g.done;
  // Several rooms waiting for it don't work on it all at once.
  if (t < g.wait) return null;
  while (performance.now() - t < ms) {
    const r = g.it!.next();
    if (r.done) {
      g.it = null;
      guides.set(w, new WeakRef(r.value));
      return (g.done = r.value);
    }
  }
  g.last = performance.now();
  g.wait = t + 10;
  return null;
}

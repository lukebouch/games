// Water that runs downhill, in shallow-water equations: how deep it is in each cell of a grid, and how fast it goes
// through each side of one. It slows and piles up as it
// shoals, bends round headlands, climbs beaches and drains off them, and a wave steep enough becomes a wall of water by
// itself.
// The grid is staggered and what crosses a side leaves one cell and enters the next, so none is ever lost (Stelling and
// Duinmeijer 2003).
// Only + - * / and Math.sqrt, a fixed step, and the same order every time: every machine works out the very same water.

/** Metres across a cell, and seconds in a step. */
export const CELL = 4;
export const STEP = 0.1;
const G = 9.81;
/**
 * The fastest it goes, in metres a second. No side then lets out more than a quarter of what is in a cell, so none can
 * go below empty.
 */
export const FASTEST = CELL / STEP / 4;
/** Thinner than this, in metres, it stays where it is. */
export const FILM = 0.002;
/** Over a drop it is pulled as hard as over one this deep, in metres. */
const SILL = 1.2;
const FALL = (G * STEP) / CELL;
const TAKEN = STEP / CELL / 2;
const DRAG = STEP / 2;
/**
 * Water at rest stays so until it slopes by more than this from one cell to the next, in metres, or comes in faster
 * than this, in metres a second.
 */
const REST = 1e-6;
/**
 * Cells across a patch. One where nothing has moved yet, nor in any next to it, is asleep: the sea no wave has got to,
 * and land none gets to, which is most of it for a good while.
 */
const PATCH = 5;

/**
 * What comes in and goes out at the edge: how high the sea beyond stands and how fast it goes east and south, at a side
 * by its place in `rim`. Whatever else arrives there goes out for good.
 */
export type Beyond = { level: Float64Array; east: Float64Array; south: Float64Array };

/**
 * How much the surface rises from one cell to the next, given how high the ground and the water stand in each. Over a
 * drop it is pulled no harder than over one of SILL.
 */
function slopeOver(ground: number, top: number, ground2: number, top2: number) {
  const slope = top2 - top;
  if (slope < 0) {
    const sill = ground - SILL;
    return top2 < sill ? (sill < top ? sill : top) - top : slope;
  }
  const sill = ground2 - SILL;
  return top < sill ? top2 - (sill < top2 ? sill : top2) : slope;
}
/**
 * The new speed through a side from the old one, `v`: `mid` is how deep it is there, `carried` what the water brings
 * with it from where it comes, `rough` the ground on both sides together, and `across` how fast it goes along the side.
 */
function speedOf(v: number, slope: number, mid: number, carried: number, rough: number, across: number) {
  const thick = mid > 0.05 ? mid : 0.05;
  return capped(
    ((v - FALL * slope) * thick - TAKEN * carried) / (thick + DRAG * rough * Math.sqrt(v * v + across * across)),
  );
}
const capped = (v: number) => (v > FASTEST ? FASTEST : v < -FASTEST ? -FASTEST : v);
/** How deep the water that goes through a side at `v` is there: that of the cell it leaves, over the higher ground. */
function throughAt(v: number, ground: number, deep: number, ground2: number, deep2: number) {
  return (v > 0 ? ground + deep : ground2 + deep2) - (ground > ground2 ? ground : ground2);
}

export class Water {
  readonly nx: number;
  readonly nz: number;
  /** How high the ground is in each cell, row by row, and how deep the water on it. */
  readonly bed: Float64Array;
  readonly deep: Float64Array;
  /**
   * Speed east through the west side of each cell, a row being one longer than a row of cells, and south through the
   * north side.
   */
  east: Float64Array;
  south: Float64Array;
  private east2: Float64Array;
  private south2: Float64Array;
  /** How much goes through each side, in square metres a second. */
  private readonly qe: Float64Array;
  private readonly qs: Float64Array;
  /** How rough the ground is. */
  readonly rough: Float64Array;
  private readonly open: boolean;
  /**
   * What isn't asleep, four numbers each: rows from the first up to the second, and in them cells from the third up to
   * the fourth.
   */
  awake: number[];
  /**
   * Of each patch, 0 for asleep, 1 for awake because one next to it moves, and 2 once it has moved itself. Those stay
   * awake.
   */
  private readonly patches: Uint8Array;
  private readonly px: number;
  private readonly pz: number;
  private begun = false;
  /** How far along `awake` the next step's speeds have been worked out. */
  private next = 0;

  /** `open` lets water in and out at the edge. Otherwise it is walled. */
  constructor(nx: number, nz: number, bed: Float64Array, rough: Float64Array, open: boolean) {
    this.nx = nx;
    this.nz = nz;
    this.bed = bed;
    this.rough = rough;
    this.open = open;
    this.deep = new Float64Array(nx * nz);
    this.east = new Float64Array((nx + 1) * nz);
    this.east2 = new Float64Array((nx + 1) * nz);
    this.qe = new Float64Array((nx + 1) * nz);
    this.px = Math.ceil(nx / PATCH);
    this.pz = Math.ceil(nz / PATCH);
    this.patches = new Uint8Array(this.px * this.pz).fill(1);
    // In strips, as it is later, or `ahead` would have all of the first step to do at once.
    this.awake = Array.from({ length: this.pz }, (_, z) => [z * PATCH, Math.min(nz, (z + 1) * PATCH), 0, nx]).flat();
    this.south = new Float64Array(nx * (nz + 1));
    this.south2 = new Float64Array(nx * (nz + 1));
    this.qs = new Float64Array(nx * (nz + 1));
  }
  /**
   * How many sides there are round the edge: the west side north to south, the east side, then the north side west to
   * east, and the south side.
   */
  get rim() {
    return 2 * (this.nx + this.nz);
  }

  /**
   * Works out some of the next step's speeds ahead of it, `share` of them or a little more, for whoever can't spare the
   * time for a whole step at once. Whether that is all of them.
   */
  ahead(share = 1): boolean {
    const { awake } = this;
    let left = 0;
    for (let n = 0; n < awake.length; n += 4) left += (awake[n + 1] - awake[n]) * (awake[n + 3] - awake[n + 2]);
    for (left *= share; this.next < awake.length && left > 0; this.next += 4) {
      const n = this.next;
      const k0 = awake[n];
      const k1 = awake[n + 1];
      const i0 = awake[n + 2];
      const i1 = awake[n + 3];
      this.push(k0, k1, i0, i1);
      left -= (k1 - k0) * (i1 - i0);
    }
    return this.next >= awake.length;
  }
  /** Whether only the rest of a step is left to do. */
  get ready() {
    return this.next >= this.awake.length;
  }
  step(beyond?: Beyond) {
    this.ahead();
    this.next = 0;
    if (this.open && beyond) this.edge(beyond);
    [this.east, this.east2] = [this.east2, this.east];
    [this.south, this.south2] = [this.south2, this.south];
    this.stir();
    this.flow();
  }
  /** Wakes whatever is next to what has begun to move, before any water has gone from one to the other. */
  private stir() {
    const { patches } = this;
    const first = !this.begun;
    let woke = first;
    for (let p = 0; p < patches.length; p++) {
      if (patches[p] !== 1 || !this.moves(p)) continue;
      patches[p] = 2;
      if (this.wakeRound(p)) woke = true;
    }
    if (first) {
      this.begun = true;
      this.sleep();
      // Speeds it was given to begin with that came to nothing.
      this.east2.fill(0);
      this.south2.fill(0);
    }
    if (woke) this.awake = this.strips();
  }
  /** Whether any water goes through any side of a patch. */
  private moves(p: number) {
    const { px, nx, nz, east, south } = this;
    const w = nx + 1;
    const x = p % px;
    const z = (p - x) / px;
    const i0 = x * PATCH;
    const i1 = Math.min(nx, i0 + PATCH);
    const k0 = z * PATCH;
    const k1 = Math.min(nz, k0 + PATCH);
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        if (east[k * w + i] !== 0 || south[k * nx + i] !== 0) return true;
      }
    }
    if (i1 === nx) {
      for (let k = k0; k < k1; k++) {
        if (east[k * w + nx] !== 0) return true;
      }
    }
    if (k1 === nz) {
      for (let i = i0; i < i1; i++) {
        if (south[nz * nx + i] !== 0) return true;
      }
    }
    return false;
  }
  /** Wakes whatever sleeps next to a patch. Whether anything did. */
  private wakeRound(p: number) {
    let woke = false;
    for (const o of this.round(p)) {
      if (this.patches[o]) continue;
      this.patches[o] = 1;
      woke = true;
    }
    return woke;
  }
  /** A patch and those next to it. */
  private round(p: number) {
    const { px, pz } = this;
    const x = p % px;
    const z = (p - x) / px;
    const all: number[] = [];
    for (let b = Math.max(0, z - 1); b <= z + 1 && b < pz; b++) {
      for (let a = Math.max(0, x - 1); a <= x + 1 && a < px; a++) all.push(b * px + a);
    }
    return all;
  }
  /** Lets every patch sleep that neither moves nor is next to one that does, nor to the open sea. */
  private sleep() {
    const { px, pz, patches } = this;
    for (let p = 0; p < patches.length; p++) {
      const x = p % px;
      const z = (p - x) / px;
      const atEdge = x === 0 || z === 0 || x === px - 1 || z === pz - 1;
      if ((this.open && atEdge) || this.round(p).some(o => patches[o] === 2)) continue;
      patches[p] = 0;
    }
  }
  /** The patches that are awake, those next to one another in a row together, as `awake` has them. */
  private strips() {
    const { px, pz, nx, nz, patches } = this;
    const all: number[] = [];
    for (let z = 0; z < pz; z++) {
      for (let x = 0; x < px; x++) {
        if (!patches[z * px + x]) continue;
        const x0 = x;
        while (x < px && patches[z * px + x]) x++;
        all.push(z * PATCH, Math.min(nz, (z + 1) * PATCH), x0 * PATCH, Math.min(nx, x * PATCH));
      }
    }
    return all;
  }
  /**
   * New speeds, from how the surface slopes, what the water already does and how rough the ground is, for some of what
   * is awake. This and `flow` are nearly all the work there is. Going along a row, what the last side had to its east
   * this one has to its west, which saves half of the looking up: that is what all the names are for.
   */
  private push(k0: number, k1: number, i0: number, i1: number) {
    this.pushEast(k0, k1, i0, i1);
    this.pushSouth(k0, k1, i0, i1);
  }
  /** `a` is the cell to the west of a side and `c` the one to its east. */
  private pushEast(k0: number, k1: number, i0: number, i1: number) {
    const { nx, nz, bed, deep, rough, east, south, east2, qe, qs } = this;
    const w = nx + 1;
    for (let k = k0; k < k1; k++) {
      const row = k * nx;
      const side = k * w;
      let i = i0 > 1 ? i0 : 1;
      const a = row + i - 1;
      let u = east[side + i - 1];
      let v = east[side + i];
      let qw = qe[side + i - 1];
      let q = qe[side + i];
      let ha = deep[a];
      let ba = bed[a];
      let qn = qs[a];
      let qz = qs[a + nx];
      let sn = south[a];
      let sz = south[a + nx];
      for (; i < i1; i++) {
        const c = row + i;
        const f = side + i;
        const hc = deep[c];
        const bc = bed[c];
        const e = east[f + 1];
        const qo = qe[f + 1];
        const qn2 = qs[c];
        const qz2 = qs[c + nx];
        const sn2 = south[c];
        const sz2 = south[c + nx];
        const ea = ba + ha;
        const ec = bc + hc;
        const lip = ba > bc ? ba : bc;
        let to = 0;
        if ((ha > FILM || hc > FILM) && (ea > lip || ec > lip)) {
          const slope = slopeOver(ba, ea, bc, ec);
          if (v !== 0 || slope > REST || slope < -REST) {
            const from = qw + q;
            const on = q + qo;
            const n = qn + qn2;
            const z = qz + qz2;
            let carried = 0;
            if (from > 0) carried += from * (v - u);
            if (on < 0) carried += on * (e - v);
            if (n > 0 && k > 0) carried += n * (v - east[f - w]);
            if (z < 0 && k < nz - 1) carried += z * (east[f + w] - v);
            to = speedOf(v, slope, (ha + hc) / 2, carried, rough[c - 1] + rough[c], (sn + sn2 + sz + sz2) / 4);
          }
        }
        east2[f] = to;
        ha = hc;
        ba = bc;
        u = v;
        v = e;
        qw = q;
        q = qo;
        qn = qn2;
        qz = qz2;
        sn = sn2;
        sz = sz2;
      }
    }
  }
  /** `a` is the cell to the north of a side and `c` the one to its south. */
  private pushSouth(k0: number, k1: number, i0: number, i1: number) {
    const { nx, bed, deep, rough, east, south, south2, qe, qs } = this;
    const w = nx + 1;
    for (let k = k0 > 1 ? k0 : 1; k < k1; k++) {
      const row = k * nx;
      const side = k * w;
      let u = i0 > 0 ? south[row + i0 - 1] : 0;
      let v = south[row + i0];
      let qw = qe[side - w + i0];
      let qa = qe[side + i0];
      let ew = east[side - w + i0];
      let ea2 = east[side + i0];
      for (let i = i0; i < i1; i++) {
        const c = row + i;
        const a = c - nx;
        const f = side + i;
        const ha = deep[a];
        const hc = deep[c];
        const ba = bed[a];
        const bc = bed[c];
        const qw2 = qe[f - w + 1];
        const qa2 = qe[f + 1];
        const ew2 = east[f - w + 1];
        const ea3 = east[f + 1];
        const e = i < nx - 1 ? south[c + 1] : 0;
        const ea = ba + ha;
        const ec = bc + hc;
        const lip = ba > bc ? ba : bc;
        let to = 0;
        if ((ha > FILM || hc > FILM) && (ea > lip || ec > lip)) {
          const slope = slopeOver(ba, ea, bc, ec);
          if (v !== 0 || slope > REST || slope < -REST) {
            const q = qs[c];
            const from = qs[a] + q;
            const on = q + qs[c + nx];
            const l = qw + qa;
            const r = qw2 + qa2;
            let carried = 0;
            if (from > 0) carried += from * (v - south[a]);
            if (on < 0) carried += on * (south[c + nx] - v);
            if (l > 0 && i > 0) carried += l * (v - u);
            if (r < 0 && i < nx - 1) carried += r * (e - v);
            to = speedOf(v, slope, (ha + hc) / 2, carried, rough[a] + rough[c], (ew + ea2 + ew2 + ea3) / 4);
          }
        }
        south2[c] = to;
        u = v;
        v = e;
        qw = qw2;
        qa = qa2;
        ew = ew2;
        ea2 = ea3;
      }
    }
  }
  /** At the edge the sea beyond comes in, and whatever doesn't match it goes out (Flather 1976). */
  private edge(o: Beyond) {
    const { nx, nz, bed, deep, east2, south2 } = this;
    const w = nx + 1;
    const out = (c: number, r: number, way: number, sea: number) => {
      const d = deep[c];
      if (d <= FILM) return 0;
      const to = sea + way * (bed[c] + d - o.level[r]) * Math.sqrt(G / d);
      return to < REST && to > -REST ? 0 : capped(to);
    };
    for (let k = 0; k < nz; k++) {
      east2[k * w] = out(k * nx, k, -1, o.east[k]);
      east2[k * w + nx] = out(k * nx + nx - 1, nz + k, 1, o.east[nz + k]);
    }
    // A strip one cell wide is a channel, open only at its ends.
    if (nz > 1) {
      for (let i = 0; i < nx; i++) {
        const n = 2 * nz + i;
        const s = n + nx;
        south2[i] = out(i, n, -1, o.south[n]);
        south2[nz * nx + i] = out((nz - 1) * nx + i, s, 1, o.south[s]);
      }
    }
  }
  /** Moves the water at those speeds. */
  private flow() {
    const { nx, deep, qe, qs, awake } = this;
    for (let n = 0; n < awake.length; n += 4) {
      this.flowEast(awake[n], awake[n + 1], awake[n + 2], awake[n + 3]);
      this.flowSouth(awake[n], awake[n + 1], awake[n + 2], awake[n + 3]);
    }
    const w = nx + 1;
    const share = STEP / CELL;
    for (let n = 0; n < awake.length; n += 4) {
      for (let k = awake[n]; k < awake[n + 1]; k++) {
        for (let i = awake[n + 2]; i < awake[n + 3]; i++) {
          const c = k * nx + i;
          const f = k * w + i;
          const d = deep[c] + share * (qe[f] - qe[f + 1] + qs[c] - qs[c + nx]);
          deep[c] = d > 0 ? d : 0;
        }
      }
    }
  }
  /** How much goes through each west side of what is awake, and none, at no speed, where there is nothing to. */
  private flowEast(k0: number, k1: number, i0: number, i1: number) {
    const { nx, bed, deep, east, qe } = this;
    for (let k = k0; k < k1; k++) {
      const row = k * nx;
      const side = k * (nx + 1);
      for (let i = i0 > 1 ? i0 : 1; i < i1; i++) {
        const f = side + i;
        const v = east[f];
        if (v === 0) {
          qe[f] = 0;
          continue;
        }
        const c = row + i;
        const d = throughAt(v, bed[c - 1], deep[c - 1], bed[c], deep[c]);
        if (d > 0) qe[f] = v * d;
        else qe[f] = east[f] = 0;
      }
      if (i0 === 0) qe[side] = east[side] * deep[row];
      if (i1 === nx) qe[side + nx] = east[side + nx] * deep[row + nx - 1];
    }
  }
  /** The same of the north sides. */
  private flowSouth(k0: number, k1: number, i0: number, i1: number) {
    const { nx, nz, bed, deep, south, qs } = this;
    for (let k = k0 > 1 ? k0 : 1; k < k1; k++) {
      for (let c = k * nx + i0; c < k * nx + i1; c++) {
        const v = south[c];
        if (v === 0) {
          qs[c] = 0;
          continue;
        }
        const a = c - nx;
        const d = throughAt(v, bed[a], deep[a], bed[c], deep[c]);
        if (d > 0) qs[c] = v * d;
        else qs[c] = south[c] = 0;
      }
    }
    if (k0 === 0) {
      for (let i = i0; i < i1; i++) qs[i] = south[i] * deep[i];
    }
    if (k1 === nz) {
      for (let i = i0; i < i1; i++) qs[nz * nx + i] = south[nz * nx + i] * deep[(nz - 1) * nx + i];
    }
  }
}

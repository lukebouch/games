// Faces that lie in the same plane as another. They flicker even after buried faces have been culled, so one of the two
// gives way: keep the finish over the solid, then the later of two pieces. Only the shared area is cut.
import type { Rect } from '../kit.ts';
import type { World } from '../world.ts';
import { stir } from './hash.ts';
import { OUT_AT, UP, U_AT, V_AT } from './sides.ts';

/** Two faces this close are in the same plane. */
const SAME = 1e-6;
/** Planes are looked up in tenths of a millimetre. */
const PER_METRE = 1e4;
/** A plane this near the edge of its tenth goes in the next one too. */
const NEAR_EDGE = 0.48;
/** Groups larger than this are sorted first, to stop comparing at what is too far along. */
const SORT_OVER = 32;

export type SharedFaces = {
  /** What to leave out of a face, by `faceKey`. */
  holes: Map<number, Rect[]>;
  /** For every box, a bit for each side with holes, and for each side that must not be culled with distance. */
  holed: Uint8Array;
  permanent: Uint8Array;
};
export const faceKey = (box: number, f: number) => box * 6 + f;

/** Sort boxes by their keys, both in place. */
function sortByKey(ids: Int32Array, keys: Float64Array, lo: number, hi: number) {
  if (hi - lo <= 20) {
    for (let i = lo + 1; i <= hi; i++) {
      const id = ids[i];
      const key = keys[i];
      let j = i - 1;
      while (j >= lo && keys[j] > key) {
        ids[j + 1] = ids[j];
        keys[j + 1] = keys[j];
        j--;
      }
      ids[j + 1] = id;
      keys[j + 1] = key;
    }
    return;
  }
  const pivot = keys[(lo + hi) >> 1];
  let i = lo;
  let j = hi;
  while (i <= j) {
    while (keys[i] < pivot) i++;
    while (keys[j] > pivot) j--;
    if (i > j) break;
    const id = ids[i];
    ids[i] = ids[j];
    ids[j] = id;
    const key = keys[i];
    keys[i] = keys[j];
    keys[j] = key;
    i++;
    j--;
  }
  if (lo < j) sortByKey(ids, keys, lo, j);
  if (i < hi) sortByKey(ids, keys, i, hi);
}

/**
 * Boxes grouped by the plane one of their sides is in: a hash table with open addressing, whose slots each start a
 * linked list of boxes. Its arrays are kept from map to map.
 */
class Planes {
  private slots = 0;
  private keys = new Int32Array(0);
  private heads = new Int32Array(0);
  private counts = new Int32Array(0);
  private used = new Int32Array(0);
  private next = new Int32Array(0);
  private boxOf = new Int32Array(0);
  private usedSlots = 0;
  private nodes = 0;
  /** The boxes of the group last taken, and where each begins along the plane. */
  group = new Int32Array(1024);
  begins = new Float64Array(1024);

  /** Empties the table, which is only full if a bake broke off, and makes room for that many. */
  makeRoom(boxes: number) {
    for (let u = 0; u < this.usedSlots; u++) this.heads[this.used[u]] = -1;
    this.usedSlots = this.nodes = 0;
    const nodes = boxes * 2 + 16;
    let slots = 1024;
    while (slots < nodes) slots <<= 1;
    if (this.slots < slots) {
      this.slots = slots;
      this.keys = new Int32Array(slots);
      this.heads = new Int32Array(slots).fill(-1);
      this.counts = new Int32Array(slots);
    }
    if (this.next.length < nodes) {
      this.used = new Int32Array(nodes);
      this.next = new Int32Array(nodes);
      this.boxOf = new Int32Array(nodes);
    }
  }
  add(plane: number, box: number) {
    const { keys, heads } = this;
    const mask = this.slots - 1;
    let slot = stir(plane) & mask;
    while (heads[slot] >= 0 && keys[slot] !== plane) slot = (slot + 1) & mask;
    if (heads[slot] < 0) {
      keys[slot] = plane;
      this.counts[slot] = 0;
      this.used[this.usedSlots++] = slot;
    }
    const node = this.nodes++;
    this.boxOf[node] = box;
    this.next[node] = heads[slot];
    heads[slot] = node;
    this.counts[slot]++;
  }
  /** Go through every plane with more than one box in it, and empty the table. */
  drain(bounds: Float64Array, beginsAt: number, each: (size: number) => void) {
    for (let u = 0; u < this.usedSlots; u++) {
      const slot = this.used[u];
      const size = this.counts[slot];
      if (size > 1) {
        if (this.group.length < size) {
          this.group = new Int32Array(size * 2);
          this.begins = new Float64Array(size * 2);
        }
        let i = 0;
        for (let node = this.heads[slot]; node >= 0; node = this.next[node]) {
          this.group[i] = this.boxOf[node];
          this.begins[i++] = bounds[this.boxOf[node] * 6 + beginsAt];
        }
        each(size);
      }
      this.heads[slot] = -1;
    }
    this.usedSlots = this.nodes = 0;
  }
}
const planes = new Planes();

/** Yields only while `planes` is empty, as whatever is baked meanwhile uses it too. */
export function* sharedFaces(w: World, detail: Uint8Array): Generator<void, SharedFaces> {
  const { boxes } = w;
  const bounds = w.grid.b;
  const holes = new Map<number, Rect[]>();
  const holed = new Uint8Array(boxes.length);
  const permanent = new Uint8Array(boxes.length);
  const standing: number[] = [];
  boxes.forEach((b, i) => {
    if (!b.hide && !b.axle && !b.rx && !b.ry && !b.rz) standing.push(i);
  });

  const omit = (box: number, f: number, r: Rect) => {
    holed[box] |= 1 << f;
    const key = faceKey(box, f);
    const there = holes.get(key);
    if (there) there.push(r);
    else holes.set(key, [r]);
  };
  const share = (i: number, j: number, f: number, r: Rect) => {
    const trim = !!boxes[i].deco;
    let behind = Math.min(i, j);
    if (trim !== !!boxes[j].deco) behind = trim ? j : i;
    const front = behind === i ? j : i;
    // A face replacing part of a wall must survive distance culling. The rest
    // of the trim can still go into the ordinary detail mesh.
    if (detail[front] > detail[behind]) permanent[front] |= 1 << f;
    omit(behind, f, r);
  };

  planes.makeRoom(standing.length);
  for (let f = 0; f < 6; f++) {
    for (const box of standing) {
      const scaled = bounds[box * 6 + OUT_AT[f]] * PER_METRE;
      const plane = Math.round(scaled);
      planes.add(plane, box);
      if (scaled - plane > NEAR_EDGE) planes.add(plane + 1, box);
      else if (scaled - plane < -NEAR_EDGE) planes.add(plane - 1, box);
    }
    const alongAt = f < 2 ? 2 : 0;
    planes.drain(bounds, alongAt, size => shareGroup(bounds, f, size, alongAt + 3, share));
    yield;
  }
  shareWithGround(w, standing, omit);
  return { holes, holed, permanent };
}

/** Find where the boxes of the group just taken from `planes` overlap on side `f`. */
function shareGroup(
  bounds: Float64Array,
  f: number,
  size: number,
  endsAt: number,
  share: (i: number, j: number, f: number, r: Rect) => void,
) {
  const { group, begins } = planes;
  const outAt = OUT_AT[f];
  const uAt = U_AT[f];
  const vAt = V_AT[f];
  const sorted = size > SORT_OVER;
  if (sorted) sortByKey(group, begins, 0, size - 1);
  for (let a = 0; a < size; a++) {
    const i = group[a] * 6;
    const end = bounds[i + endsAt] - SAME;
    const out = bounds[i + outAt];
    const iu0 = bounds[i + uAt];
    const iu1 = bounds[i + uAt + 3];
    const iv0 = bounds[i + vAt];
    const iv1 = bounds[i + vAt + 3];
    for (let b = a + 1; b < size; b++) {
      if (sorted && begins[b] >= end) break;
      const j = group[b] * 6;
      if (Math.abs(out - bounds[j + outAt]) >= SAME) continue;
      const u0 = Math.max(iu0, bounds[j + uAt]);
      const u1 = Math.min(iu1, bounds[j + uAt + 3]);
      if (u1 - u0 <= SAME) continue;
      const v0 = Math.max(iv0, bounds[j + vAt]);
      const v1 = Math.min(iv1, bounds[j + vAt + 3]);
      if (v1 - v0 <= SAME) continue;
      share(group[a], group[b], f, [u0, v0, u1, v1]);
    }
  }
}

/** Rock ledges can also be flush with a step in the hillside, or with its top. */
function shareWithGround(w: World, standing: number[], omit: (box: number, f: number, r: Rect) => void) {
  const { w: W, d: D } = w;
  const { h } = w.terrain;
  const bounds = w.grid.b;
  const heights = new Set<number>();
  /** The highest ground along each row and column, and anywhere. */
  const rowTop = new Float32Array(D).fill(-1e9);
  const columnTop = new Float32Array(W).fill(-1e9);
  let highest = -1e9;
  for (let c = 0; c < W * D; c++) {
    const y = h[c];
    const k = Math.floor(c / W);
    if (y > rowTop[k]) rowTop[k] = y;
    if (y > columnTop[c % W]) columnTop[c % W] = y;
    if (c === 0 || y !== h[c - 1]) heights.add(Math.round(y * PER_METRE));
    if (y > highest) highest = y;
  }
  const groundAt = (x: number, z: number) => {
    const i = x + W / 2;
    const k = z + D / 2;
    return i < 0 || k < 0 || i >= W || k >= D ? 0 : h[k * W + i];
  };

  for (const box of standing) {
    const o = box * 6;
    const x0 = bounds[o];
    const y0 = bounds[o + 1];
    const z0 = bounds[o + 2];
    const x1 = bounds[o + 3];
    const y1 = bounds[o + 4];
    const z1 = bounds[o + 5];
    if (y0 >= highest && y1 > highest + SAME) continue;
    const xStart = Math.floor(x0);
    const zStart = Math.floor(z0);
    if (heights.has(Math.round(y1 * PER_METRE))) {
      for (let x = xStart; x < x1; x++) {
        for (let z = zStart; z < z1; z++) if (Math.abs(y1 - groundAt(x, z)) < SAME) omit(box, UP, [x, z, x + 1, z + 1]);
      }
    }
    if (y0 >= highest) continue;
    /** Side `f`, if it runs along the metre lines just inside column `x` of the ground. */
    const besideColumn = (f: number, side: number, x: number) => {
      if (Math.abs(side - Math.round(side)) >= SAME || x < xStart || x >= x1 || !(columnTop[x + W / 2] > y0)) return;
      for (let z = zStart; z < z1; z++) {
        const y = groundAt(x, z);
        if (y > y0) omit(box, f, [y0, z, y, z + 1]);
      }
    };
    const besideRow = (f: number, side: number, z: number) => {
      if (Math.abs(side - Math.round(side)) >= SAME || z < zStart || z >= z1 || !(rowTop[z + D / 2] > y0)) return;
      for (let x = xStart; x < x1; x++) {
        const y = groundAt(x, z);
        if (y > y0) omit(box, f, [x, y0, x + 1, y]);
      }
    };
    besideColumn(0, x1, Math.round(x1) - 1);
    besideColumn(1, x0, Math.round(x0));
    besideRow(4, z1, Math.round(z1) - 1);
    besideRow(5, z0, Math.round(z0));
  }
}

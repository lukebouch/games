// What was baked, made ready for the graphics card: compact, with tight bounds, and in squares that can be left
// undrawn.
import { BufferAttribute, BufferGeometry, Box3, Sphere, Vector3 } from 'three';
import type { Baked } from './bake/model.ts';
import { dayLight, wordsOf, type Chosen, type DayBake, type Numbers } from './day-bake.ts';

export { DAY_HDR, type DayBake } from './day-bake.ts';

type Index = Uint16Array | Uint32Array;
const indexFor = (vertices: number, length: number): Index =>
  vertices <= 65535 ? new Uint16Array(length) : new Uint32Array(length);

/** A whole mesh as one geometry, which shares its positions. */
export function shape(b: Baked, day?: DayBake) {
  const small = b.pos.length / 3 <= 65535;
  return geometryOf(b, null, small ? new Uint16Array(b.idx) : b.idx, false, day);
}

/** The chosen vertices of a mesh, or all of them, as a geometry with an index of its own. */
function geometryOf(b: Baked, chosen: Chosen | null, index: Index, posOnly: boolean, day?: DayBake) {
  const pick = <T extends Numbers>(from: T, size: number) => (chosen ? picked(from, chosen, size) : from);
  const g = new BufferGeometry();
  const pos = pick(b.pos, 3);
  g.setAttribute('position', new BufferAttribute(pos, 3));
  const attribute = (name: string, array: Int8Array | Uint16Array | Uint8Array) =>
    g.setAttribute(name, new BufferAttribute(array, 4, true));
  if (day && !posOnly) {
    const { ind, dir } = dayLight(b, chosen, day);
    if (dir) attribute('normal', pick(b.nor, 4));
    attribute('ind', ind);
    if (dir) attribute('dir', dir);
  } else if (!posOnly) {
    attribute('normal', pick(b.nor, 4));
    attribute('color', pick(b.col, 4));
    attribute('light', pick(b.light, 4));
    if (b.bounce) attribute('bounce', pick(b.bounce, 4));
  }
  g.setIndex(new BufferAttribute(index, 1));
  g.boundingBox = boundsOf(pos);
  g.boundingSphere = g.boundingBox.getBoundingSphere(new Sphere());
  return g;
}
/** The chosen vertices' part of an array with `size` numbers for each, copied four bytes at a time for speed. */
function picked<T extends Numbers>(from: T, { firsts, run }: Chosen, size: number): T {
  const out = new (from.constructor as new (n: number) => T)(firsts.length * run * size);
  const words = (size * from.BYTES_PER_ELEMENT) / 4;
  const source = wordsOf(from);
  const target = wordsOf(out);
  const long = run * words;
  for (let i = 0; i < firsts.length; i++) {
    const s = firsts[i] * words;
    const o = i * long;
    for (let k = 0; k < long; k++) target[o + k] = source[s + k];
  }
  return out;
}
function boundsOf(pos: Float32Array) {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return new Box3(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
}

/**
 * Splits a baked mesh into compact, frustum-cullable squares `step` metres wide. Where there is a sea, whatever is
 * wholly above its `level` is kept apart from what reaches into it.
 */
export function patches(b: Baked, step: number, posOnly = false, day?: DayBake, level?: number) {
  if (!b.idx.length) return [];
  const quads = quadsBySquare(b, step, level);
  if (quads) {
    return quads.map(list => {
      const { chosen, index } = quadsOf(b, list);
      return geometryOf(b, chosen, index, posOnly, day);
    });
  }
  const newNumber = new Int32Array(b.pos.length / 3).fill(-1);
  return trianglesBySquare(b, step).map(list => {
    const { chosen, index } = trianglesOf(b, list, newNumber);
    return geometryOf(b, chosen, index, posOnly, day);
  });
}

/** Lists of what goes into each group, from how many do and the group of each. */
function listed(groupOf: Int32Array, counts: number[]) {
  const all = new Int32Array(groupOf.length);
  const lists: Int32Array[] = [];
  let start = 0;
  for (const count of counts) lists.push(all.subarray(start, (start += count)));
  const filled = new Int32Array(counts.length);
  for (let i = 0; i < groupOf.length; i++) lists[groupOf[i]][filled[groupOf[i]]++] = i;
  return lists;
}

/** How many squares there are each way, with the middle of the map half way. */
const SQUARES = 32;
/**
 * The quads in each square, and in water and out of it, in the order they come. Null for a mesh that isn't all quads of
 * four vertices, as a bake's are, or that goes beyond the squares.
 */
function quadsBySquare({ pos, idx }: Baked, step: number, level: number | undefined) {
  const perMetre = 1 / step;
  const vertices = pos.length / 3;
  if (vertices & 3 || idx.length * 2 !== vertices * 3) return null;
  const count = vertices >> 2;
  const groupOf = new Int32Array(count);
  const groups = new Int32Array(SQUARES * SQUARES * 2).fill(-1);
  const counts: number[] = [];
  for (let q = 0; q < count; q++) {
    const v = q * 12;
    const x = Math.floor(pos[v] * perMetre) + SQUARES / 2;
    const z = Math.floor(pos[v + 2] * perMetre) + SQUARES / 2;
    if (x < 0 || z < 0 || x >= SQUARES || z >= SQUARES) return null;
    const wet = level !== undefined && Math.min(pos[v + 1], pos[v + 4], pos[v + 7], pos[v + 10]) < level - 0.02;
    const square = ((wet ? SQUARES : 0) + z) * SQUARES + x;
    if (groups[square] < 0) groups[square] = counts.push(0) - 1;
    groupOf[q] = groups[square];
    counts[groupOf[q]]++;
  }
  return listed(groupOf, counts);
}
function quadsOf({ idx }: Baked, quads: Int32Array) {
  const firsts = new Int32Array(quads.length);
  const index = indexFor(quads.length * 4, quads.length * 6);
  for (let i = 0; i < quads.length; i++) {
    firsts[i] = quads[i] * 4;
    const s = quads[i] * 6;
    const o = i * 6;
    const on = i * 4 - firsts[i];
    index[o] = idx[s] + on;
    index[o + 1] = idx[s + 1] + on;
    index[o + 2] = idx[s + 2] + on;
    index[o + 3] = idx[s + 3] + on;
    index[o + 4] = idx[s + 4] + on;
    index[o + 5] = idx[s + 5] + on;
  }
  return { chosen: { firsts, run: 4 }, index };
}

/** The triangles in each square, in the order they come. */
function trianglesBySquare({ pos, idx }: Baked, step: number) {
  const perMetre = 1 / step;
  const groupOf = new Int32Array(idx.length / 3);
  const groups = new Map<number, number>();
  const counts: number[] = [];
  for (let t = 0; t < groupOf.length; t++) {
    const v = idx[t * 3] * 3;
    const square = Math.floor(pos[v] * perMetre) * 1024 + Math.floor(pos[v + 2] * perMetre);
    let group = groups.get(square);
    if (group === undefined) groups.set(square, (group = counts.push(0) - 1));
    groupOf[t] = group;
    counts[group]++;
  }
  return listed(groupOf, counts);
}
/** `newNumber` has room for every vertex of the mesh, all -1, and is left that way. */
function trianglesOf({ idx }: Baked, triangles: Int32Array, newNumber: Int32Array) {
  const used: number[] = [];
  const whole = new Uint32Array(triangles.length * 3);
  for (let i = 0; i < whole.length; i++) {
    const v = idx[triangles[Math.floor(i / 3)] * 3 + (i % 3)];
    if (newNumber[v] < 0) newNumber[v] = used.push(v) - 1;
    whole[i] = newNumber[v];
  }
  for (const v of used) newNumber[v] = -1;
  return {
    chosen: { firsts: Int32Array.from(used), run: 1 },
    index: used.length <= 65535 ? new Uint16Array(whole) : whole,
  };
}

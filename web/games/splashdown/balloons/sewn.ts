// Sews a balloon's cloth: a smooth mesh over a solid thing that is only told by what colour it is at a spot (looks.ts), with each colour's edges cut clean across it instead of along the mesh.
import { BufferAttribute, BufferGeometry } from 'three';
import { familyNumber } from '../poster/families.ts';
import type { Design } from './designs.ts';
import { SKINS, type Skin } from './looks.ts';

/** How far out the furthest cloth may be: to the sides, down and up. */
const WIDE = 10, DEEP = 6, TALL = 10;
const { ceil, sqrt, hypot } = Math;
type P = readonly number[];
/** A corner: its place, the way it faces and the colour there. */
type Corner = readonly [p: P, n: P, c: string];

/** Where the skin lies, a corner for every cell of `size` metres that it goes through, and the triangles between them. */
function net(skin: Skin, size: number) {
  const X = 2 * ceil(WIDE / size) + 1, Y = ceil(DEEP / size) + ceil(TALL / size) + 1, low = ceil(DEEP / size), mid = (X - 1) / 2, at = (i: number, j: number, k: number) => (j * X + k) * X + i;
  const full = new Uint8Array(X * X * Y), sum = new Map<number, number[]>(), quads: number[][] = [];
  for (let j = 1; j < Y - 1; j++) for (let k = 1; k < X - 1; k++) for (let i = 1; i < X - 1; i++) full[at(i, j, k)] = +(skin((i - mid) * size, (j - low) * size, (k - mid) * size) !== null);
  const step = [1, X * X, X];
  for (let j = 1; j < Y - 1; j++) for (let k = 1; k < X - 1; k++) for (let i = 1; i < X - 1; i++) {
    const o = at(i, j, k);
    for (let a = 0; a < 3; a++) {
      if (full[o] === full[o + step[a]]) continue;
      // Just where along here it goes from cloth to air.
      const q = [(i - mid) * size, (j - low) * size, (k - mid) * size], from = q[a]; let lo = 0, hi = 1;
      for (let n = 0; n < 5; n++) { const m = (lo + hi) / 2; q[a] = from + m * size; if (+(skin(q[0], q[1], q[2]) !== null) === full[o]) lo = m; else hi = m; }
      q[a] = from + (lo + hi) / 2 * size;
      const u = step[(a + 1) % 3], v = step[(a + 2) % 3], quad = [o - u - v, o - v, o, o - u];
      for (const c of quad) { const s = sum.get(c); if (s) { s[0] += q[0]; s[1] += q[1]; s[2] += q[2]; s[3]++; } else sum.set(c, [q[0], q[1], q[2], 1]); }
      quads.push(full[o] ? quad : quad.reverse());
    }
  }
  const n = new Map<number, number>(), place: number[][] = [], face: number[][] = [];
  for (const [c, s] of sum) { n.set(c, place.length); place.push([s[0] / s[3], s[1] / s[3], s[2] / s[3]]); face.push([0, 0, 0]); }
  const tris: number[][] = [];
  for (const quad of quads) for (const w of [[0, 1, 2], [0, 2, 3]]) {
    const t = w.map(i => n.get(quad[i])!), [a, b, c] = t.map(i => place[i]), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0];
    tris.push(t); for (const i of t) { face[i][0] += x; face[i][1] += y; face[i][2] += z; }
  }
  // Each corner faces as those around it do as well, for the edge of its shade to run smoothly across it.
  for (let n = 0; n < 4; n++) {
    for (const f of face) { const l = hypot(f[0], f[1], f[2]) || 1; f[0] /= l; f[1] /= l; f[2] /= l; }
    if (n === 3) break;
    const was = face.map(f => [...f]); for (const t of tris) for (let i = 0; i < 3; i++) for (let a = 0; a < 3; a++) face[t[i]][a] += (was[t[(i + 1) % 3]][a] + was[t[(i + 2) % 3]][a]) * 0.5;
  }
  return { place, face, tris };
}

const mix = (a: P, b: P, u: number) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
/** `depth` is how many times a triangle that more than one colour meets in is split before it is cut. */
function sew(skin: Skin, size: number, depth: number) {
  const { place, face, tris } = net(skin, size), pos: number[] = [], way: number[] = [], ink: number[] = [];
  const colour = (p: P, n: P) => { let c: string | null = null; for (const d of [0.03, 0.14, 0.28, 0.45]) if ((c = skin(p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d))) break; return c ?? '#fff1d6'; };
  const corner = (p: P, n: P): Corner => [p, n, colour(p, n)];
  const between = (a: Corner, b: Corner, u = 0.5) => { const n = mix(a[1], b[1], u), l = sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1; return corner(mix(a[0], b[0], u), [n[0] / l, n[1] / l, n[2] / l]); };
  /** Where along an edge the first colour ends. */
  const edge = (a: Corner, b: Corner) => { let lo = 0, hi = 1; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (between(a, b, m)[2] === a[2]) lo = m; else hi = m; } return between(a, b, (lo + hi) / 2); };
  const put = (c: string, ...all: Corner[]) => { const f = familyNumber(c); for (let i = 2; i < all.length; i++) for (const [p, n] of [all[0], all[i - 1], all[i]]) { pos.push(p[0], p[1], p[2]); way.push(n[0], n[1], n[2]); ink.push(f); } };
  function cut(a: Corner, b: Corner, c: Corner, deep: number) {
    if (deep) {
      const ab = between(a, b), bc = between(b, c), ca = between(c, a), k = a[2];
      if (k === b[2] && k === c[2] && k === ab[2] && k === bc[2] && k === ca[2]) { put(k, a, b, c); return; }
      cut(a, ab, ca, deep - 1); cut(ab, b, bc, deep - 1); cut(ca, bc, c, deep - 1); cut(ab, bc, ca, deep - 1); return;
    }
    if (a[2] === b[2] && b[2] === c[2]) put(a[2], a, b, c);
    else if (a[2] === b[2]) { const p = edge(b, c), q = edge(a, c); put(a[2], a, b, p, q); put(c[2], q, p, c); }
    else if (b[2] === c[2]) { const p = edge(c, a), q = edge(b, a); put(b[2], b, c, p, q); put(a[2], q, p, a); }
    else if (a[2] === c[2]) { const p = edge(a, b), q = edge(c, b); put(c[2], c, a, p, q); put(b[2], q, p, b); }
    else { const p = edge(a, b), q = edge(b, c), r = edge(c, a), m = between(between(a, b), c, 1 / 3); put(a[2], m, r, a, p); put(b[2], m, p, b, q); put(c[2], m, q, c, r); }
  }
  const all = place.map((p, i) => corner(p, face[i]));
  for (const [a, b, c] of tris) {
    // Its mouth is open.
    const y = (place[a][1] + place[b][1] + place[c][1]) / 3; if (y < -4.95 && face[a][1] + face[b][1] + face[c][1] < -1) continue;
    cut(all[a], all[b], all[c], depth);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(way), 3)); g.setAttribute('ink', new BufferAttribute(new Uint8Array(ink), 1));
  return { geometry: g, place };
}
export type Sewn = ReturnType<typeof sew>;
const made = new Map<string, Sewn>();
/** The cloth of one, close to or as it is far off. Each is sewn once and kept. */
export function sewn(design: Design, far = false): Sewn { const key = design + +far; let s = made.get(key); if (!s) made.set(key, s = far ? sew(SKINS[design], 0.8, 0) : sew(SKINS[design], 0.4, 1)); return s; }

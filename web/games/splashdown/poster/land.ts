// The ground. Near by it is just as it is walked on, metre by metre, but for cliffs too steep to stand on, which are cut into facets. Further off
// all of it is cut into bigger ones, so that a hillside is a few flat sheets from the air and not a thousand little steps. Either way colours meet in curves.
import { Box3, BufferAttribute, BufferGeometry, DataTexture, Mesh, NearestFilter, Vector2 } from 'three';
import { seen } from '../../../engine/shading.ts';
import { seaLevel } from '../../../engine/bake.ts';
import type { World } from '../../../engine/world.ts';
import { FAMILIES, familyNumber, type Family } from './families.ts';
import type { Make } from './layer.ts';
import { STEP } from './level.ts';
import { print } from './print.ts';

const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Metres to a side of the squares it is cut into, so that what is behind you isn't drawn and what is far off is drawn plainly. */
const CELL = 96;
/** The sides of the facets, near and far, and how far below the sea the far ones are flat, as nobody sees that deep from so far away. */
const FINE = 2, COARSE = 4, DEEP = 7;
/** How far off the plain one takes over, on High, Medium and Low, and by how much more it has to be nearer again to go back. */
const NEAR = { High: 115, Medium: 85, Low: 55 }, BACK = 6;
/** How many square metres of level ground on a cliff are more than a ledge. */
const LEDGE = 14;
/** How far down a wall goes where another square, or a facet, may end lower than it says. */
const SKIRT = 3;

/** Four or three corners at a time, of one ink each. */
class Sheet {
  private n = 0; private i = 0; private cap = 2048;
  private pos = new Float32Array(this.cap * 3); private nor = new Int8Array(this.cap * 4); private ink = new Uint8Array(this.cap); private idx = new Uint32Array(this.cap * 2);
  private room() {
    if (this.n + 4 > this.cap) { this.cap *= 2; const p = this.pos, n = this.nor, k = this.ink; (this.pos = new Float32Array(this.cap * 3)).set(p); (this.nor = new Int8Array(this.cap * 4)).set(n); (this.ink = new Uint8Array(this.cap)).set(k); }
    if (this.i + 6 > this.idx.length) { const o = this.idx; (this.idx = new Uint32Array(o.length * 2)).set(o); }
  }
  private put(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: number) {
    const p = this.n * 3, o = this.n * 4; this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.nor[o] = nx * 127; this.nor[o + 1] = ny * 127; this.nor[o + 2] = nz * 127; this.ink[this.n] = c; return this.n++;
  }
  /** Level, from corner to corner, and a hair over its edges, so that no light comes through where two meet. */
  top(x0: number, z0: number, x1: number, z1: number, y: number, c: number) {
    this.room(); const e = 0.004, a = this.put(x0 - e, y, z0 - e, 0, 1, 0, c); this.put(x0 - e, y, z1 + e, 0, 1, 0, c); this.put(x1 + e, y, z1 + e, 0, 1, 0, c); this.put(x1 + e, y, z0 - e, 0, 1, 0, c); this.quad(a);
  }
  /** Upright, from one place to another with its face to the right hand as you go, between two heights at either end. */
  wall(ax: number, az: number, bx: number, bz: number, lo: number, ya: number, yb: number, c: number) {
    this.room(); const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, a = this.put(ax, lo, az, nx, 0, nz, c); this.put(bx, lo, bz, nx, 0, nz, c); this.put(bx, yb, bz, nx, 0, nz, c); this.put(ax, ya, az, nx, 0, nz, c); this.quad(a);
  }
  private quad(a: number) { const k = this.i; this.i += 6; this.idx[k] = this.idx[k + 3] = a; this.idx[k + 1] = a + 1; this.idx[k + 2] = this.idx[k + 4] = a + 2; this.idx[k + 5] = a + 3; }
  tri(p: ArrayLike<number>, a: number, b: number, c: number, nx: number, ny: number, nz: number, ink: number) { this.room(); for (const q of [a, b, c]) this.idx[this.i++] = this.put(p[q], p[q + 1], p[q + 2], nx, ny, nz, ink); }
  done() {
    if (!this.n) return null;
    const g = new BufferGeometry(), n = this.n;
    g.setAttribute('position', new BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new BufferAttribute(this.nor.slice(0, n * 4), 4, true)); g.setAttribute('ink', new BufferAttribute(this.ink.slice(0, n), 1));
    g.setIndex(new BufferAttribute(n > 65535 ? this.idx.slice(0, this.i) : Uint16Array.from(this.idx.subarray(0, this.i)), 1));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

/** What wins among the metres within `r` of each: what most of it is printed in from far off. */
function calmed(of: Uint8Array, W: number, D: number, r: number, most = FAMILIES.length + 1) {
  const out = new Uint8Array(of.length), n = new Uint16Array(256);
  for (let k = 0; k < D; k++) {
    n.fill(0); const z0 = Math.max(0, k - r), z1 = Math.min(D - 1, k + r);
    const col = (i: number, by: number) => { if (i >= 0 && i < W) for (let z = z0; z <= z1; z++) n[of[z * W + i]] += by; };
    for (let i = 0; i < r; i++) col(i, 1);
    for (let i = 0; i < W; i++) { col(i + r, 1); col(i - r - 1, -1); let win = of[k * W + i]; for (let f = 0; f < most; f++) if (n[f] > n[win]) win = f; out[k * W + i] = win; }
  }
  return out;
}
/** Whether all the metres within 2 of each are alike, in which case there is nothing to vote on. */
function alike(of: Uint8Array, W: number, D: number) {
  const row = new Uint8Array(of.length), out = new Uint8Array(of.length);
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const c = k * W + i, f = of[c]; let same = 1; for (let x = Math.max(0, i - 2); x <= Math.min(W - 1, i + 2); x++) if (of[k * W + x] !== f) { same = 0; break; } row[c] = same; }
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const c = k * W + i, f = of[c]; let same = 1; for (let z = Math.max(0, k - 2); z <= Math.min(D - 1, k + 2); z++) if (!row[z * W + i] || of[z * W + i] !== f) { same = 0; break; } out[c] = same; }
  return out;
}

const F = (f: Family) => FAMILIES.indexOf(f), ROCK = F('rock');
/** What a cliff is of, by what lies on top of it. Red rock goes on well past where its top shows it. */
const FACE = new Map(([['rock', 'rock'], ['orange', 'rock'], ['wood', 'rock'], ['bark', 'rock'], ['sand', 'sand'], ['gold', 'sand'], ['yellow', 'sand'], ['grey', 'grey']] as const).map(([a, b]) => [F(a), F(b)]));

/** The inks of the ground, metre by metre: as it is, calmed for far off, and what its cliffs are of. */
export function* inksOfLand(w: World) {
  const { w: W, d: D, cap } = w.terrain, known = new Map<string, number>(), raw = new Uint8Array(W * D);
  for (let i = 0; i < raw.length; i++) { let f = known.get(cap[i]); if (f === undefined) known.set(cap[i], f = familyNumber(cap[i])); raw[i] = f; }
  yield 0.05;
  // A metre that is alone among others is only a speckle.
  const top = calmed(raw, W, D, 1);
  for (let k = 1; k < D - 1; k++) for (let i = 1; i < W - 1; i++) { const c = k * W + i, f = raw[c]; let n = 0; for (let z = -W; z <= W; z += W) for (let x = -1; x < 2; x++) if (raw[c + z + x] === f) n++; if (n > 2) top[c] = f; }
  yield 0.1;
  const calm = calmed(top, W, D, 3);
  yield 0.2;
  const side = new Uint8Array(W * D), sum = new Uint32Array((W + 1) * (D + 1));
  for (let k = 0; k < D; k++) for (let i = 0, run = 0; i < W; i++) { run += +(raw[k * W + i] === ROCK); sum[(k + 1) * (W + 1) + i + 1] = sum[k * (W + 1) + i + 1] + run; }
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) {
    const x0 = Math.max(0, i - 7), x1 = Math.min(W, i + 8), z0 = Math.max(0, k - 7), z1 = Math.min(D, k + 8), red = (sum[z1 * (W + 1) + x1] - sum[z0 * (W + 1) + x1] - sum[z1 * (W + 1) + x0] + sum[z0 * (W + 1) + x0]) / ((x1 - x0) * (z1 - z0));
    side[k * W + i] = red > 0.1 ? ROCK : FACE.get(calm[k * W + i]) ?? F('slate');
  }
  yield 0.3;
  return { top, calm, side };
}

type Ground = { top: Uint8Array; calm: Uint8Array; side: Uint8Array };
/** Which squares of `S` metres are cut into facets: 1 is, and the rest is drawn as it is walked on. */
function facets(w: World, h: Float64Array, S: number, far: boolean) {
  const { w: W, d: D } = w.terrain, BW = W / S, BD = D / S, out = new Uint8Array(BW * BD), at = (x: number, z: number) => h[Math.min(D - 1, Math.max(0, z)) * W + Math.min(W - 1, Math.max(0, x))];
  /** Level enough to stand on: within half a metre of three others about the same corner. Then how much there is of it, all in one. */
  const level = new Uint8Array(W * D), room = new Uint16Array(W * D), walk = new Int32Array(W * D);
  for (let k = 0; k < D - 1; k++) for (let i = 0; i < W - 1; i++) { const c = k * W + i, a = h[c], b = h[c + 1], e = h[c + W], f = h[c + W + 1]; if (Math.max(a, b, e, f) - Math.min(a, b, e, f) <= 0.5) level[c] = level[c + 1] = level[c + W] = level[c + W + 1] = 1; }
  if (!far) for (let c = 0; c < level.length; c++) {
    if (level[c] !== 1) continue;
    let n = 1; walk[0] = c; level[c] = 2;
    for (let q = 0; q < n; q++) { const a = walk[q], x = a % W; for (const b of [x ? a - 1 : a, x < W - 1 ? a + 1 : a, a - W, a + W]) if (level[b] === 1 && Math.abs(h[b] - h[a]) <= 0.5) { level[b] = 2; walk[n++] = b; } }
    for (let q = 0; q < n; q++) room[walk[q]] = Math.min(n, 9999);
  }
  for (let k = 1; k < BD - 1; k++) for (let i = 1; i < BW - 1; i++) {
    let lo = 99, hi = -99;
    if (far) { for (let z = -1; z <= S; z++) for (let x = -1; x <= S; x++) { const y = at(i * S + x, k * S + z); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (hi > lo) out[k * BW + i] = 1; continue; }
    // A narrow ledge on a cliff may be cut away, if a facet comes near enough to it to stand on.
    let stood = false, mean = 0; for (let z = -1; z <= S; z++) for (let x = -1; x <= S; x++) mean += at(i * S + x, k * S + z) / (S + 2) ** 2;
    for (let z = -2; z < S + 2; z++) for (let x = -2; x < S + 2; x++) { const y = at(i * S + x, k * S + z); lo = Math.min(lo, y); hi = Math.max(hi, y); if (x >= 0 && z >= 0 && x < S && z < S && level[(k * S + z) * W + i * S + x] && (room[(k * S + z) * W + i * S + x] > LEDGE || Math.abs(y - mean) > 0.8)) stood = true; }
    if (!stood && hi - lo >= 3.4 && hi > 1.5) out[k * BW + i] = 1;
  }
  // Whatever is built stands on the ground as it is.
  for (const b of w.boxes) {
    const x = b.x1 - b.x0, z = b.z1 - b.z0; if (b.deco || b.hide || x > 60 || far && (b.part || x < 3 && z < 3 || b.y0 > at(Math.floor((b.x0 + b.x1 + W) / 2), Math.floor((b.z0 + b.z1 + D) / 2)) + 3)) continue;
    const m = far ? 0 : 1;
    for (let k = Math.max(0, Math.floor((b.z0 + D / 2) / S) - m); k <= Math.min(BD - 1, Math.floor((b.z1 + D / 2) / S) + m); k++) for (let i = Math.max(0, Math.floor((b.x0 + W / 2) / S) - m); i <= Math.min(BW - 1, Math.floor((b.x1 + W / 2) / S) + m); i++) out[k * BW + i] = 0;
  }
  return out;
}

const SEAM = 0.004;
/** One square of it. `cx` and `cz` say which. */
function square(w: World, h: Float64Array, ground: Ground, cut: Uint8Array, S: number, far: boolean, cx: number, cz: number) {
  const { w: W, d: D } = w.terrain, BW = W / S, BD = D / S, s = new Sheet(), hw = W / 2, hd = D / 2, i0 = cx * CELL, k0 = cz * CELL, i1 = Math.min(W, i0 + CELL), k1 = Math.min(D, k0 + CELL), n = i1 - i0;
  const { side } = ground, tops = far ? ground.calm : ground.top, isCut = (i: number, k: number) => i >= 0 && k >= 0 && i < W && k < D && !!cut[Math.floor(k / S) * BW + Math.floor(i / S)];
  // Tops, as big as they come. What each metre is printed in is looked up in the shader.
  const done = new Uint8Array(n * (k1 - k0)), at = (i: number, k: number) => (k - k0) * n + i - i0, free = (i: number, k: number, y: number) => !done[at(i, k)] && h[k * W + i] === y && !isCut(i, k);
  for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) {
    const y = h[k * W + i]; if (!free(i, k, y)) continue;
    let x1 = i + 1, z1 = k + 1;
    while (x1 < i1 && free(x1, k, y)) x1++;
    grow: for (; z1 < k1; z1++) for (let x = i; x < x1; x++) if (!free(x, z1, y)) break grow;
    for (let z = k; z < z1; z++) done.fill(1, at(i, z), at(i, z) + x1 - i);
    // A hair wider than it is, as where the corner of one meets the side of another there would be pinholes between them.
    s.top(i - hw - SEAM, k - hd - SEAM, x1 - hw + SEAM, z1 - hd + SEAM, y, tops[k * W + i]);
  }
  // Walls, in runs that are alike.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const along = dz !== 0, a0 = along ? i0 : k0, a1 = along ? i1 : k1, b0 = along ? k0 : i0, b1 = along ? k1 : i1;
    for (let b = b0; b < b1; b++) {
      const last = b === (dx + dz > 0 ? b1 - 1 : b0);
      let from = -1, Y = 0, O = 0, C = -1;
      const put = (to: number) => {
        if (from < 0) return;
        if (along) { const z = b - hd + (dz > 0 ? 1 : 0); if (dz > 0) s.wall(from - hw, z, to - hw, z, O, Y, Y, C); else s.wall(to - hw, z, from - hw, z, O, Y, Y, C); }
        else { const x = b - hw + (dx > 0 ? 1 : 0); if (dx > 0) s.wall(x, to - hd, x, from - hd, O, Y, Y, C); else s.wall(x, from - hd, x, to - hd, O, Y, Y, C); }
        from = -1;
      };
      for (let a = a0; a < a1; a++) {
        const i = along ? a : b, k = along ? b : a, c = k * W + i, y = h[c], X = i + dx, Z = k + dz;
        if (isCut(i, k) || X < 0 || Z < 0 || X >= W || Z >= D) { put(a); continue; }
        // By a facet, and where another square begins, it goes on down, as what is there may be lower than it says.
        const o = isCut(X, Z) || last ? Math.min(y, h[Z * W + X]) - SKIRT : h[Z * W + X], drop = y - h[Z * W + X];
        if (o >= y) { put(a); continue; }
        const f = drop > 1.1 || isCut(X, Z) ? side[c] : tops[c];
        if (from >= 0 && (Y !== y || O !== o || C !== f)) put(a);
        if (from < 0) { from = a; Y = y; O = o; C = f; }
      }
      put(a1);
    }
  }
  // Facets, whose corners are as high as the ground about them, and thrown a little out of line where nothing else meets them.
  const p = new Float64Array(12), corner = (o: number, i: number, k: number) => {
    let y = 0, edge = false;
    for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { y += h[Math.min(D - 1, Math.max(0, k * S + b)) * W + Math.min(W - 1, Math.max(0, i * S + a))] / 4; if (!cut[(k + b) * BW + i + a]) edge = true; }
    if (i * S % CELL === 0 || k * S % CELL === 0) edge = true;
    // Smoother than the steps it is made of, which would come out as rows of teeth.
    if (!edge && !far) { y = 0; for (let b = -2; b < 2; b++) for (let a = -2; a < 2; a++) y += h[(k * S + b) * W + i * S + a] / 16; }
    const j = edge || far ? 0 : S * 0.6;
    p[o] = i * S - hw + j * (rnd(i * 7.3 + k * 91.7) - 0.5); p[o + 1] = y + j * 0.6 * (rnd(i * 3.1 + k * 17.9) - 0.5); p[o + 2] = k * S - hd + j * (rnd(i * 5.7 + k * 41.3) - 0.5);
  };
  for (let k = k0 / S; k < k1 / S; k++) for (let i = i0 / S; i < i1 / S; i++) {
    if (!cut[k * BW + i]) continue;
    corner(0, i, k); corner(3, i, k + 1); corner(6, i + 1, k + 1); corner(9, i + 1, k);
    const m = (k * S + S / 2) * W + i * S + S / 2, flip = Math.abs(p[1] - p[7]) > Math.abs(p[4] - p[10]);
    for (const [a, b, c] of flip ? [[0, 3, 9], [3, 6, 9]] : [[0, 3, 6], [0, 6, 9]]) {
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
      s.tri(p, a, b, c, x / l, y / l, z / l, y / l < 0.66 ? side[m] : ground.calm[m]);
    }
    for (const [dx, dz, a, b] of [[1, 0, 6, 9], [-1, 0, 0, 3], [0, 1, 3, 6], [0, -1, 9, 0]]) {
      const x = i + dx, z = k + dz;
      if (x < 0 || z < 0 || x >= BW || z >= BD || cut[z * BW + x] && x * S >= i0 && x * S < i1 && z * S >= k0 && z * S < k1) continue;
      s.wall(p[a], p[a + 2], p[b], p[b + 2], Math.min(p[a + 1], p[b + 1]) - SKIRT, p[a + 1], p[b + 1], side[m]);
    }
  }
  return s.done();
}

const GROUND = `
if (vN.y > .9) {
  // What a place is printed in goes by a vote among the metres round it, so that colours meet in curves and not in steps. Far off, small patches have lost theirs already.
  vec2 p = vInkAt.xz + mapSize * .5 - .5 + (vec2(vn(vInkAt.xz * .9), vn(vInkAt.xz * .9 + 31.)) - .5) * .7, b = floor(p);
  ivec2 most = ivec2(mapSize) - 1; bool far = vInkFar > 95. + 30. * vn(vInkAt.xz * .06);
  vec4 here = texelFetch(map, clamp(ivec2(floor(p + .5)), ivec2(0), most), 0);
  int win = int((far ? here.g : here.r) * 255. + .5);
  if ((far ? here.a : here.b) < .5) {
    ivec4 who = ivec4(-1); vec4 votes = vec4(0.);
    for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) {
      vec2 q = b + vec2(x, y), d = q - p; vec4 t = texelFetch(map, clamp(ivec2(q), ivec2(0), most), 0); int k = int((far ? t.g : t.r) * 255. + .5); float v = exp(-dot(d, d) * .95);
      if (who.x == k || who.x < 0) { who.x = k; votes.x += v; } else if (who.y == k || who.y < 0) { who.y = k; votes.y += v; } else if (who.z == k || who.z < 0) { who.z = k; votes.z += v; } else if (who.w == k || who.w < 0) { who.w = k; votes.w += v; }
    }
    float top = votes.x; win = who.x;
    if (votes.y > top) { top = votes.y; win = who.y; } if (votes.z > top) { top = votes.z; win = who.z; } if (votes.w > top) win = who.w;
  }
  A = inkA(win); B = inkB(win);
  float near = 1. - smoothstep(60., 150., vInkFar);
  if (near > 0.) {
    float blot = vn(vInkAt.xz * .16) * .65 + vn(vInkAt.xz * .47 + 9.) * .35, in_ = smoothstep(.57, .575, blot), out_ = smoothstep(.35, .345, blot);
    A = mix(A, mix(A, B, .2), in_ * near); A = mix(A, mix(A, inkHot, .3), out_ * near); B = mix(B, B * .9, in_ * near);
    vec2 q = vInkAt.xz * 2.1, qi = floor(q), qf = fract(q) - .3 - .4 * vec2(h1(qi + 7.), h1(qi + 13.));
    A = mix(A, mix(A, B, .42), step(length(qf * vec2(1., 1.8)), .11) * step(.86, h1(qi)) * (1. - smoothstep(25., 45., vInkFar)));
  }
} else {
  // Bands of rock, wherever it is steep and near enough to see them.
  float near = 1. - smoothstep(55., 130., vInkFar);
  if (near > 0. && ink >= ${F('rock')} && ink <= ${F('slate')}) {
    float y = vInkAt.y + (vn(vInkAt.xz * .13) - .5) * 2.6, k = h1(vec2(floor(y / 1.7), 3.)), steep = smoothstep(.86, .8, vN.y) * near;
    A = mix(A, mix(A, k > .62 ? inkHot : B, k > .62 ? .3 : .24), steep * step(.36, k)); B = mix(B, B * .87, steep * step(.55, k));
  }
  if (inkAir.z > 0.) { float s = step(.42, vN.y + (vn(vInkAt.xz * 1.7 + vInkAt.y) - .5) * .3 * near) * step(.5, inkAir.z); A = mix(A, inkPaper, s); B = mix(B, inkPaperShade, s); }
}`;
/** Floors and paving often lie dead level with the ground they are laid on, and would flicker through it, so the ground gives way. */
const GIVES = `
gl_Position.z -= projectionMatrix[3][2] * ${STEP};`;
/** The far ones lie a little over or under the near ones, which are what the shadows are drawn from, so they look for those a little nearer the sun. */
const LIFTED = `
#ifdef USE_SHADOWMAP
worldPosition.xyz += sunward * 3.;
#endif${GIVES}`;

export const land: Make = c => {
  const { scene, w, cam } = c, { w: W, d: D } = w.terrain, map = { value: null as DataTexture | null }, mapSize = { value: new Vector2(W, D) }, made: Mesh[] = [], fragment = 'uniform sampler2D map; uniform vec2 mapSize;';
  const mats = [print('land', { more: { key: 'ground', uniforms: { map, mapSize }, fragment, inks: GROUND, sent: GIVES } }), print('land', { more: { key: 'ground far', uniforms: { map, mapSize, sunward: seen.sun }, vertex: 'uniform vec3 sunward;', fragment, inks: GROUND, sent: LIFTED } })];
  const squares: { near: Mesh | null; far: Mesh | null; box: Box3; close: boolean }[] = [];
  return {
    *build() {
      const ground = yield* inksOfLand(w), { top, calm } = ground, data = new Uint8Array(W * D * 4), a = alike(top, W, D), b = alike(calm, W, D);
      for (let i = 0; i < W * D; i++) { data[i * 4] = top[i]; data[i * 4 + 1] = calm[i]; data[i * 4 + 2] = a[i] * 255; data[i * 4 + 3] = b[i] * 255; }
      const t = map.value = new DataTexture(data, W, D); t.magFilter = t.minFilter = NearestFilter; t.needsUpdate = true;
      yield 0.35;
      const h = w.terrain.h, floor = (seaLevel(w) ?? -1e9) - DEEP, low = h.map(y => Math.max(y, floor)), fine = facets(w, h, FINE, false), coarse = facets(w, low, COARSE, true), across = Math.ceil(W / CELL), down = Math.ceil(D / CELL);
      yield 0.4;
      for (let k = 0; k < down; k++) for (let i = 0; i < across; i++) {
        const [near, far] = [square(w, h, ground, fine, FINE, false, i, k), square(w, low, ground, coarse, COARSE, true, i, k)].map((g, n) => {
          if (!g) return null;
          const m = new Mesh(g, mats[n]); m.castShadow = !n; m.receiveShadow = true; m.matrixAutoUpdate = false; made.push(m); scene.add(m); return m;
        });
        squares.push({ near, far, close: true, box: (near ?? far!).geometry.boundingBox! });
        yield 0.4 + 0.6 * (k * across + i + 1) / (across * down);
      }
    },
    frame(f) {
      const most = NEAR[f.low ? 'Low' : f.level === 'Medium' ? 'Medium' : 'High'], eye = cam.position;
      for (const s of squares) {
        s.close = s.box.distanceToPoint(eye) < most + (s.close ? BACK : 0);
        if (s.near) s.near.visible = s.close; if (s.far) s.far.visible = !s.close;
      }
    },
    dispose() { for (const m of made) { scene.remove(m); m.geometry.dispose(); } for (const m of mats) m.dispose(); map.value?.dispose(); },
  };
};

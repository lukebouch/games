// How a car's crush bends its metal, as one field over the car's own frame. Every piece of a car, from the skin to the engine
// block, goes through the same field by where it sits, so panels that touch stay touching however hard they are hit.
// Plain numbers only: no three.js, so tests and the tutorial can use it too.
import { BINS, HALF_L, HALF_W, outline } from './car.ts';

const TAU = Math.PI * 2;
/** Where each bin's point on the outline is, and which way it faces. */
const AT = Array.from({ length: BINS }, (_, i) => outline(i * TAU / BINS));

// ---- noise: the same everywhere, for the same seed ----
function hash(i: number, j: number, k: number, seed: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t: number) => t * t * (3 - 2 * t);
/** Smooth value noise, -1 to 1. */
export function noise3(x: number, y: number, z: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(ix + dx, iy + dy, iz + dz, seed);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy),
    l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy), fz) * 2 - 1;
}
/** A number 0 to 1 that is always the same for the same arguments. */
export const chance = (a: number, b: number, seed: number) => hash(Math.floor(a * 1000), Math.floor(b * 1000), 7, seed);

/** What a style tells the field: how high its belt line and roof are. */
export type Feel = { belt: number; roof: number; seed: number };
/** Where the field moved a point, and how worn the paint there is (0 untouched, 1 and up torn metal). Written in place, never allocated. */
export const moved = { x: 0, y: 0, z: 0, wear: 0 };
/**
 * A car's crush, as how far each of its four faces has been pushed in along it: the nose and tail by how far across, the sides by
 * how far along. A bin on a corner counts toward both faces it leans on. Work it out once per change of damage, then `bend` every point.
 */
export type Shape = { front: number[]; rear: number[]; left: number[]; right: number[]; most: number };
/** Pairs of where along the face, and how far in, sorted. */
function face(crush: readonly number[], test: (o: typeof AT[number]) => number, along: (o: typeof AT[number]) => number) {
  const out: [number, number][] = [];
  for (let i = 0; i < BINS; i++) { const k = test(AT[i]); if (k > 0.3) out.push([along(AT[i]), crush[i] * Math.min(1, k * 1.25)]); }
  return out.sort((a, b) => a[0] - b[0]).flat();
}
export function shapeOf(crush: readonly number[]): Shape {
  return {
    front: face(crush, o => o.nx, o => o.y), rear: face(crush, o => -o.nx, o => o.y),
    left: face(crush, o => o.ny, o => o.x), right: face(crush, o => -o.ny, o => o.x),
    most: Math.max(0, ...crush),
  };
}
/** Reads a face at a place along it, holding its ends. */
function read(f: number[], at: number) {
  const n = f.length / 2;
  if (!n) return 0;
  if (at <= f[0]) return f[1];
  for (let i = 1; i < n; i++) if (at <= f[i * 2]) { const a = f[i * 2 - 2], u = (at - a) / (f[i * 2] - a || 1); return f[i * 2 - 1] * (1 - u) + f[i * 2 + 1] * u; }
  return f[n * 2 - 1];
}
/** How much of a push of `c` reaches `d` metres in from the face: all of it at the skin, none past the crumple zone. */
const reach = (c: number, d: number) => { const D = 0.4 + 1.35 * c; let f = Math.max(0, Math.min(1, 1 - (d - 0.08) / D)); f = f * f * (3 - 2 * f); return f; };
/** The wavelength of the folds, in metres. */
const FOLD = 0.24;

/**
 * Moves one point of a car by its damage. `n` is the way out of the surface there before any damage, `crease` whether it is sheet
 * metal that folds (the skin) or something solid that is only pushed (an engine, a seat, glass).
 */
export function bend(px: number, py: number, pz: number, nx: number, ny: number, nz: number, shape: Shape, roof: number, feel: Feel, crease: boolean) {
  let x = px, y = py, z = pz, wear = 0;
  if (shape.most > 0.002) {
    // Each face pushes in by its own crush there, fading with depth from that face.
    const high = pz < feel.belt ? 1 : Math.max(0.6, 1 - 0.4 * (pz - feel.belt) / Math.max(0.1, feel.roof - feel.belt));
    const cf = read(shape.front, py), cr = read(shape.rear, py), cl = read(shape.left, px), cR = read(shape.right, px);
    const df = HALF_L - px, dr = HALF_L + px, dl = HALF_W - py, dR = HALF_W + py;
    const pf = cf * reach(cf, df), pr = cr * reach(cr, dr), pl = cl * reach(cl, dl) * high, pR = cR * reach(cR, dR) * high;
    x += pr - pf; y += pR - pl;
    const push = Math.hypot(pf - pr, pl - pR);
    if (push > 0.001) {
      // The face doing most of the pushing sets which way the metal folds: across the push, like an accordion.
      const fb = Math.max(pf, pr) >= Math.max(pl, pR), depth = fb ? (pf >= pr ? df : dr) : pl >= pR ? dl : dR, c = fb ? Math.max(cf, cr) : Math.max(cl, cR);
      const D = 0.4 + 1.35 * c, f = push / Math.max(c, 0.001);
      if (crease) {
        const along = fb ? py * 2.2 : px * 1.4, seed = feel.seed;
        const phase = noise3(along, pz * 3.1, 0.5, seed) * 2.6 + noise3(along * 2.7, pz * 7, 3.5, seed + 1) * 0.9;
        const amp = Math.min(0.08, 0.3 * c) * f * (0.55 + 0.45 * noise3(along * 1.7, pz * 4.3, depth * 3, seed + 2));
        // Metal lying along the push folds like an accordion, by depth. Metal facing the push buckles across itself instead.
        const facing = Math.min(1, Math.abs(fb ? nx : ny) * 1.2), across = fb ? py * 1.1 + pz * 0.8 : px * 1.0 + pz * 0.9;
        const fold = Math.sin((depth / FOLD) * TAU + phase) * (1 - facing) + Math.sin((across / FOLD) * TAU * 0.8 + phase * 1.7) * facing;
        const ripple = noise3(px * 5, py * 5, pz * 5, seed + 3);
        const out = amp * (fold * 0.85 + ripple * 0.5);
        x += nx * out; y += ny * out; z += nz * out;
        // Crushed panels heave: a hood or trunk lid tents up in the middle of where it buckled, and the sides buckle up and down.
        const mid = Math.sin(Math.PI * Math.min(1, Math.max(0, depth) / (D * 0.85)));
        if (nz > 0.45 && pz < feel.belt + 0.12) z += push * 0.45 * mid * (0.7 + 0.3 * noise3(along, depth * 4, 9, seed + 4));
        else z += push * 0.1 * noise3(along * 2, pz * 5, depth * 4, seed + 5);
        wear = push * 0.9 + Math.abs(out) * 6;
      } else wear = push;
    }
  }
  if (roof > 0.002 && pz > feel.belt) {
    const t = Math.min(1, (pz - feel.belt) / Math.max(0.1, feel.roof - feel.belt));
    // The roof comes down most in the middle, and kinks across.
    const middle = 1 - Math.min(1, Math.abs(px) / 1.6) * 0.35 - Math.min(1, Math.abs(py) / HALF_W) * 0.25;
    z -= roof * 0.42 * t * t * middle;
    if (crease) { const k = roof * 0.05 * t * noise3(px * 4, py * 4, 1.5, feel.seed + 6); z += k; wear += roof * t * 0.8 + Math.abs(k) * 6; }
  }
  moved.x = x; moved.y = y; moved.z = z; moved.wear = wear;
  return moved;
}

// ---- paint ----
type RGB = [number, number, number];
const PRIMER: RGB = [0.24, 0.26, 0.21], STEEL: RGB = [0.3, 0.31, 0.32], RUST: RGB = [0.22, 0.07, 0.025], MUD: RGB = [0.09, 0.06, 0.035], SOOT: RGB = [0.018, 0.016, 0.014], BURNT: RGB = [0.13, 0.07, 0.04];
const mix = (o: Float32Array, k: number, c: RGB, t: number) => { o[k] += (c[0] - o[k]) * t; o[k + 1] += (c[1] - o[k + 1]) * t; o[k + 2] += (c[2] - o[k + 2]) * t; };
/** How a car's surroundings and its engine have marked it: mud from the bottom up, 0 to 1, and soot and burning, 0 to 1. */
export type Grime = { dirt: number; scorch: number };
/**
 * The colour of one point of painted metal, into `out` at `k`, from its own colour (`base`, linear), how worn it is and where it is.
 * `seam` darkens panel gaps.
 */
export function paint(out: Float32Array, k: number, base: Float32Array, px: number, py: number, pz: number, wear: number, seam: number, g: Grime, seed: number) {
  out[k] = base[k]; out[k + 1] = base[k + 1]; out[k + 2] = base[k + 2];
  // Old cars: a little rust low down and round the arches, and scuffs.
  const rough = noise3(px * 6.5, py * 6.5, pz * 6.5, seed + 11) * 0.5 + noise3(px * 23, py * 23, pz * 23, seed + 12) * 0.5;
  const low = Math.max(0, 0.55 - pz) / 0.3;
  if (low > 0 && rough > 1 - low * 0.75) mix(out, k, RUST, Math.min(0.85, (rough - (1 - low * 0.75)) * 4));
  const scuff = noise3(px * 14, py * 3, pz * 14, seed + 13);
  if (scuff > 0.72) mix(out, k, STEEL, (scuff - 0.72) * 1.6);
  if (wear > 0.02) {
    // Worn through in layers: chipped to primer, then bare steel, then rust where it has been crushed hardest.
    const chip = noise3(px * 13, py * 13, pz * 13, seed + 18) * 0.6 + rough * 0.4, w = wear * (0.6 + 0.8 * (chip * 0.5 + 0.5));
    if (w > 0.38) mix(out, k, PRIMER, Math.min(0.85, (w - 0.38) * 5));
    if (w > 0.62) mix(out, k, STEEL, Math.min(0.9, (w - 0.62) * 4));
    if (w > 1.1) mix(out, k, RUST, Math.min(0.5, (w - 1.1) * 0.8));
    // Creased metal catches dirt in its folds.
    if (wear > 0.2) mix(out, k, SOOT, Math.min(0.3, (wear - 0.2) * 0.35));
  }
  if (seam) mix(out, k, SOOT, 0.55 * seam);
  if (g.dirt > 0) {
    const line = 0.25 + g.dirt * 0.95 + noise3(px * 3, py * 3, 0.5, seed + 14) * 0.22 + noise3(px * 11, py * 11, pz * 11, seed + 15) * 0.1;
    if (pz < line) mix(out, k, MUD, Math.min(0.9, (line - pz) * 5) * (0.55 + 0.45 * g.dirt));
    else if (pz < line + 0.3 && noise3(px * 31, py * 31, pz * 31, seed + 16) > 0.72 - g.dirt * 0.2) mix(out, k, MUD, 0.6); // splatter
  }
  if (g.scorch > 0) {
    // Burning starts in the engine bay and spreads back.
    const reachBack = HALF_L - g.scorch * 2 * HALF_L * 1.1, s = Math.max(0, Math.min(1, (px - reachBack) * 1.4 + noise3(px * 4, py * 4, pz * 4, seed + 17) * 0.5));
    if (s > 0) { mix(out, k, BURNT, s * Math.min(0.9, g.scorch * 2)); mix(out, k, SOOT, s * Math.min(0.8, g.scorch * 1.2) * (0.6 + 0.4 * noise3(px * 7, py * 7, pz * 7, seed + 19))); }
  }
}
/** Soot and mud on something that isn't painted. */
export function grime(out: Float32Array, k: number, base: Float32Array, px: number, py: number, pz: number, g: Grime, seed: number) {
  out[k] = base[k]; out[k + 1] = base[k + 1]; out[k + 2] = base[k + 2];
  if (g.dirt > 0 && pz < 0.2 + g.dirt * 0.8) mix(out, k, MUD, 0.6 * g.dirt);
  if (g.scorch > 0) { const s = Math.max(0, Math.min(1, (px - (HALF_L - g.scorch * 2 * HALF_L * 1.1)) * 1.4 + noise3(px * 4, py * 4, pz * 4, seed + 17) * 0.5)); if (s > 0) mix(out, k, SOOT, s * Math.min(0.9, g.scorch * 1.4)); }
}

/** Damage to try a car out with, for pictures and tests. */
export type Demo = 'new' | 'nose' | 'tbone' | 'rear' | 'wreck';
export function demoDamage(kind: Demo): { crush: number[]; roof: number; parts: number[] } {
  const crush = Array.from({ length: BINS }, () => 0), parts = Array.from({ length: 20 }, () => 1);
  const hit = (bin: number, depth: number, spread: number) => { for (let i = 0; i < BINS; i++) { const d = Math.min(Math.abs(i - bin), BINS - Math.abs(i - bin)); crush[i] = Math.max(crush[i], depth * Math.exp(-(d * d) / (2 * spread * spread))); } };
  if (kind === 'nose') { hit(0, 0.62, 1.6); hit(23, 0.4, 1); parts[0] = 0.25; parts[2] = 0.3; parts[12] = 0.5; parts[16] = 0; parts[17] = 0.4; parts[9] = 0.3; }
  if (kind === 'tbone') { hit(18, 0.42, 1.3); hit(17, 0.3, 1); parts[5] = 0.25; parts[7] = 0.5; parts[15] = 0; parts[12] = 0.7; }
  if (kind === 'rear') { hit(12, 0.75, 1.5); hit(13, 0.5, 1.2); parts[1] = 0.2; parts[3] = 0.25; parts[13] = 0; parts[18] = 0; parts[19] = 0; }
  if (kind === 'wreck') {
    hit(0, 0.7, 1.4); hit(2, 0.45, 1); hit(12, 0.6, 1.4); hit(18, 0.4, 1.2); hit(7, 0.3, 1.1); hit(15, 0.35, 1);
    parts.fill(0.4); parts[0] = 0.2; parts[1] = 0; parts[2] = 0.2; parts[4] = 0; parts[9] = 0; parts[10] = 0.2; parts[12] = 0; parts[13] = 0.2; parts[14] = 0; parts[16] = 0; parts[17] = 0;
    return { crush, roof: 0.45, parts };
  }
  return { crush, roof: 0, parts };
}

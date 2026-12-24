// The island as the park's own map of it: printed in the day's inks, two tones to the land by how it slopes, the sea in sheets by how far out it is, a round blob for every tree, and roofs with their shadows.
import type { Chart } from '../paintball/minimap.ts';
import type { World } from '../paintball/world.ts';
import { inkOf, type Family } from './poster/families.ts';
import { dayOf, sheetsOf } from './poster/today.ts';

/** Pixels to a metre. */
const FINE = 3;
/** How far from the shore each sheet of the sea begins, in metres, and how wide the foam along the shore is. */
const SHEETS = [2.5, 9, 22], FOAM = 0.55;
/** A box at least this far off the ground throws a shadow this long, in metres, and what is smaller than the last of these across is left out. */
const HIGH = 1.4, SHADOW = 1.1, SMALL = 0.7;
const GREEN: ReadonlySet<Family> = new Set(['leaf', 'dark', 'grass', 'gold', 'pink', 'orange']);

type Rgb = readonly [number, number, number];
const rgb = (c: string): Rgb => { const n = parseInt(c.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/** Each number with its neighbours, `times` over. */
function smooth(a: Float32Array, w: number, d: number, times: number): Float32Array<ArrayBufferLike> {
  let from: Float32Array<ArrayBufferLike> = a;
  for (let n = 0; n < times; n++) {
    const to = new Float32Array(from.length);
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const l = x ? x - 1 : x, r = x < w - 1 ? x + 1 : x, u = z ? z - 1 : z, b = z < d - 1 ? z + 1 : z;
      to[z * w + x] = (from[z * w + x] * 4 + (from[z * w + l] + from[z * w + r] + from[u * w + x] + from[b * w + x]) * 2 + from[u * w + l] + from[u * w + r] + from[b * w + l] + from[b * w + r]) / 16;
    }
    from = to;
  }
  return from;
}
/** Cells from each to the nearest that is set, near enough. */
function away(set: Uint8Array, want: number, w: number, d: number): Float32Array {
  const a = new Float32Array(w * d).map((_, i) => (set[i] === want ? 0 : 1e4)), near = (i: number, j: number, by: number) => { if (a[j] + by < a[i]) a[i] = a[j] + by; };
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) { const i = z * w + x; if (x) near(i, i - 1, 1); if (z) { near(i, i - w, 1); if (x) near(i, i - w - 1, 1.41); if (x < w - 1) near(i, i - w + 1, 1.41); } }
  for (let z = d - 1; z >= 0; z--) for (let x = w - 1; x >= 0; x--) { const i = z * w + x; if (x < w - 1) near(i, i + 1, 1); if (z < d - 1) { near(i, i + w, 1); if (x) near(i, i + w - 1, 1.41); if (x < w - 1) near(i, i + w + 1, 1.41); } }
  return a;
}

/** Printed once for each island, for the map and the postcard both. */
const printed = new WeakMap<World, HTMLCanvasElement>();
function print(world: World): HTMLCanvasElement {
  const had = printed.get(world);
  if (had) return had;
  const { w, d, terrain: t, water, boxes } = world, day = sheetsOf(dayOf(world)).from, W = w * FINE, H = d * FINE, hw = w / 2, hd = d / 2;
  const c = document.createElement('canvas'), g = c.getContext('2d')!, img = g.createImageData(c.width = W, c.height = H), px = new Uint32Array(img.data.buffer);
  const pack = (s: string) => { const [r, q, b] = rgb(s); return (255 << 24 | b << 16 | q << 8 | r) >>> 0; };
  const wet = new Uint8Array(w * d), pool = new Float32Array(w * d);
  for (const q of water) for (let z = Math.max(0, Math.floor(q.z0 + hd)); z < Math.min(d, q.z1 + hd); z++) for (let x = Math.max(0, Math.floor(q.x0 + hw)); x < Math.min(w, q.x1 + hw); x++) if (t.h[z * w + x] < q.y) { wet[z * w + x] = 1; pool[z * w + x] = q.y; }
  // Below nothing on land, and above it out over the water, by about how many metres.
  const out = away(wet, 0, w, d), inland = away(wet, 1, w, d), sea = smooth(out.map((v, i) => v - inland[i]), w, d, 1), h = smooth(Float32Array.from(t.h), w, d, 2);
  const tones = new Map<string, readonly [number, number]>(), tone = (cap: string) => { let p = tones.get(cap); if (!p) { const q = day[inkOf(cap)]; tones.set(cap, p = [pack(q[0]), pack(q[1])]); } return p; };
  const sheets = day.sea.map(pack), foam = pack(day.foam);
  const at = (a: Float32Array<ArrayBufferLike>, x: number, z: number) => {
    const p = Math.max(0, Math.min(w - 1.001, x - 0.5)), q = Math.max(0, Math.min(d - 1.001, z - 0.5)), i = p | 0, k = q | 0, u = p - i, v = q - k, o = k * w + i;
    return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + w] * (1 - u) + a[o + w + 1] * u) * v;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const mx = (x + 0.5) / FINE, mz = (y + 0.5) / FINE, s = at(sea, mx, mz);
    if (s > 0) { px[y * W + x] = s < FOAM ? foam : sheets[s < SHEETS[0] ? 0 : s < SHEETS[1] ? 1 : s < SHEETS[2] ? 2 : 3]; continue; }
    let i = (mz | 0) * w + (mx | 0);
    // The shore was smoothed, so what is there may have been water.
    if (wet[i]) for (const o of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (wet[i + o] === 0) { i += o; break; }
    // The sun is over the top left corner.
    const slope = at(h, mx + 1, mz + 1) - at(h, mx - 1, mz - 1);
    px[y * W + x] = tone(t.cap[i])[slope < -0.75 ? 1 : 0];
  }
  g.putImageData(img, 0, 0);
  // ---- what stands on it, the highest last ----
  const X = (x: number) => (x + hw) * FINE, Z = (z: number) => (z + hd) * FINE;
  const all = boxes.filter(b => !b.hide && !(b.see && b.deco) && Math.max(b.x1 - b.x0, b.z1 - b.z0) >= SMALL).sort((a, b) => a.y1 - b.y1);
  g.lineJoin = 'round';
  for (const b of all) {
    const mx = Math.max(0, Math.min(w - 1, Math.floor((b.x0 + b.x1) / 2 + hw))), mz = Math.max(0, Math.min(d - 1, Math.floor((b.z0 + b.z1) / 2 + hd)));
    // Not what lies under water.
    if (wet[mz * w + mx] && b.y1 < 0.05 + (pool[mz * w + mx] )) continue;
    const family = inkOf(b.top ?? b.c), [lit, shade] = day[family], x = X(b.x0), z = Z(b.z0), bw = X(b.x1) - x, bd = Z(b.z1) - z, up = b.y1 - h[mz * w + mx];
    const crown = GREEN.has(family) && up > 1.2 && Math.min(bw, bd) > 0.55 * Math.max(bw, bd) && Math.max(bw, bd) < 11 * FINE;
    const shape = (dx: number, grow: number) => { g.beginPath(); if (crown) g.ellipse(x + bw / 2 + dx, z + bd / 2 + dx, bw / 2 + grow, bd / 2 + grow, 0, 0, 7); else g.rect(x + dx - grow, z + dx - grow, bw + 2 * grow, bd + 2 * grow); };
    if (crown) { shape(0, 0.8); g.fillStyle = shade; g.fill(); shape(-0.18 * Math.min(bw, bd), -0.16 * Math.min(bw, bd)); g.fillStyle = lit; g.fill(); continue; }
    if (up > HIGH) { shape(SHADOW * FINE, 0); g.globalAlpha = 0.22; g.fillStyle = day.hud; g.fill(); g.globalAlpha = 1; }
    shape(0, 0.25); g.fillStyle = up < -0.3 ? shade : lit; g.fill();
  }
  printed.set(world, c);
  return c;
}
/** `ink` is kept to the day's (ink.ts). */
export const CHART: Chart = { print, ink: '#1f3d52', paper: '#fff3d8', sun: '#ffcb3d', note: '#96371f', font: '"Bricolage Grotesque", sans-serif' };

// The country beyond the fence, for looks only: how high it stands anywhere, its colours, its trees and what is built on it.
// Each level lays out its own hills, rivers, forests and villages on top of a base terrain made from noise. No page here, and the server never builds it.
// It is all blocks, in rings whose blocks get bigger with distance: one metre along the fence, sixteen at the horizon.
import { rgb, type Baked, type Motion, type Moving } from './bake.ts';
import { C, GRASS, hash, spin } from './kit.ts';
import type { Feature, Surroundings, Tree } from './surroundings.ts';
import type { World } from './world.ts';

const STRATA = ['#c8744a', '#d98c5a', '#b4623f', '#e6a36e', '#cf8050', '#a8583a'];

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function noise(x: number, z: number, s: number) {
  const i = Math.floor(x), k = Math.floor(z), u = x - i, v = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, k, s), hash(i + 1, k, s), a), lerp(hash(i, k + 1, s), hash(i + 1, k + 1, s), a), b);
}
const fbm = (x: number, z: number, s: number, n = 4) => { let sum = 0, of = 0; for (let i = 0, a = 1, f = 1; i < n; i++, a *= 0.5, f *= 2.03) { sum += a * noise(x * f + i * 17.3, z * f - i * 9.1, s + i); of += a; } return sum / of; };
const ridged = (x: number, z: number, s: number, n = 4) => { let sum = 0, of = 0; for (let i = 0, a = 1, f = 1; i < n; i++, a *= 0.5, f *= 2.1) { const v = 1 - Math.abs(noise(x * f + i * 31.7, z * f + i * 5.3, s + i) * 2 - 1); sum += a * v * v; of += a; } return sum / of; };
const mixed = (a: readonly number[], b: readonly number[], t: number) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** One flat green for all the field's grass, hills too: a map's checks and its hills' paler greens are all one colour.
 * Keep its original colours for merging solid boxes. */
const grasses = new Map<string, string>();
for (const pair of GRASS) for (const c of pair) grasses.set(c, C.grass);
export function groundColour(c: string, ground: readonly [string, string]) {
  return rgb(grasses.get(c) ?? (c === ground[1] ? ground[0] : c));
}

// ---- Features

type Pt = [number, number];
/** Centre and reach bound the area affected by a feature. */
type Ready = Feature & { x: number; z: number; turn: number; reach: number };
/** What stands on a level pad, and how far round its middle that goes. */
const PADS: Record<string, number> = { farm: 13, windmill: 5, lighthouse: 8, castle: 17, 'water-tower': 4, lodge: 13, headframe: 11, lookout: 4 };
function ready(f: Feature): Ready {
  if (f.kind === 'river' || f.kind === 'road') {
    const pts = f.course, x = pts.reduce((s, p) => s + p[0], 0) / pts.length, z = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const reach = Math.max(...pts.map(p => Math.hypot(p[0] - x, p[1] - z))) + f.w + 60;
    return { ...f, x, z, turn: 0, reach };
  }
  let reach = 10;
  if (f.kind === 'ridge') reach = f.l / 2 + f.w;
  else if (f.kind === 'lake') reach = Math.max(f.w, f.d) / 2 + 60;
  else if (f.kind === 'hill' || f.kind === 'mountain') reach = f.r * 1.2;
  else if (f.kind === 'village') reach = f.r + 12;
  else if (f.kind === 'forest' || f.kind === 'crops' || f.kind === 'mesa' || f.kind === 'towers') reach = Math.hypot(f.w, f.d) / 2 + 12;
  else if (f.kind === 'bridge') reach = f.l / 2 + 12;
  return { ...f, turn: f.turn ?? 0, reach };
}
const local = (f: Ready, x: number, z: number): Pt => spin(x - f.x, z - f.z, (4 - f.turn) % 4);
/** How far a point is from a line of points. */
function offLine(pts: Pt[], x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
  }
  return Math.sqrt(best);
}
// ---- What is built on it

/** `glow` is lit from within, like a window at night. */
export type Block = { motion?: Motion; w: number; h: number; d: number; c: string; x: number; y: number; z: number; glow?: boolean };
const WALLS = ['#f4ecd6', '#f2d9a8', '#e9c9b1', '#dfe4e0', '#e8d7c3'], ROOFS = ['#c4503c', '#a8573f', '#b96a3e', '#5f7f9c', '#8c5a35'];
type Put = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, glow?: boolean) => void;
const STONES = ['#b9b2a4', '#a8a39a', '#c9c2b2', '#8f96a0', '#7f93a8', '#9aa7b4', '#6d7682'], GLASS = ['#3c4a5c', '#2f3a48', '#4d6178', '#45535f'], BRICKS = ['#a2624c', '#8e4f3c', '#9a6a4c', '#b9805f', '#c9b48f'];
/** A city block of towers, w by d, some of them old brick ones with a tank on the roof. The farther off, the plainer. */
function towers(b: Put, w: number, d: number, tall: number, far: number, at: (n: number) => number) {
  const lot = 24 + far * 0.08, nx = Math.max(1, Math.min(5, Math.round(w / lot))), nz = Math.max(1, Math.min(5, Math.round(d / lot))), lw = w / nx, ld = d / nz;
  const plain = far > 260, bare = far > 460, F = 3.6;
  /** One storey after another of a block, with bands of glass, piers between its windows, and some lit. */
  const body = (W: number, H: number, D: number, c: string, glass: string, x: number, y: number, z: number, n: number) => {
    b(W, H, D, c, x, y, z);
    const step = bare ? F * 4 : plain ? F * 2 : F;
    for (let u = Math.max(y, 0) + 1.2; u < y + H - 1.4; u += step) b(W + 0.12, 1.6, D + 0.12, glass, x, u, z);
    if (!plain) {
      for (let i = 1, k = Math.max(2, Math.round(W / 4)); i < k; i++) b(0.5, H - 0.6, D + 0.24, c, x - W / 2 + i * W / k, y + 0.3, z);
      for (let i = 1, k = Math.max(2, Math.round(D / 4)); i < k; i++) b(W + 0.24, H - 0.6, 0.5, c, x, y + 0.3, z - D / 2 + i * D / k);
    }
    if (bare) return;
    for (let i = 0; i < Math.min(12, H / 6); i++) {
      const r = at(n + i * 3), side = Math.floor(r * 4), u = Math.floor(at(n + i * 3 + 1) * Math.max(1, (H - 3) / step)) * step + Math.max(y, 0) + 1.2, along = (at(n + i * 3 + 2) - 0.5) * 0.7, l = 2 + r * 2;
      if (u > y + H - 2) continue;
      if (side < 2) b(0.08, 1.4, l, '#ffe2a0', x + (side ? 1 : -1) * (W / 2 + 0.1), u + 0.1, z + along * D, true);
      else b(l, 1.4, 0.08, '#ffe2a0', x + along * W, u + 0.1, z + (side === 2 ? 1 : -1) * (D / 2 + 0.1), true);
    }
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const n = (i * 7 + j) * 40, r = at(n), x = -w / 2 + lw * (i + 0.5), z = -d / 2 + ld * (j + 0.5), W = Math.max(6, lw - 3 - at(n + 1) * 4), D = Math.max(6, ld - 3 - at(n + 2) * 4);
    if (r < 0.3) {
      // Old brick, with a water tower.
      const H = 12 + Math.floor(at(n + 3) * 6) * 3, c = BRICKS[Math.floor(at(n + 4) * BRICKS.length)];
      body(W, H, D, c, '#3a3f4c', x, -3, z, n + 5); b(W + 0.4, 0.8, D + 0.4, '#8f8a80', x, H - 3, z);
      if (at(n + 6) > 0.35 && !plain) { for (const s of [-1, 1]) for (const t of [-1, 1]) b(0.3, 2.4, 0.3, '#2a2b30', x + s * 1.2, H - 2.2, z + t * 1.2); b(3, 2.8, 3, '#8a5a36', x, H + 0.2, z); b(3.4, 0.6, 3.4, '#5b3a22', x, H + 3, z); b(2, 0.6, 2, '#5b3a22', x, H + 3.6, z); }
      continue;
    }
    // Taller the farther out, and some much taller still, in tiers with a spire on the tallest.
    const H = 22 + tall * (0.2 + 0.8 * at(n + 3) ** 2), c = STONES[Math.floor(at(n + 4) * STONES.length)], g = GLASS[Math.floor(at(n + 5) * GLASS.length)];
    const tiers = H > 120 ? 3 : H > 65 ? 2 : 1;
    let y = -3, k = 1;
    for (let t = 0; t < tiers; t++) {
      const h = t === tiers - 1 ? H + 3 - (y + 3) : (H + 3) * (t ? 0.25 : 0.55);
      body(W * k, h, D * k, c, g, x, y, z, n + 10 + t * 50);
      y += h; k *= 0.72;
      b(W * k / 0.72 + 0.3, 0.7, D * k / 0.72 + 0.3, c, x, y - 0.3, z);
    }
    if (tiers === 3) { b(2.4, 8, 2.4, c, x, y, z); b(0.5, 18, 0.5, '#d0d4da', x, y + 8, z); }
    else b(W * k * 0.5, 3, D * k * 0.4, '#8d929a', x, y, z);
  }
}
/** A house by the middle of its floor, with a stepped roof along its longer side. */
function house(b: Put, x: number, z: number, w: number, d: number, h: number, wall: string, roof: string, chimney = true) {
  b(w, h + 3, d, wall, x, -3, z); b(w + 0.2, 3.4, d + 0.2, '#8f8a80', x, -3, z);
  const along = w >= d, span = along ? d : w;
  for (let i = 0; i < 4; i++) { const k = span + 1 - i * span / 4; b(along ? w + 0.9 : k, 0.8, along ? k : d + 0.9, roof, x, h + i * 0.8, z); }
  if (chimney) b(0.9, 3.2, 0.9, '#8f8a80', x + w * 0.28, h + 1.2, z + (along ? d * 0.2 : 0));
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { b(1, 1.1, 0.16, '#41556b', x + i * w * 0.3, h * 0.45, z + s * (d / 2 + 0.06)); b(0.16, 1.1, 1, '#41556b', x + s * (w / 2 + 0.06), h * 0.45, z + i * d * 0.3); }
  b(1.2, 2, 0.2, '#6b4a2f', x, 0.3, z + d / 2 + 0.12);
}
function tree(b: Put, kind: Tree, k: number, x: number, y: number, z: number, tint: number, plain: boolean, far = false) {
  const pick = (...c: string[]) => c[Math.floor(tint * c.length)];
  if (kind === 'pine') {
    b(0.6 * k, 1.6 * k, 0.6 * k, '#6f4a30', x, y - 0.4, z);
    const c = pick('#2f6b46', '#387a4c', '#2a5f45', '#42855a');
    if (far) { b(2.6 * k, 4.4 * k, 2.6 * k, c, x, y + k, z); return; }
    if (plain) { b(2.8 * k, 2.4 * k, 2.8 * k, c, x, y + k, z); b(1.4 * k, 2.6 * k, 1.4 * k, c, x, y + 3.4 * k, z); return; }
    for (let i = 0; i < 4; i++) b((3.2 - i * 0.78) * k, 1.3 * k, (3.2 - i * 0.78) * k, i % 2 ? '#43875a' : c, x, y + (1 + i * 1.15) * k, z);
  } else if (kind === 'palm') {
    b(0.5 * k, 4.6 * k, 0.5 * k, '#a5794c', x, y - 0.4, z);
    b(4.4 * k, 0.35 * k, 0.9 * k, '#4fa352', x, y + 4.1 * k, z); b(0.9 * k, 0.35 * k, 4.4 * k, '#459a4e', x, y + 4.05 * k, z);
    if (!plain) { b(1.5 * k, 0.6 * k, 1.5 * k, '#66bd5c', x, y + 4.4 * k, z); for (const s of [-1, 1]) { b(0.6 * k, 0.9 * k, 0.8 * k, '#3f9148', x + s * 2.1 * k, y + 3.4 * k, z); b(0.8 * k, 0.9 * k, 0.6 * k, '#3f9148', x, y + 3.4 * k, z + s * 2.1 * k); } }
  } else if (kind === 'cactus') {
    b(0.8 * k, 3.6 * k, 0.8 * k, '#4c8f52', x, y - 0.4, z);
    if (!plain) { b(1.9 * k, 0.55 * k, 0.55 * k, '#4c8f52', x + 0.4 * k, y + 1.2 * k, z); b(0.55 * k, 1.3 * k, 0.55 * k, '#5aa05c', x + 1.2 * k, y + 1.5 * k, z); }
  } else {
    const [a, c, e] = kind === 'autumn' ? [pick('#d98a35', '#c8663a', '#e0a53f'), '#e6a744', '#f0bf57'] : [pick('#3f9148', '#378544', '#4c9a48'), '#4faa52', '#66bd5c'];
    b(0.7 * k, 2.6 * k, 0.7 * k, '#8c5a35', x, y - 0.4, z);
    if (far) { b(2.8 * k, 2.8 * k, 2.8 * k, a, x, y + 2 * k, z); return; }
    b(3 * k, 1.7 * k, 3 * k, a, x, y + 2 * k, z); b(2.1 * k, 1.3 * k, 2.1 * k, c, x, y + 3.7 * k, z);
    if (!plain) b(k, 0.8 * k, k, e, x, y + 5 * k, z);
  }
}
/** What a feature builds, round 0, 0 on ground at 0. `ground` is how high the land is at a place, for what spreads over it. */
function boxesOf(f: Ready, models: Surroundings['models'], base: number, ground: (x: number, z: number) => number): Block[] {
  const pivot = { x: f.x, y: base, z: f.z, yaw: -f.turn * Math.PI / 2 };
  let motion: Motion | undefined;
  const out: Block[] = [], b: Put = (w, h, d, c, x, y, z, glow) => { out.push({ w, h, d, c, x, y, z, glow, motion }); };
  const at = (n: number) => hash(Math.round(f.x) + n * 7, Math.round(f.z) - n * 13, 5);
  switch (f.kind) {
    case 'landmark': {
      const scale = f.scale ?? 1;
      for (const [x, y, z, w, h, d, c, glow] of models![f.model].blocks) {
        b(w * scale, h * scale, d * scale, c, x * scale, y * scale + (f.y ?? 0), z * scale, glow);
      }
      break;
    }
    case 'village': {
      const r = f.r, n = f.houses, cold = f.style === 'alpine', west = f.style === 'frontier', done: Pt[] = [];
      if (f.church && !west) { b(8, 10, 13, '#f4ecd6', 0, -3, 0); for (let i = 0; i < 4; i++) b(9 - i * 2.2, 1, 14, '#5f7f9c', 0, 7 + i, 0); b(5, 19, 5, '#e9e1cc', 0, -3, 8.5); for (let i = 0; i < 5; i++) b(5.6 - i * 1.2, 1.7, 5.6 - i * 1.2, '#5f7f9c', 0, 16 + i * 1.7, 8.5); b(1.6, 1.6, 0.2, '#41556b', 0, 11.5, 11.05); b(0.3, 2, 0.3, '#ffcf3f', 0, 24.4, 8.5); done.push([0, 4]); }
      for (let i = 0, t = 0; i < n && t < n * 14; t++) {
        const a = at(t) * 6.283, q = (0.22 + 0.78 * Math.sqrt(at(t + 500))) * r, x = Math.round(Math.cos(a) * q), z = Math.round(Math.sin(a) * q);
        if (done.some(p => Math.hypot(p[0] - x, p[1] - z) < 13)) continue;
        done.push([x, z]); i++;
        const w = 6 + Math.floor(at(t + 900) * 5), d = 6 + Math.floor(at(t + 1300) * 4), y = ground(x, z);
        const here: Put = (W, H, D, c, X, Y, Z) => b(W, H, D, c, X, Y + y, Z);
        if (west) { const c = ['#b98a5a', '#a4764a', '#c79a68'][t % 3]; here(w, 8, d, c, x, -3, z); here(w + 0.6, 4, 0.4, '#8a5f3c', x, 3.5, z + d / 2 + 0.2); here(w + 1, 0.3, 2.4, '#7a5436', x, 3, z + d / 2 + 1.2); for (const s of [-1, 1]) here(0.25, 3, 0.25, '#7a5436', x + s * w / 2, 0, z + d / 2 + 2.2); here(1.4, 2.2, 0.2, '#5b3c26', x, 0, z + d / 2 + 0.12); }
        else if (cold) { house(here, x, z, w, d, 3.6, ['#8c5a35', '#a06a40', '#7a4e30'][t % 3], '#54443a'); here(w * 0.7, 0.5, d * 0.5, '#f5f9ff', x, 6.8, z); }
        else house(here, x, z, w, d, 3.4 + Math.floor(at(t + 70) * 2) * 2.4, WALLS[t % WALLS.length], ROOFS[Math.floor(at(t + 33) * ROOFS.length)]);
      }
      break;
    }
    case 'farm': {
      house(b, -7, 2, 9, 7, 5, '#f4ecd6', '#8c5a35');
      b(10, 9, 14, '#b5432f', 6, -3, 0); for (let i = 0; i < 4; i++) b(11 - i * 2.7, 1.2, 15, '#7d8490', 6, 6 + i * 1.2, 0);
      b(4, 4, 0.2, '#f4ecd6', 6, 0, 7.1); b(3.4, 3.6, 0.3, '#8c3425', 6, 0, 7.15);
      b(4, 16, 4, '#c9ccd2', 13.5, -3, -4); b(3.2, 1.2, 3.2, '#9aa0aa', 13.5, 13, -4); b(1.6, 1, 1.6, '#9aa0aa', 13.5, 14.2, -4);
      for (const [x, z] of [[-4, 9], [-1, 10], [1, 8.5]]) b(1.8, 1.4, 1.4, '#e3b94a', x, 0, z);
      break;
    }
    case 'cableway': {
      for (const x of [-126, 0, 126]) {
        b(4, 40, 4, '#a09782', x, -36, 0);
        b(2.5, 31, 2.5, '#455065', x, 4, 0);
        b(3, 2, 16, '#d54435', x, 33, 0);
        b(2, 4, 9, '#455065', x, 29, 0);
      }
      for (const lane of [-1, 1]) {
        const z = lane * 6;
        motion = undefined;
        b(252, 0.35, 0.35, '#27354c', 0, 34, z);
        for (const x of [-75 * lane, 50 * lane]) {
          motion = { kind: 'car', ...pivot, lane };
          b(0.55, 4, 0.55, '#455065', x, 30, z);
          b(9, 1, 6, '#f6f8ef', x, 29, z);
          b(8, 3, 5, '#416278', x, 26, z);
          b(8, 2, 5, '#d54435', x, 24, z);
          for (const dx of [-3.8, 0, 3.8]) b(0.4, 3, 5.1, '#d54435', x + dx, 26, z);
        }
      }
      break;
    }
    case 'windmill': {
      for (let i = 0; i < 6; i++) b(7 - i * 0.6, i ? 2.6 : 5.6, 7 - i * 0.6, i % 2 ? '#e9e1cc' : '#f4ecd6', 0, i ? i * 2.6 : -3, 0);
      b(5, 1.4, 5.4, '#a8573f', 0, 15.6, 0); b(3.4, 1.2, 4, '#a8573f', 0, 17, 0); b(1, 1, 2.4, '#6b4a2f', 0, 15.6, 3.6);
      motion = { ...pivot, y: base + 16.125, kind: 'sails' };
      // Sails, set at a slant in steps.
      for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let n = 1; n <= 7; n++) { const u = n * 0.95; b(1.05, 1.05, 0.24, '#6b4a2f', i * u, 15.6 + j * u, 4.6); if (n > 1) b(1.1, 1.1, 0.14, '#fff6e0', i * u + j * 0.95, 15.6 + j * u - i * 0.95, 4.5); }
      motion = undefined;
      b(1.6, 2.4, 0.2, '#6b4a2f', 0, 0, 3.6);
      break;
    }
    case 'lighthouse': {
      b(9, 7, 9, '#b3a68f', 0, -5, 0);
      for (let i = 0; i < 7; i++) b(5.6 - i * 0.38, 3.4, 5.6 - i * 0.38, i % 2 ? '#d9463a' : '#fff6e0', 0, 2 + i * 3.4, 0);
      b(5.2, 0.5, 5.2, '#2d3142', 0, 25.8, 0); b(2.6, 2.6, 2.6, '#ffe79a', 0, 26.3, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) b(0.25, 2.6, 0.25, '#2d3142', i * 1.5, 26.3, j * 1.5); b(3.6, 0.8, 3.6, '#d9463a', 0, 28.9, 0); b(1.8, 0.8, 1.8, '#d9463a', 0, 29.7, 0);
      house(b, -9, 0, 7, 6, 3.4, '#fff6e0', '#d9463a');
      break;
    }
    case 'castle': {
      const S = '#aaa59a', T = '#969187';
      const turret = (x: number, z: number, h: number) => { b(7, h + 5, 7, S, x, -5, z); b(8, 1.4, 8, T, x, h, z); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (i || j) b(1.6, 1.4, 1.6, S, x + i * 3.1, h + 1.4, z + j * 3.1); for (const s of [-1, 1]) { b(0.8, 2.4, 0.2, '#3a3f4c', x, h * 0.6, z + s * 3.5); b(0.2, 2.4, 0.8, '#3a3f4c', x + s * 3.5, h * 0.6, z); } };
      turret(-13, -13, 15); turret(13, -13, 19); turret(13, 13, 14); turret(-13, 13, 7);
      for (const [w, d, x, z, h] of [[20, 3, 0, -13, 10], [3, 20, 13, 0, 10], [3, 11, -13, -5, 9], [3, 6, -13, 6, 4], [7, 3, -6.5, 13, 8], [7, 3, 6.5, 13, 9]]) { b(w, h + 5, d, T, x, -5, z); for (let i = -Math.max(w, d) / 2 + 1; i < Math.max(w, d) / 2; i += 2.4) if (h > 5) b(w > d ? 1.3 : d, 1.2, w > d ? d : 1.3, S, w > d ? x + i : x, h, w > d ? z : z + i); }
      b(6, 2, 3, T, 0, 7, 13); b(11, 22, 11, S, 2, -3, -3); b(12, 1.6, 12, T, 2, 19, -3); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (i || j) b(2, 1.6, 2, S, 2 + i * 5, 20.6, -3 + j * 5);
      b(0.4, 7, 0.4, '#6b4a2f', 2, 20, -3); b(4, 2, 0.2, '#f0503c', 4.2, 24.6, -3);
      break;
    }
    case 'water-tower': {
      for (const i of [-1, 1]) for (const j of [-1, 1]) b(0.5, 13, 0.5, '#7a5436', i * 2.2, -3, j * 2.2);
      for (const y of [3, 7]) { b(5, 0.3, 0.3, '#7a5436', 0, y, 2.2); b(5, 0.3, 0.3, '#7a5436', 0, y, -2.2); b(0.3, 0.3, 5, '#7a5436', 2.2, y, 0); b(0.3, 0.3, 5, '#7a5436', -2.2, y, 0); }
      b(6.4, 0.4, 6.4, '#7a5436', 0, 10, 0); b(5.6, 5, 5.6, '#b0824f', 0, 10.4, 0); for (const y of [11, 14.2]) b(5.8, 0.4, 5.8, '#6d7280', 0, y, 0); for (let i = 0; i < 3; i++) b(6.2 - i * 2, 0.8, 6.2 - i * 2, '#8a5f3c', 0, 15.4 + i * 0.8, 0);
      break;
    }
    case 'headframe': {
      b(12, 8, 9, '#a4764a', -6, -3, 0); for (let i = 0; i < 3; i++) b(13, 0.9, 10 - i * 3, '#8d5b42', -6, 5 + i * 0.9, 0);
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (let n = 0; n < 8; n++) b(0.8, 2.5, 0.8, '#6b4a2f', 7 + i * (3.4 - n * 0.28), -2 + n * 2.4, j * (3.4 - n * 0.28));
      for (const y of [3, 8, 13]) { const r = 6.4 - y * 0.2; b(r, 0.5, 0.4, '#7a5436', 7, y, r / 2); b(r, 0.5, 0.4, '#7a5436', 7, y, -r / 2); b(0.4, 0.5, r, '#7a5436', 7 - r / 2, y, 0); b(0.4, 0.5, r, '#7a5436', 7 + r / 2, y, 0); }
      b(5, 0.6, 5, '#7a5436', 7, 17.4, 0); b(0.5, 3.4, 3.4, '#3d4350', 7, 18.2, 0); b(0.52, 1.6, 4.4, '#3d4350', 7, 19.1, 0); b(0.52, 4.4, 1.6, '#3d4350', 7, 17.7, 0);
      for (const [x, z, k] of [[-2, 9, 1], [1, 10, 0.7], [12, 7, 1.2]]) { b(5 * k, 1.6 * k, 4 * k, '#b4623f', x, 0, z); b(3 * k, 1.2 * k, 2.4 * k, '#c8744a', x, 1.6 * k, z); }
      break;
    }
    case 'lodge': {
      b(22, 5, 11, '#8f8a80', 0, -3, 0); b(21, 4, 10, '#8c5a35', 0, 2, 0); b(21.6, 3.4, 10.6, '#a06a40', 0, 6, 0);
      for (let i = 0; i < 5; i++) { b(24, 1.1, 14 - i * 2.8, '#54443a', 0, 9.4 + i * 1.1, 0); } b(22, 0.5, 2.2, '#f5f9ff', 0, 14.9, 0);
      for (let i = -3; i <= 3; i++) { b(1.6, 1.8, 0.2, '#ffdf9a', i * 2.8, 6.8, 5.4); b(1.6, 1.6, 0.2, '#ffdf9a', i * 2.8, 3, 5.1); }
      b(23, 0.4, 3, '#7a5436', 0, 5.6, 6.5); b(23, 0.9, 0.2, '#7a5436', 0, 6, 7.9); for (let i = -4; i <= 4; i += 2) b(0.4, 6, 0.4, '#6b4a2f', i * 2.7, 0, 7.8); b(2, 9, 2, '#8f8a80', 7, 9, -2);
      break;
    }
    case 'lookout': {
      for (const i of [-1, 1]) for (const j of [-1, 1]) b(0.5, 15, 0.5, '#6b4a2f', i * 2, -3, j * 2);
      for (const y of [3, 7]) { b(4.4, 0.3, 0.3, '#7a5436', 0, y, 2); b(4.4, 0.3, 0.3, '#7a5436', 0, y, -2); b(0.3, 0.3, 4.4, '#7a5436', 2, y, 0); b(0.3, 0.3, 4.4, '#7a5436', -2, y, 0); }
      b(7, 0.4, 7, '#7a5436', 0, 12, 0); b(4.6, 3, 4.6, '#a06a40', 0, 12.4, 0); b(4.7, 1.1, 4.7, '#9fd0e8', 0, 13.5, 0); for (let i = 0; i < 3; i++) b(6.4 - i * 2, 0.7, 6.4 - i * 2, '#4c6b52', 0, 15.4 + i * 0.7, 0);
      for (const s of [-1, 1]) { b(7, 0.8, 0.15, '#7a5436', 0, 12.4, s * 3.4); b(0.15, 0.8, 7, '#7a5436', s * 3.4, 12.4, 0); }
      break;
    }
    case 'arch': {
      const k = f.k;
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b((8 - i * 0.7) * k, (i ? 3.2 : 9.2) * k, (9 - i * 0.6) * k, STRATA[i % 6], s * (11 - i * 1) * k, (i ? i * 3.2 : -6) * k, 0);
      b(26 * k, 3.4 * k, 7 * k, STRATA[1], 0, 18.8 * k, 0); b(22 * k, 2.6 * k, 6.4 * k, STRATA[3], 0, 22.2 * k, 0); b(12 * k, 1.8 * k, 5.4 * k, STRATA[0], 2 * k, 24.8 * k, 0); for (const s of [-1, 1]) b(4 * k, 3 * k, 6 * k, STRATA[2], s * 5 * k, 16.6 * k, 0);
      break;
    }
    case 'rocks': {
      const n = f.n, k = f.k, c = f.c;
      for (let i = 0; i < n; i++) { const x = (at(i) - 0.5) * 9 * k * Math.sqrt(n), z = (at(i + 40) - 0.5) * 9 * k * Math.sqrt(n), s = (0.5 + at(i + 80)) * k, y = ground(x, z); b(5 * s, 8 * s, 4.4 * s, c, x, y - 4 * s, z); b(3.6 * s, 3 * s, 3.4 * s, c, x + 0.3 * s, y + 4 * s, z); if (at(i + 9) > 0.5) b(2 * s, 2.6 * s, 2 * s, c, x, y + 7 * s, z); }
      break;
    }
    case 'boat': {
      motion = { ...pivot, kind: 'boat' };
      const k = f.k, c = f.c;
      b(3 * k, 1.3 * k, 8 * k, c, 0, -0.4 * k, 0); b(2 * k, 1.1 * k, 2 * k, c, 0, -0.2 * k, 4.6 * k); b(2.4 * k, 0.2 * k, 7.4 * k, '#c98d4d', 0, 0.9 * k, 0); b(0.35 * k, 11 * k, 0.35 * k, '#6b4a2f', 0, 0.8 * k, 0.6 * k);
      for (let i = 0; i < 8; i++) { b(0.18 * k, 1.1 * k, (4.2 - i * 0.5) * k, '#fff6e0', 0, (2 + i * 1.1) * k, (0.3 - (4.2 - i * 0.5) / 2) * k); if (i < 6) b(0.18 * k, 1.1 * k, (2.8 - i * 0.42) * k, '#ffcf3f', 0, (2 + i * 1.1) * k, (1 + (2.8 - i * 0.42) / 2) * k); }
      break;
    }
    case 'pier': {
      const l = f.l;
      b(3.4, 0.4, l, '#b08656', 0, 1.4, 0); for (let z = -l / 2 + 1; z < l / 2; z += 5) for (const s of [-1, 1]) b(0.5, 9, 0.5, '#7a5436', s * 1.5, -7, z); b(8, 0.4, 7, '#b08656', 0, 1.4, l / 2 + 3); b(4, 3, 4, '#d9463a', 0, 1.8, l / 2 + 3.6); b(4.8, 0.7, 4.8, '#f4ecd6', 0, 4.8, l / 2 + 3.6);
      break;
    }
    case 'viaduct': {
      const l = f.l, h = f.h;
      b(l, 1.2, 5, '#8f7a62', 0, h, 0); for (const s of [-1, 1]) b(l, 0.9, 0.4, '#6b4a2f', 0, h + 1.2, s * 2.2);
      for (let x = -l / 2 + 6; x < l / 2; x += 13) { b(2, h + 24, 3.6, '#a4764a', x, -24, 0); b(6, 1.6, 4, '#8a5f3c', x, h - 1.6, 0); b(10, 0.8, 0.5, '#8a5f3c', x + 1, h * 0.5, 0); }
      break;
    }
    case 'train': {
      // On a viaduct of the same place and size, front to the east: engine, tender, box car, gold car and caboose, as one.
      motion = { ...pivot, kind: 'freight', l: f.l };
      const ink = '#262a34', red = '#d8432f', brass = '#f2c14a', green = '#2f8f6b', lit = '#ffe2a0';
      // A third bigger than life, to be made out from the field.
      const K = 1.35, p: Put = (w, h, d, c, x, y, z, glow) => b(w * K, h * K, d * K, c, x * K, f.h + 1.2 + y * K, z * K, glow);
      p(12.6, 0.5, 3.2, ink, 19.7, 1, 0); p(1.2, 1.2, 3.2, red, 26.4, 0.2, 0); p(0.9, 0.7, 2.4, red, 27.3, 0.2, 0);
      for (const x of [17.4, 20, 22.6]) p(2.1, 2.1, 3.4, red, x, 0, 0);
      p(1.2, 1.2, 3.4, ink, 25, 0, 0); p(7, 0.3, 3.8, '#c9ccd2', 20, 0.9, 0);
      p(7.6, 2.6, 2.6, '#3a4050', 21.6, 1.5, 0); p(0.8, 2.9, 2.9, ink, 25.6, 1.4, 0); for (const x of [19.4, 22.6]) p(0.35, 2.8, 2.8, brass, x, 1.4, 0);
      p(0.7, 0.8, 0.8, '#fff3b0', 26, 4.3, 0, true); p(1.1, 1.8, 1.1, ink, 24.3, 4.1, 0); p(1.6, 0.5, 1.6, ink, 24.3, 5.9, 0); p(2.1, 0.7, 2.1, ink, 24.3, 6.4, 0);
      p(1.2, 1, 1.2, brass, 21.6, 4.1, 0); p(1, 0.7, 1, red, 19.8, 4.1, 0);
      p(3.6, 3.6, 3.4, green, 15.5, 1.5, 0); p(1.5, 1.1, 3.5, lit, 15.7, 3.5, 0, true); p(4.8, 0.4, 3.9, red, 15.3, 5.1, 0);
      p(6.2, 2.4, 3.2, green, 8.8, 1.2, 0); p(6.3, 0.3, 3.3, brass, 8.8, 2.9, 0); p(4.6, 0.6, 2.4, '#1b1d24', 9.1, 3.6, 0);
      for (const x of [7, 10.6, -2.6, 3, -12.6, -7, -22.6, -17]) p(1.6, 1.2, 3.4, ink, x, 0, 0);
      for (const x of [0.2, -9.8, -19.8]) p(9, 0.4, 3.2, '#3a3028', x, 1.1, 0);
      p(8.6, 3.2, 3.2, '#b5432f', 0.2, 1.5, 0); p(2.2, 2.7, 3.3, '#8e3323', 0.2, 1.6, 0); p(9, 0.4, 3.5, '#7d3324', 0.2, 4.7, 0);
      p(8.6, 1.5, 3.2, '#4f7fa8', -9.8, 1.5, 0); p(7.4, 0.8, 2.4, brass, -9.8, 3, 0); p(4, 0.6, 1.8, '#ffd76a', -10.4, 3.8, 0);
      p(7.6, 3, 3.2, red, -19.8, 1.5, 0); p(1.1, 1, 3.3, lit, -17.8, 3, 0, true); p(1.1, 1, 3.3, lit, -21.6, 3, 0, true); p(8.4, 0.4, 3.6, '#7a2a22', -19.8, 4.5, 0); p(2.4, 1.2, 2.4, red, -19.8, 4.9, 0); p(2.8, 0.3, 2.8, '#7a2a22', -19.8, 6.1, 0);
      // Steam, left behind as it goes.
      for (const [x, y, s] of [[23.6, 7.4, 1.7], [20.8, 8.8, 2.3], [17, 10.4, 3], [12, 11.8, 3.6], [6, 12.8, 4.1]]) p(s, s * 0.8, s, '#f6f2ea', x, y, x % 2 - 0.5);
      break;
    }
    case 'towers': towers(b, f.w, f.d, f.tall, Math.hypot(f.x, f.z), at); break;
    case 'bridge': {
      // A suspension bridge along x, its deck h up, coming down to the streets at its ends.
      const l = f.l, h = f.h, R = 22, top = h + 34, cable = (u: number) => Math.abs(u) > l * 0.3 ? top - (top - h - 1) * Math.min(1, (Math.abs(u) - l * 0.3) / (l * 0.2)) : h + 2 + (top - h - 2) * (u / (l * 0.3)) ** 2;
      for (let u = -l / 2; u < l / 2; u += 2) { const y = Math.min(h, (l / 2 - Math.abs(u + 1)) * h / R); b(2, 1.4, 14, '#6f6a62', u + 1, y - 1.4, 0); b(2, 0.1, 11, '#4a4d55', u + 1, y, 0); for (const s of [-1, 1]) b(2, 1, 0.3, '#8f8a80', u + 1, y, s * 6.6); }
      for (const t of [-1, 1]) {
        const u = t * l * 0.3;
        for (const s of [-1, 1]) b(2.6, top + 14, 2.6, '#9c958a', u, -12, s * 6.6);
        for (const y of [h + 8, top - 4]) b(2.4, 2, 15.8, '#9c958a', u, y, 0);
        b(2.4, 3, 15.8, '#9c958a', u, top - 0.5, 0);
      }
      for (let u = -l / 2 + 1; u < l / 2; u += 2) for (const s of [-1, 1]) { b(2.1, 0.45, 0.45, '#5f6874', u, cable(u), s * 6.6); if (Math.abs(u) < l * 0.3 && Math.round(u + l) % 6 === 1) b(0.12, cable(u) - h, 0.12, '#5f6874', u, h, s * 6.6); }
      break;
    }
    case 'balloon': {
      motion = { ...pivot, kind: 'balloon' };
      const c = f.c, y = f.h, w = [4, 8, 11, 12, 12, 10.5, 7.5, 4];
      w.forEach((s, i) => b(s, 2.1, s, i % 2 ? '#fff6e0' : c, 0, y + 6 + i * 2, 0));
      b(2.6, 2, 2.6, '#a06a40', 0, y, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) b(0.15, 4.2, 0.15, '#6b4a2f', i * 1.1, y + 2, j * 1.1);
      break;
    }
  }
  return out;
}
/** A freight train on a viaduct `l` long: how far along it from the middle the train's own middle is, which way it heads, and whether it is waiting out of sight beyond an end. It is half way over at 0, where the map's picture has it, and at 9 m/s crosses a 190 m one once a minute, there and then back. */
export function freight(t: number, l: number) {
  const run = l / 2 + 70, lap = 2 * run + 210, u = t * 9 + run, s = u % lap, dir = Math.floor(u / lap) % 2 ? -1 : 1;
  return { at: dir * (Math.min(s, 2 * run) - run), dir, hid: s >= 2 * run };
}
const CROPS: Record<string, [string, string]> = { wheat: ['#e3c25a', '#d4af48'], lavender: ['#9a7fc4', '#7fae58'], greens: ['#5fa347', '#8bbf58'], ploughed: ['#a77a4c', '#94693f'], sunflowers: ['#f1c232', '#6ea548'] };

// ---- The lie of the land

export class Country {
  readonly ground: Omit<Surroundings, 'features'>;
  readonly features: Ready[];
  private pads: { x: number; z: number; r: number; y: number }[] = [];
  private w: number; private d: number; private seed: number; private checker: readonly [string, string];
  constructor(w: World) {
    const { features, ...ground } = w.backdrop.land!;
    this.w = w.w / 2; this.d = w.d / 2; this.seed = ground.seed; this.checker = w.backdrop.ground; this.ground = ground;
    this.features = [...features, ...this.creeks(w)].map(ready);
    for (const f of this.features) {
      const r = f.kind === 'landmark' ? (ground.models![f.model].pad ?? 0) * (f.scale ?? 1)
        : f.kind === 'village' ? f.r * 0.9 : PADS[f.kind];
      if (!r) continue;
      this.pads.push({ x: f.x, z: f.z, r, y: Math.max(this.ground.water + 1.5, Math.round(this.smooth(f.x, f.z))) });
    }
  }
  /** A creek that leaves the map runs on to the horizon, where the land lies low enough. */
  private creeks(w: World): Feature[] {
    const out: Feature[] = [], { h } = w.terrain;
    if (this.ground.water < -1) return out;
    for (const s of [-1, 1]) for (const across of [false, true]) {
      const n = across ? w.w : w.d, half = n / 2, edge = (across ? w.d : w.w) / 2;
      for (let i = 0, from = -1; i <= n; i++) {
        const wet = i < n && (across ? h[(s < 0 ? 0 : w.d - 1) * w.w + i] : h[i * w.w + (s < 0 ? 0 : w.w - 1)]) < -0.05 && w.water.some(q => { const u = i - half + 0.5, v = s * (edge - 0.5), [x, z] = across ? [u, v] : [v, u]; return x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1; });
        if (wet && from < 0) from = i;
        if (wet || from < 0) continue;
        const mid = (from + i) / 2 - half, course = [[edge, 0], [edge + 12, 1], [edge + 40, 12], [edge + 85, -14], [edge + 140, 16], [edge + 220, -20], [edge + 330, 24], [edge + 520, -30], [edge + 900, 0]].map(([v, u]): Pt => (across ? [mid + u * s, s * v] : [s * v, mid + u * s]));
        out.push({ kind: 'river', course, w: i - from });
        out.push({ kind: 'river', course: course.slice(3), w: 18 });
        from = -1;
      }
    }
    return out;
  }
  /** How far beyond the fence a point is. */
  out(x: number, z: number) { return Math.hypot(Math.max(0, Math.abs(x) - this.w), Math.max(0, Math.abs(z) - this.d)); }
  private lie(x: number, z: number, D: number): number {
    const s = this.seed, k = 1;
    switch (this.ground.base) {
      case 'valley': return k * (smooth(8, 90, D) * 26 * Math.max(0, fbm(x / 95, z / 95, s) - 0.3) + smooth(240, 560, D) * (14 + 120 * ridged(x / 260, z / 260, s + 9) ** 1.4));
      case 'alpine': { const south = smooth(-0.1, 0.8, z / (Math.hypot(x, z) || 1)); return k * (smooth(8, 70, D) * 14 * Math.max(0, fbm(x / 60, z / 60, s) - 0.28) + smooth(60, 340, D) * (1 - 0.72 * south) * (22 + 190 * ridged(x / 230, z / 230, s + 5) ** 1.35)); }
      case 'canyon': { const n = fbm(x / 120, z / 120, s) - 0.06 + 0.2 * smooth(60, 340, D), e = smooth(40, 120, D); return k * e * (smooth(0.54, 0.56, n) * 10 + smooth(0.60, 0.62, n) * 15 + smooth(0.67, 0.69, n) * 18 + smooth(0.74, 0.76, n) * 20) + smooth(8, 40, D) * 2.6 * noise(x / 24, z / 24, s + 3); }
      case 'city': return 0;
      case 'coast': {
        if (this.ground.island) return -16 * smooth(6 + 10 * noise(x / 23, z / 23, s), 39, D);
        const north = smooth(0.15, 0.95, -z / (Math.hypot(x, z) || 1)), shore = D - (16 + 48 * noise(x / 75, z / 75, s + 2) + 22 * noise(x / 23, z / 23, s) + north * 330);
        if (shore > 0) return -smooth(0, 46, shore) * 16 - 0.4;
        return -0.4 + smooth(0, 14, -shore) * 0.4 + k * (0.12 + 0.88 * north) * smooth(8, 70, D) * smooth(6, 70, -shore) * (24 * fbm(x / 80, z / 80, s + 4) - 2 + north * smooth(140, 360, D) * 70 * ridged(x / 160, z / 160, s + 8));
      }
    }
  }
  /** How high the land is, before it is cut into blocks and levelled for what is built on it. */
  private smooth(x: number, z: number): number {
    const D = this.out(x, z);
    let h = this.lie(x, z, D);
    for (const f of this.features) {
      if (Math.abs(x - f.x) > f.reach || Math.abs(z - f.z) > f.reach) continue;
      if (f.kind === 'hill') { const r = f.r, q = Math.hypot(x - f.x, z - f.z) / r * (0.86 + 0.28 * noise(x / 18, z / 18, this.seed + 6)); if (q < 1) h += f.h * (1 - smooth(0, 1, q)); }
      else if (f.kind === 'ridge') { const [a, b] = local(f, x, z), l = f.l / 2, w = f.w / 2, q = Math.hypot(Math.max(0, Math.abs(a) - l + w) / w, (b + (noise(a / 30, 3, this.seed) - 0.5) * w * 0.7) / w); if (q < 1) h += f.h * (0.75 + 0.25 * noise(x / 22, z / 22, this.seed)) * (1 - smooth(0, 1, q)); }
      else if (f.kind === 'mountain') { const q = Math.hypot(x - f.x, z - f.z) / f.r + (noise(x / 40, z / 40, this.seed + 4) - 0.5) * 0.22; if (q < 1) h = Math.max(h, h * 0.4 + f.h * Math.max(0, (1 - q) ** 1.25 * (0.72 + 0.5 * ridged(x / 70, z / 70, this.seed + 7)))); }
      else if (f.kind === 'mesa') {
        const [a, b] = local(f, x, z), q = Math.min(f.w / 2 - Math.abs(a), f.d / 2 - Math.abs(b)) + (noise(x / 13, z / 13, this.seed + 8) - 0.5) * 12, H = f.h;
        if (q > -6) h = Math.max(h, H * (0.34 * smooth(-6, 2, q) + 0.46 * smooth(3, 6, q) + 0.2 * smooth(12, 15, q)));
      }
    }
    if (h > 0) h *= smooth(3, 24, D); else h *= smooth(3, 14, D);
    const low = this.ground.water;
    for (const f of this.features) {
      if (Math.abs(x - f.x) > f.reach || Math.abs(z - f.z) > f.reach) continue;
      if (f.kind === 'river' && this.ground.base === 'city') { if (offLine(f.course, x, z) < f.w / 2) h = Math.min(h, low - 1.6); }
      else if (f.kind === 'river') {
        // As the creek pieces cut theirs, so one runs on into the other at the fence.
        const q = offLine(f.course, x, z) + (D > 10 ? (noise(x / 11, z / 11, this.seed) - 0.5) * 5 * smooth(10, 40, D) : 0), w = f.w / 2;
        if (low < -2) { if (q < w + 26) h = Math.min(h, q < w ? low - 1.6 : low - 1 + Math.max(0, q - w) * 0.35 + smooth(w + 3, w + 5, q) * 5 + smooth(w + 9, w + 11, q) * 5 + smooth(w + 17, w + 26, q) * 30); }
        else if (q < w + 0.5) h = Math.min(h, -Math.min(low === -0.6 ? 1.8 : 4, 0.1 + (w + 0.5 - q) * 0.4));
        else h = Math.min(h, Math.max(0, (q - w - 3) * 0.32) + 40 * smooth(w + 30, w + 60, q) + (q > w + 59 ? 999 : 0));
      } else if (f.kind === 'lake') {
        const [a, b] = local(f, x, z), q = (Math.hypot(a / f.w, b / f.d) * 2 - 1) * Math.min(f.w, f.d) / 2 + (noise(x / 14, z / 14, this.seed + 1) - 0.5) * 9;
        if (q < 0) h = Math.min(h, low - 0.4 - Math.min(4, -q * 0.3)); else if (q < 50) h = Math.min(h, low + 0.6 + Math.max(0, q - 3) * 0.3 + 30 * smooth(28, 50, q));
      }
    }
    return h;
  }
  /** How high the land is. */
  height(x: number, z: number): number {
    let h = this.smooth(x, z);
    for (const p of this.pads) { const q = Math.hypot(x - p.x, z - p.z); if (q < p.r + 12 && this.out(x, z) > 2) h = lerp(p.y, h, smooth(p.r, p.r + 12, q)); }
    return h;
  }
  /** Blocks of a size, in steps of their own. */
  block(x: number, z: number, s: number) { const step = s < 2 ? 0.5 : s < 8 ? 1 : s < 16 ? 2 : 4; return Math.round(this.height(x, z) / step - (s < 2 ? 0 : 0.05)) * step + 0; }
  /** What lies on the land there: the width of a road, crops, a wood. */
  on(x: number, z: number) {
    let road: string | null = null, crop: string | null = null, wood: { kind: Tree; thick: number } | null = null, keep = false;
    for (const f of this.features) {
      if (Math.abs(x - f.x) > f.reach || Math.abs(z - f.z) > f.reach) continue;
      if (f.kind === 'road') { if (offLine(f.course, x, z) < f.w / 2 + (this.out(x, z) > 20 ? 0.5 : 0)) { road = f.c; keep = true; } else if (offLine(f.course, x, z) < f.w / 2 + 3) keep = true; }
      else if (f.kind === 'river') { if (offLine(f.course, x, z) < f.w / 2 + 4) keep = true; }
      else if (f.kind === 'towers') { const [a, b] = local(f, x, z); if (Math.abs(a) < f.w / 2 + 2 && Math.abs(b) < f.d / 2 + 2) keep = true; }
      else if (f.kind === 'crops') { const [a, b] = local(f, x, z); if (Math.abs(a) < f.w / 2 + 1.5 && Math.abs(b) < f.d / 2 + 1.5) keep = true; if (Math.abs(a) < f.w / 2 && Math.abs(b) < f.d / 2) crop = CROPS[f.crop][Math.floor(b / 4) & 1]; }
      else if (f.kind === 'forest') { const [a, b] = local(f, x, z), q = Math.hypot(a / f.w, b / f.d) * 2 + (noise(x / 16, z / 16, this.seed + 2) - 0.5) * 0.5; if (q < 1) wood = { kind: f.tree, thick: f.thick * (1.15 - q * q * 0.5) }; }
    }
    if (this.pads.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 2)) keep = true;
    return { road, crop, wood, keep };
  }
  /** The colour of the top of a block, and of its side. */
  top(x: number, z: number, h: number, drop: number, slope: number): readonly number[] {
    const g = this.ground, b = this.ground.base, D = this.out(x, z), n = fbm(x / 34, z / 34, this.seed + 20, 3), fine = hash(Math.floor(x / 4), Math.floor(z / 4), 7), { road, crop } = this.on(x, z);
    if (road && h > g.water) return rgb(road);
    if (crop && h > g.water + 0.5) return rgb(crop);
    // All grass, in the field, up its hills and beyond the fence, is one flat green; only rock, snow and shore vary.
    let c: readonly number[] = rgb(g.floor ?? C.grass), grass = true;
    if (h <= g.water + (b === 'coast' ? 2.3 : 0.4)) { c = rgb(g.shore); grass = false; }
    else if (b === 'canyon') { if (h > 3) { grass = false; c = mixed(rgb(STRATA[Math.floor(h / 3) % 6]), rgb('#e0ab74'), 0.5); } }
    else {
      const bare = b === 'alpine' ? 46 : 66, snow = b === 'alpine' ? 66 : 92, ragged = (n - 0.5) * 34;
      if (b !== 'coast' && h + ragged > snow && slope < 2.2 + (h - snow) / 40) grass = false, c = mixed(rgb('#f2f7ff'), rgb('#dfe9f6'), fine);
      else if (h + ragged > bare || slope > 1.15 && drop > 3) grass = false, c = mixed(rgb(g.rock), rgb(g.rock2), fine);
    }
    // Continue the field's grass or paving a little way past the fence.
    const near = h > g.water + 0.4 && h < 6 ? 1 - smooth(6, 34, D) : 0;
    if (near) c = mixed(c, groundColour(this.checker[0], this.checker), near);
    if (grass) return c;
    const f = 0.96 + 0.08 * fine;
    return [c[0] * f, c[1] * f, c[2] * f];
  }
  side(y: number, top: readonly number[], drop: number, s: number, x: number, z: number): readonly number[] {
    const g = this.ground;
    if (this.ground.base === 'canyon') return rgb(STRATA[((Math.floor((y + 60 + noise(x / 50, z / 50, 3) * 3) / 3)) % 6 + 6) % 6]);
    // Snow lies over the edges too.
    if (top[0] > 0.7 && top[2] > 0.85) return [top[0] * 0.86, top[1] * 0.9, top[2] * 0.95];
    if (drop > (s < 4 ? 2.1 : s < 8 ? 3.1 : s < 16 ? 7 : 13)) return mixed(rgb(g.rock), rgb(g.rock2), hash(Math.floor(x / s), Math.floor(y / 3), 3));
    return [top[0] * 0.84, top[1] * 0.84, top[2] * 0.84];
  }
  get wild() { return { kind: this.ground.wild, thick: this.ground.thick }; }
}

// ---- As meshes

/** The country as meshes that can be left undrawn when out of sight, and its water. `near` is how many leading parts lie inside shadow reach, `mid` includes the middle ring (within 190 m). */
export type Vista = { parts: Baked[]; moving: Moving[]; near?: number; mid?: number; trees?: Baked[]; water: { pos: Float32Array; idx: Uint32Array } | null };
const kept: { key: string; vista: Vista }[] = [];
const countries = new WeakMap<World, Country>();
/** The lie of the land round a world that has any. */
export function countryOf(w: World): Country | null {
  if (!w.backdrop.land) return null;
  let c = countries.get(w);
  if (!c) countries.set(w, c = new Country(w));
  return c;
}
class Mesh {
  n = 0; cap = 1 << 12;
  pos = new Float32Array(this.cap * 3); nor = new Int8Array(this.cap * 4); col = new Uint16Array(this.cap * 4); light = new Uint8Array(this.cap * 4);
  idx: number[] = [];
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly number[], a: number, glow = false) {
    if (this.n === this.cap) { this.cap *= 2; const g = <T extends Float32Array | Int8Array | Uint16Array | Uint8Array>(o: T, n: T) => { n.set(o as never); return n; }; this.pos = g(this.pos, new Float32Array(this.cap * 3)); this.nor = g(this.nor, new Int8Array(this.cap * 4)); this.col = g(this.col, new Uint16Array(this.cap * 4)); this.light = g(this.light, new Uint8Array(this.cap * 4)); }
    const n = this.n++;
    this.pos[n * 3] = x; this.pos[n * 3 + 1] = y; this.pos[n * 3 + 2] = z;
    this.nor[n * 4] = nx * 127; this.nor[n * 4 + 1] = ny * 127; this.nor[n * 4 + 2] = nz * 127;
    for (let i = 0; i < 3; i++) this.col[n * 4 + i] = Math.min(1, c[i]) * 65535;
    this.col[n * 4 + 3] = 65535; this.light[n * 4 + 3] = glow ? 0 : a * 255;
    if (glow) this.light[n * 4] = this.light[n * 4 + 1] = this.light[n * 4 + 2] = 204;
  }
  quad(f: number, p: number[], c: readonly number[], l: number[], glow = false) {
    const a = this.n, nx = f === 0 ? 1 : f === 1 ? -1 : 0, ny = f === 2 ? 1 : 0, nz = f === 4 ? 1 : f === 5 ? -1 : 0;
    for (let i = 0; i < 4; i++) this.vert(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], nx, ny, nz, c, l[i], glow);
    if (l[0] + l[2] >= l[1] + l[3]) this.idx.push(a, a + 1, a + 2, a, a + 2, a + 3); else this.idx.push(a + 1, a + 2, a + 3, a + 1, a + 3, a);
  }
  /** A side of a block facing `f`, along the edge at `at` from u to u + s. */
  wall(f: number, at: number, u: number, s: number, y0: number, y1: number, c: readonly number[], lo: number, hi: number, glow = false) {
    const v = u + s;
    if (f === 0) this.quad(f, [at, y0, v, at, y0, u, at, y1, u, at, y1, v], c, [lo, lo, hi, hi], glow);
    else if (f === 1) this.quad(f, [at, y0, u, at, y0, v, at, y1, v, at, y1, u], c, [lo, lo, hi, hi], glow);
    else if (f === 4) this.quad(f, [u, y0, at, v, y0, at, v, y1, at, u, y1, at], c, [lo, lo, hi, hi], glow);
    else this.quad(f, [v, y0, at, u, y0, at, u, y1, at, v, y1, at], c, [lo, lo, hi, hi], glow);
  }
  box(w: number, h: number, d: number, c: readonly number[], x: number, y: number, z: number, under: boolean, glow = false, bound = Infinity) {
    const a = x - w / 2, b = x + w / 2, p = z - d / 2, q = z + d / 2, t = y + h, l = [1, 1, 1, 1];
    this.quad(2, [a, t, p, a, t, q, b, t, q, b, t, p], c, l, glow);
    if (b <= bound) this.wall(0, b, p, d, y, t, c, 0.82, 1, glow);
    if (a >= -bound) this.wall(1, a, p, d, y, t, c, 0.82, 1, glow);
    if (q <= bound) this.wall(4, q, a, w, y, t, c, 0.82, 1, glow);
    if (p >= -bound) this.wall(5, p, a, w, y, t, c, 0.82, 1, glow);
    if (under) { const i = this.n; for (const [X, Z] of [[a, p], [b, p], [b, q], [a, q]]) this.vert(X, y, Z, 0, -1, 0, c, 0.6); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  }
  done(): Baked { const n = this.n; return { pos: this.pos.slice(0, n * 3), nor: this.nor.slice(0, n * 4), col: this.col.slice(0, n * 4), light: this.light.slice(0, n * 4), idx: new Uint32Array(this.idx) }; }
}
/** How far round the field each size of block goes, beyond the one before. */
const RINGS: [size: number, more: number][] = [[2, 48], [4, 112], [8, 256], [16, 512]];
const EDGE = 2400;

/** Yields how far along it is, 0 to 1. The last few are kept, so a map played again costs nothing. When `bound` is finite, faces strictly facing away from the playable camera reach are culled and distant rings merge more aggressively. */
export function* vistaOf(w: World, bound = Infinity): Generator<number, Vista> {
  const c = countryOf(w);
  if (!c) return { parts: [], moving: [], water: null };
  const fast = bound < Infinity;
  const land = c.ground.base, key = JSON.stringify([w.w, w.d, w.sun, w.backdrop.ground, c.ground, c.features, fast ? bound : 0]), had = kept.find(k => k.key === key);
  if (had) return had.vista;
  const hw = w.w / 2, hd = w.d / 2, low = c.ground.water, parts = Array.from({ length: 24 }, () => new Mesh()), treeParts = fast ? Array.from({ length: 8 }, () => new Mesh()) : null, wp: number[] = [], wi: number[] = [];
  // Three concentric rings of eight directional wedges so what is behind you, or beyond map shadow reach (48 m), is culled or shaded cleanly.
  const wedgeOf = (x: number, z: number) => Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 8;
  const partIdxAt = (x: number, z: number) => { const D = c.out(x, z); return wedgeOf(x, z) + (D < 48 ? 0 : D < 190 ? 8 : 16); };
  const meshAt = (x: number, z: number) => parts[partIdxAt(x, z)];
  const pool = (x0: number, z0: number, x1: number, z1: number) => { const n = wp.length / 3; wp.push(x0, low, z0, x0, low, z1, x1, low, z1, x1, low, z0); wi.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const sun = Math.hypot(w.sun[0], w.sun[2]), sx = w.sun[0] / sun, sz = w.sun[2] / sun, up = w.sun[1] / sun;
  // A coarse copy of the land, for shadows.
  let R = Math.ceil((hw + 4) / 16) * 16, Q = Math.ceil((hd + 4) / 16) * 16;
  const G = 8, span = RINGS.reduce((s, r) => s + r[1], 0), gx = R + span, gz = Q + span, gw = Math.ceil(gx * 2 / G) + 1, gd = Math.ceil(gz * 2 / G) + 1, coarse = new Float32Array(gw * gd);
  for (let k = 0; k < gd; k++) { for (let i = 0; i < gw; i++) coarse[k * gw + i] = c.height(i * G - gx, k * G - gz); if (k % 8 === 7) yield k / gd * 0.25; }
  const rough = (x: number, z: number) => { const i = Math.round((x + gx) / G), k = Math.round((z + gz) / G); return i < 0 || k < 0 || i >= gw || k >= gd ? -99 : coarse[k * gw + i]; };
  const shadow = (x: number, y: number, z: number) => { for (let t = 10; t < 130; t += t < 40 ? 8 : 18) if (rough(x + sx * t, z + sz * t) > y + up * t + 1) return 0.62; return 1; };
  const colClose = (a: readonly number[], b: readonly number[], tol = 0.01) => Math.abs(a[0] - b[0]) <= tol && Math.abs(a[1] - b[1]) <= tol && Math.abs(a[2] - b[2]) <= tol;
  /** One ring of blocks, outside one rectangle and inside another. */
  const ring = function* (s: number, ix: number, iz: number, ox: number, oz: number, from: number, to: number): Generator<number, void> {
    const nx = Math.round(ox * 2 / s), nz = Math.round(oz * 2 / s), W = nx + 2, h = new Float32Array(W * (nz + 2));
    const skip = (x: number, z: number) => Math.abs(x) < ix && Math.abs(z) < iz;
    for (let k = -1; k <= nz; k++) { for (let i = -1; i <= nx; i++) { const x = (i + 0.5) * s - ox, z = (k + 0.5) * s - oz; h[(k + 1) * W + i + 1] = Math.abs(x) < ix - s && Math.abs(z) < iz - s ? 0 : s === 1 && skip(x, z) ? w.terrain.h[Math.floor(z + hd) * w.w + Math.floor(x + hw)] ?? 0 : c.block(x, z, s); } if (k % 8 === 7) yield lerp(from, to, k / nz * 0.5); }
    const cells = nx * nz, thick = land === 'canyon' && !(fast && s >= 8) ? (s > 8 ? 6 : 3) : 9999;
    const wet = new Uint8Array(cells), dry = new Uint8Array(cells), partIds = new Uint8Array(cells);
    const aoCode = new Uint16Array(cells);
    const topCol = new Array<readonly number[]>(cells);
    type WallRun = { f: number; at: number; u0: number; u1: number; y0: number; y1: number; col: readonly number[]; lo: number; pi: number; next: number };
    const flushRun = (r: WallRun | null) => { if (r) parts[r.pi].wall(r.f, r.at, r.u0, r.u1 - r.u0, r.y0, r.y1, r.col, r.lo, 1); };
    const xRuns0: (WallRun | null)[] = new Array(nx).fill(null);
    const xRuns1: (WallRun | null)[] = new Array(nx).fill(null);
    for (let k = 0; k < nz; k++) {
      let zRun4: WallRun | null = null, zRun5: WallRun | null = null;
      for (let i = 0; i < nx; i++) {
        const x0 = i * s - ox, z0 = k * s - oz, x = x0 + s / 2, z = z0 + s / 2;
        if (skip(x, z)) {
          flushRun(zRun4); zRun4 = null; flushRun(zRun5); zRun5 = null;
          flushRun(xRuns0[i]); xRuns0[i] = null; flushRun(xRuns1[i]); xRuns1[i] = null;
          continue;
        }
        const idxCell = k * nx + i, j = (k + 1) * W + i + 1, y = h[j], pi = partIdxAt(x, z), m = parts[pi];
        if (y < low) {
          wet[idxCell] = 1;
          flushRun(zRun4); zRun4 = null; flushRun(zRun5); zRun5 = null;
          flushRun(xRuns0[i]); xRuns0[i] = null; flushRun(xRuns1[i]); xRuns1[i] = null;
          // A road goes over water on planks.
          if (s < 16) { const { road } = c.on(x, z); if (road) m.box(s, 0.5, s, rgb('#a9793f'), x, Math.max(0.1, low + 0.5), z, false); }
          continue;
        }
        const near = (a: number) => (h[a] > y + 0.2 ? 1 : 0);
        const e = h[j + 1], v = h[j - 1], so = h[j + W], n = h[j - W], steep = y - Math.min(e, v, so, n), shade = shadow(x, y, z);
        const t = c.top(x, z, y, steep, steep / s);
        const col = shade < 1 ? [t[0] * shade, t[1] * shade, t[2] * shade] : t;
        const n0 = fast && s >= 8 ? 0 : Math.min(3, near(j - 1) + near(j - W) + near(j - W - 1));
        const n1 = fast && s >= 8 ? 0 : Math.min(3, near(j - 1) + near(j + W) + near(j + W - 1));
        const n2 = fast && s >= 8 ? 0 : Math.min(3, near(j + 1) + near(j + W) + near(j + W + 1));
        const n3 = fast && s >= 8 ? 0 : Math.min(3, near(j + 1) + near(j - W) + near(j - W + 1));
        dry[idxCell] = 1; partIds[idxCell] = pi; topCol[idxCell] = col;
        aoCode[idxCell] = n0 | n1 << 2 | n2 << 4 | n3 << 6;
        const addWall = (run: WallRun | null, f: number, at: number, u: number, stepIdx: number, b: number, bx: number, bz: number): WallRun | null => {
          if (fast && (f === 0 && at > bound || f === 1 && at < -bound || f === 4 && at > bound || f === 5 && at < -bound)) { flushRun(run); return null; }
          const seam = skip(bx, bz) || Math.abs(bx) > ox || Math.abs(bz) > oz;
          let bottom = seam && !(s === 1 && skip(bx, bz)) ? Math.min(b, y) - s * 1.5 - 2 : b;
          if (b < low) bottom = Math.max(bottom, low - 0.15);
          if (bottom >= y - 1e-4) { flushRun(run); return null; }
          if (thick <= 99) {
            flushRun(run);
            for (let a = bottom; a < y - 1e-4;) {
              const q = Math.min(y, (Math.floor(a / thick + 1e-6) + 1) * thick);
              const sc = c.side((a + q) / 2, t, y - b, s, x, z);
              m.wall(f, at, u, s, a, q, shade < 1 ? [sc[0] * shade, sc[1] * shade, sc[2] * shade] : sc, a === bottom && !seam ? 0.72 : 0.95, 1);
              a = q;
            }
            return null;
          }
          const sc = c.side((bottom + y) / 2, t, y - b, s, x, z);
          const wc = shade < 1 ? [sc[0] * shade, sc[1] * shade, sc[2] * shade] : sc;
          const lo = !seam ? 0.72 : 0.95;
          const wallTol = fast ? (s <= 2 ? 0.018 : s <= 4 ? 0.045 : 0.09) : (s <= 2 ? 0.014 : s <= 4 ? 0.022 : 0.032);
          if (run && run.pi === pi && run.next === stepIdx && run.y1 === y && Math.abs(run.y0 - bottom) <= Math.max(2, s * 0.5) && run.lo === lo && colClose(run.col, wc, wallTol)) {
            run.u1 = u + s; run.next = stepIdx + 1;
            if (bottom < run.y0) run.y0 = bottom;
            return run;
          }
          flushRun(run);
          return { f, at, u0: u, u1: u + s, y0: bottom, y1: y, col: wc, lo, pi, next: stepIdx + 1 };
        };
        xRuns0[i] = addWall(xRuns0[i], 0, x0 + s, z0, k, e, x + s, z);
        xRuns1[i] = addWall(xRuns1[i], 1, x0, z0, k, v, x - s, z);
        zRun4 = addWall(zRun4, 4, z0 + s, x0, i, so, x, z + s);
        zRun5 = addWall(zRun5, 5, z0, x0, i, n, x, z - s);
      }
      flushRun(zRun4); flushRun(zRun5);
      if (k % 4 === 3) yield lerp(from, to, 0.5 + k / nz * 0.45);
    }
    for (let i = 0; i < nx; i++) { flushRun(xRuns0[i]); flushRun(xRuns1[i]); }
    // Greedy-merge equal-height terrain tops with matching AO and close colour within each directional wedge.
    const topTol = fast ? (s <= 2 ? 0.015 : s <= 4 ? 0.045 : 0.09) : (s <= 2 ? 0.01 : s <= 4 ? 0.02 : 0.03);
    for (let k0 = 0; k0 < nz; k0++) for (let i0 = 0; i0 < nx; i0++) {
      const c0 = k0 * nx + i0;
      if (!dry[c0]) continue;
      const y = h[(k0 + 1) * W + i0 + 1], pi = partIds[c0], col = topCol[c0], ao = aoCode[c0];
      const n0 = ao & 3, n1 = ao >> 2 & 3, n2 = ao >> 4 & 3, n3 = ao >> 6 & 3;
      const canX = n0 === n3 && n1 === n2;
      const canZ = n0 === n1 && n3 === n2;
      let i1 = i0 + 1;
      if (canX) {
        while (i1 < nx) {
          const ci = k0 * nx + i1;
          if (!dry[ci] || partIds[ci] !== pi || aoCode[ci] !== ao || h[(k0 + 1) * W + i1 + 1] !== y || !colClose(topCol[ci], col, topTol)) break;
          i1++;
        }
      }
      let k1 = k0 + 1;
      if (canZ) {
        outer: while (k1 < nz) {
          for (let i = i0; i < i1; i++) {
            const ci = k1 * nx + i;
            if (!dry[ci] || partIds[ci] !== pi || aoCode[ci] !== ao || h[(k1 + 1) * W + i + 1] !== y || !colClose(topCol[ci], col, topTol)) break outer;
          }
          k1++;
        }
      }
      for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) dry[k * nx + i] = 0;
      const x0 = i0 * s - ox, x1 = i1 * s - ox, z0 = k0 * s - oz, z1 = k1 * s - oz;
      parts[pi].quad(2, [x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], col, [1 - 0.17 * n0, 1 - 0.17 * n1, 1 - 0.17 * n2, 1 - 0.17 * n3]);
    }
    // Greedy-merge opaque water surface quads in this ring.
    for (let k0 = 0; k0 < nz; k0++) for (let i0 = 0; i0 < nx; i0++) {
      if (!wet[k0 * nx + i0]) continue;
      let i1 = i0 + 1;
      while (i1 < nx && wet[k0 * nx + i1]) i1++;
      let k1 = k0 + 1;
      outerW: while (k1 < nz) {
        for (let i = i0; i < i1; i++) if (!wet[k1 * nx + i]) break outerW;
        k1++;
      }
      for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) wet[k * nx + i] = 0;
      pool(i0 * s - ox, k0 * s - oz, i1 * s - ox, k1 * s - oz);
    }
  };
  yield* ring(1, hw, hd, R, Q, 0.25, 0.4);
  let at = 0.4;
  for (const [s, more] of RINGS) { yield* ring(s, R, Q, R + more, Q + more, at, at + 0.12); at += 0.12; R += more; Q += more; }
  // On to the horizon, where it is all haze. Keep each skirt in its own outer wedge so near wedges stay tightly bounded.
  const last = land === 'coast' ? low - 4 : 0, hazy = rgb(land === 'coast' ? c.ground.shore : c.ground.floor ?? C.grass);
  for (const [a, b, p, q] of [[-EDGE, -EDGE, EDGE, -Q], [-EDGE, Q, EDGE, EDGE], [-EDGE, -Q, -R, Q], [R, -Q, EDGE, Q]]) {
    if (last < low) pool(a, b, p, q);
    else parts[16 + wedgeOf((a + p) / 2, (b + q) / 2)].quad(2, [a, last, b, a, last, q, p, last, q, p, last, b], hazy, [1, 1, 1, 1]);
  }
  // Trees: some of their own accord, and thick where there is a wood.
  const wild = c.wild, T = 6, far = 430;
  for (let k = Math.floor(-(hd + far) / T); k <= (hd + far) / T; k++) {
    for (let i = Math.floor(-(hw + far) / T); i <= (hw + far) / T; i++) {
      const r = hash(i, k, 11), D0 = c.out(i * T, k * T);
      // Fewer the farther, as nobody can count them.
      if (D0 > 180 && r > 0.55) continue;
      if (fast && D0 > 260 && r > 0.35) continue;
      const x = (i + hash(i, k, 12) * 0.8) * T, z = (k + hash(i, k, 13) * 0.8) * T, D = c.out(x, z);
      if (D < 7 || D > far) continue;
      const roll = hash(i, k, 14), q = noise(x / 70, z / 70, c.ground.seed + 40), grows = wild.thick * smooth(0.45, 0.75, q) * 0.6 + wild.thick * 0.04, o = c.on(x, z);
      if (o.keep || o.road || roll > (o.wood ? o.wood.thick : grows)) continue;
      const s = D < 14 ? 1 : D < 40 ? 2 : D < 150 ? 4 : 8, y = c.block(Math.floor(x / s) * s + s / 2, Math.floor(z / s) * s + s / 2, s);
      if (y < low + (land === 'coast' ? 1.4 : 0.5) || Math.abs(c.height(x + 3, z) - c.height(x - 3, z)) + Math.abs(c.height(x, z + 3) - c.height(x, z - 3)) > 9) continue;
      if (y > (land === 'alpine' ? 50 : 60) + (q - 0.5) * 20 && land !== 'canyon') continue;
      const kind = o.wood?.kind ?? (wild.kind === 'palm' && (y > 4 || roll > wild.thick * 0.3) ? 'leafy' : wild.kind), m = treeParts && D > 50 ? treeParts[wedgeOf(x, z)] : meshAt(x, z), shade = shadow(x, y + 2, z);
      const scale = 1.1 + hash(i, k, 15) * (D > 180 ? 1.6 : 1.1), tint = hash(i, k, 16);
      if (fast && D > 160 && kind !== 'palm' && kind !== 'cactus') {
        const pick = (...cols: string[]) => cols[Math.floor(tint * cols.length)];
        const col = kind === 'pine' ? pick('#2f6b46', '#387a4c', '#2a5f45', '#42855a') : kind === 'autumn' ? pick('#d98a35', '#c8663a', '#e0a53f') : pick('#3f9148', '#378544', '#4c9a48');
        const hBox = kind === 'pine' ? 4.8 * scale : 3.4 * scale, wBox = (kind === 'pine' ? 2.6 : 2.8) * scale;
        m.box(wBox, hBox, wBox, shade < 1 ? mixed([0, 0, 0], rgb(col), 0.75) : rgb(col), x, y + 0.6 * scale, z, false, false, bound);
        continue;
      }
      tree((W, H, d, col, X, Y, Z) => {
        const start = m.n;
        m.box(W, H, d, shade < 1 ? mixed([0, 0, 0], rgb(col), 0.75) : rgb(col), X, Y, Z, D < 60 && Y > y + 0.2, false, bound);
        if (D < 110 && Y > y && kind !== 'cactus') {
          for (let v = start; v < m.n; v++) m.col[v * 4 + 3] = 65535 * (1 - Math.min(1, (m.pos[v * 3 + 1] - y) / 8));
        }
      }, kind, scale, x, y, z, tint, D > (fast ? 80 : 110), D > (fast ? 140 : 220));
    }
    if (k % 6 === 0) yield 0.9;
  }
  const moving = new Map<Motion, Mesh>();
  for (const f of c.features) {
    const spot = (x: number, z: number) => { const D = c.out(x, z), s = D < 14 ? 1 : D < 60 ? 2 : D < 160 ? 4 : D < 420 ? 8 : 16; return c.block(Math.floor(x / s) * s + s / 2, Math.floor(z / s) * s + s / 2, s); };
    const anchor = f.kind === 'landmark' ? f.anchor : f.kind === 'boat' || f.kind === 'pier' ? 'water' : f.kind === 'viaduct' || f.kind === 'bridge' || f.kind === 'train' ? 'level' : 'ground';
    const base = anchor === 'water' ? low : anchor === 'level' ? 0 : Math.max(spot(f.x, f.z), low), m = meshAt(f.x, f.z);
    for (const b of boxesOf(f, c.ground.models, base, (x, z) => { const [a, e] = spin(x, z, f.turn); return Math.max(spot(f.x + a, f.z + e), low) - base; })) {
      const [x, z] = spin(b.x, b.z, f.turn), [W, d] = f.turn % 2 ? [b.d, b.w] : [b.w, b.d];
      let target = m;
      if (b.motion) {
        const group = moving.get(b.motion);
        if (group) target = group;
        else moving.set(b.motion, target = new Mesh());
      }
      target.box(W, b.h, d, rgb(b.c), f.x + x, base + b.y, f.z + z, b.y > 0.05 && base + b.y > low, b.glow, b.motion ? Infinity : bound);
    }
  }
  const near = parts.slice(0, 8).filter(m => m.n).length;
  const mid = parts.slice(0, 16).filter(m => m.n).length;
  const trees = treeParts ? treeParts.filter(m => m.n).map(m => m.done()) : undefined;
  const vista: Vista = {
    parts: parts.filter(m => m.n).map(m => m.done()), near, mid,
    ...(trees?.length ? { trees } : {}),
    moving: Array.from(moving, ([motion, mesh]) => ({ ...mesh.done(), motion })),
    water: wp.length ? { pos: new Float32Array(wp), idx: new Uint32Array(wi) } : null,
  };
  kept.push({ key, vista }); if (kept.length > 3) kept.shift();
  return vista;
}

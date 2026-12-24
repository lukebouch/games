// What grows underfoot: tufts, flowers, ferns and what lies about, cut from paper. What grows where is as the engine has it (paintball/undergrowth.ts), as high and as thick, so it hides nobody any better.
// Planted a patch at a time near the eye, and it comes up out of the ground as you come near.
import { type BufferGeometry, ConeGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, OctahedronGeometry, SphereGeometry } from 'three';
import { inside } from '../../paintball/bake.ts';
import { hash } from '../../paintball/kit.ts';
import { seen } from '../../paintball/shading.ts';
import { type Habitat, lumps } from '../../paintball/undergrowth.ts';
import { groundAt, waterAt, type World } from '../../paintball/world.ts';
import { familyNumber } from './families.ts';
import { Cut, LEAF, rnd, SPOT } from './growth-shapes.ts';
import type { Ctx, Frame } from './layer.ts';
import { print } from './print.ts';

/** How big a patch is, in metres, how many are planted a frame once the first are in, and how many are remembered. */
const PATCH = 12, PER_FRAME = 2, KEPT = 170;
const INK = (c: string) => familyNumber(c), GREEN = INK('#5fa24a'), YOLK = INK('#f8c445'), DARK = INK('#2d3142'), CREAM = INK('#fbf3e0');

/** Six petals round a middle, on a stem that leans. */
function flower(c: Cut, x: number, z: number, h: number, a: number, core: number, size: number) {
  const lean = 0.12 * h, X = x + Math.cos(a) * lean, Z = z + Math.sin(a) * lean;
  c.blade([[0, 0], [lean * 0.4, h * 0.55], [lean, h]], 0.028, a, GREEN, { from: [x, 0, z], foot: 1 });
  c.blade([[0, 0], [0.09, h * 0.3], [0.2, h * 0.34]], 0.06, a + 2, GREEN, { from: [x, 0, z] });
  for (let i = 0; i < 6; i++) { const p = a + i * 1.047, r = size * 0.62; c.disc(X + Math.cos(p) * r, h - 0.006, Z + Math.sin(p) * r, size * 0.42, 6, SPOT, 0, p); }
  c.disc(X, h + 0.002, Z, size * 0.34, 6, core, size * 0.16);
}
/** A metre or so high at most, and stretched to what each is to be. */
const SHAPES = {
  tuft(c: Cut) { for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd(i), h = 0.62 + 0.38 * rnd(i + 5), l = 0.12 + 0.34 * rnd(i + 2); c.blade([[0.02, -0.08], [0.03 + l * 0.12, h * 0.42], [0.03 + l * 0.42, h * 0.76], [0.04 + l, h]], 0.066, a, i % 3 ? LEAF : SPOT, { from: [Math.cos(i * 2.4) * 0.07, 0, Math.sin(i * 2.4) * 0.07], foot: 0.65 }); } },
  daisy(c: Cut) { flower(c, 0, 0.05, 1, 0.4, YOLK, 0.13); flower(c, 0.24, -0.14, 0.78, 2.4, YOLK, 0.115); flower(c, -0.2, -0.12, 0.88, 4.4, YOLK, 0.12); },
  poppy(c: Cut) { flower(c, 0.03, 0.04, 1, 1.4, DARK, 0.145); flower(c, -0.23, 0.12, 0.8, 3.1, DARK, 0.13); flower(c, 0.16, -0.21, 0.88, 5.2, DARK, 0.13); },
  spike(c: Cut) { for (const [x, z, h] of [[0, 0, 1], [0.21, 0.1, 0.8], [-0.14, 0.2, 0.88]] as const) { c.blade([[0, 0], [0.01, h * 0.3], [0.02, h * 0.5]], 0.03, x * 9, GREEN, { from: [x, 0, z], foot: 1 }); for (let i = 0; i < 4; i++) c.add(new ConeGeometry(0.058 - i * 0.009, h * 0.2, 5), SPOT, [x, h * (0.48 + i * 0.14), z], [0, i, 0]); c.blade([[0, 0], [0.1, h * 0.24], [0.2, h * 0.26]], 0.06, z * 9 + 2, GREEN, { from: [x, 0, z] }); } },
  fern(c: Cut) { for (let i = 0; i < 7; i++) { const l = 0.8 + 0.35 * rnd(i + 8); c.blade([[0, -0.05], [0.16 * l, 0.36], [0.4 * l, 0.57], [0.68 * l, 0.6], [1 * l, 0.44]], 0.22, i * 0.9 + rnd(i) * 0.3, i % 3 ? LEAF : SPOT, { foot: 0.35 }); } },
  clover(c: Cut) { for (let i = 0; i < 5; i++) c.disc(Math.cos(i * 2.4) * 0.05 * (i + 1), 0.05 + 0.02 * i, Math.sin(i * 2.4) * 0.05 * (i + 1), 0.1, 6, i % 2 ? SPOT : LEAF, 0.02); },
  /** Leaves or petals lying about. */
  litter(c: Cut) { for (let i = 0; i < 6; i++) { const r = 0.2 + 0.09 * i, a = i * 2.4; c.add(new Cut().disc(0, 0, 0, 0.1, 6, i % 2 ? SPOT : LEAF, 0.012).done(), i % 2 ? SPOT : LEAF, [Math.cos(a) * r, 0.018 + 0.003 * i, Math.sin(a) * r], [0, a * 3, 0], [1.25, 1, 0.62]); } },
  mushroom(c: Cut) { for (const [x, z, k] of [[0, 0, 1], [0.2, 0.13, 0.7], [-0.13, 0.19, 0.55]] as const) { c.limb([x, 0, z], [x, 0.16 * k, z], 0.03 * k, 0.024 * k, CREAM, 5); c.add(new SphereGeometry(0.1 * k, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), SPOT, [x, 0.14 * k, z], [0, 0, 0], [1, 0.85, 1]); } },
  pebble(c: Cut) { for (const [x, z, k] of [[0, 0, 1], [0.32, 0.2, 0.62], [-0.24, 0.3, 0.45]] as const) c.add(new OctahedronGeometry(0.5 * k), SPOT, [x, 0.12 * k, z], [0.3, x * 5 + 0.4, 0.2], [1, 0.55, 0.8]); },
  twig(c: Cut) { c.limb([-0.35, 0.02, 0], [0.35, 0.03, 0.05], 0.028, 0.018, SPOT, 4); c.limb([0.05, 0.03, 0.02], [0.24, 0.05, -0.15], 0.018, 0.01, SPOT, 3); },
  star(c: Cut) { for (let i = 0; i < 5; i++) c.blade([[0, 0.04], [0.08, 0.045], [0.17, 0.02]], 0.085, i * 1.2566, SPOT, { foot: 0.9 }); },
  shell(c: Cut) { for (let i = -2; i < 3; i++) c.blade([[0, 0.03], [0.09, 0.055], [0.15, 0.02]], 0.05, i * 0.36, i % 2 ? CREAM : SPOT, { foot: 0.6 }); },
  /** Lily pads, each with a piece cut out, and a flower on some. */
  pad(c: Cut) { for (const [x, z, r, a] of [[0, 0, 0.36, 0], [0.56, 0.24, 0.26, 2], [-0.26, 0.54, 0.3, 4]] as const) c.disc(x, 0.02, z, r, 14, r > 0.27 ? LEAF : SPOT, 0, a, 0.93); },
  lily(c: Cut) { for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7 - ring * 2; i++) c.blade([[0.02, 0.02], [0.08 - ring * 0.02, 0.07 + ring * 0.05], [0.15 - ring * 0.06, 0.11 + ring * 0.07]], 0.085, i * 6.283 / (7 - ring * 2) + ring * 0.4, ring ? CREAM : SPOT, { foot: 0.5 }); c.disc(0, 0.1, 0, 0.04, 5, YOLK, 0.03); },
};
type Shape = keyof typeof SHAPES;
const NAMES = Object.keys(SHAPES) as Shape[];

type Roll = () => number;
/** Puts one down: how high, how wide, and in which colours. */
type Put = (shape: Shape, tall: number, wide: number, leaf: string, spot?: string) => void;
const pick = <T>(l: readonly T[], r: number) => l[Math.floor(r * l.length) % l.length];
const LIGHT = '#8fce55', MIDDLE = '#5fa24a', DEEP = '#3f7d3a', PALE = '#dcd894', DUNE = '#b4c065', STRAW = '#e7d08a', BROWN = '#c98d4d';
/** What a drift of flowers is, one kind to a part of a meadow. */
const DRIFTS: readonly ((p: Put, f: Roll) => void)[] = [
  (p, f) => p('daisy', 0.3 + 0.1 * f(), 1, MIDDLE, '#fffdf4'), (p, f) => p('poppy', 0.34 + 0.12 * f(), 1.1, MIDDLE, '#e23b28'), (p, f) => p('spike', 0.56 + 0.16 * f(), 1, MIDDLE, '#8f6be0'),
  (p, f) => p('daisy', 0.24 + 0.08 * f(), 0.9, MIDDLE, '#ffcf3f'), (p, f) => p('poppy', 0.32 + 0.1 * f(), 0.95, MIDDLE, '#ffcf3f'), (p, f) => p('daisy', 0.32 + 0.1 * f(), 1, MIDDLE, '#ff9cc0'), (p, f) => p('spike', 0.5 + 0.12 * f(), 1, MIDDLE, '#f28fb8'),
];
const drift = (p: Put, f: Roll, u: number) => DRIFTS[Math.floor(u * 1.6 * DRIFTS.length) % DRIFTS.length](p, f);
const tuft = (p: Put, f: Roll, h: number, a: string, b: string, wide = 1) => p('tuft', h * (0.85 + 0.35 * f()), wide * (0.85 + 0.4 * f()), a, b);
const TURNED = ['#e8842e', '#f0b43c', '#d9512a', '#c98a3a'], GREY = ['#a3a7ae', '#8c909a', '#b8b9bb'], WARM = ['#d9854f', '#e6ab78', '#c8663c'];
/** Something for the metre of ground at x, z, or nothing, as thick and as high as GROW in paintball/undergrowth.ts. `f` rolls the same numbers there every time. */
const GROW: Record<Habitat, (p: Put, f: Roll, x: number, z: number) => void> = {
  meadow(p, f, x, z) { const thick = lumps(x, z, 7, 201), d = lumps(x, z, 11, 203), r = f(); if (d > 0.6 && r < (d - 0.52) * 2.6) drift(p, f, lumps(x, z, 46, 205)); else if (r < 0.35 + 0.65 * thick) tuft(p, f, 0.22 + 0.27 * thick, MIDDLE, LIGHT, 0.8 + 0.4 * thick); else if (r > 0.95) p('clover', 1, 1, MIDDLE, LIGHT); },
  lush(p, f, x, z) { const thick = lumps(x, z, 6, 207), r = f(); if (r < 0.09) drift(p, f, lumps(x, z, 30, 209)); else if (r < 0.2) p('clover', 1, 1, MIDDLE, LIGHT); else if (r < 0.6 + 0.4 * thick) tuft(p, f, 0.28 + 0.25 * thick, MIDDLE, LIGHT, 1.1); else if (r > 0.95) p('fern', 0.75, 0.6, MIDDLE, LIGHT); },
  woods(p, f, x, z) {
    const thick = lumps(x, z, 8, 211), r = f(), red = lumps(x, z, 30, 213) > 0.5;
    if (r < 0.05 + 0.4 * Math.max(0, thick - 0.4)) p('fern', 0.65 + 0.3 * f(), 0.6 + 0.3 * f(), DEEP, MIDDLE); else if (r < 0.52) tuft(p, f, 0.2 + 0.22 * thick, DEEP, MIDDLE); else if (r < 0.6) p('litter', 1, 1, BROWN, '#a8763f'); else if (r < 0.65) p('twig', 1, 1, BROWN, '#7d4a3c'); else if (r < 0.75) p('clover', 1, 1.1, DEEP, MIDDLE);
    else if (r < 0.775) p('mushroom', 1, 1, DEEP, red ? '#d8432e' : '#d9a878'); else if (r < 0.835) p('pebble', 0.5, 0.45, DEEP, pick(GREY, f())); else if (r < 0.86) p('spike', 0.6, 1, DEEP, '#f5a9cf');
  },
  needles(p, f, x, z) { const thick = lumps(x, z, 7, 215), r = f(); if (r < 0.1 + 0.55 * Math.max(0, thick - 0.42)) p('fern', 0.85 + 0.3 * f(), 0.8 + 0.35 * f(), DEEP, MIDDLE); else if (r < 0.4) p('litter', 1, 1.1, '#8a5228', BROWN); else if (r > 0.94) p('mushroom', 1, 1, DEEP, '#f0b43c'); else if (r > 0.88) p('twig', 1, 1.1, BROWN, '#7d4a3c'); else if (r > 0.72) p('clover', 1, 1, DEEP, MIDDLE); },
  heath(p, f, x, z) { const r = f(), t = lumps(x, z, 8, 217); if (r < 0.35 * t) p('spike', 0.32, 1.1, MIDDLE, '#dba3d4'); else if (r < 0.62) tuft(p, f, 0.26, DUNE, MIDDLE); else if (r > 0.94) p('pebble', 0.45, 0.4, DEEP, pick(GREY, f())); },
  dune(p, f, x, z) { const r = f(), t = lumps(x, z, 5, 219); if (r < 0.25 + 0.6 * t) tuft(p, f, 0.36 + 0.22 * t, DUNE, PALE); else if (r > 0.95) p('twig', 1, 1, PALE, '#d8cbb0'); },
  sand(p, f) { const r = f(); if (r < 0.045) p('shell', 1, 1, PALE, pick(['#ffd9c9', '#f7b8a0', '#fff3e0'], f())); else if (r < 0.055) p('star', 1, 1, PALE, '#f0933c'); else if (r < 0.1) p('pebble', 0.3, 0.28, PALE, pick(['#c9c2b4', '#ddd6c6'], f())); else if (r < 0.12) p('twig', 1, 1, PALE, '#cdbb9a'); else if (r < 0.15) tuft(p, f, 0.32, DUNE, PALE); },
  dry(p, f, x, z) { const r = f(), t = lumps(x, z, 8, 221); if (r < 0.2 + 0.45 * t) tuft(p, f, 0.24 + 0.22 * t, STRAW, '#c98a3a'); else if (r > 0.95) p('daisy', 0.24, 0.8, DUNE, '#ffcf3f'); else if (r > 0.89) p('pebble', 0.4, 0.4, STRAW, pick(WARM, f())); },
  desert(p, f, x, z) { const r = f(), t = lumps(x, z, 9, 223); if (r < 0.14 * t) tuft(p, f, 0.26, STRAW, '#c98a3a'); else if (r < 0.1 + 0.1 * t) p('pebble', 0.5, 0.45, STRAW, pick(WARM, f())); else if (r > 0.966) p('twig', 1, 1, STRAW, '#e6ab78'); else if (r > 0.95) p('daisy', 0.22, 0.8, DUNE, '#ff9438'); },
  stones(p, f) { const r = f(); if (r < 0.24) p('pebble', 0.6, 0.55, DUNE, pick(GREY, f())); else if (r < 0.32) tuft(p, f, 0.22, DUNE, MIDDLE); else if (r < 0.36) p('daisy', 0.16, 0.7, MIDDLE, '#f5a9cf'); },
  snow(p, f) { const r = f(); if (r < 0.05) p('pebble', 0.7, 0.7, STRAW, '#ffffff'); else if (r < 0.09) tuft(p, f, 0.22, BROWN, STRAW, 0.8); else if (r < 0.105) p('twig', 1, 1.2, BROWN, '#7d4a3c'); },
  bloom(p, f, x, z) { const d = lumps(x, z, 9, 203), r = f(); if (r < 0.16 + 0.5 * Math.max(0, d - 0.35)) drift(p, f, lumps(x, z, 34, 205)); else if (r < 0.3) p('daisy', 0.19, 0.85, LIGHT, '#fffdf4'); else if (r < 0.4) p('litter', 1, 1, '#fff0f4', '#f9b4c8'); else if (r < 0.9) tuft(p, f, 0.22 + 0.17 * d, MIDDLE, LIGHT); else p('clover', 1, 1, MIDDLE, LIGHT); },
  fallen(p, f, x, z) { const thick = lumps(x, z, 6, 227), r = f(); if (r < 0.34 + 0.4 * thick) p('litter', 1, 1.15, pick(TURNED, f()), pick(TURNED, f())); else if (r < 0.62 + 0.2 * thick) tuft(p, f, 0.24 + 0.23 * thick, '#cbb65c', '#e0a040'); else if (r > 0.965) p('mushroom', 1, 1, DEEP, '#d8432e'); else if (r > 0.94) p('twig', 1, 1, BROWN, '#7d4a3c'); },
  frost(p, f, x, z) { const r = f(), t = lumps(x, z, 7, 229); if (r < 0.25 + 0.4 * t) tuft(p, f, 0.22 + 0.17 * t, '#cfc7a4', '#f4f7fa'); else if (r > 0.95) p('twig', 1, 1, BROWN, '#7a6858'); else if (r > 0.91) p('pebble', 0.45, 0.45, STRAW, '#ffffff'); },
  path(p, f) { const r = f(); if (r < 0.1) p('pebble', 0.28, 0.28, STRAW, pick(['#d9bd86', '#c4b8a0'], f())); else if (r < 0.14) tuft(p, f, 0.15, MIDDLE, LIGHT, 0.7); else if (r < 0.16) p('litter', 1, 0.8, BROWN, '#a8763f'); },
  pads(p, f, x, z) { const t = lumps(x, z, 9, 225); if (t > 0.6 && f() < (t - 0.5) * 2) { p('pad', 1, 0.85 + 0.35 * f(), MIDDLE, '#62ad52'); if (f() < 0.3) p('lily', 1, 1.1, LIGHT, '#ff9cc0'); } },
};

/** What one patch of ground has: for each shape, ten numbers to a plant (its place, size, turn and inks). */
const EACH = 7;
type Patch = { of: Partial<Record<Shape, number[]>>; low: number; high: number; used: number; x: number; z: number };
/** What takes a while to be ready to be seen grows from nothing, so that nothing appears out of nowhere. All of it, as a lily pad that only rose would lie level with the water for a while and flicker through it. */
const COMES_UP = `
{ float far = distance(instanceMatrix[3].xz, cameraPosition.xz); transformed *= 1. - smoothstep(growFar * .72, growFar, far); }
vOwn = ink > 254.5 ? own.x : ink > 253.5 ? own.y : -1.;
if (breeze > 0.) {
  float up = transformed.y * instanceMatrix[1].y, wave = dot(instanceMatrix[3].xz, vec2(.23, .11)) - drift * 1.8;
  vec2 blow = vec2(.115, .047) * (sin(wave) + .36 * sin(wave * 1.65 + drift)) * min(1., up * 1.6) * min(1., drift) * breeze;
  transformed.xz += vec2(dot(instanceMatrix[0].xz, blow) / dot(instanceMatrix[0].xz, instanceMatrix[0].xz), dot(instanceMatrix[2].xz, blow) / dot(instanceMatrix[2].xz, instanceMatrix[2].xz));
}`;

export function under({ scene, cam }: Ctx, world: World) {
  const far = { value: 1 }, mat = print('each', { sided: true, more: { key: 'under', uniforms: { drift: seen.drift, breeze: seen.breeze, growFar: far }, vertex: 'attribute vec2 own;\nuniform float drift, breeze, growFar;\nflat varying float vOwn;', bend: COMES_UP, fragment: 'flat varying float vOwn;', inks: 'if (vOwn >= 0.) { A = inkA(int(vOwn + .5)); B = inkB(int(vOwn + .5)); }' } });
  const geos = Object.fromEntries(NAMES.map(n => { const c = new Cut(); SHAPES[n](c); return [n, c.done()]; })) as Record<Shape, BufferGeometry>, meshes = new Map<Shape, InstancedMesh>();
  const patches = new Map<number, Patch>(), habitats = new Map<string, Habitat>(), known = new Map<string, number>();
  let w = world, laid = new Uint8Array(0), n = 0, shown = '';
  const ink = (c: string) => { let k = known.get(c); if (k === undefined) known.set(c, k = familyNumber(w.heavens?.tint?.(c) ?? c)); return k; };
  function on(to: World) {
    w = to; patches.clear(); habitats.clear(); known.clear(); shown = '';
    laid = new Uint8Array(w.w * w.d);
    // Not up through a floor, a rug or a rock.
    for (const b of w.boxes) if (!b.veil && !b.rx && !b.ry && !b.rz && b.x1 - b.x0 > 0.9 && b.z1 - b.z0 > 0.9) for (let k = Math.max(0, Math.ceil(b.z0 + w.d / 2 - 0.55)); k < Math.min(w.d, b.z1 + w.d / 2 - 0.45); k++) for (let i = Math.max(0, Math.ceil(b.x0 + w.w / 2 - 0.55)); i < Math.min(w.w, b.x1 + w.w / 2 - 0.45); i++) { const c = k * w.w + i, y = w.terrain.h[c]; if (b.y0 < y + 0.4 && b.y1 > y) laid[c] = 1; }
    for (const [c, h] of Object.entries(w.undergrowth ?? {})) if (h in GROW) for (const q of c ? [c] : w.backdrop.ground) habitats.set(q, h as Habitat);
  }
  on(world);
  function plant(key: number): Patch {
    const { h, cap } = w.terrain, i0 = key % 1000 * PATCH, k0 = Math.floor(key / 1000) * PATCH, p: Patch = { of: {}, low: 1e3, high: -1e3, used: n, x: i0 - w.w / 2 + PATCH / 2, z: k0 - w.d / 2 + PATCH / 2 };
    for (let k = k0; k < Math.min(w.d, k0 + PATCH); k++) for (let i = i0; i < Math.min(w.w, i0 + PATCH); i++) {
      const c = k * w.w + i, kind = habitats.get(cap[c]);
      if (!kind || laid[c]) continue;
      const x = i - w.w / 2 + 0.5 + 0.8 * (hash(i, k, 231) - 0.5), z = k - w.d / 2 + 0.5 + 0.8 * (hash(i, k, 232) - 0.5), over = waterAt(w, x, h[c] + 0.01, z);
      if ((over !== undefined) !== (kind === 'pads') || inside(w, x, h[c] + 0.08, z) || inside(w, x, h[c] + 0.5, z)) continue;
      const y = over ?? h[c]; let s = 233;
      GROW[kind]((shape, tall, wide, leaf, spot = leaf) => { (p.of[shape] ??= []).push(x, y, z, wide, tall, hash(i, k, 230) * 6.283, ink(leaf) * 64 + ink(spot)); }, () => hash(i, k, s++), x, z);
      p.low = Math.min(p.low, y); p.high = Math.max(p.high, y);
    }
    patches.set(key, p);
    return p;
  }
  /** Puts what is in the patches near into one mesh to each shape. */
  function lay(near: readonly Patch[]) {
    for (const name of NAMES) {
      let count = 0; for (const p of near) count += (p.of[name]?.length ?? 0) / EACH;
      let o = meshes.get(name);
      if (o && o.instanceMatrix.count < count || !o && count) {
        if (o) { scene.remove(o); o.geometry.dispose(); o.dispose(); }
        const room = Math.ceil(count * 1.5) + 32, g = geos[name].clone(), own = new InstancedBufferAttribute(new Uint8Array(room * 2), 2); own.setUsage(DynamicDrawUsage); g.setAttribute('own', own);
        o = new InstancedMesh(g, mat, room); o.instanceMatrix.setUsage(DynamicDrawUsage); o.frustumCulled = false; o.receiveShadow = true; o.matrixAutoUpdate = false; meshes.set(name, o); scene.add(o);
      }
      if (!o) continue;
      o.count = count; o.visible = count > 0; if (!count) continue;
      const m = o.instanceMatrix.array as Float32Array, own = o.geometry.getAttribute('own') as InstancedBufferAttribute, inks = own.array as Uint8Array;
      let j = 0;
      for (const p of near) { const l = p.of[name]; if (l) for (let i = 0; i < l.length; i += EACH, j++) {
        const [x, y, z, wide, tall, a, k] = [l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5], l[i + 6]], q = j * 16, C = Math.cos(a) * wide, S = Math.sin(a) * wide;
        m[q] = C; m[q + 1] = 0; m[q + 2] = -S; m[q + 3] = 0; m[q + 4] = 0; m[q + 5] = tall; m[q + 6] = 0; m[q + 7] = 0; m[q + 8] = S; m[q + 9] = 0; m[q + 10] = C; m[q + 11] = 0; m[q + 12] = x; m[q + 13] = y; m[q + 14] = z; m[q + 15] = 1;
        inks[j * 2] = Math.floor(k / 64); inks[j * 2 + 1] = k % 64;
      } }
      for (const [b, size] of [[o.instanceMatrix, 16], [own, 2]] as const) { b.clearUpdateRanges(); b.addUpdateRange(0, count * size); b.needsUpdate = true; }
    }
  }
  return {
    on,
    frame(f: Frame) {
      const eye = cam.position, reach = f.low ? 13 : f.level === 'Medium' ? 27 : 40, first = !n++, near: Patch[] = [], todo: [far: number, key: number][] = [];
      far.value = reach;
      if (eye.y - groundAt(w, eye.x, eye.z) > reach + 30) { if (shown !== 'none') { shown = 'none'; for (const o of meshes.values()) o.visible = false; } return; }
      const i0 = Math.floor((eye.x - reach + w.w / 2) / PATCH), i1 = Math.floor((eye.x + reach + w.w / 2) / PATCH), k0 = Math.floor((eye.z - reach + w.d / 2) / PATCH), k1 = Math.floor((eye.z + reach + w.d / 2) / PATCH);
      let key = '';
      for (let k = Math.max(0, k0); k <= k1 && k * PATCH < w.d; k++) for (let i = Math.max(0, i0); i <= i1 && i * PATCH < w.w; i++) {
        const x = i * PATCH - w.w / 2, z = k * PATCH - w.d / 2, d = Math.hypot(Math.max(x - eye.x, 0, eye.x - x - PATCH), Math.max(z - eye.z, 0, eye.z - z - PATCH));
        if (d > reach) continue;
        const id = k * 1000 + i, p = patches.get(id); if (!p) { todo.push([d, id]); continue; }
        p.used = n; if (d > 2 && f.hidden(p.x, (p.low + p.high) / 2, p.z, PATCH * 0.75 + (p.high - p.low) / 2 + 5)) continue;
        near.push(p); key += id + ' ';
      }
      todo.sort((a, b) => a[0] - b[0]);
      for (const [, id] of first ? todo : todo.slice(0, PER_FRAME)) { near.push(plant(id)); key += id + ' '; }
      if (patches.size > KEPT) for (const [id, p] of [...patches].sort((a, b) => a[1].used - b[1].used).slice(0, 30)) { if (p.used === n) break; patches.delete(id); }
      if (key !== shown) { shown = key; lay(near); }
    },
    dispose() { for (const o of meshes.values()) { scene.remove(o); o.geometry.dispose(); o.dispose(); } for (const g of Object.values(geos)) g.dispose(); mat.dispose(); },
  };
}

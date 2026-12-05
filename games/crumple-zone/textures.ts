// Textures made at load, from noise and canvas, so nothing is downloaded. Only scene.ts and fx.ts use these.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, type Texture } from 'three';

/** A seeded random number from 0 to 1. */
export function seeded(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Smooth value noise that tiles every `per` cells. */
function tiling(per: number, seed: number) {
  const r = seeded(seed), g = Float32Array.from({ length: per * per }, () => r());
  const at = (i: number, j: number) => g[((j % per + per) % per) * per + ((i % per + per) % per)];
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv;
  };
}
/** Layers of tiling noise, 0 to 1, over a square of `size` pixels. */
export function fbm(size: number, seed: number, base = 4, octaves = 5) {
  const layers = Array.from({ length: octaves }, (_, o) => ({ n: tiling(base << o, seed + o * 101), f: (base << o) / size, w: 0.5 ** o }));
  const total = layers.reduce((a, l) => a + l.w, 0);
  return (x: number, y: number) => layers.reduce((a, l) => a + l.n(x * l.f, y * l.f) * l.w, 0) / total;
}

const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! }; };
const asTexture = (c: HTMLCanvasElement, repeat = true, color = true): Texture => {
  const t = new CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  if (color) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  return t;
};
type RGB = readonly [number, number, number];
const mixRGB = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** A tiling colour texture painted pixel by pixel from a height field, with its normal map from the same heights. */
function painted(size: number, paint: (x: number, y: number) => { c: RGB; h: number }, bump = 2) {
  const col = canvas(size), nor = canvas(size), ci = col.g.createImageData(size, size), ni = nor.g.createImageData(size, size), H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const { c, h } = paint(x, y), i = (y * size + x) * 4;
    H[y * size + x] = h;
    ci.data[i] = c[0]; ci.data[i + 1] = c[1]; ci.data[i + 2] = c[2]; ci.data[i + 3] = 255;
  }
  const at = (x: number, y: number) => H[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * bump, dy = (at(x, y + 1) - at(x, y - 1)) * bump, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    ni.data[i] = (-dx / l * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
  }
  col.g.putImageData(ci, 0, 0); nor.g.putImageData(ni, 0, 0);
  return { map: asTexture(col.c), normal: asTexture(nor.c, true, false) };
}

/** Packed, dry dirt with pebbles. */
export function dirt() {
  const n = fbm(512, 11, 4, 6), d = fbm(512, 12, 16, 3), r = seeded(13), pebbles = new Float32Array(512 * 512);
  for (let k = 0; k < 900; k++) { const px = Math.floor(r() * 512), py = Math.floor(r() * 512), rad = 1 + r() * 3; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = 1 - Math.hypot(x, y) / rad; if (q > 0) pebbles[((py + y + 512) % 512) * 512 + ((px + x + 512) % 512)] = Math.max(pebbles[((py + y + 512) % 512) * 512 + ((px + x + 512) % 512)], q); } }
  return painted(512, (x, y) => {
    const v = n(x, y), f = d(x, y), p = pebbles[y * 512 + x];
    let c = mixRGB([120, 92, 66], [170, 138, 100], v);
    c = mixRGB(c, [96, 74, 56], Math.max(0, f - 0.55) * 1.6);
    if (p > 0) c = mixRGB(c, [146, 132, 116], Math.min(0.6, p));
    return { c, h: v * 0.6 + p * 0.8 + f * 0.2 };
  }, 3);
}
/** Churned wet mud with ruts and clumps. */
export function mud() {
  const n = fbm(512, 21, 4, 6), d = fbm(512, 22, 8, 4), w = fbm(512, 23, 2, 3);
  return painted(512, (x, y) => {
    const v = n(x, y), clump = d(x, y), streak = Math.sin((y + w(x, y) * 160) * 0.09) * 0.5 + 0.5;
    const c = mixRGB([58, 40, 27], [104, 76, 52], v * 0.7 + clump * 0.3);
    return { c: mixRGB(c, [44, 30, 20], streak * 0.25), h: v * 0.5 + clump * 0.9 + streak * 0.15 };
  }, 4);
}
/** Short worn grass. */
export function grass() {
  const n = fbm(256, 31, 4, 5), r = seeded(33);
  return painted(256, (x, y) => {
    const v = n(x, y), b = r();
    return { c: mixRGB(mixRGB([62, 94, 40], [104, 132, 58], v), [140, 150, 80], b > 0.94 ? 0.5 : 0), h: v * 0.4 + b * 0.25 };
  }, 2);
}
/** Grey rock with strata, for the quarry. */
export function rock() {
  const n = fbm(512, 41, 4, 6), s = fbm(512, 42, 2, 3);
  return painted(512, (x, y) => {
    const v = n(x, y), band = Math.sin((y + s(x, y) * 90) * 0.06) * 0.5 + 0.5;
    return { c: mixRGB(mixRGB([96, 88, 80], [150, 138, 122], v), [120, 100, 80], band * 0.35), h: v + band * 0.3 };
  }, 4);
}
/** Cast concrete, a little stained. */
export function concrete() {
  const n = fbm(256, 51, 8, 5), r = seeded(52);
  return painted(256, (x, y) => {
    const v = n(x, y), pit = r() > 0.985 ? 0.4 : 0;
    return { c: mixRGB([150, 148, 142], [196, 192, 184], v - pit), h: v * 0.4 - pit };
  }, 2);
}
/** Planks running along u, for ramps. */
export function planks() {
  const n = fbm(256, 61, 4, 5), g = fbm(256, 62, 2, 2);
  return painted(256, (x, y) => {
    const board = Math.floor(y / 32), seam = y % 32 < 2 ? 1 : 0, grain = Math.sin((x + g(x, y) * 60) * 0.25 + board * 7) * 0.5 + 0.5, v = n(x, y);
    const c = mixRGB(mixRGB([118, 84, 52], [160, 120, 78], grain * 0.5 + v * 0.5), [70, 50, 32], seam);
    return { c: board % 3 === 1 ? mixRGB(c, [90, 70, 50], 0.3) : c, h: grain * 0.2 + v * 0.2 - seam };
  }, 3);
}
/** Straw on the face and round side of a hay bale. */
export function straw() {
  const r = seeded(71), { c, g } = canvas(256);
  g.fillStyle = '#c9a85a'; g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) {
    const x = r() * 256, y = r() * 256, a = (r() - 0.5) * 0.6, l = 6 + r() * 18;
    g.strokeStyle = `hsl(${40 + r() * 12},${45 + r() * 25}%,${38 + r() * 34}%)`; g.lineWidth = 0.8 + r() * 1.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return asTexture(c);
}
/** A sign of words, as on a banner or a board. */
export function sign(words: string, bg: string, ink: string, w = 1024, h = 128) {
  const { c, g } = canvas(w, h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = ink; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
  g.fillStyle = ink; g.font = `900 ${Math.round(h * 0.56)}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(words, w / 2, h * 0.54, w * 0.9);
  const r = seeded(words.length * 97);
  // Weathering.
  for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(60,40,20,${r() * 0.12})`; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 14, 0, 7); g.fill(); }
  const t = asTexture(c, false); t.minFilter = LinearMipmapLinearFilter;
  return t;
}
/** Particle sprites in a 2 by 2 atlas: soft puff, flame, spark, glint. */
export function sprites() {
  const S = 128, { c, g } = canvas(S * 2), n = fbm(S, 81, 4, 4);
  // Puff: soft round with lumpy noise. White, so it can be tinted.
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2), r = Math.hypot(dx, dy), a = Math.max(0, 1 - r) ** 1.6 * (0.55 + 0.75 * n(x, y)), i = (y * S + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = Math.min(255, a * 255);
  }
  g.putImageData(img, 0, 0);
  // Flame: a teardrop, hot in the middle.
  const f = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - S / 2) / (S / 2), dy = (y - S * 0.62) / (S / 2), r = Math.hypot(dx * (1.3 + Math.max(0, -dy) * 1.4), dy), a = Math.max(0, 1 - r) ** 1.3 * (0.7 + 0.5 * n(x * 2 % S, y)), i = (y * S + x) * 4;
    f.data[i] = 255; f.data[i + 1] = Math.min(255, 120 + a * 160); f.data[i + 2] = Math.min(255, a * a * 200); f.data[i + 3] = Math.min(255, a * 255);
  }
  g.putImageData(f, S, 0);
  // Spark: a hot core.
  const sp = g.createRadialGradient(S / 2, S * 1.5, 0, S / 2, S * 1.5, S / 2);
  sp.addColorStop(0, 'rgba(255,255,255,1)'); sp.addColorStop(0.25, 'rgba(255,255,255,0.8)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sp; g.fillRect(0, S, S, S);
  // Glint: a four-point star.
  g.save(); g.translate(S * 1.5, S * 1.5);
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, S / 2); gl.addColorStop(0, 'rgba(255,255,255,1)'); gl.addColorStop(0.15, 'rgba(255,255,255,0.5)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(-S / 2, -S / 2, S, S);
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(-S / 2, -1.5, S, 3); g.fillRect(-1.5, -S / 2, 3, S);
  g.restore();
  const t = asTexture(c, false); t.colorSpace = SRGBColorSpace;
  return t;
}
/** A tyre mark: dark, with tread lines across, fading at the sides. White in colour so it can be tinted; alpha carries the mark. */
export function tread() {
  const { c, g } = canvas(64, 128);
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(4, 0, 56, 128);
  for (let y = 0; y < 128; y += 8) { g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(8, y, 48, 4); }
  const fade = g.createLinearGradient(0, 0, 64, 0); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.18, 'rgba(0,0,0,0)'); fade.addColorStop(0.82, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, 64, 128);
  const t = asTexture(c, false); t.wrapT = RepeatWrapping;
  return t;
}
/** A texture of raw RGBA bytes, `w` by `h`, filtered smoothly and not repeated. */
export function data(bytes: Uint8Array, w: number, h: number) {
  const t = new DataTexture(bytes, w, h, RGBAFormat); t.magFilter = LinearFilter; t.minFilter = LinearFilter; t.needsUpdate = true;
  return t;
}

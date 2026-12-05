// Pictures painted once on canvases for the cars: door numbers, tyre tread and cracked glass.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { chance } from './deform.ts';

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d')! }; };
const texture = (c: HTMLCanvasElement, srgb = true) => { const t = new CanvasTexture(c); if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };

/** Whether white or black reads better on a colour. */
export function inkFor(color: string) {
  const n = parseInt(color.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#141414' : '#f4f1e8';
}

/** A number sprayed on by hand: a rough blob of the other colour behind it, a thick outline and a few runs of paint. */
export function numberTexture(num: number, color: string): Texture {
  const { c, g } = canvas(512, 256), ink = inkFor(color), back = ink === '#141414' ? '#f4f1e8' : '#141414', seed = num * 31 + 7;
  g.clearRect(0, 0, 512, 256);
  g.lineJoin = 'round'; g.lineCap = 'round';
  // A sprayed patch, wobbly at the edge.
  g.fillStyle = back; g.beginPath();
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 1 + (chance(i, seed, 1) - 0.5) * 0.12; g.lineTo(256 + Math.cos(a) * 170 * r, 128 + Math.sin(a) * 104 * r); }
  g.closePath(); g.globalAlpha = 0.92; g.fill(); g.globalAlpha = 1;
  const text = String(num);
  g.font = `900 ${text.length > 1 ? 168 : 196}px "Bagel Fat One", "Arial Black", Impact, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = back; g.lineWidth = 26; g.strokeText(text, 256, 136);
  g.fillStyle = ink; g.fillText(text, 256, 136);
  // Runs of paint under the number.
  g.strokeStyle = ink; g.lineWidth = 7;
  for (let i = 0; i < 5; i++) { const x = 170 + chance(i, seed, 2) * 170, y = 175 + chance(i, seed, 3) * 25, l = 15 + chance(i, seed, 4) * 45; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y + l); g.stroke(); g.beginPath(); g.arc(x + 1, y + l, 5, 0, 7); g.fillStyle = ink; g.fill(); }
  // Overspray: a fine speckle.
  g.fillStyle = ink;
  for (let i = 0; i < 400; i++) { const x = 256 + (chance(i, seed, 5) - 0.5) * 360, y = 136 + (chance(i, seed, 6) - 0.5) * 200; g.globalAlpha = 0.25; g.fillRect(x, y, 2, 2); }
  g.globalAlpha = 1;
  return texture(c);
}

/** Tyre rubber: blocks of tread across the middle, the sidewall smoother. U goes round the tyre, V across it. */
export function treadTexture(): { map: Texture; bump: Texture } {
  const { c, g } = canvas(256, 64), b = canvas(256, 64);
  g.fillStyle = '#1b1a19'; g.fillRect(0, 0, 256, 64);
  b.g.fillStyle = '#808080'; b.g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 32; i++) {
    const x = i * 8;
    for (const [y0, y1, off] of [[22, 31, 0], [33, 42, 4]] as const) {
      g.fillStyle = '#2a2826'; g.fillRect(x + off, y0, 6, y1 - y0);
      b.g.fillStyle = '#e0e0e0'; b.g.fillRect(x + off, y0, 6, y1 - y0);
    }
  }
  // A worn, muddy sheen on the sidewall.
  g.fillStyle = 'rgba(70,60,50,0.25)'; g.fillRect(0, 0, 256, 14); g.fillRect(0, 50, 256, 14);
  const map = texture(c), bump = texture(b.c, false);
  for (const t of [map, bump]) { t.wrapS = RepeatWrapping; t.repeat.set(3, 1); }
  return { map, bump };
}

/** Glass, from clean (level 0) to shattered almost through (level 3): tinted, with a spider's web of cracks where it was struck. */
export function glassTexture(level: number): Texture {
  const { c, g } = canvas(256, 256), seed = 97 + level * 13;
  g.fillStyle = 'rgba(26,38,46,0.42)'; g.fillRect(0, 0, 256, 256);
  // A faint sheen.
  const sheen = g.createLinearGradient(0, 0, 256, 256); sheen.addColorStop(0.3, 'rgba(255,255,255,0)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0.08)'); sheen.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.fillStyle = sheen; g.fillRect(0, 0, 256, 256);
  if (level > 0) {
    const cx = 90 + chance(level, 1, seed) * 80, cy = 90 + chance(level, 2, seed) * 80, spokes = 6 + level * 5, rings = level * 2 + 1;
    g.strokeStyle = 'rgba(235,240,240,0.85)'; g.lineCap = 'round';
    // White, crazed glass round the point of impact.
    g.fillStyle = `rgba(225,232,232,${0.18 + level * 0.12})`; g.beginPath(); g.arc(cx, cy, 6 + level * 7, 0, 7); g.fill();
    const ends: [number, number][] = [];
    for (let i = 0; i < spokes; i++) {
      let a = (i / spokes) * Math.PI * 2 + chance(i, 3, seed) * 0.5, x = cx, y = cy;
      const long = 60 + chance(i, 4, seed) * 130 * (0.5 + level * 0.25);
      g.lineWidth = 1.2 + level * 0.3; g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < long; s += 12) { a += (chance(i, s, seed) - 0.5) * 0.35; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); }
      g.stroke(); ends.push([a, long]);
    }
    for (let r = 0; r < rings; r++) {
      const rad = 14 + r * (26 - level * 2) + chance(r, 5, seed) * 8;
      g.lineWidth = 0.9 + level * 0.2; g.beginPath();
      for (let i = 0; i <= spokes; i++) { const a = (i / spokes) * Math.PI * 2 + chance(i % spokes, 3, seed) * 0.5, k = rad * (0.85 + chance(i, r, seed) * 0.3); g.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); }
      g.stroke();
    }
    if (level === 3) { g.fillStyle = 'rgba(210,220,222,0.18)'; g.fillRect(0, 0, 256, 256); }
  }
  return texture(c);
}

/** The lens of a lamp: bright when whole, a dark broken socket when not. */
export function lensTexture(kind: 'head' | 'tail'): Texture {
  const { c, g } = canvas(64, 64);
  const grad = g.createRadialGradient(28, 26, 4, 32, 32, 34);
  if (kind === 'head') { grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.5, '#f2efe0'); grad.addColorStop(1, '#a9a594'); }
  else { grad.addColorStop(0, '#ff5a4a'); grad.addColorStop(0.6, '#c2121c'); grad.addColorStop(1, '#5a0710'); }
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = kind === 'head' ? 'rgba(120,120,110,0.5)' : 'rgba(80,0,0,0.5)'; g.lineWidth = 2;
  for (let i = 8; i < 64; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); }
  return texture(c);
}

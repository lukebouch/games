// Lanterns sit in the water beyond the rail. The little squares below them
// are their reflections. The scorecard looks back across the same bay.
import type { View } from '../../kit/canvas/view.ts';
import { box, CREAM, disc, ellipse, line, scatter, shape, upright, type G } from './brush.ts';
import { H, W, type Hole } from './course.ts';
import { free } from './harbor.ts';

const DARK = '#181b41';
const FLAME = '#ff9651';

function glow(g: G, x: number, y: number, r: number) {
  const color = g.createRadialGradient(x, y, 0, x, y, r);
  color.addColorStop(0, '#fff8a67a');
  color.addColorStop(0.48, '#ff875731');
  color.addColorStop(1, '#f76d6600');
  g.fillStyle = color;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function lantern(g: G, k: number) {
  g.save();
  g.scale(k, k);
  glow(g, 0, -13, 84);
  ellipse(g, 0, 3, 36, 8, '#ffc17540');
  for (let i = 0; i < 7; i++) {
    const x = 5 * Math.sin(i * 7);
    line(g, i < 3 ? '#ffd47dae' : '#ffb68266', 3, x - 14 + i, 9 + i * 5, x + 14 - i, 9 + i * 5);
  }
  line(g, '#fda07399', 2, -45, 3, -33, 3);
  line(g, '#fda07399', 2, 28, -1, 53, -1);
  shape(g, DARK, -28, -6, 28, -6, 21, 5, -19, 5);
  line(g, FLAME, 3, -22, -3, 22, -3);
  box(g, -17, -41, 34, 35, 3, '#d1454e');
  box(g, -13, -39, 26, 31, 2, FLAME);
  box(g, -10, -35, 20, 24, 2, '#ffdd71');
  ellipse(g, 0, -19, 6, 9, '#fff6b9');
  for (const x of [-8, 8]) line(g, '#cc4b3588', 1.5, x, -38, x, -9);
  box(g, -16, -44, 32, 5, 2, DARK);
  box(g, -14, -42, 28, 2, 1, '#ffe5a2');
  g.restore();
}

function koi(g: G, x: number, y: number, angle: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.globalAlpha = 0.66;
  shape(g, '#87c8ff', -16, 2, -32, -6, -29, 1, -35, 7, -25, 8);
  shape(g, '#f7b690', -5, 0, -7, 14, 7, 4, 9, -3, -5, -14);
  ellipse(g, 1, 0, 21, 7, '#dfecff');
  ellipse(g, 8, -1, 8.5, 6, '#ff7958');
  ellipse(g, -8, 3, 6, 3, FLAME);
  disc(g, 16, -3, 1.5, DARK);
  disc(g, 16, 3, 1.5, DARK);
  disc(g, 31, -5, 3, '#8cf4f7');
  disc(g, 39, -2, 1.7, CREAM);
  g.restore();
}

function water(g: G, w: number, h: number, scale: number) {
  const deep = g.createLinearGradient(0, 0, w * 0.38, h);
  deep.addColorStop(0, '#492f69');
  deep.addColorStop(0.46, '#293061');
  deep.addColorStop(1, '#0a4263');
  g.fillStyle = deep;
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  const random = scatter(680);
  for (let i = 0; i < 250; i++) {
    const x = random() * w;
    const y = random() * h;
    const length = (4 + random() * 44) * scale;
    if (i % 5 === 0) ellipse(g, x, y, 1.5 * length, 0.33 * length, '#58edff0e');
    line(g, i % 3 ? '#a087e842' : '#61dced4f', 2.5 * scale, x, y, x + length, y);
    if (i % 5 === 0) line(g, '#5cb2da88', 1.5 * scale, x + 6 * scale, y + 6 * scale, x + length, y + 6 * scale);
    if (i % 9 === 0) disc(g, x, y - 4 * scale, 1.75 * scale, '#b8eff6');
  }
}

export function nightSea(g: G, w: number, h: number, view: View, hole: Hole) {
  g.save();
  g.resetTransform();
  water(g, w, h, view.k);
  g.restore();
  const random = scatter(193 + hole.tee.y);
  const placed: number[][] = [];
  for (let i = 0; i < 100 && placed.length < 9; i++) {
    const x = 41 + random() * (W - 82);
    const y = 45 + random() * (H - 90);
    if (!free(hole, x, y, 63) || placed.some(([a, b]) => Math.hypot(a - x, b - y) < 115)) continue;
    if (placed.length % 3 === 2) koi(g, x, y, random() * 6);
    else upright(g, x, y, view.turned, () => lantern(g, 0.56 + random() * 0.44));
    placed.push([x, y]);
  }
}

/** A low moon and a line of windows behind the actual greens on the card. */
export function nightSky(g: G, w: number) {
  const sky = g.createLinearGradient(0, 0, 0, 170);
  sky.addColorStop(0, '#252055');
  sky.addColorStop(0.67, '#854c85');
  sky.addColorStop(1, '#f78876');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, 170);
  const random = scatter(86);
  for (let i = 0; i < 80; i++) disc(g, random() * w, random() * 130, 0.7 + random() * 1.5, CREAM);
  glow(g, w - 154, 97, 140);
  disc(g, w - 154, 97, 57, '#fff0b2');
  for (let x = 0; x < w; x += 37) {
    const y = 112 + Math.floor(random() * 36);
    const fill = x % 2 ? '#3a285d' : DARK;
    box(g, x, y, 38, 166 - y, 1, fill);
    shape(g, fill, x - 6, y, x + 19, y - 12, x + 43, y);
    for (let i = 0; i < 3; i++) {
      if (random() > 0.3) box(g, x + 4 + i * 11, y + 4, 6, 7, 1, i % 2 ? FLAME : '#ffdb78');
    }
  }
  g.save();
  g.translate(0, 159);
  water(g, w, 190, 0.9);
  for (let i = 0; i < 23; i++) {
    const x = w - 154 + random() * 48 - 24;
    const n = (80 - i * 3) * random();
    line(g, '#ffd49c85', 2, x - n, 5 + 4 * i, x + n, 5 + 4 * i);
  }
  for (const [x, y, k] of [
    [76, 113, 0.64],
    [133, 119, 1.25],
    [202, 106, 0.88],
  ]) {
    g.save();
    g.translate(x, y);
    lantern(g, k);
    g.restore();
  }
  g.restore();
}

// Painted once per hole. Scenery faces the player however the board is turned.
import { box, CREAM, CORAL, disc, ellipse, INK, line, scatter, shape, SUN, TAU, upright, type G } from './brush.ts';
import { H, W, type Hole } from './course.ts';
import type { View } from '../../kit/canvas/view.ts';

function palm(g: G, x: number, y: number, k: number) {
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  ellipse(g, 7, 1, 23, 6, '#b7804755');
  line(g, '#73462f', 8, 0, 0, 3, -18, 1, -37, -4, -50);
  line(g, '#cf8041', 3, -2, -1, 1, -18, -1, -37, -6, -49);
  g.translate(-5, -49);
  for (const a of [-2.98, -2.41, -1.71, -0.96, -0.22, 0.49, 2.57]) {
    g.save();
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 1);
    g.quadraticCurveTo(14, -19, 39, 4);
    g.quadraticCurveTo(21, 2, 9, 7);
    g.closePath();
    g.fillStyle = '#0c6f53';
    g.fill();
    g.beginPath();
    g.moveTo(0, 1);
    g.quadraticCurveTo(14, -19, 39, 4);
    g.quadraticCurveTo(16, -5, 0, 1);
    g.fillStyle = a < -0.3 ? '#a6d348' : '#55bd60';
    g.fill();
    g.restore();
  }
  disc(g, 0, 6, 5, '#75482e');
  disc(g, 6, 2, 4, '#995c34');
  g.restore();
}

function shore(g: G) {
  ellipse(g, 0, 0, 88, 44, '#90f1d566');
  ellipse(g, 0, 0, 74, 37, '#d8fff2');
  ellipse(g, -2, -2, 69, 33, '#ecac5c');
  ellipse(g, -3, -6, 68, 30, '#ffe49a');
  for (const [x, y] of [
    [-35, 5],
    [20, 11],
    [44, 5],
    [-43, -13],
    [33, -13],
  ]) {
    ellipse(g, x, y, 5, 2, '#efb868');
    ellipse(g, x + 6, y + 3, 2, 1, '#f6bc6a');
  }
}

export function beacon(g: G) {
  shore(g);
  ellipse(g, -4, -9, 57, 18, '#77b852');
  palm(g, -37, -9, 0.81);
  g.translate(11, -6);
  ellipse(g, 13, 2, 33, 9, '#465b3d77');
  box(g, -29, -12, 58, 16, 5, INK);
  shape(g, INK, -23, -9, -15, -85, 15, -85, 24, -9);
  shape(g, CREAM, -19, -11, -12, -85, 12, -85, 20, -11);
  shape(g, CORAL, -17, -36, -15, -57, 15, -57, 18, -36);
  shape(g, '#88463240', 10, -11, 4, -81, 12, -81, 20, -11);
  box(g, -25, -85, 50, 8, 3, INK);
  box(g, -14, -107, 28, 25, 2, INK);
  box(g, -10, -103, 20, 17, 1, SUN);
  box(g, -8, -102, 7, 15, 1, CREAM);
  shape(g, INK, -23, -104, 0, -124, 23, -104);
  shape(g, CORAL, -17, -107, 0, -121, 17, -107);
  line(g, INK, 3, 0, -123, 0, -132);
  disc(g, 0, -133, 4, SUN);
  box(g, -6, -31, 13, 24, 6, INK);
  box(g, -6, -72, 11, 11, 5, INK);
  for (let i = 0; i < 4; i++) {
    const x = i * 7 - 42;
    disc(g, x, 0, 6, '#326f50');
    disc(g, x, -4, 5, '#66b74c');
  }
}

export function skiff(g: G) {
  ellipse(g, 4, 3, 48, 11, '#00697888');
  shape(g, INK, -45, -16, 49, -16, 35, 1, -32, 1);
  shape(g, '#ff7660', -39, -13, 42, -13, 33, -4, -30, -4);
  line(g, CREAM, 3, -40, -15, 46, -15);
  line(g, INK, 3, -2, -17, -2, -87);
  shape(g, CREAM, -6, -25, -44, -25, -6, -78);
  shape(g, '#d6ebdf', -6, -25, -44, -25, -14, -34);
  shape(g, SUN, 3, -22, 40, -22, 3, -76);
  shape(g, '#ffaa39', 3, -38, 29, -38, 20, -51, 3, -51);
  shape(g, CORAL, -1, -88, -1, -77, -24, -83);
}

function parasol(g: G, x: number, y: number, c: string) {
  ellipse(g, x + 5, y + 7, 19, 13, '#99653166');
  g.save();
  g.translate(x, y);
  g.scale(1, 0.72);
  for (let i = 0; i < 10; i++) {
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 20, (i * TAU) / 10, ((i + 1) * TAU) / 10 + 0.01);
    g.fillStyle = i % 2 ? CREAM : c;
    g.fill();
  }
  disc(g, 0, 0, 3, INK);
  g.restore();
}
function beach(g: G) {
  shore(g);
  palm(g, 16, -8, 1);
  palm(g, 41, 2, 0.68);
  parasol(g, -30, -8, CORAL);
  parasol(g, -3, 5, '#229ad1');
}

/** Keep the island props beyond the banks, including when upright on a phone. */
export function free(h: Hole, x: number, y: number, r: number) {
  return h.route.slice(1).every((p, i) => {
    const a = h.route[i],
      dx = p.x - a.x,
      dy = p.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - a.x - t * dx, y - a.y - t * dy) > h.width / 2 + r;
  });
}

export function sea(g: G, w: number, h: number, view: View, hole: Hole) {
  g.save();
  g.resetTransform();
  const deep = g.createLinearGradient(0, 0, w * 0.25, h);
  deep.addColorStop(0, '#137fa2');
  deep.addColorStop(0.56, '#12b0ba');
  deep.addColorStop(1, '#087f9c');
  g.fillStyle = deep;
  g.fillRect(0, 0, w, h);
  const random = scatter(9087);
  g.lineCap = 'round';
  const k = view.k;
  for (let i = 0; i < 250; i++) {
    const x = random() * w,
      y = random() * h;
    const n = (6 + random() ** 2 * 42) * k;
    if (i % 6 === 0) ellipse(g, x, y, n * 2, n * 0.67, '#a4fff211');
    line(g, i % 3 ? '#99fff342' : '#08678844', k * (1 + random() * 3), x, y, x + n, y);
    if (i % 4 === 0) line(g, '#e5fff88c', k * 1.9, x + 8 * k, y + 7 * k, x + n * 0.4 + 10 * k, y + 7 * k);
  }
  g.restore();
  const turned = view.turned;
  const high = turned ? 104 : 134;
  const candidates = [
    [W - 133, H - 54],
    [126, high],
    [W - 124, high],
    [135, H - 61],
    [W / 2, H - 42],
    [W / 2, high - 15],
  ];
  let placed = 0;
  for (const [x, y] of candidates) {
    const k = placed === 0 ? 0.89 : placed === 1 ? 0.87 : 0.83;
    const draw = [beacon, skiff, beach][placed];
    if (!draw) break;
    const lift = placed === 0 ? 45 : 26;
    if (!free(hole, x - (turned ? lift : 0), y - (turned ? 0 : lift), placed === 0 ? 100 : 77)) continue;
    upright(g, x, y, turned, () => {
      g.scale(k, k);
      draw(g);
    });
    placed++;
  }
}

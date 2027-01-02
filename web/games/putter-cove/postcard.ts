// A souvenir drawn entirely from the finished round on this device.
import { COLORS } from '../../shared/protocol.ts';
import { ranked } from '../../kit/match/standings.ts';
import { box, CREAM, disc, ellipse, INK, line, scatter, SUN, type G } from './brush.ts';
import { numberAt, type Course } from './courses.ts';
import { nightSky } from './lanterns.ts';
import { H, MISS, W, type Hole } from './course.ts';
import { green, flag } from './green.ts';
import { beacon, skiff } from './harbor.ts';
import type { Player } from './rules.ts';
import { relative } from './score.ts';

function coast(g: G, w: number) {
  const sky = g.createLinearGradient(0, 0, 0, 166);
  sky.addColorStop(0, '#64d8eb');
  sky.addColorStop(1, '#fff3b0');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, 168);
  disc(g, w - 158, 128, 91, '#ffae53');
  disc(g, w - 158, 128, 82, SUN);
  for (const [x, y, k] of [
    [-14, 61, 1],
    [w - 73, 60, 0.65],
    [w - 330, 41, 0.7],
  ]) {
    ellipse(g, x, y, 58 * k, 9 * k, CREAM);
    disc(g, x - 14 * k, y - 11 * k, 16 * k, CREAM);
    disc(g, x + 10 * k, y - 14 * k, 21 * k, CREAM);
  }
  const water = g.createLinearGradient(0, 154, 0, 340);
  water.addColorStop(0, '#27cccd');
  water.addColorStop(1, '#08798c');
  g.fillStyle = water;
  g.fillRect(0, 154, w, 195);
  const rnd = scatter(w);
  for (let i = 0; i < 180; i++) {
    const x = rnd() * w,
      y = 159 + rnd() * 175;
    line(g, '#70fff266', 3, x, y, x + 6 + 28 * rnd(), y);
  }
  g.save();
  g.translate(w - 139, 179);
  beacon(g);
  g.restore();
  g.save();
  g.translate(138, 279);
  g.scale(1.3, 1.3);
  skiff(g);
  g.restore();
}

/** Each column is the green that was played. Keep its flag upright. */
function miniature(g: G, hole: Hole, n: number, x: number, night: boolean) {
  g.save();
  g.translate(x, 241);
  g.rotate(Math.PI / 2);
  g.scale(0.12, 0.12);
  g.translate(-W / 2, -H / 2);
  green(g, hole, true, night);
  flag(g, hole, true, n, 0);
  g.restore();
}

export function postcard(players: Player[], name: (id: number) => string, course: Course) {
  const holes = course.holes.slice(0, players[0].card.length);
  const par = holes.reduce((sum, h) => sum + h.par, 0);
  const single = holes.length === 1;
  const w = 546 + Math.max(3, holes.length) * 74;
  const row = 55,
    grid = 395,
    bottom = grid + row * players.length;
  const h = bottom + 85;
  const paper = document.createElement('canvas');
  paper.width = w * 2;
  paper.height = h * 2;
  const g = paper.getContext('2d')!;
  g.scale(2, 2);
  const css = getComputedStyle(document.body);
  const body = css.getPropertyValue('--body');
  const display = css.getPropertyValue('--display');
  function print(t: string | number, x: number, y: number, size = 25, color = INK, width = w, left = false) {
    g.fillStyle = color;
    g.font = '800 ' + size + 'px ' + body;
    g.textBaseline = 'middle';
    g.textAlign = left ? 'left' : 'center';
    g.fillText(String(t), x, y, width);
  }
  box(g, 0, 0, w, h, 0, CREAM);
  g.save();
  g.beginPath();
  g.roundRect(18, 18, w - 36, 323, 23);
  g.clip();
  if (course.night) nightSky(g, w);
  else coast(g, w);
  g.font = '400 68px ' + display;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 11;
  g.strokeStyle = CREAM;
  g.strokeText('Putter Cove', 62, 84);
  g.fillStyle = INK;
  g.fillText('Putter Cove', 62, 84);
  box(g, 63, 133, 287, 43, 22, INK);
  const label = single ? 'Hole ' + numberAt(course, 0) : holes.length + ' holes';
  print(label + '  ·  Par ' + par, 206, 155, 24, CREAM);
  if (course.night) print(course.name, 85, 197, 24, CREAM, 190, true);
  const col = (i: number) => (single ? 419 : 328 + i * 74);
  holes.forEach((hole, i) => {
    const n = numberAt(course, i);
    if (single) {
      g.save();
      g.translate(col(i), 239);
      g.scale(0.23, 0.23);
      g.translate(-W / 2, -H / 2);
      green(g, hole, false, course.night);
      flag(g, hole, false, n, 0);
      g.restore();
      print(hole.name, col(i), 318, 23, CREAM, 287);
      return;
    }
    miniature(g, hole, n, col(i), course.night);
    print(n, col(i), 319, 22, CREAM);
  });
  print(single ? 'Player' : 'Hole', 55, 319, 22, CREAM, 125, true);
  if (!single) print('Total', w - 147, 319, 22, CREAM);
  print('±', w - 68, 319, 25, CREAM);
  g.restore();
  print('Par', 55, 368, 22, INK, 150, true);
  holes.forEach((hole, i) => print(hole.par, col(i), 368, 21));
  if (!single) print(par, w - 147, 368, 22);
  const sorted = ranked(players, p => -p.score);
  sorted.forEach((p, i) => {
    const y = grid + row * i;
    const win = p.score === sorted[0].score;
    box(g, 25, y, w - 50, row - 3, 12, win ? '#ffe193' : i % 2 ? '#f4e8c1' : '#fff2d7');
    const cy = y + row / 2;
    disc(g, 57, cy - 1, 14, INK);
    disc(g, 57, cy - 1, 11, COLORS[p.color]);
    print(name(p.id), 86, cy, 24, INK, 198, true);
    p.card.forEach((n, j) => {
      const x = col(j);
      const good = n < holes[j].par;
      if (good) disc(g, x, cy - 1, 21, '#0c7962');
      print(n, x, cy, 24, good ? CREAM : n === MISS ? '#af3224' : INK);
    });
    if (!single) print(p.score, w - 147, cy, 28);
    print(relative(p, holes), w - 68, cy, 23);
  });
  print('Under par', 79, bottom + 37, 20, '#0c7962', 161, true);
  disc(g, 55, bottom + 36, 12, '#0c7962');
  print('E is even par', 215, bottom + 37, 20, INK, 145, true);
  print('Bonus Room', w - 107, bottom + 37, 22);
  return paper;
}

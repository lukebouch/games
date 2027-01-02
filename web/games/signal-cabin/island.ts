import { seeded } from '../../kit/math.ts';
import type { View } from '../../kit/canvas/view.ts';
import { INK, GOLD, oval, line, polygon, round, upright, type G } from './paint.ts';
import { boat, cottage, fir } from './village.ts';
import { along, LINES, type Track } from './tracks.ts';

const BEACH = `M-19 108 Q-9 17 55 10 Q104 -10 164 9 T302 15 Q341 10 381 36 Q447 46 466 14
Q492 -6 553 6 Q586 8 645 38 Q703 45 741 8 Q792 -38 846 7 Q866 20 939 3
Q1004 -2 1011 61 Q1033 117 998 160 Q985 186 1022 227 Q1038 267 976 306
Q946 320 947 344 Q949 382 986 396 Q1048 438 1000 504 Q979 550 1004 574
Q1036 665 965 691 Q918 725 836 682 Q792 659 734 686 Q634 733 560 665 Q530 633 491 663
Q396 726 349 676 Q305 632 250 679 Q206 719 152 691 Q125 679 76 700
Q-17 725 -16 621 Q-25 572 13 538 Q19 507 -12 488 Q-50 422 31 392 Q122 362 85 332
Q65 314 12 303 Q-43 288 -9 214 Q29 178 -19 108Z`;

function sea(g: G, w: number, h: number, view: View) {
  const a = view.world({ x: 0, y: 0 }),
    b = view.world({ x: w, y: h });
  const x = Math.min(a.x, b.x),
    y = Math.min(a.y, b.y);
  const width = Math.abs(b.x - a.x),
    height = Math.abs(b.y - a.y);
  const water = g.createLinearGradient(x, y, x + width * 0.25, y + height);
  water.addColorStop(0, '#359aab');
  water.addColorStop(0.53, '#63c5c2');
  water.addColorStop(1, '#257c96');
  g.fillStyle = water;
  g.fillRect(x - 1, y - 1, width + 2, height + 2);
  const roll = seeded(991);
  for (let i = 0; i < 900; i++) {
    const u = x + roll() * width,
      v = y + roll() * height;
    upright(g, u, v, view.turned, () => {
      round(g, 0, 0, 6 + roll() * 30, 1 + roll() * 2, 2, roll() < 0.5 ? '#f2ffd854' : '#236e811f');
    });
  }
  for (const [u, v] of [
    [-102, 445],
    [1080, 208],
    [444, -76],
    [659, 810],
  ])
    upright(g, u, v, view.turned, () => boat(g));
}

function island(g: G) {
  const coast = new Path2D(BEACH);
  g.lineJoin = 'round';
  for (const [width, color] of [
    [110, '#57d5cf80'],
    [75, '#8edccc'],
    [56, '#ddf7d8'],
    [46, '#ac7342'],
    [39, '#f3c077'],
    [26, '#ffe2a0'],
    [9, '#729952'],
  ] as const) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke(coast);
  }
  g.save();
  g.clip(coast);
  g.fillStyle = '#bcd973';
  g.fill(coast);
  const random = seeded(1742);
  for (let i = 0; i < 113; i++)
    oval(
      g,
      random() * 1040 - 20,
      random() * 740 - 20,
      35 + random() * 80,
      25 + random() * 35,
      random() < 0.45 ? '#88bb5947' : '#f3e47838',
    );
  for (let i = 0; i < 1250; i++) {
    const x = random() * 1020,
      y = random() * 700;
    if (i % 4 === 0) {
      line(g, '#8dba4d', 2, x, y, x - 2, y - 5);
      line(g, '#8dba4d', 2, x + 1, y - 1, x + 4, y - 4);
    } else oval(g, x, y, 3, 1.5, i % 3 ? '#e9ea878f' : '#97ba5599');
  }
  // A brook with two timber trestles and a dock on the south bank.
  const creek = new Path2D('M-80 357 C56 334 185 422 287 384 S425 397 503 461 Q567 506 562 602 T584 743');
  g.lineCap = 'round';
  for (const [width, c] of [
    [40, '#84a84f'],
    [33, '#e7c780'],
    [26, '#69c9bc'],
    [18, '#5cb9b6'],
  ] as const) {
    g.lineWidth = width;
    g.strokeStyle = c;
    g.stroke(creek);
  }
  g.restore();
}

function fields(g: G, x: number, y: number, angle: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  round(g, -52, -37, 104, 74, 12, '#b58b46');
  for (let i = 0; i < 7; i++) round(g, -49, -34 + i * 10, 98, 7, 4, i % 2 ? '#edb744' : '#ffcf54');
  for (const u of [-52, 52]) {
    line(g, '#8c703d', 3, u, -35, u, 35);
    for (let i = -32; i <= 32; i += 16) round(g, u - 2, i - 5, 5, 10, 1, '#ffdf8b');
  }
  g.restore();
}

function woods(g: G, turned: boolean) {
  const random = seeded(965);
  for (const [x, y, n, r] of [
    [105, 167, 8, 36],
    [54, 498, 4, 20],
    [110, 539, 5, 25],
    [876, 181, 4, 18],
    [341, 47, 12, 42],
    [605, 49, 9, 45],
    [278, 295, 5, 23],
    [689, 315, 6, 27],
    [910, 350, 10, 29],
    [471, 644, 7, 22],
    [270, 634, 10, 37],
    [811, 379, 8, 20],
    [202, 508, 7, 22],
    [620, 474, 5, 22],
    [364, 250, 5, 19],
    [413, 472, 4, 25],
    [931, 530, 4, 26],
    [763, 652, 8, 27],
    [595, 659, 5, 30],
  ]) {
    const trees = Array.from({ length: n }, () => ({ x: x + (random() * 2 - 1) * r, y: y + (random() * 2 - 1) * r }));
    trees.sort((a, b) => (turned ? a.x - b.x : a.y - b.y));
    for (const p of trees) upright(g, p.x, p.y, turned, () => fir(g, 22 + random() * 25, Math.floor(random() * 3)));
  }
}

function village(g: G, turned: boolean) {
  fields(g, 288, 54, 0.2);
  fields(g, 797, 303, -0.18);
  fields(g, 143, 309, 0.12);
  fields(g, 666, 624, -0.2);
  for (const [x, y, color] of [
    [156, 445, '#cd4734'],
    [186, 393, '#3d8097'],
    [603, 219, '#cd4734'],
    [646, 244, '#db6736'],
    [145, 242, '#5a7299'],
    [875, 483, '#e0773c'],
    [436, 508, '#338777'],
    [484, 525, '#c65032'],
  ] as const) {
    upright(g, x, y, turned, () => cottage(g, color, 0.8));
  }
  woods(g, turned);
}

export function rail(g: G, l: Track, color: string, width: number, limit = l.length) {
  g.beginPath();
  for (const p of l.samples) {
    if (p.at > limit) break;
    g.lineTo(p.x, p.y);
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

function tracks(g: G) {
  g.lineCap = 'round';
  for (const [to, at] of [
    [6, 0.41],
    [4, 0.33],
  ]) {
    const l = LINES.find(r => r.to === to)!;
    const p = along(l, l.length * at);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.angle);
    round(g, -46, -24, 92, 48, 2, '#594b39');
    for (let i = -5; i <= 5; i++) {
      round(g, i * 8 - 3.5, -22, 7, 44, 1, '#b27b4a');
    }
    for (const v of [-20, 20]) line(g, '#e7b978', 3, -46, v, 46, v);
    g.restore();
  }
  for (const l of LINES) rail(g, l, '#72573946', 32);
  for (const l of LINES) rail(g, l, '#e6c682', 26);
  for (const l of LINES) {
    for (let d = 3; d < l.length; d += 10) {
      const { x, y, angle } = along(l, d);
      const dx = Math.sin(angle) * 10,
        dy = Math.cos(angle) * 10;
      line(g, '#845538', 5, x - dx, y + dy, x + dx, y - dy);
    }
  }
  for (const l of LINES) rail(g, l, '#4e4740', 15);
  for (const l of LINES) rail(g, l, '#eee4bc', 11);
  for (const l of LINES) rail(g, l, '#745444', 7);
  // Arrows along the loop make the direction visible before a train appears.
  for (const l of LINES.filter(a => a.to < 8 && a.to % 2 === 0 && a.to > 0)) {
    for (const d of [0.32, 0.68]) {
      const p = along(l, d * l.length);
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.angle);
      polygon(g, '#fffbda', -9, -10, 7, 0, -9, 10, -3, 0);
      g.restore();
    }
  }
}

function depot(g: G) {
  g.save();
  g.translate(500, 111);
  oval(g, 2, 9, 60, 32, '#62463250');
  round(g, -39, -29, 78, 58, 9, INK);
  round(g, -33, -26, 66, 51, 6, '#b14e2f');
  for (let j = -24; j <= 24; j += 8) line(g, '#e57441', 4, -34, j, 34, j);
  round(g, -38, -3, 76, 6, 2, '#ffbd71');
  round(g, 12, -20, 11, 10, 2, '#743e2a');
  round(g, 11, -23, 13, 10, 2, '#f4b56e');
  round(g, 14, -21, 7, 6, 1, INK);
  line(g, GOLD, 4, -33, -25, -33, 24);
  g.restore();
}

/** Repaint only when the screen turns or changes size. */
export function landscape(g: G, w: number, h: number, view: View) {
  sea(g, w, h, view);
  island(g);
  village(g, view.turned);
  tracks(g);
  depot(g);
}

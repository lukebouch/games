import { seeded } from '../../kit/math.ts';
import { arc, oval, paint, shape, TAU, type Pen } from './brush.ts';
import { colors, type Palette } from './places.ts';
import { middle, width, type Route } from './river.ts';

const TILE = 18;
const HALF = 32;

/** The scroll moves continuously. Keep just the illustrated strips in sight,
 * with a gutter to make seams invisible through fractional zoom and rotation. */
export class Banks {
  private strips = new Map<number, HTMLCanvasElement>();
  private zoom = 0;
  draw(g: Pen, r: Route, near: number, far: number, scale: number) {
    const zoom = Math.min(34, Math.max(10, Math.ceil(scale / 4) * 4));
    if (zoom !== this.zoom) {
      this.strips.clear();
      this.zoom = zoom;
    }
    const first = Math.floor(near / TILE),
      last = Math.floor(far / TILE);
    for (const key of this.strips.keys()) if (key < first || key > last) this.strips.delete(key);
    for (let k = first; k <= last; k++) {
      let tile = this.strips.get(k);
      if (!tile) {
        tile = document.createElement('canvas');
        tile.width = HALF * 2 * zoom;
        tile.height = (TILE + 2) * zoom;
        const pen = tile.getContext('2d', { alpha: false })!;
        pen.scale(zoom, zoom);
        pen.translate(HALF, k * TILE + TILE + 1);
        paintStrip(pen, r, k * TILE - 1, k * TILE + TILE + 1);
        this.strips.set(k, tile);
      }
      const overlap = 1 / zoom;
      g.drawImage(
        tile,
        0,
        zoom - 1,
        tile.width,
        TILE * zoom + 2,
        -HALF,
        -(k + 1) * TILE - overlap,
        HALF * 2,
        TILE + 2 * overlap,
      );
    }
  }
}

function paintStrip(g: Pen, r: Route, lo: number, hi: number) {
  const p = colors[r.river];
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.fillStyle = p.deep;
  g.fillRect(-HALF, -hi, 2 * HALF, hi - lo);
  for (const side of [-1, 1]) {
    const shore = (d: number) => middle(r, d) + side * width(r, d);
    const band = (away: number, rough: number, color: string) => {
      g.beginPath();
      g.moveTo(side * HALF, -lo);
      for (let i = lo * 4; i <= hi * 4; i++) {
        const d = i / 4;
        const n = 0.36 * Math.sin(1.17 * d + side) + 0.21 * Math.sin(2.36 * d + side) + 0.13 * Math.sin(4.71 * d);
        g.lineTo(shore(d) + side * (away + n * rough), -d);
      }
      g.lineTo(side * HALF, -hi);
      paint(g, color);
    };
    band(-7.7, 2.1, p.stream);
    band(-5.5, 1.9, p.water);
    band(-2.6, 1.25, p.shallow);
    band(-0.75, 0.55, p.lip);
    band(-0.16, 0.32, '#f0ffeac7');
    band(0.04, 0.35, p.shore);
    band(0.34, 0.45, p.sand);
    band(1.65, 0.74, p.turf);
    band(2.15, 0.96, p.ground);

    for (let i = Math.floor(lo) - 3; i <= hi + 3; i++) {
      const random = seeded(714055 + i * 1741 + side * 527 + r.seed);
      for (let j = 0; j < 7; j++) {
        const d = i + random(),
          x = shore(d) - side * (1 + random() * 7.7);
        oval(g, x, -d, 0.06 + random() * 0.16, 0.13 + random() * 0.48, j % 3 ? '#e3f9d515' : '#02375b13');
      }
      const d = i + random();
      const x = shore(d) + side * (0.65 + 0.73 * random());
      for (let j = 0; j < 4; j++) {
        const u = x + random() - 0.5,
          y = -d + random() - 0.5;
        const a = 0.05 + 0.15 * random();
        oval(g, u, y, a, a * 0.67, p.shore);
        oval(g, u, y - a * 0.35, a * 0.9, a * 0.55, j % 2 ? '#fff1ba99' : p.sand);
      }
      if (random() < 0.42) {
        for (let j = 0; j < 8; j++) {
          const a = side * (0.7 - random() * 1.5);
          oval(
            g,
            shore(d) + side * 1.76 + a * 0.5,
            -d + random(),
            0.08,
            0.28,
            j % 3 ? p.shade : p.turf,
            undefined,
            0,
            a,
          );
        }
      }
      if (random() < 0.38) {
        const fx = shore(d) + side * (random() * 2 + 1.8);
        for (let k = 0; k < 6; k++) oval(g, fx + random(), -d + random(), 0.095, 0.095, p.flowers[k % 3]);
      }
    }

    // Rows are anchored to the river, independent of tile boundaries.
    for (let row = Math.ceil((hi + 5) / 2); row >= Math.floor((lo - 5) / 2); row--) {
      const random = seeded(row * 14282 + side * 31 + r.seed);
      for (let col = 0; col < 8; col++) {
        const d = row * 2 + random() * 1.7;
        const x = shore(d) + side * (3.8 + 2.8 * col + random() * 1.45);
        if (Math.abs(x) > HALF + 3 || random() < 0.22) continue;
        const radius = 1 + random() * 1.22;
        oval(g, x + 0.3, -d + 0.6, radius * 1.06, radius * 0.98, p.shade);
        tree(g, x, -d, radius, p, random, r.river === 1);
      }
    }
  }
}

function tree(g: Pen, x: number, y: number, size: number, p: Palette, random: () => number, round: boolean) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  const start = 1 + Math.floor(random() * 2);
  if (round) {
    oval(g, 0, 0, 1, 1, p.trees[0]);
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      const u = 0.55 * Math.cos(a),
        v = 0.5 * Math.sin(a);
      oval(g, u, v, 0.53, 0.55, p.trees[start]);
      oval(g, u - 0.06, v - 0.16, 0.5, 0.45, p.trees[start + 1]);
    }
    oval(g, -0.12, -0.32, 0.73, 0.62, p.trees[start + 1]);
    oval(g, -0.26, -0.42, 0.48, 0.36, p.trees[start + 2]);
  } else {
    const phase = random() * TAU;
    for (let layer = 0; layer < 4; layer++) {
      const points: number[] = [];
      for (let i = 0; i < 22; i++) {
        const a = (i * TAU) / 22 + phase + layer * 0.34;
        const r = (1 - layer * 0.22) * (i % 2 ? 0.61 : 0.85 + random() * 0.29);
        points.push(Math.cos(a) * r - layer * 0.045, Math.sin(a) * r - layer * 0.11);
      }
      shape(g, points, p.trees[layer ? layer - 1 + start : 0]);
    }
  }
  g.restore();
}

export function boulder(g: Pen, p: Palette) {
  oval(g, 0.12, 0.24, 1.15, 1.16, '#062d4c5c');
  oval(g, 0, 0.28, 1, 0.94, p.stone[0]);
  shape(
    g,
    [-1, 0.1, -0.86, -0.65, -0.36, -0.97, 0.42, -0.86, 0.92, -0.36, 1, 0.28, 0.42, 0.81, -0.46, 0.78],
    p.stone[1],
  );
  shape(g, [-1, 0.1, -0.86, -0.65, -0.36, -0.97, 0.42, -0.86, 0.92, -0.36, 0.43, 0.22, -0.25, 0.38], p.stone[2]);
  shape(g, [-0.87, -0.63, -0.36, -0.97, 0.42, -0.86, 0.6, -0.64, -0.26, -0.74, -0.67, -0.42], p.stone[3]);
  shape(g, [0.43, 0.22, 0.24, -0.07, 0.31, -0.35], '', p.stone[1], 0.055);
  arc(g, 0, 0.03, 1.13, 0.19, 2.86, '#e0fff0', 0.11);
  arc(g, 0, 0.03, 1.32, 0.72, 2.32, '#a9fced', 0.06);
}

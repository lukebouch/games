// What stands still on the board: the floor, and the walls until they are blown up. Each is painted once on a canvas of
// its own, as big as the map, and that is what every frame shows. A view that follows a tank only moves it about.
import { paintCrate, paintFloor, paintSteel } from './board.ts';
import type { Grid } from './grid.ts';
import { BOX, FLOOR, RIM, type Vec } from './rules.ts';
import { View } from '../../kit/canvas/view.ts';

type Ctx = CanvasRenderingContext2D;

export class Ground {
  private readonly floor = new Layer(RIM + 0.1);
  private readonly walls = new Layer(0);
  /** The squares as they are painted on `walls`. */
  private painted: number[] = [];

  /** All of it is painted again next time. */
  forget() {
    this.floor.at = this.walls.at = null;
  }

  /** Lets go of the memory now. iOS allows a page only so much for canvases, and is slow to notice they are unused. */
  close() {
    this.floor.close();
    this.walls.close();
  }

  /** `off` is the shake, in whole pixels so that nothing blurs. */
  drawFloor(g: Ctx, eye: View, off: Vec, grid: Grid) {
    const { floor } = this;
    const paint = (to: Ctx) => paintFloor(to, grid.W, grid.H);
    if (!floor.g) return paint(g);
    if (floor.fit(eye, grid)) paint(floor.g);
    floor.show(g, eye, off);
  }

  drawWalls(g: Ctx, eye: View, off: Vec, grid: Grid, map: number[]) {
    const { walls, painted } = this;
    if (!walls.g) return paintWalls(g, grid, map);
    const changed: number[] = [];
    map.forEach((v, c) => {
      if (v !== painted[c]) changed.push(c);
    });
    // A square is painted along with those around it, so past this many it is less work to paint them all.
    if (changed.length > map.length / 9) walls.at = null;
    if (walls.fit(eye, grid)) paintWalls(walls.g, grid, map);
    else for (const c of changed) this.repaint(c, grid, map);
    if (changed.length) this.painted = [...map];
    walls.show(g, eye, off);
  }

  /** One square of the walls. Those around it share the pixels along its edges, so they are painted there again too. */
  private repaint(c: number, grid: Grid, map: number[]) {
    const { g, at } = this.walls;
    if (!g || !at) return;
    const x = c % grid.W;
    const y = Math.floor(c / grid.W);
    const from = at.at(x, y);
    const to = at.at(x + 1, y + 1);
    const left = Math.floor(from.x);
    const top = Math.floor(from.y);
    const size = [Math.ceil(to.x) - left, Math.ceil(to.y) - top] as const;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath();
    g.rect(left, top, ...size);
    g.clip();
    g.clearRect(left, top, ...size);
    at.apply(g);
    paintWalls(g, grid, map, [x - 1, y - 1, x + 1, y + 1]);
    g.restore();
  }
}

/** The walls of a map, or only of the squares from one to another. */
function paintWalls(g: Ctx, { W, H }: Grid, map: number[], [x0, y0, x1, y1] = [0, 0, W - 1, H - 1]) {
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      const v = map[y * W + x];
      if (v === BOX) paintCrate(g, x, y);
      else if (v !== FLOOR) paintSteel(g, x, y);
    }
  }
}

/** A canvas as big as a map, and `past` squares around it. */
class Layer {
  /** How the map was seen when it was painted, from the canvas's corner. Nothing if it has to be painted again. */
  at: View | null = null;
  private readonly cv = document.createElement('canvas');
  private readonly ctx = this.cv.getContext('2d');
  private readonly past: number;

  constructor(past: number) {
    this.past = past;
    // It comes back empty after the graphics card was lost.
    this.cv.addEventListener('contextrestored', () => (this.at = null));
  }

  /** Nothing while it can't be painted on, such as when there is no memory left for it. */
  get g() {
    return this.ctx?.isContextLost?.() ? null : this.ctx;
  }

  close() {
    this.cv.width = this.cv.height = 0;
    this.at = null;
  }

  /**
   * Fits it to how the map is seen now. True if it is empty and has to be painted. Where the view is doesn't matter,
   * but for the part of a pixel it is off by, which is painted in so that it can be shown pixel for pixel.
   */
  fit({ k, x, y }: View, { W, H }: Grid) {
    const { cv, ctx, at } = this;
    const edge = this.edge(k);
    const next = new View(k, edge + x - Math.floor(x), edge + y - Math.floor(y));
    const w = Math.ceil(W * k) + edge * 2 + 1;
    const h = Math.ceil(H * k) + edge * 2 + 1;
    const fits = cv.width === w && cv.height === h;
    if (at && fits && at.k === k && at.x === next.x && at.y === next.y) return false;
    if (!fits) {
      cv.width = w;
      cv.height = h;
    }
    ctx?.setTransform(1, 0, 0, 1, 0, 0);
    ctx?.clearRect(0, 0, w, h);
    if (ctx) next.apply(ctx);
    this.at = next;
    return true;
  }

  show(g: Ctx, { k, x, y }: View, off: Vec) {
    const edge = this.edge(k);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.cv, Math.floor(x) - edge + off.x, Math.floor(y) - edge + off.y);
    g.restore();
  }

  /** Whole pixels around the map. */
  private edge(k: number) {
    return Math.ceil(this.past * k);
  }
}

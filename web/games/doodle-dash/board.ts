// The canvas: what the server says is drawn on it, and what you are drawing, put there at once.
import type { Brush } from './brush.ts';
import { CanvasSync, clearCanvas, drawStrokeSegment } from './canvas.ts';
import { floodFill } from './fill.ts';
import { CANVAS_H, CANVAS_W, type Input, type View } from './rules.ts';
import { clamp } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';

/** How far the pointer goes before it counts, on the canvas. */
const STEP = 2.5;
/** What is drawn is sent this often in milliseconds, or once there are so many numbers, and so many at a time. */
const EVERY = 32;
const PLENTY = 24;
const MOST = 60;

type Point = [x: number, y: number];
type Does = { mayDraw(): boolean; send(i: Input): void; filled(): void; signal: AbortSignal };

export class Board {
  readonly canvas = el('canvas', 'dd-canvas');
  /** Set once there are buttons for it. */
  brush!: Brush;
  private readonly does: Does;
  private readonly g: CanvasRenderingContext2D;
  private readonly sync = new CanvasSync();
  private drawing = false;
  private stroke = 0;
  private last: Point | null = null;
  /** Drawn here, and not sent yet. */
  private unsent: number[] = [];
  private sentAt = 0;

  constructor(does: Does) {
    this.does = does;
    const { canvas } = this;
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    this.g = canvas.getContext('2d', { willReadFrequently: true })!;
    clearCanvas(this.g);
    const { signal } = does;
    canvas.addEventListener('pointerdown', e => this.press(e), { signal });
    canvas.addEventListener('pointermove', e => this.move(e), { signal });
    for (const event of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(event, () => this.finish(), { signal });
  }
  view(v: View) {
    this.sync.sync(this.g, v.draw, v.drawRev, this.drawing);
  }
  /** Lets go of the stroke, unsent. */
  drop() {
    this.drawing = false;
    this.last = null;
    this.unsent = [];
  }

  private press(e: PointerEvent) {
    if (!this.does.mayDraw() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const at = this.pointOf(e);
    if (this.brush.fills) {
      this.fill(at);
      return;
    }
    this.canvas.setPointerCapture(e.pointerId);
    this.drawing = true;
    this.stroke++;
    this.last = at;
    this.unsent = [...at];
    this.paint(at);
    this.flush(true);
  }
  private fill([x, y]: Point) {
    const c = this.brush.colour;
    floodFill(this.g, x, y, c);
    this.sync.markLocal();
    this.does.send({ a: 'fill', c, x, y });
    this.does.filled();
  }
  private move(e: PointerEvent) {
    if (!this.drawing || !this.does.mayDraw()) return;
    e.preventDefault();
    const at = this.pointOf(e);
    const { last } = this;
    if (last && Math.hypot(at[0] - last[0], at[1] - last[1]) < STEP) return;
    this.paint(last ? [...last, ...at] : at);
    this.unsent.push(...at);
    this.last = at;
    this.flush();
  }
  /** Send the end of a drag before an edit, even if the pointer is still down. */
  finish() {
    if (!this.drawing) return;
    this.drawing = false;
    this.last = null;
    this.flush(true);
  }
  private paint(points: number[]) {
    drawStrokeSegment(this.g, this.brush.colour, this.brush.width, points);
    this.sync.markLocal();
  }
  private flush(atOnce = false) {
    const { unsent, brush } = this;
    if (!unsent.length) return;
    const now = performance.now();
    if (!atOnce && now - this.sentAt < EVERY && unsent.length < PLENTY) return;
    while (unsent.length) {
      this.does.send({ a: 'draw', id: this.stroke, c: brush.colour, w: brush.width, p: unsent.splice(0, MOST) });
    }
    this.sentAt = now;
  }
  private pointOf(e: PointerEvent): Point {
    const r = this.canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / Math.max(1, r.width)) * CANVAS_W);
    const y = Math.round(((e.clientY - r.top) / Math.max(1, r.height)) * CANVAS_H);
    return [clamp(x, 0, CANVAS_W - 1), clamp(y, 0, CANVAS_H - 1)];
  }
}

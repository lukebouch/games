// Drawing on the canvas, and keeping it the same as what the server says is on it.
import { floodFill } from './fill.ts';
import { CANVAS_H, CANVAS_W, PALETTE, WIDTHS, type DrawOp } from './rules.ts';

export function clearCanvas(g: CanvasRenderingContext2D) {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

export function drawStrokeSegment(
  g: CanvasRenderingContext2D,
  colorIdx: number,
  widthIdx: number,
  pts: readonly number[],
  fromIdx = 0,
) {
  if (pts.length < 2) return;
  const color = PALETTE[colorIdx] ?? '#000000';
  const width = WIDTHS[widthIdx] ?? WIDTHS[1];
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  if (pts.length === 2) {
    g.beginPath();
    g.arc(pts[0], pts[1], width / 2, 0, Math.PI * 2);
    g.fill();
    g.restore();
    return;
  }

  const start = Math.max(0, fromIdx - 2);
  g.beginPath();
  g.moveTo(pts[start], pts[start + 1]);
  for (let i = start + 2; i < pts.length; i += 2) {
    g.lineTo(pts[i], pts[i + 1]);
  }
  g.stroke();
  g.restore();
}

export function drawOp(g: CanvasRenderingContext2D, op: DrawOp, fromPoint = 0) {
  if (op.t === 'f') floodFill(g, op.x, op.y, op.c);
  else drawStrokeSegment(g, op.c, op.w, op.p, fromPoint);
}

/** Incrementally keeps a canvas in sync with the server's DrawOp list. */
export class CanvasSync {
  private rev = -1;
  private count = 0;
  private lastOpId = -1;
  private lastPts = 0;
  private dirty = false;

  /** Call after drawing local optimistic strokes so the next server view reconciles cleanly if needed. */
  markLocal() {
    this.dirty = true;
  }

  sync(g: CanvasRenderingContext2D, ops: readonly DrawOp[], rev: number, hasLocalActive: boolean) {
    const { count } = this;
    const before = ops[count - 1];
    const startOver =
      rev !== this.rev ||
      ops.length < count ||
      (count > 0 && before?.id !== this.lastOpId) ||
      (this.dirty && !hasLocalActive);
    if (startOver) {
      clearCanvas(g);
      for (const op of ops) drawOp(g, op);
      this.rev = rev;
      this.dirty = false;
    } else {
      // The last one may have grown, and there may be more after it.
      if (before && pointsIn(before) > this.lastPts) drawOp(g, before, this.lastPts);
      for (const op of ops.slice(count)) drawOp(g, op);
    }
    const last = ops.at(-1);
    this.count = ops.length;
    this.lastOpId = last?.id ?? -1;
    this.lastPts = pointsIn(last);
  }
}
const pointsIn = (op: DrawOp | undefined) => (op?.t === 's' ? op.p.length : 0);

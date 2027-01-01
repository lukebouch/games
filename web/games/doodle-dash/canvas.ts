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

/**
 * The canvas right after one of the fills, the `nth` of them, with `count` ops drawn. Only fills are worth it: one is
 * slow to do again and never changes, where a stroke is quick and may still grow.
 */
type Picture = { id: number; count: number; nth: number; dots: ImageData };

/** Incrementally keeps a canvas in sync with the server's DrawOp list. */
export class CanvasSync {
  private rev = -1;
  private count = 0;
  private lastOpId = -1;
  private lastPts = 0;
  /** Something is on the canvas that the server hasn't said. */
  private dirty = false;
  /** A stroke was drawn bit by bit as it grew, whose edges come out a little darker than drawn in one go. */
  private pieced = false;
  /** Oldest first, to draw afresh from. */
  private pictures: Picture[] = [];

  /** Call after drawing local optimistic strokes so the next server view reconciles cleanly if needed. */
  markLocal() {
    this.dirty = true;
  }

  sync(g: CanvasRenderingContext2D, ops: readonly DrawOp[], rev: number, hasLocalActive: boolean) {
    const { count } = this;
    const before = ops[count - 1];
    const added = ops.slice(count);
    const grown = pointsIn(before) > this.lastPts;
    this.pieced ||= grown;
    const startOver =
      rev !== this.rev ||
      ops.length < count ||
      (count > 0 && before?.id !== this.lastOpId) ||
      // A fill goes by the edges of what is there, and its picture is kept, so it has to go on the drawing as it is.
      (this.dirty ? !hasLocalActive : this.pieced && added.some(op => op.t === 'f'));
    if (startOver) {
      this.redraw(g, ops);
      this.rev = rev;
    } else {
      // The last one may have grown, and there may be more after it.
      if (grown && before?.t === 's') drawStrokeSegment(g, before.c, before.w, before.p, this.lastPts);
      this.draw(g, ops, count);
    }
    const last = ops.at(-1);
    this.count = ops.length;
    this.lastOpId = last?.id ?? -1;
    this.lastPts = pointsIn(last);
  }

  /** Everything afresh, from the latest picture of what is still so. */
  private redraw(g: CanvasRenderingContext2D, ops: readonly DrawOp[]) {
    this.dirty = this.pieced = false;
    this.pictures = this.pictures.filter(p => ops[p.count - 1]?.id === p.id);
    const from = this.pictures.at(-1);
    if (from) g.putImageData(from.dots, 0, 0);
    else clearCanvas(g);
    this.draw(g, ops, from?.count ?? 0);
  }
  /** What comes after the first `count`. */
  private draw(g: CanvasRenderingContext2D, ops: readonly DrawOp[], count: number) {
    for (const op of ops.slice(count)) {
      count++;
      if (op.t === 's') {
        drawStrokeSegment(g, op.c, op.w, op.p);
        continue;
      }
      const dots = floodFill(g, op.x, op.y, op.c);
      if (this.dirty) continue;
      const nth = ops.slice(0, count).filter(o => o.t === 'f').length;
      this.pictures.push({ id: op.id, count, nth, dots });
      this.pictures = this.pictures.filter(p => nth - p.nth < reach(p.nth));
    }
  }
}
/**
 * For how many more fills the picture of the `nth` is kept: 2 for every odd one, 4 for every other even one, 8 for
 * every other one of the rest, and so on. That keeps 8 at most, at 2 MB each. Undoing the last fill does none again, and
 * going back further does fewer than twice as many again as were undone.
 */
const reach = (nth: number) => 2 * (nth & -nth);
const pointsIn = (op: DrawOp | undefined) => (op?.t === 's' ? op.p.length : 0);

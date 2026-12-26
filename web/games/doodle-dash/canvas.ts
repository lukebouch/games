import { CANVAS_H, CANVAS_W, PALETTE, WIDTHS, type DrawOp } from './rules.ts';

function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PALETTE_RGB = PALETTE.map(parseHex);

export function clearCanvas(g: CanvasRenderingContext2D) {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

export function drawStrokeSegment(g: CanvasRenderingContext2D, colorIdx: number, widthIdx: number, pts: readonly number[], fromIdx = 0) {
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

/** Fast non-recursive scanline flood fill on an 800x600 canvas. */
export function floodFill(g: CanvasRenderingContext2D, startX: number, startY: number, colorIdx: number) {
  const sx = Math.max(0, Math.min(CANVAS_W - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(CANVAS_H - 1, Math.round(startY)));
  const [fr, fg, fb] = PALETTE_RGB[colorIdx] ?? PALETTE_RGB[11];

  const img = g.getImageData(0, 0, CANVAS_W, CANVAS_H);
  const d = img.data;
  const startOff = (sy * CANVAS_W + sx) * 4;
  const tr = d[startOff], tg = d[startOff + 1], tb = d[startOff + 2];

  if (Math.abs(tr - fr) <= 2 && Math.abs(tg - fg) <= 2 && Math.abs(tb - fb) <= 2) return;

  const tol = 36;
  const matches = (off: number) =>
    Math.abs(d[off] - tr) <= tol && Math.abs(d[off + 1] - tg) <= tol && Math.abs(d[off + 2] - tb) <= tol;

  const visited = new Uint8Array(CANVAS_W * CANVAS_H);
  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const y = stack.pop()!;
    let x = stack.pop()!;
    let rowIdx = y * CANVAS_W + x;
    while (x >= 0 && !visited[rowIdx] && matches(rowIdx * 4)) {
      x--;
      rowIdx--;
    }
    x++;
    rowIdx++;

    let spanUp = false;
    let spanDown = false;
    while (x < CANVAS_W && !visited[rowIdx] && matches(rowIdx * 4)) {
      visited[rowIdx] = 1;
      const off = rowIdx * 4;
      d[off] = fr;
      d[off + 1] = fg;
      d[off + 2] = fb;
      d[off + 3] = 255;

      if (y > 0) {
        const upIdx = rowIdx - CANVAS_W;
        const upMatch = !visited[upIdx] && matches(upIdx * 4);
        if (!spanUp && upMatch) { stack.push(x, y - 1); spanUp = true; }
        else if (spanUp && !upMatch) spanUp = false;
      }
      if (y < CANVAS_H - 1) {
        const dnIdx = rowIdx + CANVAS_W;
        const dnMatch = !visited[dnIdx] && matches(dnIdx * 4);
        if (!spanDown && dnMatch) { stack.push(x, y + 1); spanDown = true; }
        else if (spanDown && !dnMatch) spanDown = false;
      }
      x++;
      rowIdx++;
    }
  }

  g.putImageData(img, 0, 0);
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
    const needsFull =
      rev !== this.rev ||
      ops.length < this.count ||
      (this.count > 0 && ops[this.count - 1]?.id !== this.lastOpId) ||
      (this.dirty && !hasLocalActive);

    if (needsFull) {
      clearCanvas(g);
      for (const op of ops) drawOp(g, op, 0);
      this.rev = rev;
      this.count = ops.length;
      const last = ops.at(-1);
      this.lastOpId = last?.id ?? -1;
      this.lastPts = last && last.t === 's' ? last.p.length : 0;
      this.dirty = false;
      return;
    }

    if (ops.length === 0) return;

    // Check if last op grew
    if (this.count > 0) {
      const prevLast = ops[this.count - 1];
      if (prevLast && prevLast.t === 's' && prevLast.p.length > this.lastPts) {
        drawStrokeSegment(g, prevLast.c, prevLast.w, prevLast.p, this.lastPts);
        this.lastPts = prevLast.p.length;
      }
    }

    // Draw any newly appended ops
    for (let i = this.count; i < ops.length; i++) {
      drawOp(g, ops[i], 0);
    }

    this.count = ops.length;
    const last = ops.at(-1);
    this.lastOpId = last?.id ?? -1;
    this.lastPts = last && last.t === 's' ? last.p.length : 0;
  }
}

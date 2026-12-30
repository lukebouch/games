// The fill bucket: colours in everything of one colour that touches where you press.
import { CANVAS_H, CANVAS_W, PALETTE } from './rules.ts';
import { clamp } from '../../kit/math.ts';

type Rgb = [r: number, g: number, b: number];
const RGB = PALETTE.map((hex): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
});
const BLACK = 11;
/** How far off a colour can be and still be filled, as the edges of lines are blended, and to count as that very colour. */
const NEAR = 36;
const SAME = 2;

/** The dots of the canvas still to fill, by their place in it. */
class Area {
  private readonly dots: Uint8ClampedArray;
  private readonly from: Rgb;
  private readonly to: Rgb;
  private readonly done = new Uint8Array(CANVAS_W * CANVAS_H);

  constructor(dots: Uint8ClampedArray, start: number, to: Rgb) {
    this.dots = dots;
    this.from = [dots[start * 4], dots[start * 4 + 1], dots[start * 4 + 2]];
    this.to = to;
  }
  get filledAlready() {
    return this.from.every((c, i) => Math.abs(c - this.to[i]) <= SAME);
  }
  has(at: number) {
    if (this.done[at]) return false;
    const { dots, from } = this;
    const i = at * 4;
    return (
      Math.abs(dots[i] - from[0]) <= NEAR &&
      Math.abs(dots[i + 1] - from[1]) <= NEAR &&
      Math.abs(dots[i + 2] - from[2]) <= NEAR
    );
  }
  fill(at: number) {
    const { dots, to } = this;
    const i = at * 4;
    this.done[at] = 1;
    dots[i] = to[0];
    dots[i + 1] = to[1];
    dots[i + 2] = to[2];
    dots[i + 3] = 255;
  }
}

/** Gives back the whole canvas as it is afterwards. */
export function floodFill(g: CanvasRenderingContext2D, x: number, y: number, colorIdx: number) {
  const col = clamp(Math.round(x), 0, CANVAS_W - 1);
  const start = clamp(Math.round(y), 0, CANVAS_H - 1) * CANVAS_W + col;
  const img = g.getImageData(0, 0, CANVAS_W, CANVAS_H);
  const area = new Area(img.data, start, RGB[colorIdx] ?? RGB[BLACK]);
  if (area.filledAlready) return img;
  const todo = [start];
  while (todo.length) fillRow(area, todo.pop()!, todo);
  g.putImageData(img, 0, 0);
  return img;
}
/** Fills along the row through `at`, and adds to `todo` where to go on in the rows above and below. */
function fillRow(area: Area, at: number, todo: number[]) {
  const row = at - (at % CANVAS_W);
  const end = row + CANVAS_W;
  let i = at;
  while (i >= row && area.has(i)) i--;
  let above = false;
  let below = false;
  for (i++; i < end && area.has(i); i++) {
    area.fill(i);
    const up = row > 0 && area.has(i - CANVAS_W);
    if (up && !above) todo.push(i - CANVAS_W);
    above = up;
    const down = end < CANVAS_W * CANVAS_H && area.has(i + CANVAS_W);
    if (down && !below) todo.push(i + CANVAS_W);
    below = down;
  }
}

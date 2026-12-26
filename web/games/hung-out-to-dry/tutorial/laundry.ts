// Washing drawn flat: a piece of it, facing whoever looks.
import {
  ACROSS,
  DOTS,
  DOWN,
  FLOWERS,
  GHOST,
  GINGHAM,
  HEARTS,
  KNIT,
  LAUNDRY,
  STARS,
  WIDE,
  edge,
  rows,
  wayOf,
  type Mark,
  type Sheet,
} from '../line/cloth.ts';
import { LONG, inLight, type Pen, type Pts } from './pen.ts';

/** From places on a piece to places in the picture. */
type Put = (at: readonly number[]) => number[];
/** What a print is painted onto. */
type Cloth = { pen: Pen; put: Put; sheet: Sheet; color: string };
const top = ({ left }: Sheet) => left[0][1];
const end = ({ left }: Sheet) => left.at(-1)![1];
const outline = ({ left, right }: Sheet) => [...left, ...[...right].reverse()];

/** From edge to edge, between two heights. */
function band({ pen, put, sheet, color }: Cloth, from: number, to: number) {
  const heights = [from, ...rows(sheet, 9).filter(y => y > from && y < to), to];
  const left = heights.map(y => [edge(sheet.left, y), y]);
  const right = heights.reverse().map(y => [edge(sheet.right, y), y]);
  pen.poly([...left, ...right].map(put), color);
}
/** So many bands to a metre. */
function across(cloth: Cloth, many: number) {
  const { sheet } = cloth;
  for (let i = 0; i < end(sheet) * many; i++) {
    if (i / many >= top(sheet) && (i + 0.5) / many <= end(sheet)) band(cloth, i / many, (i + 0.5) / many);
  }
}
/** Stripes from top to bottom, only where the cloth is wide enough for them. */
function down({ pen, put, sheet, color }: Cloth) {
  const wide = 0.07;
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.17;
    const heights = sheet.left
      .map(([, y]) => y)
      .filter(y => edge(sheet.left, y) <= x && edge(sheet.right, y) >= x + wide);
    if (heights.length < 2) continue;
    const from = heights[0];
    const to = heights.at(-1)!;
    pen.poly(
      [
        [x, from],
        [x + wide, from],
        [x + wide, to],
        [x, to],
      ].map(put),
      color,
    );
  }
}
/** Two eyes and a mouth. */
function face({ pen, put, color }: Cloth) {
  for (const [x, y, r] of [
    [-0.18, 0.46, 0.1],
    [0.18, 0.46, 0.1],
    [0, 0.82, 0.08],
  ]) {
    const oval = Array.from({ length: 12 }, (_, i) =>
      put([x + Math.cos((i / 6) * Math.PI) * r, y + Math.sin((i / 6) * Math.PI) * r * 1.3]),
    );
    pen.poly(oval, color);
  }
}
const HEART: Pts = [
  [0, 0.09],
  [-0.09, -0.02],
  [-0.05, -0.08],
  [0, -0.04],
  [0.05, -0.08],
  [0.09, -0.02],
];
const SPOT: Pts = [
  [0, -0.07],
  [0.06, -0.03],
  [0.06, 0.04],
  [0, 0.07],
  [-0.06, 0.04],
  [-0.06, -0.03],
];
/** The same all over, in rows. */
function spots({ pen, put, sheet, color }: Cloth, shape: Pts) {
  const apart = 0.28;
  for (let row = 0; row * apart + 0.2 < end(sheet); row++) {
    for (let i = -4; i <= 4; i++) {
      const x = i * apart + (row % 2) * 0.14;
      const y = row * apart + 0.2;
      if (y > top(sheet) + 0.05 && x - 0.08 > edge(sheet.left, y) && x + 0.08 < edge(sheet.right, y))
        pen.poly(
          shape.map(([dx, dy]) => put([x + dx, y + dy])),
          color,
        );
    }
  }
}
/** By number. PLAIN has none. */
const PRINTS: Record<number, (cloth: Cloth) => void> = {
  [ACROSS]: cloth => across(cloth, 5.2),
  [WIDE]: cloth => across(cloth, 2.1),
  [DOWN]: down,
  [GINGHAM]: cloth => {
    const thin = { ...cloth, color: cloth.color + '88' };
    across(thin, 4.6);
    down(thin);
  },
  [GHOST]: face,
  [KNIT]: cloth => {
    band(cloth, 0.26, 0.31);
    band(cloth, 0.4, 0.5);
    band(cloth, 0.6, 0.65);
  },
  [HEARTS]: cloth => spots(cloth, HEART),
  [DOTS]: cloth => spots(cloth, SPOT),
  [STARS]: cloth => spots(cloth, SPOT),
  [FLOWERS]: cloth => spots(cloth, SPOT),
};
/** A strip along one straight line, squared off, so that it ends where the cloth does. */
function strip([[x0, y0], [x1, y1]]: Pts, wide: number): Pts {
  const half = wide / 2 / Math.hypot(x1 - x0, y1 - y0);
  const nx = (y0 - y1) * half;
  const ny = (x1 - x0) * half;
  return [
    [x0 + nx, y0 + ny],
    [x1 + nx, y1 + ny],
    [x1 - nx, y1 - ny],
    [x0 - nx, y0 - ny],
  ];
}
type Sewn = { pen: Pen; put: Put; size: number; trim: string; shade: string };
/** Only holes at the top are drawn, and only seams that are wide enough to see. */
function sew({ pen, put, size, trim, shade }: Sewn, { how, pts, wide = 0 }: Mark) {
  if (how === 'hole') {
    if (pts.every(([, y]) => y < 0.3))
      pen.poly(
        pts.map(([x, y]) => put([x, Math.max(0, y)])),
        shade,
      );
    return;
  }
  if (how === 'seam') {
    if (size * wide > 0.08) pen.path(pts.map(put), shade, wide * size);
    return;
  }
  if (!wide) pen.poly(pts.map(put), trim);
  else if (pts.length === 2) pen.poly(strip(pts, wide).map(put), trim);
  else pen.path(pts.map(put), trim, wide * size);
}
/** The `way`th of its `kind`, a metre of which is `size` metres big. It leans as the wind has it. */
type Piece = { kind: number; way: number; size: number; lean?: number };
export function wash(pen: Pen, { kind, way, size, lean = 0 }: Piece, x: number, y: number, z: number) {
  const middle = pen.at(x, y, z);
  const scale = (LONG / middle[2]) * size;
  const c = Math.cos(lean);
  const s = Math.sin(lean);
  const put: Put = ([px, py]) => [middle[0] + (px * c - py * s) * scale, middle[1] + (py * c + px * s) * scale];
  const { sheets, marks, pins } = LAUNDRY[kind];
  const [print, base, other] = wayOf(kind, way);
  const cloth = inLight(base, 0.9);
  const color = inLight(other, 0.9);
  for (const sheet of sheets) pen.poly(outline(sheet).map(put), cloth, 0.7);
  for (const sheet of sheets) {
    pen.poly(outline(sheet).map(put), cloth);
    PRINTS[print]?.({ pen, put, sheet, color });
  }
  const sewn = { pen, put, size: scale, trim: color, shade: inLight(base, 0.35) };
  for (const mark of marks) sew(sewn, mark);
  for (const px of [-pins, pins])
    pen.path(
      [
        [px, -0.12],
        [px, 0.12],
      ].map(put),
      '#d9a45c',
      0.07 * scale,
    );
}

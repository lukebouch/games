// Pen and coloured pencil on a page of a school notebook: what Pecking Order draws everything with.
// Pencil shading is tiles of lines made once and laid down as patterns, so a frame costs fills and a few pen lines.
import { hash } from '../../shared/client/draw.ts';

export const PAPER = '#fbf7ea', RULE = '#b5cdea', MARGIN = '#e9a3a3', INK = '#26366b', RED = '#d3343a';
export const HAND = '"Bradley Hand", "Marker Felt", "Segoe Print", "Comic Sans MS", cursive';
/** How far apart the ruled lines are, in pixels on the page. */
export const LINES = 24;

const dpr = () => globalThis.devicePixelRatio || 1;
/** One pixel on the page, in the units being drawn in. */
export const unit = (g: CanvasRenderingContext2D) => { const t = g.getTransform(); return dpr() / (Math.hypot(t.a, t.b) || 1); };
/** Which of three hand-drawn versions of everything is showing: it changes five times a second, unless motion is turned down. */
export const boil = (now: number, still: boolean) => (still ? 0 : Math.floor(now * 5) % 3);

/** Points, flat: x0, y0, x1, y1… */
export type Pts = number[];
/**
 * A path through `pts` as a hand would draw it: every point is nudged by up to `amp`, the same way each time for the same `seed`.
 * `round` goes smoothly through the points rather than from corner to corner.
 */
export function trace(g: CanvasRenderingContext2D, pts: Pts, amp: number, seed: number, closed = false, round = closed) {
  const n = pts.length >> 1;
  if (n < 2) return;
  // Point i's nudge depends on seed + i * 7.31 alone, so a line that starts further along can carry on the same wobble.
  const x = (i: number) => pts[(i % n) * 2] + (hash(seed + (i % n) * 7.31) - 0.5) * amp, y = (i: number) => pts[(i % n) * 2 + 1] + (hash(seed + (i % n) * 7.31 + 3.3) - 0.5) * amp;
  if (!round) {
    g.moveTo(x(0), y(0));
    for (let i = 1; i < n; i++) g.lineTo(x(i), y(i));
    if (closed) g.closePath();
  } else if (closed) {
    g.moveTo((x(0) + x(1)) / 2, (y(0) + y(1)) / 2);
    for (let i = 1; i <= n; i++) g.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    g.closePath();
  } else {
    g.moveTo(x(0), y(0));
    for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    g.lineTo(x(n - 1), y(n - 1));
  }
}
export type Pen = { u: number; seed: number; w?: number; c?: string; amp?: number; closed?: boolean; round?: boolean; once?: boolean };
/** An ink line, in pixels `w` wide, gone over a second time more faintly unless `once`. `u` is a pixel on the page (see `unit`). */
export function pen(g: CanvasRenderingContext2D, pts: Pts, { u, seed, w = 1.5, c = INK, amp = 1.3, closed = false, round = closed, once = false }: Pen) {
  g.strokeStyle = c; g.lineWidth = w * u; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); trace(g, pts, amp * u, seed, closed, round); g.stroke();
  if (once) return;
  const a = g.globalAlpha;
  g.globalAlpha = a * 0.45; g.lineWidth = w * u * 0.7;
  g.beginPath(); trace(g, pts, amp * u * 1.3, seed + 99, closed, round); g.stroke();
  g.globalAlpha = a;
}

/** One set of parallel pencil lines: `p`, `q` is which way across them, `gap` how far apart in pixels on the page. */
export type Lines = { c: string; gap: number; p: number; q: number; a?: number; w?: number };
/** Coloured pencil, on `paper` or on nothing. */
export type Pencil = { paper?: string; lines: Lines[] };
const TILE = 96;
const made = new WeakMap<Pencil, { pat: CanvasPattern; dpr: number }>();
/**
 * The lines in a tile meet their own ends at its edges whatever their slope: one set across (p, q) at whole numbers repeats on a tile
 * of side T when k of them fit in T / hypot(p, q). Each line's own wander and pressure repeats every k, so that holds still.
 */
function tile(spec: Pencil, scale: number) {
  const cv = document.createElement('canvas'); cv.width = cv.height = TILE;
  const g = cv.getContext('2d')!;
  if (spec.paper) { g.fillStyle = spec.paper; g.fillRect(0, 0, TILE, TILE); }
  g.lineCap = 'round';
  spec.lines.forEach(({ c, gap, p, q, a = 0.7, w = 1.1 }, f) => {
    const L = Math.hypot(p, q), nx = p / L, ny = q / L, k = Math.max(1, Math.round(TILE / (gap * scale * L))), s = TILE / (k * L);
    const cs = [0, TILE * nx, TILE * ny, TILE * (nx + ny)], lo = Math.floor(Math.min(...cs) / s) - 1, hi = Math.ceil(Math.max(...cs) / s) + 1;
    g.strokeStyle = c;
    for (let i = lo; i <= hi; i++) {
      const j = ((i % k) + k) % k, at = i * s + (hash(j * 13 + f * 5) - 0.5) * s * 0.4;
      g.globalAlpha = a * (0.6 + 0.4 * hash(j * 7 + f));
      g.lineWidth = w * scale * (0.75 + 0.5 * hash(j * 3 + f + 2));
      g.beginPath(); g.moveTo(nx * at + ny * TILE * 2, ny * at - nx * TILE * 2); g.lineTo(nx * at - ny * TILE * 2, ny * at + nx * TILE * 2); g.stroke();
    }
  });
  return cv;
}
function pattern(g: CanvasRenderingContext2D, spec: Pencil) {
  const d = dpr(), had = made.get(spec);
  if (had && had.dpr === d) return had.pat;
  const pat = g.createPattern(tile(spec, d), 'repeat')!;
  made.set(spec, { pat, dpr: d });
  return pat;
}
/** Fills the current path with pencil, its lines as they fall on the page. `ox`, `oy` (canvas pixels) moves them, to go along with something. */
export function shade(g: CanvasRenderingContext2D, spec: Pencil, ox = 0, oy = 0) {
  const pat = pattern(g, spec), m = g.getTransform();
  pat.setTransform(m.a === 1 && m.b === 0 && m.c === 0 && m.d === 1 && !m.e && !m.f ? new DOMMatrix([1, 0, 0, 1, Math.round(ox), Math.round(oy)]) : m.invertSelf().translateSelf(Math.round(ox), Math.round(oy)));
  g.fillStyle = pat; g.fill();
}
/** Pencil in one colour, built once for each set of choices. */
export function pencil(c: string, gap = 4, a = 0.75, cross = false, paper?: string): Pencil {
  const key = `${c},${gap},${a},${cross},${paper}`;
  let p = kept.get(key);
  if (!p) { p = { paper, lines: [{ c, gap, p: 1, q: 1, a }, ...(cross ? [{ c, gap: gap * 1.3, p: -1, q: 2, a: a * 0.7 }] : [])] }; kept.set(key, p); }
  return p;
}
const kept = new Map<string, Pencil>();

/** The page itself: paper with its blue lines, which stay put while the drawing moves. */
const pages = new Map<string, { pat: CanvasPattern; dpr: number }>();
function page(g: CanvasRenderingContext2D, tint: string) {
  const d = dpr(), had = pages.get(tint);
  if (had && had.dpr === d) return had.pat;
  const cv = document.createElement('canvas'), h = Math.round(LINES * d), line = Math.max(1, Math.round(d));
  cv.width = 8; cv.height = h;
  const t = cv.getContext('2d')!;
  t.fillStyle = tint; t.fillRect(0, 0, 8, h); t.fillStyle = RULE; t.fillRect(0, h - line, 8, line);
  const pat = g.createPattern(cv, 'repeat')!;
  pages.set(tint, { pat, dpr: d });
  return pat;
}
/** Fills the current path with ruled paper. */
export function ruledFill(g: CanvasRenderingContext2D, tint: string) {
  const pat = page(g, tint), m = g.getTransform();
  pat.setTransform(m.invertSelf());
  g.fillStyle = pat; g.fill();
}

/** Writing by hand, kept readable over a busy drawing by a rim of paper. */
export function scrawl(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color = INK, o: { rim?: string | null; align?: CanvasTextAlign; base?: CanvasTextBaseline } = {}) {
  g.font = `700 ${px}px ${HAND}`; g.textAlign = o.align ?? 'center'; g.textBaseline = o.base ?? 'alphabetic'; g.lineJoin = 'round';
  if (o.rim !== null) { g.lineWidth = px * 0.28; g.strokeStyle = o.rim ?? PAPER; g.strokeText(s, x, y); }
  g.fillStyle = color; g.fillText(s, x, y);
}

/** A ring of `n` points. */
export const ring = (x: number, y: number, rx: number, ry: number, n = 16, turn = 0): Pts => {
  const o: Pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); o.push(x + c * rx * Math.cos(turn) - s * ry * Math.sin(turn), y + c * rx * Math.sin(turn) + s * ry * Math.cos(turn)); }
  return o;
};
/** A cloud's or a bush's outline, with `b` bumps. */
export const scallop = (x: number, y: number, rx: number, ry: number, b = 6): Pts => {
  const o: Pts = [], n = b * 4;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, m = 1 + 0.16 * Math.abs(Math.sin((a * b) / 2)); o.push(x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m); }
  return o;
};
/** Fills a shape with pencil and goes round it in ink. */
export function doodle(g: CanvasRenderingContext2D, pts: Pts, fill: Pencil | null, o: Pen & { ox?: number; oy?: number }) {
  if (fill) { g.beginPath(); trace(g, pts, 0, 0, true, o.round ?? true); shade(g, fill, o.ox, o.oy); }
  pen(g, pts, { closed: true, ...o });
}

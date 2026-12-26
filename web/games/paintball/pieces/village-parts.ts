// Colours, roofs, lanterns and foxes that the outer districts of Lantern Express share.
import { type Kit, type Rect, cut } from '../../../engine/kit.ts';
import { GOLD } from '../../../engine/pieces/parts.ts';

const TILE2 = '#34405f';
const TASSEL_RED = '#b81f2c';
export const TILE = '#29344f';
export const EAVE = '#1c2337';
export const VERM = '#d9432b';
export const PLASTER = '#f1dfbd';
export const WOOD = '#a06b3c';
export const DARK = '#5a3826';
export const BEAM = '#3f281d';
export const STONE = '#a9a397';
export const STONE2 = '#c7c0af';
export const PAPER = '#fff1d2';
export const RED = '#ee5631';
export const CREAM = '#ffd98e';
export const WHITE = '#f6f2e6';
export const INK = '#1d1a22';
export const GLOW = { glow: true };
export const both = [-1, 1] as const;

/**
 * A ribbed paper lantern with its middle at x, y, z: ink caps, a tassel that sways and, if `top` is above it, a cord up
 * to there. Lit at night unless `lit` is false.
 */
export function chochin(k: Kit, x: number, y: number, z: number, { s = 1, c = RED, lit = true, top = 0 } = {}) {
  const w = 0.5 * s;
  const h = 0.66 * s;
  const cap = 0.08 * s;
  k.deco(w, h * 0.56, w, c, x, y - h * 0.28, z, GLOW);
  k.deco(w * 0.82, h * 0.22, w * 0.82, c, x, y + h * 0.28, z, GLOW);
  k.deco(w * 0.82, h * 0.22, w * 0.82, c, x, y - h / 2, z, GLOW);
  for (const j of [-0.17, 0, 0.17]) k.deco(w + 0.02, 0.025 * s, w + 0.02, '#8a3a22', x, y + j * h, z);
  k.deco(w * 0.6, cap, w * 0.6, INK, x, y + h / 2, z);
  k.deco(w * 0.6, cap, w * 0.6, INK, x, y - h / 2 - cap, z);
  k.deco(0.08 * s, 0.34 * s, 0.08 * s, TASSEL_RED, x, y - h / 2 - cap - 0.34 * s, z, { breeze: 0.5 });
  if (top > y + h / 2 + cap) k.deco(0.04, top - y - h / 2 - cap, 0.04, INK, x, y + h / 2 + cap, z);
  if (lit) k.lamps.push({ x, y, z, i: 5, night: true });
}

/**
 * Eaves that sweep up at the four corners of a w by d roof whose eave is at y, tipped in gold, with a bell under each.
 */
export function sweeps(k: Kit, w: number, d: number, y: number, l = 1.5, bells = true) {
  for (const sx of both) {
    for (const sz of both) {
      const cx = (sx * w) / 2;
      const cz = (sz * d) / 2;
      k.deco(l, 0.16, 0.4, EAVE, cx - sx * (l / 2 + 0.04), y + 0.1, cz - sz * 0.2, { rz: sx * 0.3 });
      k.deco(0.4, 0.16, l, EAVE, cx - sx * 0.2, y + 0.1, cz - sz * (l / 2 + 0.04), { rx: -sz * 0.3 });
      k.deco(0.2, 0.24, 0.2, GOLD, cx - sx * 0.12, y + 0.16 + 0.14 * l, cz - sz * 0.12);
      if (!bells) continue;
      k.deco(0.03, 0.2, 0.03, INK, cx - sx * 0.45, y - 0.3, cz - sz * 0.45);
      k.deco(0.16, 0.2, 0.16, GOLD, cx - sx * 0.45, y - 0.5, cz - sz * 0.45);
    }
  }
}

type RoofOf = {
  w: number;
  d: number;
  y: number;
  n?: number;
  rise?: number;
  top?: number;
  hole?: Rect;
  gable?: boolean;
  ridge?: boolean;
  bells?: boolean;
};

/** Boards up the plaster ends of a gable from `y` to `top`. */
function gableEnds(k: Kit, w: number, d: number, y: number, top: number) {
  for (const e of both) {
    k.deco(0.07, 0.18, d - 2.4, DARK, e * (w / 2 + 0.035), y + 0.18, 0);
    k.deco(0.07, top - y - 0.6, 0.2, DARK, e * (w / 2 + 0.035), y + 0.18, 0);
  }
}

/** The ridge along the longer side of a roof whose top is a by b, a gold tip at each end. */
function ridgeOf(k: Kit, a: number, b: number, top: number) {
  const along = a >= b;
  const l = Math.max(a, b) + 0.1;
  k.deco(along ? l : 0.36, 0.2, along ? 0.36 : l, EAVE, 0, top, 0);
  for (const e of both) {
    const u = e * (l / 2 - 0.2);
    const x = along ? u : 0;
    const z = along ? 0 : u;
    k.deco(0.42, 0.46, 0.42, EAVE, x, top, z);
    k.deco(0.2, 0.22, 0.2, GOLD, x, top + 0.46, z);
  }
}

/**
 * A roof of ink-blue tiles round 0, 0 whose eave is at y: a thin eave, then n courses that step in fastest at the
 * bottom, so it steepens towards the top. A hipped roof closes to `top` across its short side; a gable runs along x,
 * with plaster ends. `hole` leaves a well through it. Nobody is meant on it. Returns the height of its top.
 */
export function roof(
  k: Kit,
  { w, d, y, n = 4, rise = 0.3, top = 0.8, hole, gable = false, ridge = true, bells = true }: RoofOf,
) {
  const put = (a: number, b: number, y0: number, h: number, c: string, deco = false) => {
    const r: Rect = [-a / 2, -b / 2, a / 2, b / 2];
    for (const [x0, z0, x1, z1] of hole ? cut(r, [hole]) : [r])
      k.span(x0, y0, z0, x1, y0 + h, z1, c, deco ? { deco: true } : { off: true });
  };
  put(w, d, y, 0.18, EAVE);
  put(w - 0.6, d - 0.6, y - 0.12, 0.12, WOOD, true);
  const inset = (Math.min(w, d) - top) / 2;
  let at = y + 0.18;
  let a = w;
  let b = d;
  for (let i = 1; i <= n; i++) {
    const s = inset * (1 - ((n - i) / n) ** 2);
    a = gable ? w : w - 2 * s;
    b = d - 2 * s;
    put(a, b, at, rise, i % 2 ? TILE : TILE2);
    if (gable && b > 1.2) {
      for (const e of both) k.deco(0.05, rise, b - 1, PLASTER, e * (w / 2 + 0.025), at, 0);
    }
    at += rise;
  }
  if (gable) gableEnds(k, w, d, y, at);
  sweeps(k, w, d, y, Math.min(1.5, d / 6), bells);
  if (ridge) ridgeOf(k, a, b, at);
  return at;
}

/**
 * A stone fox sitting at x, y, z, looking south (f = 1) or north (-1), with a red bib and a gold jewel in its mouth.
 */
export function fox(k: Kit, x: number, y: number, z: number, f = 1, s = 1) {
  const p = (w: number, h: number, d: number, c: string, dy: number, dz: number, dx = 0, o = {}) =>
    k.deco(w * s, h * s, d * s, c, x + dx * s, y + dy * s, z + dz * s * f, o);
  p(0.44, 0.48, 0.56, WHITE, 0, -0.04);
  p(0.32, 0.44, 0.3, WHITE, 0.4, 0.1);
  p(0.32, 0.28, 0.3, WHITE, 0.8, 0.14);
  p(0.13, 0.12, 0.22, WHITE, 0.82, 0.36);
  for (const e of both) {
    p(0.09, 0.2, 0.08, WHITE, 1.08, 0.1, e * 0.1);
    p(0.05, 0.05, 0.02, INK, 0.94, 0.3, e * 0.08);
  }
  p(0.36, 0.22, 0.05, VERM, 0.5, 0.26);
  p(0.14, 0.62, 0.16, WHITE, 0.24, -0.38, 0, { rx: -f * 0.35 });
  p(0.1, 0.1, 0.1, GOLD, 0.84, 0.5);
}

/** A gold temple bell with its lip at y. */
export function bell(k: Kit, x: number, y: number, z: number, s = 1) {
  k.deco(0.1 * s, 0.2 * s, 0.1 * s, GOLD, x, y + 0.66 * s, z);
  k.deco(0.36 * s, 0.14 * s, 0.36 * s, GOLD, x, y + 0.52 * s, z);
  k.deco(0.52 * s, 0.42 * s, 0.52 * s, GOLD, x, y + 0.1 * s, z);
  k.deco(0.64 * s, 0.1 * s, 0.64 * s, '#d9a531', x, y, z);
  k.deco(0.14 * s, 0.14 * s, 0.14 * s, BEAM, x, y - 0.12 * s, z);
}

/** Four bars round the outside of a w by d box, at y and h high. */
export function band(k: Kit, w: number, d: number, y: number, h: number, c: string, t = 0.06) {
  for (const s of both) {
    k.deco(w + 2 * t, h, t, c, 0, y, (s * (d + t)) / 2);
    k.deco(t, h, d, c, (s * (w + t)) / 2, y, 0);
  }
}

/** Vertical slats across an opening in a wall along x at z, from y0 to y1. */
export function slats(k: Kit, at: number, w: number, z: number, y0: number, y1: number, c = DARK) {
  const n = Math.round(w / 0.24);
  for (let i = 1; i < n; i++) k.deco(0.05, y1 - y0, 0.05, c, at - w / 2 + (i * w) / n, y0, z);
}

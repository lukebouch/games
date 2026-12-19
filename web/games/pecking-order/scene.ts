// Paints the hill and everything on it, through either of two views: over a chicken's shoulder, or straight down.
// It is all drawn in a school notebook: ink with a wobble, coloured pencil, ruled paper.
import * as C from './course.ts';
import * as D from './doodle.ts';
import { RAKE, type Brush } from './edit.ts';
import { COLORS } from '../../shared/protocol.ts';
import { hash } from '../../shared/client/draw.ts';

export const INK = D.INK;
type Look = {
  paper: string; grass: string; far: [string, string]; run: string; hedge: string; rock: string; post: string;
  tree: 'round' | 'pine' | 'stump'; leaf: [string, string]; sun: string; sky: 'sun' | 'dusk' | 'snow';
};
/** Each hill has its own paper and its own box of pencils. */
export const LOOKS: Record<C.Theme, Look> = {
  meadow: { paper: '#fbf7ea', grass: '#5f9e34', far: ['#7fb069', '#4f8a4a'], run: '#d29a3f', hedge: '#2f8a3c', rock: '#7d7b86', post: D.INK, tree: 'round', leaf: ['#4caf50', '#ef8a2c'], sun: '#f2b01e', sky: 'sun' },
  quarry: { paper: '#fcf2df', grass: '#b07a3e', far: ['#cf7c45', '#9a5a36'], run: '#a8743f', hedge: '#6b7b22', rock: '#8a6f66', post: '#6b4226', tree: 'stump', leaf: ['#7a9a30', '#c98a3a'], sun: '#f28c1e', sky: 'sun' },
  orchard: { paper: '#fcf1ee', grass: '#557f2c', far: ['#a175b8', '#6d4f8a'], run: '#c08a4a', hedge: '#2f6b45', rock: '#86768a', post: '#5b3a52', tree: 'round', leaf: ['#5f8f34', '#9c4a7a'], sun: '#ef6b3a', sky: 'dusk' },
  frost: { paper: '#f5f8fb', grass: '#6f9cc0', far: ['#9cbad6', '#5f86ad'], run: '#7fa9cc', hedge: '#2a6f6a', rock: '#6f8296', post: '#c23b3b', tree: 'pine', leaf: ['#2e6b63', '#3f7f7a'], sun: '#8fb8dd', sky: 'snow' },
};
/** Where a spot on the hill lands on screen, and how many pixels a metre is there. Null is out of view. */
export type Eye = (x: number, y: number, z: number) => { x: number; y: number; k: number } | null;
export type Scene = { g: CanvasRenderingContext2D; course: C.Course; eye: Eye; y0: number; y1: number; flat: boolean; now: number; still: boolean };

const TILT = 0.36, BACK = 8.5, UP = 6.4, cos = Math.cos(TILT), sin = Math.sin(TILT);
export function chaseEye(c: C.Course, w: number, h: number, x: number, y: number): Eye {
  const F = Math.min(h * 0.95, w * 0.9), cy = y - BACK, cz = c.height(Math.max(0, cy + 4)) + UP, mid = h - F * 0.52;
  return (px, py, pz) => {
    const dy = py - cy, dz = c.height(py) + pz - cz, depth = dy * cos - dz * sin;
    if (depth < 1.2) return null;
    const k = F / depth;
    return { x: w / 2 + (px - x) * k, y: mid - (dy * sin + dz * cos) * k, k };
  };
}
/** Downhill runs left to right; standing things lean up the screen. */
export const mapEye = (w: number, h: number, x: number, y: number, k: number): Eye => (px, py, pz) => ({ x: w / 2 + (py - y) * k, y: h / 2 + (px - x) * k - pz * k * 0.75, k });

// ---- pencils ----
const P = {
  mud: { paper: '#efe0c8', lines: [{ c: '#6b3f1f', gap: 3.2, p: 1, q: 1, a: 0.8 }, { c: '#6b3f1f', gap: 4.2, p: -2, q: 1, a: 0.6 }] },
  ice: { paper: '#eef8fd', lines: [{ c: '#5fb3e0', gap: 5, p: 1, q: -2, a: 0.7 }] },
  gale: { lines: [{ c: '#3f7f9f', gap: 9, p: 0, q: 1, a: 0.28 }] },
  rampTop: { paper: '#fbe7c8', lines: [{ c: '#e98a2a', gap: 3.4, p: 1, q: 1, a: 0.85 }] },
  rampSide: { paper: '#ecd2b8', lines: [{ c: '#8d4b2c', gap: 3, p: 1, q: 1, a: 0.8 }, { c: '#8d4b2c', gap: 4, p: -1, q: 2, a: 0.6 }] },
  log: { paper: '#ecd0b0', lines: [{ c: '#7a4a22', gap: 2.6, p: 1, q: 2, a: 0.9 }, { c: '#7a4a22', gap: 4, p: -2, q: 1, a: 0.55 }] },
  bale: { paper: '#fbefc6', lines: [{ c: '#e0a823', gap: 3.2, p: 1, q: 1, a: 0.85 }] },
  trunk: { paper: '#efdcc6', lines: [{ c: '#8b5a2b', gap: 3, p: 1, q: 3, a: 0.75 }] },
  gate: { paper: D.PAPER, lines: [{ c: '#c43b3b', gap: 3, p: 1, q: 1, a: 0.85 }] },
  shadow: { lines: [{ c: '#4a4f6a', gap: 3, p: 1, q: 1, a: 0.5 }] },
  no: { lines: [{ c: D.RED, gap: 7, p: 1, q: 1, a: 0.55, w: 1.4 }, { c: D.RED, gap: 7, p: -1, q: 1, a: 0.35, w: 1.2 }] },
  glow: { lines: [{ c: '#ffe23d', gap: 2.2, p: 1, q: 1, a: 0.6, w: 2.4 }] },
  bad: { lines: [{ c: D.RED, gap: 2.6, p: 1, q: 1, a: 0.55, w: 2 }] },
  rake: { lines: [{ c: '#f08a24', gap: 2.6, p: 1, q: 1, a: 0.5, w: 2 }] },
  dusk: { lines: [{ c: '#ef8aa0', gap: 7, p: 0, q: 1, a: 0.35 }, { c: '#f2a35a', gap: 5, p: 1, q: 3, a: 0.25 }] },
  snow: { paper: '#ffffff', lines: [] },
} satisfies Record<string, D.Pencil>;
const grassOf = new Map<string, D.Pencil>();
/** Grass is two layers of pencil, drawn without paper so the lines on the page show through. */
const grass = (c: string) => grassOf.get(c) ?? grassOf.set(c, { lines: [{ c, gap: 4.2, p: 1, q: -2, a: 0.62 }, { c, gap: 9, p: 2, q: -1, a: 0.3 }] }).get(c)!;

const hillsOf = new Map<string, D.Pencil>();
const hills = (c: string, i: number) => hillsOf.get(c) ?? hillsOf.set(c, { lines: [{ c, gap: 5 + i, p: 2, q: 1 - i * 3, a: 0.4 + i * 0.12 }] }).get(c)!;
/** Pen sizes for something `k` pixels to a metre: far things are drawn finer. */
const nib = (k: number, u: number) => Math.min(1.7, Math.max(0.8, (k / u) * 0.04));
const seen = (s: Scene, st: { pts: readonly C.Pt[] }) => st.pts.some(p => p[1] > s.y0 - 3 && p[1] < s.y1 + 3);
/** Where the pencil lines sit: on the ground from above, or on the thing itself from behind, shifted each time the drawing boils. */
const anchor = (s: Scene, x: number, y: number): [number, number] => {
  const b = D.boil(s.now, s.still);
  if (s.flat) { const o = s.eye(0, 0, 0)!; return [o.x, o.y]; }
  return [x + b * 23, y + b * 37];
};
/** World points on the ground to screen points, as far as they can be seen. */
function onScreen(s: Scene, pts: readonly C.Pt[], z = 0): D.Pts {
  const o: D.Pts = [];
  for (const [x, y] of pts) { const p = s.eye(x, Math.max(y, s.y0), z); if (p) o.push(p.x, p.y); }
  return o;
}
/** The outline of everything within `r` of a line, with round ends. `wob` makes it lumpy. */
function outline(pts: readonly C.Pt[], r: number, wob = 0, seed = 0): C.Pt[] {
  const n = pts.length, left: C.Pt[] = [], right: C.Pt[] = [], dir = (i: number) => {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n - 1, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1;
    return [(bx - ax) / d, (by - ay) / d] as const;
  };
  if (n === 1) return Array.from({ length: 12 }, (_, i): C.Pt => [pts[0][0] + Math.cos(i / 2) * r, pts[0][1] + Math.sin(i / 2) * r]);
  const rr = (i: number) => r * (1 - wob * hash(i + seed));
  pts.forEach(([x, y], i) => { const [dx, dy] = dir(i), m = rr(i); left.push([x - dy * m, y + dx * m]); right.push([x + dy * m, y - dx * m]); });
  // Round ends: from the left side, round the front, to the right; and at the start, from the right round the back.
  const cap = (i: number, back: number): C.Pt[] => {
    const [x, y] = pts[i], [dx, dy] = dir(i), m = rr(i);
    return [1, 2, 3, 4, 5].map((t): C.Pt => { const a = (t / 6) * Math.PI, c = Math.cos(a) * back, s = Math.sin(a) * back; return [x + (-dy * c + dx * s) * m, y + (dx * c + dy * s) * m]; });
  };
  return [...left, ...cap(n - 1, 1), ...right.reverse(), ...cap(0, -1)];
}

// ---- the ground ----
/** The hill from above only changes when the map moves, so it is kept. */
const kept = { cv: null as HTMLCanvasElement | null, key: '', course: null as C.Course | null };
export function paintGround(s: Scene, w: number, h: number) {
  if (!s.flat || !s.g.getTransform().isIdentity) return ground(s, w, h);
  const o = s.eye(0, 0, 0)!, key = `${o.x},${o.y},${o.k},${w},${h},${s.y0},${s.y1}`;
  kept.cv ??= document.createElement('canvas');
  if (key !== kept.key || kept.course !== s.course) {
    kept.cv.width = w; kept.cv.height = h;
    ground({ ...s, g: kept.cv.getContext('2d')! }, w, h);
    kept.key = key; kept.course = s.course;
  }
  s.g.drawImage(kept.cv, 0, 0);
}
function ground(s: Scene, w: number, h: number) {
  // From above it keeps still, so that it can be kept.
  const { g, course: c, eye } = s, L = LOOKS[c.def.theme], u = D.unit(g), b = s.flat ? 0 : D.boil(s.now, s.still);
  g.beginPath(); g.rect(0, 0, w, h); D.ruledFill(g, L.paper);
  g.fillStyle = D.MARGIN; g.fillRect(Math.round(46 * u), 0, Math.max(1, Math.round(1.2 * u)), h);
  let top = 0;
  if (!s.flat) {
    top = eye(c.middle(s.y1), s.y1, 0)?.y ?? h * 0.2;
    sky(s, w, top, L, u, b);
    L.far.forEach((color, i) => {
      const ridge: D.Pts = [];
      for (let x = 0; x <= 24; x++) ridge.push((w * x) / 24, top - h * (0.07 - i * 0.035) * (1 + Math.sin(x * (0.9 + i * 0.5) + i * 2 + c.middle(s.y0) * 0.03) * 0.5));
      g.beginPath(); D.trace(g, [...ridge, w, top + 2 * u, 0, top + 2 * u], 0, 0, true, false); D.shade(g, hills(color, i), b * 19, b * 7);
      D.pen(g, ridge, { u, seed: 300 + i * 50 + b * 1000, w: 1.3, round: true });
    });
  }
  // Grass either side of the run. The run itself is the bare page.
  const [ax, ay] = anchor(s, 0, 0);
  const span = s.flat ? 2 : 1.5, j0 = Math.floor(s.y0 / span), j1 = Math.ceil(s.y1 / span), at = (j: number) => Math.max(s.y0, j * span);
  const side = (dir: number) => { const o: C.Pt[] = []; for (let j = j0; j <= j1; j++) { const y = at(j); o.push([c.middle(y) + dir * c.half(y), y]); } return o; };
  const left = onScreen(s, side(-1)), right = onScreen(s, side(1));
  g.beginPath();
  for (const [edge, dir] of [[left, -1], [right, 1]] as const) if (edge.length >= 4) {
    // Out to beyond the screen: above or below from above, and to the side from behind.
    const far = s.flat ? (dir < 0 ? -h : 2 * h) : 0, wide = dir < 0 ? -2 * w : 3 * w, lx = edge.at(-2)!, ly = edge.at(-1)!;
    D.trace(g, s.flat ? [...edge, lx, far, edge[0], far] : [...edge, wide, ly, wide, 3 * h], 0, 0, true, false);
  }
  D.shade(g, grass(L.grass), ax, ay);
  // Every other six metres of the run is shaded, so speed can be seen.
  g.beginPath();
  for (let y = Math.floor(s.y0 / 12) * 12 + 6; y < s.y1; y += 12) {
    const band: C.Pt[] = [], a = Math.max(s.y0, y), e = Math.min(s.y1, y + 6);
    if (e <= a) continue;
    for (let q = a; q < e; q += span) band.push([c.middle(q) - c.half(q), q]);
    band.push([c.middle(e) - c.half(e), e], [c.middle(e) + c.half(e), e]);
    for (let q = Math.floor((e - 0.001 - a) / span) * span + a; q >= a; q -= span) band.push([c.middle(q) + c.half(q), q]);
    D.trace(g, onScreen(s, band), 0, 0, true, false);
  }
  D.shade(g, D.pencil(L.run, 5.5, 0.45), ax, ay);
  // Steep stretches are scored downhill in pencil, so they can be read from above as well as felt.
  g.beginPath();
  for (let y = Math.ceil(s.y0 / 3) * 3; y < Math.min(s.y1, c.length); y += 3) if (c.grade(y) >= 0.6) {
    const m = c.middle(y), hw = c.half(y);
    for (let i = -2; i <= 2; i++) {
      const x = m + (i + (hash(y + i) - 0.5) * 0.6) * hw * 0.38, p = eye(x, y, 0), q = eye(x + (hash(y - i) - 0.5) * 0.3, y + 1.6, 0);
      if (p && q) { g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); }
    }
  }
  g.strokeStyle = '#7a5a40'; g.globalAlpha = 0.4; g.lineWidth = 1.2 * u; g.lineCap = 'round'; g.stroke(); g.globalAlpha = 1;
  // The run's edges, inked. Each point keeps its wobble as the hill goes by.
  for (const [pts, sd] of [[left, 1], [right, 2]] as const) D.pen(g, pts, { u, seed: (j0 - 1) * 7.31 + sd * 5000 + b * 1000, w: s.flat ? 1.6 : 1.8, round: true });
  gate(s, C.START + 1.2, 1, u); gate(s, c.length, 2, u);
}
/** Nothing is coloured in up there: a doodled sun, or snowflakes, and clouds. */
function sky(s: Scene, w: number, top: number, L: Look, u: number, b: number) {
  const { g } = s, r = Math.min(w * 0.03, top * 0.2), sx = w * 0.84, sy = top * 0.35;
  if (top < 40 * u) return;
  if (L.sky === 'dusk') { g.beginPath(); g.rect(0, top * 0.55, w, top * 0.45 + 2 * u); D.shade(g, P.dusk, b * 13, 0); }
  if (L.sky === 'snow') for (let i = 0; i < 14; i++) {
    const x = hash(i) * w, y = hash(i + 30) * top * 0.9, a = r * (0.16 + hash(i + 7) * 0.12), o: D.Pts = [];
    g.beginPath();
    for (let n = 0; n < 3; n++) { const t = n * Math.PI / 3 + hash(i + 3); o.length = 0; o.push(x - Math.cos(t) * a, y - Math.sin(t) * a, x + Math.cos(t) * a, y + Math.sin(t) * a); D.trace(g, o, 1.2 * u, i * 9 + n + b * 100); }
    g.strokeStyle = '#5f86ad'; g.lineWidth = 1.3 * u; g.stroke();
  }
  else {
    const disc = D.ring(sx, sy, r, r, 18);
    D.doodle(g, disc, D.pencil(L.sun, 3.5, 0.8), { u, seed: 4 + b * 1000, ox: sx, oy: sy });
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; D.trace(g, [sx + Math.cos(a) * r * 1.3, sy + Math.sin(a) * r * 1.3, sx + Math.cos(a) * r * 1.75, sy + Math.sin(a) * r * 1.75], 1.4 * u, i * 11 + b * 1000); }
    g.strokeStyle = D.INK; g.lineWidth = 1.4 * u; g.stroke();
  }
  for (const [x, y, n] of [[0.24, 0.3, 1], [0.55, 0.16, 2]] as const) D.pen(g, D.scallop(w * x, top * y, r * 1.8, r * 0.6, 6), { u, seed: n * 20 + b * 1000, closed: true });
  g.beginPath();
  for (const [x, y] of [[0.4, 0.38], [0.43, 0.33]] as const) D.trace(g, [w * x - r * 0.3, top * y - r * 0.12, w * x, top * y, w * x + r * 0.3, top * y - r * 0.16], 0.8 * u, x * 100 + b * 1000);
  g.strokeStyle = D.INK; g.lineWidth = 1.3 * u; g.stroke();
}
/** Chequers across the hill at the start and the finish. */
function gate(s: Scene, y: number, rows: number, u: number) {
  const { g, course } = s, m = course.middle(y), hw = course.half(y), n = Math.round(hw * 2);
  if (y < s.y0 || y > s.y1 + 2) return;
  g.beginPath();
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) if ((i + r) % 2 === 0) {
    const x = m - hw + (i * hw * 2) / n, e = x + (hw * 2) / n, a = y + r * 0.8;
    D.trace(g, onScreen(s, [[x, a], [e, a], [e, a + 0.8], [x, a + 0.8]]), 0, 0, true, false);
  }
  const [ax, ay] = anchor(s, 0, 0);
  D.shade(g, P.gate, ax, ay);
  for (const e of [y, y + rows * 0.8]) D.pen(g, onScreen(s, [[m - hw, e], [m, e], [m + hw, e]]), { u, seed: y * 3 + e, w: 1.5 });
}

/** Everything flat on the ground. `mine` picks out strokes this player runs straight through. */
export function paintStrokes(s: Scene, strokes: readonly C.Stroke[], mine: (st: C.Stroke) => boolean) {
  const { g, eye } = s, u = D.unit(g), b = D.boil(s.now, s.still);
  for (const st of strokes) {
    if (!seen(s, st) || st.kind === 'hedge' || st.kind === 'log') continue;
    const r = C.WIDTH[st.kind], [x0, y0] = st.pts[0], seed = Math.round(x0 * 13 + y0 * 7) + b * 1000, start = eye(x0, Math.max(y0, s.y0), 0);
    if (!start) continue;
    const [ax, ay] = anchor(s, start.x, start.y);
    g.globalAlpha = mine(st) ? 0.35 : 1;
    if (st.kind === 'mud' || st.kind === 'ice' || st.kind === 'gale') {
      const edge = onScreen(s, outline(st.pts, r, st.kind === 'mud' ? 0.2 : 0.08, y0));
      if (edge.length < 6) continue;
      g.beginPath(); D.trace(g, edge, 0, 0, true, true);
      D.shade(g, P[st.kind], ax, ay);
      if (st.kind === 'gale') g.setLineDash([7 * u, 6 * u]);
      D.pen(g, edge, { u, seed, closed: true, w: st.kind === 'gale' ? 1.4 : 1.7, c: st.kind === 'mud' ? '#4f2c14' : st.kind === 'ice' ? '#2f7fb5' : '#3f7f9f', once: st.kind === 'gale' });
      g.setLineDash([]);
    }
    if (st.kind === 'mud') {
      // A scribbled whirl every few metres.
      g.beginPath();
      for (let i = 2; i < st.pts.length; i += 6) {
        const [cx, cy] = st.pts[i], o: C.Pt[] = [];
        for (let t = 0; t < 14; t += 0.7) o.push([cx + Math.cos(t + i) * r * 0.045 * t, cy + Math.sin(t + i) * r * 0.045 * t]);
        D.trace(g, onScreen(s, o), 0.8 * u, seed + i, false, true);
      }
      g.strokeStyle = '#4f2c14'; g.lineWidth = 1.2 * u; g.stroke();
    } else if (st.kind === 'ice') {
      // Glints.
      g.beginPath();
      st.pts.forEach(([x, y], i) => {
        if (i % 2) return;
        for (const o of [0, 0.35]) { const p = eye(x - r * 0.45 + o, y + o * 0.3, 0), q = eye(x - r * 0.05 + o, y + 0.6 + o * 0.3, 0); if (p && q) { g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); } }
      });
      g.strokeStyle = '#2f7fb5'; g.lineWidth = 1.3 * u; g.stroke();
    } else if (st.kind === 'gale') {
      const total = st.pts.length - 1;
      g.beginPath();
      for (let d = s.still ? 0 : (s.now * 5) % 2; d < total; d += 2) {
        const i = Math.floor(d), [ax2, ay2] = st.pts[i], [bx, by] = st.pts[Math.min(total, i + 1)], f = d - i, len = Math.hypot(bx - ax2, by - ay2) || 1;
        const ux = (bx - ax2) / len, uy = (by - ay2) / len, x = ax2 + (bx - ax2) * f, y = ay2 + (by - ay2) * f;
        const pt = (a: number, c: number) => eye(x + ux * a - uy * c, y + uy * a + ux * c, 0.02), p = pt(-0.5, -r * 0.6), q = pt(0.6, 0), v = pt(-0.5, r * 0.6);
        if (p && q && v) D.trace(g, [p.x, p.y, q.x, q.y, v.x, v.y], 1.2 * u, seed + i);
      }
      g.strokeStyle = '#2a6f95'; g.lineWidth = Math.max(2.2 * u, (start.k / u) * 0.11 * u); g.lineCap = g.lineJoin = 'round'; g.stroke();
    } else if (st.kind === 'ramp') {
      // A wedge of planks rising downhill along the whole line.
      for (let i = st.pts.length - 1; i > 0; i--) {
        const [px0, py0] = st.pts[i - 1], [bx, by] = st.pts[i], lift = 0.7;
        const c = [eye(px0, py0 - r, 0), eye(bx, by - r, 0), eye(bx, by + r, lift), eye(px0, py0 + r, lift), eye(bx, by + r, 0), eye(px0, py0 + r, 0)];
        if (c.some(p => !p)) continue;
        const face = (ids: number[], fill: D.Pencil, n: number) => D.doodle(g, ids.flatMap(k => [c[k]!.x, c[k]!.y]), fill, { u, seed: seed + i * 7 + n, round: false, ox: ax, oy: ay, w: 1.3, once: true });
        face([2, 3, 5, 4], P.rampSide, 0); face([0, 1, 2, 3], P.rampTop, 1);
      }
      const [ex, ey] = st.pts.at(-1)!;
      D.pen(g, onScreen(s, [[x0, y0 - r], [ex, ey - r]]), { u, seed, w: 2.2, c: '#b5481c' });
    }
  }
  g.globalAlpha = 1;
}

// ---- things that stand up ----
function hedgeBush(s: Scene, x: number, y: number, n: number, flower: boolean, L: Look, u: number) {
  const p = s.eye(x, y, 0);
  if (!p) return;
  const { g } = s, k = p.k, v = hash(n) * 0.12, b = D.boil(s.now, s.still), cy = p.y - k * (0.72 + v);
  D.doodle(g, D.scallop(p.x, cy, k * 0.6, k * 0.72, 5), D.pencil(L.hedge, 2.6, 0.95, true, '#dcebcc'), { u, seed: n * 17 + b * 1000, w: nib(k, u), ox: p.x, oy: p.y, once: k < 15 * u });
  if (flower) D.doodle(g, D.ring(p.x + k * 0.2, cy + k * 0.1, k * 0.11, k * 0.11, 8), D.pencil('#ff6f91', 2.5, 0.9, false, '#ffe3ea'), { u, seed: n + 3, w: 1, once: true });
}
function logPiece(s: Scene, a: C.Pt, e: C.Pt, first: boolean, last: boolean, n: number, u: number) {
  const { g } = s, p = s.eye(a[0], a[1], 0.28), q = s.eye(e[0], e[1], 0.28);
  if (!p || !q) return;
  const d = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d, rp = p.k * 0.3, rq = q.k * 0.3, b = D.boil(s.now, s.still);
  const top = [p.x + nx * rp, p.y + ny * rp, q.x + nx * rq, q.y + ny * rq], bot = [p.x - nx * rp, p.y - ny * rp, q.x - nx * rq, q.y - ny * rq];
  g.beginPath(); D.trace(g, [...top, bot[2], bot[3], bot[0], bot[1]], 0, 0, true, false); D.shade(g, P.log, p.x, p.y);
  const w = nib(p.k, u), seed = n * 13 + b * 1000;
  D.pen(g, top, { u, seed, w, once: true }); D.pen(g, bot, { u, seed: seed + 5, w, once: true });
  for (const [o, r, on] of [[p, rp, first], [q, rq, last]] as const) if (on) {
    D.doodle(g, D.ring(o.x, o.y, r * 0.55, r, 10, Math.atan2(ny, nx)), D.pencil('#c98a5e', 3, 0.7, false, '#f6e3cc'), { u, seed: seed + 9, w, once: true });
    D.pen(g, D.ring(o.x, o.y, r * 0.25, r * 0.45, 8, Math.atan2(ny, nx)), { u, seed: seed + 11, w: 1, closed: true, once: true });
  }
}

/** Things that stand up, to be drawn far to near between the chickens. */
export function standing(s: Scene, strokes: readonly C.Stroke[], t: number, mine: (st: C.Stroke) => boolean): { y: number; draw: () => void }[] {
  const { g, course: c, eye } = s, L = LOOKS[c.def.theme], out: { y: number; draw: () => void }[] = [], u = D.unit(g), b = D.boil(s.now, s.still);
  const key = (x: number, y: number) => (s.flat ? -x : y); // down the screen is nearer from above
  for (const st of strokes) {
    if (!seen(s, st)) continue;
    const faint = mine(st) ? 0.35 : 1, id = Math.round(st.pts[0][0] * 31 + st.pts[0][1] * 7);
    if (st.kind === 'hedge') st.pts.forEach(([x, y], i) => {
      if (y < s.y0 || y > s.y1) return;
      out.push({ y: key(x, y), draw: () => { g.globalAlpha = faint; hedgeBush(s, x, y, i * 3 + id, !!st.by, L, u); g.globalAlpha = 1; } });
    });
    else if (st.kind === 'log') for (let i = 1; i < st.pts.length; i++) {
      const a = st.pts[i - 1], e = st.pts[i];
      out.push({ y: key((a[0] + e[0]) / 2, (a[1] + e[1]) / 2), draw: () => { g.globalAlpha = faint; logPiece(s, a, e, i === 1, i === st.pts.length - 1, id + i, u); g.globalAlpha = 1; } });
    }
  }
  for (const r of c.rocks) if (r.y > s.y0 - 2 && r.y < s.y1) out.push({ y: key(r.x, r.y), draw: () => {
    const p = eye(r.x, r.y, 0);
    if (!p) return;
    const k = p.k * r.r, at = (pts: number[]) => pts.map((v, i) => (i % 2 ? p.y : p.x) + v * k), seed = Math.round(r.y * 7) + b * 1000, w = nib(k, u);
    D.doodle(g, at([-1, 0.25, -0.92, -0.5, -0.4, -1.15, 0.35, -1.25, 0.9, -0.6, 1, 0.22, 0, 0.42]), D.pencil(L.rock, 3.2, 0.7, true, '#ecebea'), { u, seed, w, round: false, ox: p.x, oy: p.y, once: k < 15 * u });
    if (c.def.theme === 'frost') D.doodle(g, at([-0.75, -0.72, -0.38, -1.1, 0.33, -1.2, 0.72, -0.8, 0.2, -0.85, -0.2, -0.7]), P.snow, { u, seed: seed + 3, w: w * 0.8, once: true });
    D.pen(g, at([-0.38, -1.08, -0.1, -0.55, 0.3, -0.35]), { u, seed: seed + 5, w: w * 0.8, once: true });
  } });
  for (const bale of c.bales) if (bale.y > s.y0 - 2 && bale.y < s.y1) {
    const x = C.baleX(bale, t);
    out.push({ y: key(x, bale.y), draw: () => {
      const p = eye(x, bale.y, bale.r), a = eye(bale.x - bale.swing - bale.r, bale.y, 0.02), e = eye(bale.x + bale.swing + bale.r, bale.y, 0.02);
      if (!p) return;
      if (a && e) { g.globalAlpha = 0.5; D.pen(g, [a.x, a.y, e.x, e.y], { u, seed: bale.y, w: 1.2, once: true }); D.pen(g, [a.x, a.y + p.k * 0.25, e.x, e.y + p.k * 0.25], { u, seed: bale.y + 1, w: 1.2, once: true }); g.globalAlpha = 1; }
      const k = p.k * bale.r, turn = s.flat ? 0 : (x - bale.x) / bale.r, spiral: D.Pts = [];
      D.doodle(g, D.ring(p.x, p.y, k, k * 0.95, 16), P.bale, { u, seed: Math.round(bale.y) + b * 1000, w: nib(k, u), ox: p.x, oy: p.y });
      for (let n = 0; n < 18; n++) { const rr = (0.08 + n * 0.045) * k, an = n * 0.8 + turn; spiral.push(p.x + Math.cos(an) * rr, p.y + Math.sin(an) * rr * 0.95); }
      D.pen(g, spiral, { u, seed: 7, w: 1.1, c: '#a87414', round: true, once: true });
    } });
  }
  // The fences, and what grows behind them.
  for (let y = Math.ceil(Math.max(0, s.y0) / 3) * 3; y < Math.min(s.y1, c.length + C.RUNOUT); y += 3) for (const side of [-1, 1]) {
    const x = c.middle(y) + side * (c.half(y) + 0.2), yb = y + 3, xb = c.middle(yb) + side * (c.half(yb) + 0.2), n = y * 2 + side;
    out.push({ y: s.flat ? key(x, y) : yb, draw: () => {
      const p = eye(x, y, 0), q = eye(xb, yb, 0);
      if (!p) return;
      const w = nib(p.k, u), once = p.k < 20 * u;
      if (q) for (const z of [0.4, 0.8]) D.pen(g, [p.x, p.y - p.k * z, q.x, q.y - q.k * z], { u, seed: n * 3 + z * 10 + b * 1000, w: w * 0.9, c: L.post, once, amp: 1 });
      D.pen(g, [p.x, p.y, p.x, p.y - p.k], { u, seed: n + b * 1000, w: Math.max(w, Math.min(4, p.k * 0.07 / u)), c: L.post, once, amp: 1 });
    } });
    if (hash(n) < 0.45) { const tx = x + side * (2.5 + hash(n + 5) * 9), ty = y + hash(n + 2) * 2; out.push({ y: key(tx, ty), draw: () => tree(s, tx, ty, L, n, u, b) }); }
  }
  return out.sort((a, b) => b.y - a.y);
}
function tree(s: Scene, x: number, y: number, L: Look, n: number, u: number, b: number) {
  const { g } = s, p = s.eye(x, y, 0);
  if (!p) return;
  const k = p.k * (0.8 + hash(n + 1) * 0.5) * (s.flat ? 0.6 : 1), at = (pts: number[]) => pts.map((v, i) => (i % 2 ? p.y : p.x) + v * k);
  const o = { u, seed: n * 7 + b * 1000, w: nib(k, u), ox: p.x, oy: p.y, once: k < 18 * u };
  if (L.tree === 'stump') {
    D.doodle(g, at([-0.5, 0, -0.5, -0.9, 0.5, -0.9, 0.5, 0]), P.trunk, { ...o, round: false });
    D.doodle(g, D.ring(p.x, p.y - 0.9 * k, 0.5 * k, 0.2 * k, 12), D.pencil('#d6a878', 4, 0.6, false, '#f6ead8'), { ...o, seed: o.seed + 1 });
    return;
  }
  D.doodle(g, at([-0.18, 0, -0.14, -1.5, 0.14, -1.5, 0.18, 0]), P.trunk, { ...o, round: false });
  if (L.tree === 'pine') {
    for (const [w, t] of [[1.3, -0.9], [1, -1.9], [0.7, -2.8]]) D.doodle(g, at([-w, t, 0, t - 1.5, w, t]), D.pencil(L.leaf[n % 2 ? 1 : 0], 3.4, 0.7, false, '#eef4f2'), { ...o, seed: o.seed + w * 10, round: false });
    return;
  }
  const leaf = L.leaf[hash(n + 9) < 0.7 ? 0 : 1];
  D.doodle(g, D.scallop(p.x, p.y - 2.3 * k, 1.25 * k, 1.15 * k, 7), D.pencil(leaf, 3.2, 0.72, false, '#eef5e2'), { ...o, seed: o.seed + 2 });
  if (s.course.def.theme === 'orchard') for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(p.x + Math.cos(i * 1.4) * 0.75 * k, p.y + (-2.3 + Math.sin(i * 1.4) * 0.7) * k, Math.max(1.5 * u, 0.15 * k), 0, 7); g.fillStyle = '#f0782d'; g.fill(); }
}

/** Where nothing can be drawn, from y0 to y1 down the hill, crossed out. From above only. */
export function offLimits(s: Scene, y0: number, y1: number, h: number) {
  const { g } = s, p = s.eye(0, y0, 0)!, q = s.eye(0, y1, 0)!, u = D.unit(g);
  g.beginPath(); g.rect(p.x, 0, q.x - p.x, h); D.shade(g, P.no, ...anchor(s, 0, 0));
  for (const [x, n] of [[p.x, y0], [q.x, y1]]) D.pen(g, [x, 0, x, h / 2, x, h], { u, seed: n, c: D.RED, w: 1.6 });
}
/** What an editor is part way through drawing. `bad`: it would block the hill. */
export function paintDraft(s: Scene, brush: Brush, pts: readonly C.Pt[], bad: boolean) {
  if (!pts.length) return;
  const { g } = s, r = brush === 'rake' ? RAKE : C.WIDTH[brush], u = D.unit(g), edge = onScreen(s, outline(pts, r + 0.25));
  // Gone over with a highlighter.
  g.beginPath(); D.trace(g, edge, 0, 0, true, true); D.shade(g, bad ? P.bad : brush === 'rake' ? P.rake : P.glow, ...anchor(s, 0, 0));
  if (bad || brush === 'rake') D.pen(g, edge, { u, seed: 5, closed: true, c: bad ? D.RED : '#c0601a', w: 1.6, once: true });
  if (brush === 'rake') return;
  g.globalAlpha = 0.8;
  const st: C.Stroke = { kind: brush, pts: C.dense(pts), by: 0, lap: 0 };
  if (brush === 'hedge') st.pts.forEach(([x, y], i) => hedgeBush(s, x, y, i, false, LOOKS[s.course.def.theme], u));
  else if (brush === 'log') for (let i = 1; i < st.pts.length; i++) logPiece(s, st.pts[i - 1], st.pts[i], i === 1, i === st.pts.length - 1, i, u);
  else paintStrokes(s, [st], () => false);
  g.globalAlpha = 1;
}

// ---- chickens ----
export type Pose = {
  color: number; run: number; lean: number; z: number; flap: boolean; stun: boolean; tuck: boolean; ghost: boolean; mine: boolean;
  /** How fast it goes, in metres a second, for its speed lines. */
  speed?: number;
};
type Feathers = { main: D.Pencil; dark: D.Pencil; light: D.Pencil };
const feathers = new Map<number, Feathers>();
/** A player's colour in pencil. The palest are shaded in grey, or they would vanish into the paper. */
function feathersOf(i: number): Feathers {
  let f = feathers.get(i);
  if (f) return f;
  const hex = COLORS[i] ?? COLORS[0], v = parseInt(hex.slice(1), 16), light = ((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) / 255 > 0.85, c = light ? '#a49d90' : hex;
  f = { main: D.pencil(c, light ? 5 : 3, 0.85, false, D.PAPER), dark: D.pencil(c, 2.8, 0.9, true, D.PAPER), light: D.pencil(c, 5.5, 0.55, false, D.PAPER) };
  feathers.set(i, f);
  return f;
}
const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 8): D.Pts => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(a0 + ((a1 - a0) * i) / n) * r, y + Math.sin(a0 + ((a1 - a0) * i) / n) * r]).flat();
/** A path of quadratic curves, from x, y through each control point and end in turn, as points. */
const curve = (x: number, y: number, ...q: number[]): D.Pts => {
  const o: D.Pts = [x, y];
  for (let i = 0; i < q.length; i += 4) {
    const [cx, cy, ex, ey] = q.slice(i, i + 4), sx = o.at(-2)!, sy = o.at(-1)!;
    for (const t of [0.34, 0.67, 1]) o.push((1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t * t * ex, (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t * t * ey);
  }
  return o;
};
/** A chicken, from behind on the hill or side on from above. Each player's colour has its own headgear. */
export function chicken(s: Scene, x: number, y: number, z: number, p: Pose) {
  const { g } = s, at = s.eye(x, y, z), ground = s.eye(x, y, 0);
  if (!at || !ground) return;
  const f = feathersOf(p.color), k = at.k * (s.flat ? 1.25 : 1.12), step = Math.sin(p.run * 3.2), b = D.boil(s.now, s.still), seed = p.color * 131 + b * 1000;
  const flat = s.flat, here = g.getTransform().transformPoint({ x: at.x, y: at.y });
  g.beginPath(); g.ellipse(ground.x, ground.y, ground.k * 0.5, ground.k * (flat ? 0.28 : 0.2), 0, 0, 7); D.shade(g, P.shadow, here.x, here.y);
  const u0 = D.unit(g);
  if (p.mine) {
    // Circled in red, as if by a teacher.
    const o: D.Pts = [], rx = ground.k * 0.72, ry = ground.k * (flat ? 0.42 : 0.3);
    for (let i = 0; i <= 26; i++) { const a = (i / 22) * Math.PI * 2 - 2, m = 1 + i * 0.006; o.push(ground.x + Math.cos(a) * rx * m, ground.y + Math.sin(a) * ry * m); }
    D.pen(g, o, { u: u0, seed: p.color + b * 1000, c: D.RED, w: 2.6, round: true });
  }
  g.save(); g.globalAlpha = p.ghost ? 0.4 : 1; g.translate(at.x, at.y); g.scale(k, k);
  if (p.stun) g.rotate(Math.sin(s.now * 26) * 0.16); else g.rotate(p.lean * (flat ? 0.12 : 0.3));
  if (p.tuck && !p.stun) { g.translate(0, -0.02); g.scale(1.06, 0.88); }
  const u = D.unit(g), w = nib(at.k, u0), once = at.k < 18 * u0;
  let n = 0;
  const shape = (pts: D.Pts, fill: D.Pencil | null, round = true) => D.doodle(g, pts, fill, { u, seed: seed + n++ * 17, w, round, ox: here.x, oy: here.y, once, amp: 1.1 });
  const line = (pts: D.Pts, c = D.INK, lw = w) => D.pen(g, pts, { u, seed: seed + n++ * 17, w: lw, c, once: true, amp: 0.8 });
  const bob = z > 0 ? 0 : Math.abs(step) * 0.06;
  // Speed lines.
  const fast = Math.min(1, ((p.speed ?? 0) - 5) / 10);
  if (fast > 0 && !p.stun) {
    g.beginPath();
    for (let j = 0; j < 3; j++) {
      const len = (0.2 + fast * 0.35) * (1 - j * 0.15);
      if (flat) { const yy = -0.85 + j * 0.25, x0 = -0.62 - j * 0.08; D.trace(g, [x0, yy, x0 - len * 1.4, yy + 0.02], 1.2 * u, seed + j); }
      else for (const d of [-1, 1]) { const yy = -0.35 - j * 0.2, x0 = d * (0.66 + j * 0.05); D.trace(g, [x0, yy, x0 + d * len, yy + 0.06], 1.2 * u, seed + j * 2 + d); }
    }
    g.strokeStyle = D.INK; g.lineWidth = 1.3 * u; g.lineCap = 'round'; g.stroke();
  }
  // legs
  for (const l of [-1, 1]) {
    const up = z > 0 ? 0.14 : Math.max(0, step * l) * 0.2, fx = flat ? step * l * 0.24 : l * 0.17;
    line([flat ? 0 : l * 0.15, -0.3, fx, -0.04 - up, fx + (flat ? 0.12 : l * 0.06), -0.02 - up], '#e07f12', Math.max(1.4, w * 1.1));
  }
  g.translate(0, -bob);
  const beat = p.flap ? Math.sin(s.now * 34) * 0.22 : 0;
  if (flat) {
    shape(curve(-0.3, -0.5, -0.75, -0.6, -0.72, -1, -0.5, -0.85, -0.2, -0.78), f.dark);
    shape(D.ring(0, -0.5, 0.46, 0.34, 14), f.main);
    if (p.color !== 6) comb(0.3, -1.08, line);
    shape(D.ring(0.36, -0.86, 0.23, 0.25, 12), f.main);
    shape([0.56, -0.92, 0.8, -0.83, 0.56, -0.75], D.pencil('#f0a02d', 2.5, 0.9, false, '#fde9c9'), false);
    g.beginPath(); g.arc(0.45, -0.9, 0.045, 0, 7); g.fillStyle = D.INK; g.fill();
    shape(D.ring(-0.06, -0.52 - Math.abs(beat), 0.25, 0.16, 12, 0.2 - beat * 3), f.dark);
    g.translate(0.36, -1.02);
    hat(p.color, shape);
  } else {
    const spread = p.flap ? 0.3 : 0.06;
    if (p.color !== 6) comb(0, -1.2, line);
    shape(D.ring(0, -1.02, 0.25, 0.25, 12), f.main); // the head, beyond the body
    g.save(); g.translate(0, -1.2); hat(p.color, shape); g.restore();
    shape(D.ring(0, -0.56, 0.46, 0.42, 16), f.main);
    for (const l of [-1, 1]) shape(D.ring(l * (0.42 + spread * 0.6), -0.58 - beat, 0.16 + spread * 0.5, 0.26 - spread * 0.4, 10, l * (0.35 + beat)), f.dark);
    for (const l of [-1, 1, 0]) shape(curve(-0.09 + l * 0.12, -0.42, -0.2 + l * 0.36, -0.95, l * 0.4, -0.94, 0.2 + l * 0.36, -0.8, 0.09 + l * 0.12, -0.42), l ? f.dark : f.light);
    shape(D.ring(0, -0.34, 0.17, 0.13, 10), null);
  }
  g.restore();
  if (p.stun) for (let i = 0; i < 3; i++) {
    const a = s.now * 6 + i * 2.1, cx = at.x + Math.cos(a) * k * 0.45, cy = at.y - k * 1.35 + Math.sin(a) * k * 0.14, star: D.Pts = [];
    for (let j = 0; j < 10; j++) { const r = k * (j % 2 ? 0.05 : 0.12), t = (j / 10) * Math.PI * 2 + a; star.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r); }
    D.doodle(g, star, D.pencil('#f2b01e', 2, 0.95, false, '#fff3c4'), { u: u0, seed: i, w: 1.2, round: false, once: true });
  }
}
/** A zig-zag comb with its middle at x, y. */
function comb(x: number, y: number, line: (pts: D.Pts, c?: string, w?: number) => void) {
  const o: D.Pts = [];
  for (let j = 0; j <= 6; j++) o.push(x + (j / 6 - 0.5) * 0.3, y - (j % 2) * 0.13);
  line(o, '#d32f2f', 2);
}
/** Standing on top of the head at 0,0. */
function hat(i: number, shape: (pts: D.Pts, fill: D.Pencil | null, round?: boolean) => void) {
  const red = D.pencil('#d9304c', 2.6, 0.9, false, '#fde3e3'), cream = D.pencil('#cdb98a', 5, 0.6, false, '#fdf8ea');
  if (i === 0) { shape(D.ring(0, 0, 0.27, 0.1, 12), cream); shape(arc(0, -0.04, 0.19, Math.PI, Math.PI * 2), cream); } // sun hat
  else if (i === 1) { shape(arc(0, 0.02, 0.23, Math.PI, Math.PI * 2), D.pencil('#f2c230', 2.6, 0.9, false, '#fdf3cf')); shape(D.ring(0, -0.24, 0.09, 0.09, 8), cream); } // bobble hat
  else if (i === 2) shape([-0.24, 0.04, 0.24, 0.04, 0.3, 0.2, 0.12, 0.08, -0.24, 0.1], red, false); // headscarf
  else if (i === 3) { const top = D.pencil('#3a2f4a', 2.4, 0.95, true, '#d8d2e0'); shape([-0.15, -0.34, 0.15, -0.34, 0.15, 0, -0.15, 0], top, false); shape(D.ring(0, 0, 0.28, 0.06, 12), top); } // top hat
  else if (i === 4) for (const l of [-1, 1]) shape(curve(0, -0.04, l * 0.1, -0.24, l * 0.28, -0.2, l * 0.28, 0.06, 0, -0.04), red); // bow
  else if (i === 5) { for (let n = -1; n <= 1; n++) shape(D.ring(n * 0.1, -0.1 + Math.abs(n) * 0.03, 0.06, 0.15, 8, n * 0.35), D.pencil('#f27aa8', 2.4, 0.9, false, '#fde3ee')); } // flowers
  else if (i === 6) shape([-0.18, 0.04, ...[-1, 0, 1].flatMap(n => arc(n * 0.11, -0.04, 0.08, Math.PI, Math.PI * 2, 4)), 0.18, 0.04], red, false); // a fine comb
  else { const blue = D.pencil('#3f7f9f', 2.6, 0.9, false, '#e3eef4'); shape(arc(0, 0.04, 0.22, Math.PI, Math.PI * 2), blue); shape([-0.03, -0.02, 0.29, -0.02, 0.29, 0.05, -0.03, 0.05], blue, false); } // flat cap
}

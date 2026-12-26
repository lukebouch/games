// A built World drawn from above, cut at a height like a floor plan: ground first, then boxes from lowest top to
// highest, with whatever the cut goes through darkened.
import { groundAt, type World } from './world.ts';

export const INK = '#12312b';
const mixes = new Map<string, string>();
/** Between two colours, `t` of the way to the second. */
export function mix(a: string, b: string, t: number): string {
  const k = a + b + t.toFixed(2);
  const was = mixes.get(k);
  if (was) return was;
  const rgb = (c: string) => {
    const h =
      c.length === 4
        ? c
            .slice(1)
            .split('')
            .map(x => x + x)
            .join('')
        : c.slice(1, 7);
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0);
  };
  const p = rgb(a);
  const q = rgb(b);
  const out =
    '#' +
    p
      .map((v, i) =>
        Math.round(v + (q[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  if (mixes.size > 20000) mixes.clear();
  mixes.set(k, out);
  return out;
}

type Fill = { x0: number; z0: number; x1: number; z1: number; c: string };
type Prepared = { fills: Fill[] };
const prepared = new WeakMap<World, Map<string, Prepared>>();
const BACK = '#0a4539';

/**
 * What to fill, in order, for a world cut at this height, with what tops out below `floor` dimmed. Worked out once for
 * each.
 */
function prepare(w: World, cut: number, floor: number): Prepared {
  let m = prepared.get(w);
  if (!m) prepared.set(w, (m = new Map()));
  const key = `${cut} ${floor}`;
  const was = m.get(key);
  if (was) return was;
  const dim = (c: string, top: number) => (top < floor ? mix(c, BACK, 0.5) : c);
  const fills: Fill[] = [];
  const { terrain: t } = w;
  const hw = w.w / 2;
  const hd = w.d / 2;
  // Ground, merged along each row.
  for (let z = 0; z < w.d; z++) {
    let start = 0;
    let colour = '';
    for (let x = 0; x <= w.w; x++) {
      const c = z * w.w + x;
      const h = t.h[c];
      const col =
        x === w.w
          ? ''
          : h < cut
            ? dim(
                h < -0.01
                  ? mix(t.cap[c], '#000', Math.min(0.35, -h * 0.07))
                  : h > 0.01
                    ? mix(t.cap[c], '#fff', Math.min(0.3, h * 0.05))
                    : t.cap[c],
                h,
              )
            : mix(t.soil[c], '#000', 0.45);
      if (col !== colour) {
        if (colour) fills.push({ x0: start - hw, z0: z - hd, x1: x - hw, z1: z + 1 - hd, c: colour });
        start = x;
        colour = col;
      }
    }
  }
  // A strip can run on under dry land, so only what lies over lower ground is drawn, a row at a time.
  for (const q of w.water) {
    if (q.y < cut) {
      const c = dim('#4aa3d8', q.y);
      for (let z0 = q.z0; z0 < q.z1;) {
        const z1 = Math.min(q.z1, Math.floor(z0) + 1);
        let from = NaN;
        for (let x0 = q.x0; x0 < q.x1;) {
          const x1 = Math.min(q.x1, Math.floor(x0) + 1);
          const over = groundAt(w, (x0 + x1) / 2, (z0 + z1) / 2) < q.y;
          if (over && Number.isNaN(from)) from = x0;
          if (!over && !Number.isNaN(from)) {
            fills.push({ x0: from, z0, x1: x0, z1, c });
            from = NaN;
          }
          x0 = x1;
        }
        if (!Number.isNaN(from)) fills.push({ x0: from, z0, x1: q.x1, z1, c });
        z0 = z1;
      }
    }
  }
  const boxes = w.boxes
    .filter(b => !b.hide && b.y0 < cut)
    .map(b => ({ b, top: Math.min(b.y1, cut) }))
    .sort((p, q) => p.top - q.top || +!!p.b.deco - +!!q.b.deco);
  for (const { b, top } of boxes)
    fills.push({
      x0: b.x0,
      z0: b.z0,
      x1: b.x1,
      z1: b.z1,
      c:
        b.y1 > cut
          ? mix(b.c, INK, 0.55)
          : dim(
              top < 0 ? mix(b.c, '#000', Math.min(0.3, -top * 0.06)) : mix(b.c, '#fff', Math.min(0.25, top * 0.025)),
              top,
            ),
    });
  for (const l of w.ladders) {
    if (l.y0 < cut) fills.push({ x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1, c: dim('#f4ecd6', l.y1) });
  }
  const p = { fills };
  if (m.size > 8) m.clear();
  m.set(key, p);
  return p;
}

/**
 * Draws the world onto `g`, whose transform must already put metres where they go. `px` is a pixel in metres, to keep
 * edges closed.
 */
export function drawWorld(g: CanvasRenderingContext2D, w: World, cut: number, floor: number, px: number) {
  const { fills } = prepare(w, cut, floor);
  const e = px * 0.5;
  for (const f of fills) {
    g.fillStyle = f.c;
    g.fillRect(f.x0 - e, f.z0 - e, f.x1 - f.x0 + 2 * e, f.z1 - f.z0 + 2 * e);
  }
}

export function flagGlyph(g: CanvasRenderingContext2D, px: number, py: number, c: string) {
  g.lineWidth = 1.5;
  g.strokeStyle = INK;
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(px, py);
  g.lineTo(px, py - 14);
  g.stroke();
  g.beginPath();
  g.moveTo(px, py - 14);
  g.lineTo(px + 9, py - 11);
  g.lineTo(px, py - 8);
  g.closePath();
  g.fill();
  g.stroke();
}

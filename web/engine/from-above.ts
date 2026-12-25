// A built World drawn from above, cut at a height like a floor plan: ground first, then boxes from lowest top to
// highest, with whatever the cut goes through darkened.
import { groundAt, type World } from './world.ts';

export const INK = '#12312b';
/** What is lower than the floor being looked at is dimmed towards this. */
const BACK = '#0a4539';
const WATER = '#4aa3d8';
const RUNGS = '#f4ecd6';

const mixes = new Map<string, string>();
/** Between two colours, `t` of the way to the second. */
export function mix(a: string, b: string, t: number): string {
  const key = a + b + t.toFixed(2);
  const known = mixes.get(key);
  if (known) return known;
  const to = channels(b);
  const mixed = channels(a).map((v, i) => Math.round(v + (to[i] - v) * t));
  const out = `#${mixed.map(v => v.toString(16).padStart(2, '0')).join('')}`;
  if (mixes.size > 20000) mixes.clear();
  mixes.set(key, out);
  return out;
}
/** Red, green and blue out of #rgb or #rrggbb. */
function channels(colour: string) {
  const hex = colour.length === 4 ? colour.slice(1).replace(/./g, '$&$&') : colour.slice(1, 7);
  return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) || 0);
}

type Fill = { x0: number; z0: number; x1: number; z1: number; c: string };
/** A world as it is wanted: cut at a height, with what tops out below `floor` dimmed. */
type Plan = { w: World; cut: number; floor: number };
const prepared = new WeakMap<World, Map<string, Fill[]>>();

/** What to fill, in order. Worked out once for each plan. */
function fillsOf(plan: Plan): Fill[] {
  const { w, cut, floor } = plan;
  let plans = prepared.get(w);
  if (!plans) prepared.set(w, (plans = new Map()));
  const key = `${cut} ${floor}`;
  const known = plans.get(key);
  if (known) return known;
  const fills = [...groundFills(plan), ...waterFills(plan), ...boxFills(plan), ...ladderFills(plan)];
  if (plans.size > 8) plans.clear();
  plans.set(key, fills);
  return fills;
}
const dimmed = (c: string, top: number, floor: number) => (top < floor ? mix(c, BACK, 0.5) : c);
/** Darker the further it is under the ground, and lighter the further over it, up to a limit. */
function shaded(c: string, top: number, dark: Shade, light: Shade) {
  if (top < 0) return mix(c, '#000', Math.min(dark.most, -top * dark.each));
  return mix(c, '#fff', Math.min(light.most, top * light.each));
}
type Shade = { most: number; each: number };
const PIT: Shade = { most: 0.35, each: 0.07 };
const HILL: Shade = { most: 0.3, each: 0.05 };
const SUNKEN: Shade = { most: 0.3, each: 0.06 };
const RAISED: Shade = { most: 0.25, each: 0.025 };

function groundColour({ w, cut, floor }: Plan, c: number) {
  const { h, cap, soil } = w.terrain;
  if (h[c] >= cut) return mix(soil[c], '#000', 0.45);
  const level = Math.abs(h[c]) <= 0.01;
  return dimmed(level ? cap[c] : shaded(cap[c], h[c], PIT, HILL), h[c], floor);
}
/** The ground, merged along each row. */
function groundFills(plan: Plan) {
  const { w } = plan;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const fills: Fill[] = [];
  for (let z = 0; z < w.d; z++) {
    let start = 0;
    let colour = groundColour(plan, z * w.w);
    for (let x = 1; x <= w.w; x++) {
      const next = x < w.w ? groundColour(plan, z * w.w + x) : '';
      if (next === colour) continue;
      fills.push({ x0: start - hw, z0: z - hd, x1: x - hw, z1: z + 1 - hd, c: colour });
      start = x;
      colour = next;
    }
  }
  return fills;
}
/** A strip can run on under dry land, so only what lies over lower ground is drawn, a row at a time. */
function waterFills({ w, cut, floor }: Plan) {
  const fills: Fill[] = [];
  for (const q of w.water) {
    if (q.y >= cut) continue;
    const c = dimmed(WATER, q.y, floor);
    for (let z0 = q.z0; z0 < q.z1; z0 = Math.floor(z0) + 1) {
      const z1 = Math.min(q.z1, Math.floor(z0) + 1);
      let from: number | null = null;
      for (let x0 = q.x0; x0 < q.x1; x0 = Math.floor(x0) + 1) {
        const x1 = Math.min(q.x1, Math.floor(x0) + 1);
        const wet = groundAt(w, (x0 + x1) / 2, (z0 + z1) / 2) < q.y;
        if (wet) from ??= x0;
        else if (from !== null) {
          fills.push({ x0: from, z0, x1: x0, z1, c });
          from = null;
        }
      }
      if (from !== null) fills.push({ x0: from, z0, x1: q.x1, z1, c });
    }
  }
  return fills;
}
function boxFills({ w, cut, floor }: Plan) {
  const shown = w.boxes
    .filter(b => !b.hide && b.y0 < cut)
    .map(b => ({ b, top: Math.min(b.y1, cut) }))
    .sort((p, q) => p.top - q.top || +!!p.b.deco - +!!q.b.deco);
  return shown.map(({ b, top }): Fill => {
    const c = b.y1 > cut ? mix(b.c, INK, 0.55) : dimmed(shaded(b.c, top, SUNKEN, RAISED), top, floor);
    return { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, c };
  });
}
const ladderFills = ({ w, cut, floor }: Plan) =>
  w.ladders
    .filter(l => l.y0 < cut)
    .map((l): Fill => ({ x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1, c: dimmed(RUNGS, l.y1, floor) }));

/**
 * Draws the world onto `g`, whose transform must already put metres where they go. `px` is a pixel in metres, to keep
 * edges closed.
 */
export function drawWorld(g: CanvasRenderingContext2D, w: World, cut: number, floor: number, px: number) {
  const e = px * 0.5;
  for (const f of fillsOf({ w, cut, floor })) {
    g.fillStyle = f.c;
    g.fillRect(f.x0 - e, f.z0 - e, f.x1 - f.x0 + 2 * e, f.z1 - f.z0 + 2 * e);
  }
}

/** A little flag with the foot of its pole at `px`, `py`. */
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

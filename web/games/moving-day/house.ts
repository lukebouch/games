import type { ItemKind } from './items.ts';

export type Point = { x: number; y: number };
export type Rect = { x0: number; y0: number; x1: number; y1: number };
export type Ground = Rect & { kind: 'floor' | 'stairs' | 'grass' | 'path' | 'court' | 'road' | 'deck' | 'water'; paint: number; z: number; z2?: number; along?: 'x' | 'y' };
export type Panel = Rect & { kind: 'brick' | 'plaster' | 'window' | 'rail' | 'riser'; z0: number; z1: number };
export type Spot = Point & { a: number; for: ItemKind[] };
export type Node = Point & { links: number[] };
export type House = {
  name: string; w: number; h: number; ground: Ground[]; panels: Panel[]; spots: Spot[]; starts: Point[];
  truck: Point; pet: 'cat' | 'dog' | 'goose'; nav: Node[]; rooms: { name: string; at: Rect }[]; slipway?: Point;
  /** How long the truck's bed is, if not LENGTH. */
  bed?: number;
  /** Where the second house's half of the lot begins, if there are two. */
  second?: number;
};

export const BED = .9, LENGTH = 5.4, WIDTH = 2.5, RAMP = 2, CAB = 1.8;
export const inside = (r: Rect, x: number, y: number) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
// x is the absolute position of the open tail, y the truck's centreline.
export function truck(h: House, x = h.truck.x) {
  const y = h.truck.y, y0 = y - WIDTH / 2, y1 = y + WIDTH / 2;
  const bed = { x0: x, x1: x + (h.bed ?? LENGTH), y0, y1 }, ramp = { x0: x - RAMP, x1: x, y0, y1 };
  const cab = { x0: bed.x1, x1: bed.x1 + CAB, y0, y1 };
  return { tail: x, bed, ramp, cab, door: { x: cab.x0 + CAB / 2, y: y1 } };
}
export function groundAt(h: House, x: number, y: number) {
  return h.ground.findLast(g => inside(g, x, y));
}
export function heightAt(h: House, x: number, y: number, tail = h.truck.x) {
  if (Math.abs(y - h.truck.y) <= WIDTH / 2 && x >= tail - RAMP && x <= tail + (h.bed ?? LENGTH))
    return x >= tail ? BED : BED * (x - tail + RAMP) / RAMP;
  const g = groundAt(h, x, y);
  if (!g || g.z2 === undefined) return g?.z ?? 0;
  const t = g.along === 'x' ? (x - g.x0) / (g.x1 - g.x0) : (y - g.y0) / (g.y1 - g.y0);
  return g.z + (g.z2 - g.z) * t;
}
// The bed's clear width lies between the walls. The solid cab closes its east end.
export function housePanels(h: House, tail = h.truck.x): Panel[] {
  const { bed, cab } = truck(h, tail);
  return [...h.panels,
    { ...bed, y0: bed.y0 - .1, y1: bed.y0, kind: 'brick', z0: 0, z1: BED + 1 },
    { ...bed, y0: bed.y1, y1: bed.y1 + .1, kind: 'brick', z0: 0, z1: BED + 1 },
    { ...cab, kind: 'brick', z0: 0, z1: 2.5 },
  ];
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function crosses(a:Point,b:Point,p:Rect,radius=0) {
  if (Math.max(a.x,b.x) <= p.x0-radius || Math.min(a.x,b.x) >= p.x1+radius ||
      Math.max(a.y,b.y) <= p.y0-radius || Math.min(a.y,b.y) >= p.y1+radius) return false;
  const dx=b.x-a.x, dy=b.y-a.y;
  if (!dx || !dy) return true;
  const u = (p.x0-radius-a.x)/dx, v = (p.x1+radius-a.x)/dx;
  const s = (p.y0-radius-a.y)/dy, t = (p.y1+radius-a.y)/dy;
  return Math.max(0, Math.min(u,v), Math.min(s,t)) < Math.min(1, Math.max(u,v), Math.max(s,t));
}
const solids = new WeakMap<House, Panel[]>();
// Segment against expanded boxes. A broken upper window admits traffic only downhill.
export function clear(h: House, a: Point, b: Point, hits?: readonly number[], radius = .35) {
  let panels = solids.get(h);
  if (!panels) solids.set(h, panels = housePanels(h));
  const dx = b.x - a.x, dy = b.y - a.y;
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    if (hits?.[i] === -1 || !crosses(a,b,p,radius)) continue;
    if (p.kind === 'riser') {
      if (heightAt(h,a.x,a.y) >= p.z1) continue;
      // Just landed on the low side. Finish stepping away from the lip.
      if (p.x1-p.x0 < p.y1-p.y0 ? (2*a.x-p.x0-p.x1)*dx > 0 : (2*a.y-p.y0-p.y1)*dy > 0) {
        if (heightAt(h,b.x,b.y) < p.z1) continue;
      }
    }
    return false;
  }
  if (h.slipway) {
    const n = Math.ceil(distance(a,b) * 5);
    for (let i = 0; i <= n; i++) if (groundAt(h,a.x+dx*i/n,a.y+dy*i/n)?.kind === 'water') return false;
  }
  return true;
}

const paths = new WeakMap<House, Map<number, number[]>>();
// Work backwards so every crew member heading to the ramp shares one search.
function directions(h: House, end: number) {
  let cache = paths.get(h);
  if (!cache) paths.set(h, cache = new Map());
  const known = cache.get(end);
  if (known) return known;
  const nodes = h.nav, cost = nodes.map(() => Infinity), next = nodes.map(() => -1), done = new Set<number>();
  cost[end] = 0;
  for (;;) {
    let i = -1;
    for (let j = 0; j < nodes.length; j++) if (!done.has(j) && cost[j] < (cost[i] ?? Infinity)) i = j;
    if (i < 0) break;
    done.add(i);
    for (const j of nodes[i].links) {
      const d = cost[i] + distance(nodes[i], nodes[j]);
      if (d < cost[j]) { cost[j] = d; next[j] = i; }
    }
  }
  cache.set(end, next);
  return next;
}

export function route(h: House, from: Point, to: Point, hits?: readonly number[]) {
  const nearest = (p: Point) => {
    let best = Infinity, at = -1;
    for (let i = 0; i < h.nav.length; i++) {
      const n = h.nav[i], d = distance(p,n);
      if (d < best && clear(h,p,n,hits,.22)) { best = d; at = i; }
    }
    return at;
  };
  const start = nearest(from), end = nearest(to);
  if (start < 0 || end < 0) return [to];
  const next = directions(h,end), way: Point[] = [];
  for (let i = start; i >= 0; i = next[i]) way.push(h.nav[i]);
  way.push(to);
  return way;
}

export function toward(h: House, from: Point, to: Point, hits: readonly number[]) {
  if (clear(h,from,to,hits)) return to;
  const way = route(h,from,to,hits);
  for (let i = way.length - 2; i >= 0; i--) if (clear(h,from,way[i],hits)) return way[i];
  return way.find(p => distance(p,from) > .2) ?? to;
}

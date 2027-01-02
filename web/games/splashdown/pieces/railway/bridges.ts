// What carries the line over water, sand and roads.
import { hash } from '../../../../engine/kit.ts';
import { both, IRON } from '../../../../engine/pieces/parts.ts';
import { BALLAST, BAY, type Bridge, type Cell, DECK, type Line, type Look, LOOKS, PLANKS, STONE } from './line.ts';

const IRONWORK = '#9c3b2e';
const IRON_DARK = '#7d2e24';
const GIRDER = '#5b7a6d';
/** How far each metre down takes a trestle's outer legs out. */
const SPLAY = 0.15;
/** How high a course of stone is. */
const COURSE = 0.62;
/** How far apart legs are where timber no longer does, and girders have to. */
const GIRDERS_FROM = 7;
const GIRDERS_TO = 30;

/** How far under the bed an arch of a viaduct reaches down there. */
function archDepth(line: Line, s: number) {
  const { legs } = line.places;
  const last = [...legs].sort((a, b) => line.wrap(s - a) - line.wrap(s - b))[0];
  const next = [...legs].sort((a, b) => line.wrap(a - s) - line.wrap(b - s))[0];
  const span = line.wrap(next - last);
  if (span > 14 || !span) return 0.7;
  const u = Math.min(1, (Math.abs((line.wrap(s - last) / span) * 2 - 1) * span) / (span - 1.7));
  return 0.75 + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * Math.min(3.1, span / 2 - 0.6);
}

/** How far under the bed the deck reaches down there. */
function deckDepth(line: Line, look: Look, s: number) {
  if (look === 'stone') return archDepth(line, s);
  return look === 'iron' ? 0.8 : 0.55;
}

/** How low the ground is there, over the bed. */
function ground(line: Line, s: number, off: number) {
  const [x, y, z] = line.by(s, off);
  return line.k.surface(Math.floor(x), Math.floor(z)) - y;
}

/** What is stood on, unseen, in as few boxes as it takes. What is drawn over it goes along with the line. */
function footway(line: Line, deck: readonly Cell[], depth: (s: number) => number) {
  const done = new Set<Cell>();
  const at = (x: number, z: number) => {
    const c = line.cell(x, z);
    return c && !done.has(c) && deck.includes(c) ? c : undefined;
  };
  const alike = (a: Cell, b?: Cell) => !!b && Math.abs(a.y - b.y) < 0.035 && Math.abs(depth(a.s) - depth(b.s)) < 0.3;
  for (const c of deck) {
    if (done.has(c)) continue;
    let w = 1;
    let d = 1;
    while (alike(c, at(c.x + w, c.z))) w++;
    const row = (z: number) => Array.from({ length: w }, (_, i) => at(c.x + i, z));
    while (row(c.z + d).every(q => alike(c, q))) d++;
    for (let z = 0; z < d; z++) {
      for (const q of row(c.z + z)) done.add(q!);
    }
    const h = depth(c.s);
    line.k.box(w, h, d, BALLAST, c.x + w / 2, c.y - h, c.z + d / 2, { hide: true });
  }
}

/** Round the refuges, so that nobody steps back out of one. */
function refugeRails(line: Line, deck: readonly Cell[]) {
  for (const c of deck) {
    if (Math.abs(c.off) <= DECK + 0.4) continue;
    for (const [i, j] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = line.cell(c.x + i, c.z + j);
      if (!next || !deck.includes(next))
        line.k.barrier(i ? 0.1 : 1, 1, j ? 0.1 : 1, c.x + 0.5 + i * 0.45, c.y, c.z + 0.5 + j * 0.45);
    }
  }
}

/** Girts across a pair of legs, crosses between them, and the same along to the next pair, `gap` on at `next`. */
function bracing(line: Line, s: number, next: number, gap: number, down: number, { crossed = false, low = false }) {
  const steps = Math.max(1, Math.round((down - 0.4) / 3.4));
  const h = (down - 0.7) / steps;
  const out = (j: number) => 1.55 + SPLAY * j * h;
  for (let j = 0; j <= steps; j++) {
    const up = -0.95 - j * h;
    if (j) line.put(0.22, 0.3, 2 * out(j) + 0.5, PLANKS[2], s, 0, up);
    if (j < steps && h > 1.2) {
      for (const e of both)
        line.beam([s + 0.24 * e, -e * out(j), up], [s + 0.24 * e, e * out(j + 1), up - h], 0.14, 0.26, PLANKS[1]);
    }
    if (gap >= GIRDERS_FROM) continue;
    if (j && j < steps + (low ? 1 : 0)) {
      for (const e of both) line.beam([s, e * out(j), up], [next, e * out(j), up], 0.18, 0.24, PLANKS[0]);
    }
    if (crossed && j < steps && h > 1.6) {
      for (const e of both) line.beam([s, e * out(j), up], [next, e * out(j + 1), up - h], 0.14, 0.22, PLANKS[1]);
    }
  }
}

/** Plate girders on stiffeners, where there is more to cross than timber does. */
function girders(line: Line, s: number, gap: number) {
  for (const e of both) {
    for (let u = 0; u < gap; u += 2) {
      const to = Math.min(gap, u + 2);
      line.beam([s + u, e * 1.45, -0.5], [s + to, e * 1.45, -0.5], 0.12, 1, '#4d6a5f');
      for (const top of [-0.02, -0.98]) line.beam([s + u, e * 1.45, top], [s + to, e * 1.45, top], 0.36, 0.09, GIRDER);
    }
    for (let u = 0.6; u < gap; u += 1.2) line.put(0.1, 0.9, 0.3, GIRDER, s + u, e * 1.45, -0.95);
  }
}

/** A trestle, or piles: stringers along it, and legs in pairs with what braces them. */
function trestle(line: Line, [from, length]: Bridge, legs: readonly number[], look: Look) {
  for (let s = 0; s < length; s += 2) {
    const to = Math.min(s + 2, length);
    for (const e of both) {
      line.beam([from + s, e * 0.75, -0.25], [from + to, e * 0.75, -0.25], 0.34, 0.5, PLANKS[1]);
      line.beam([from + s, e * 1.75, 0.24], [from + to, e * 1.75, 0.24], 0.2, 0.22, PLANKS[0]);
    }
  }
  legs.forEach((s, i) => {
    const next = legs[i + 1];
    const gap = next === undefined ? 99 : line.wrap(next - s);
    const lowest = Math.min(ground(line, s, -1.6), ground(line, s, 1.6), ground(line, s, 0));
    const down = -lowest - 0.5;
    line.put(0.42, 0.42, 4.1, PLANKS[2], s, 0, -0.95);
    for (const e of both) {
      const foot = ground(line, s, e * (1.45 + SPLAY * down)) - 0.4;
      line.beam([s, e * 0.7, -0.9], [s, e * 0.7, ground(line, s, e * 0.7) - 0.4], 0.36, 0.36, PLANKS[0]);
      const out = 1.55 + SPLAY * Math.max(0, -foot - 0.9);
      line.beam([s, e * 1.55, -0.9], [s, e * out, foot], 0.36, 0.36, PLANKS[1]);
      const [x, y, z] = line.by(s, e * 1.05);
      const low = ground(line, s, e * 1.05);
      if (low < -1.4) line.k.off(0.9, -0.9 - low, 0.9, PLANKS[0], x, y + low, z, { hide: true });
    }
    bracing(line, s, next, gap, down, { crossed: i % 2 === 0, low: look === 'pile' });
    if (gap >= GIRDERS_FROM && gap < GIRDERS_TO) girders(line, s, gap);
  });
}

/** A viaduct of stone arches on piers. */
function viaduct(line: Line, [from, length]: Bridge, piers: readonly number[]) {
  line.put(0.1, 0.1, 0.1, STONE[0], from, 0, -0.3);
  for (let s = 0; s < length; s += 0.8) {
    const at = from + Math.min(length, s + 0.4);
    const depth = archDepth(line, at);
    let i = Math.round(s / 0.8);
    line.put(0.84, 0.12, 3.5, BALLAST, at, 0, -0.12);
    line.put(0.86, 0.3, 4.3, STONE[2], at, 0, -0.42);
    for (const e of both) line.put(0.8, 0.42, 0.34, STONE[i % 2 ? 0 : 1], at, e * 1.86, -0.12);
    for (let y = -0.42; y > -depth + 0.05; y -= COURSE, i++) {
      const h = Math.min(COURSE, y + depth);
      const odd = hash(i, Math.round(s), 5) > 0.6 ? 2 : 0;
      line.put(0.82, h, 3.86, STONE[(i + odd) & 3], at, 0, y - h);
    }
    // The ring of the arch stands out a little from the wall over it.
    if (depth < 3.7) line.put(0.8, 0.44, 4.06, STONE[i % 2 ? 3 : 1], at, 0, -depth - 0.04);
  }
  for (const s of piers) pier(line, s);
}

function pier(line: Line, s: number) {
  const foot = Math.min(ground(line, s, -1.9), ground(line, s, 1.9), ground(line, s, 0)) - 0.6;
  const top = -archDepth(line, s) + 0.4;
  let i = Math.round(s);
  for (let y = foot; y < top; y += COURSE, i++) {
    const h = Math.min(COURSE, top - y);
    const wider = Math.max(0, (top - 1 - y) * 0.05);
    line.put(1.7 + wider, h, 3.9 + wider, STONE[(i + (i & 2 ? 1 : 0)) & 3], s, 0, y);
  }
  line.put(2.1, 0.7, 4.5, STONE[1], s, 0, foot);
  const { x, y, z, dx, dz } = line.on(s);
  const alongX = Math.abs(dx) > Math.abs(dz);
  line.k.off(alongX ? 1.7 : 3.6, top - foot, alongX ? 3.6 : 1.7, STONE[0], x, y + foot, z, { hide: true });
}

/** An iron arch under the deck, from rock to rock. */
function ironArch(line: Line, [from, length]: Bridge) {
  const rise = (u: number) => {
    const t = (u / length) * 2 - 1;
    return -1 - 5 * t * t;
  };
  const bays = 10;
  for (const e of both) {
    const side = e * 1.5;
    for (let s = 0; s < length; s += 2)
      line.beam([from + s, side, -0.3], [from + Math.min(length, s + 2), side, -0.3], 0.26, 0.6, IRONWORK);
    for (let i = 0; i < bays; i++) {
      const u = (i * length) / bays;
      const v = ((i + 1) * length) / bays;
      line.beam([from + u, side, rise(u)], [from + v, side, rise(v)], 0.34, 0.42, IRONWORK);
      if (i) line.beam([from + u, side, rise(u)], [from + u, side, -0.4], 0.2, 0.2, IRON_DARK);
      if (i < bays / 2) line.beam([from + u, side, -0.5], [from + v, side, rise(v)], 0.12, 0.16, IRON_DARK);
      else line.beam([from + u, side, rise(u)], [from + v, side, -0.5], 0.12, 0.16, IRON_DARK);
    }
    for (let s = 0; s < length; s += 2)
      line.beam([from + s, e * 1.8, 0.24], [from + Math.min(length, s + 2), e * 1.8, 0.24], 0.16, 0.24, IRON_DARK);
    const end = from + (e < 0 ? 0 : length);
    for (let i = 0; i < 9; i++)
      line.put(1.6 + i * 0.16, 0.8, 4.4 + i * 0.12, STONE[(i * 3) & 3], end - e * -0.7, 0, -0.8 - i * 0.78);
  }
  for (let i = 1; i < bays; i++) {
    const u = (i * length) / bays;
    line.put(0.2, 0.2, 3, IRON_DARK, from + u, 0, rise(u) - 0.1);
  }
}

/** A bay to stand in while a train goes by, with the barrel of water every trestle keeps in case of sparks. */
function refugeBay(line: Line, s: number, side: number) {
  const middle = (DECK + BAY) / 2;
  for (const edge of [DECK, BAY - 0.2]) line.put(2.16, 0.14, 0.15, PLANKS[1], s, side * edge, -0.25);
  for (let i = 0; i < 5; i++)
    line.put(0.38, 0.12, BAY - DECK + 0.2, PLANKS[i % 3], s - 0.88 + i * 0.44, side * middle, -0.12);
  for (const o of both) {
    line.beam([s + o * 0.8, side * 1.6, -1.1], [s + o * 0.8, side * (BAY - 0.2), -0.2], 0.18, 0.18, PLANKS[1]);
    for (const w of [DECK + 0.2, BAY - 0.1]) line.put(0.14, 1.05, 0.14, PLANKS[0], s + o * 1.02, side * w, -0.05);
    for (const h of [0.5, 0.92]) line.put(0.08, 0.12, BAY - DECK, PLANKS[2], s + o * 1.05, side * middle, h);
  }
  for (const h of [0.5, 0.92])
    line.beam(
      [s - 1.04, side * (BAY - 0.1), h + 0.06],
      [s + 1.04, side * (BAY - 0.1), h + 0.06],
      0.08,
      0.12,
      PLANKS[2],
    );
  const barrel = side * (BAY - 0.55);
  line.put(0.62, 0.78, 0.62, '#b5402f', s + 0.55, barrel, 0);
  for (const h of [0.12, 0.58]) line.put(0.66, 0.08, 0.66, IRON, s + 0.55, barrel, h);
  line.put(0.5, 0.03, 0.5, '#5fb7d6', s + 0.55, barrel, 0.77);
}

export function buildBridge(line: Line, bridge: Bridge) {
  const [from, , is] = bridge;
  const look = LOOKS[is];
  const { legs, refuges } = line.places;
  const here = legs.filter(s => line.within(s, bridge, 0.5)).sort((a, b) => line.wrap(a - from) - line.wrap(b - from));
  const deck = [...line.cells.values()].filter(
    c => line.within(c.s, bridge) && (Math.abs(c.off) <= DECK || (Math.abs(c.off) < BAY - 0.2 && line.refuge(c))),
  );
  footway(line, deck, s => deckDepth(line, look, s));
  refugeRails(line, deck);
  if (look === 'stone') viaduct(line, bridge, here);
  else if (look === 'iron') ironArch(line, bridge);
  else trestle(line, bridge, here, look);
  for (const [s, side] of refuges) if (line.within(s, bridge)) refugeBay(line, s, side);
}

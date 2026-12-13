// A harbour: its basin of shallow water behind stone quays, jetties out into it, boats tied up along them, and the lighthouse.
import { C, door, win } from '../kit.ts';
import { IRON } from './parts.ts';
import { colour, num, piece, yes } from './piece.ts';

const QUAY = '#a9a49a', BED = '#b9a77d', HULL = '#f4ecd6';

/**
 * Water to wade through, as deep as a jetty or a boat stands on: under a quay that drops straight into it, with steps up
 * at every `every` metres along its north and south sides, and at both ends.
 */
piece('Terrain and water', 'ground', 'Harbour basin', { w: num(60, 12, 240, 2), d: num(30, 8, 80, 2), depth: num(1.3, 0.8, 1.3, 0.1), every: num(24, 8, 60, 2), quay: colour(QUAY) }, (k, v) => {
  const x0 = -v.w / 2, z0 = -v.d / 2, x1 = v.w / 2, z1 = v.d / 2, n = 3, rise = v.depth / n;
  k.dig(x0, z0, x1, z1, -v.depth, BED);
  k.water(x0, z0, x1, z1, -0.6);
  // The quay's edge, a metre of stone all round.
  k.tint(x0 - 1, z0 - 1, x1 + 1, z0, v.quay); k.tint(x0 - 1, z1, x1 + 1, z1 + 1, v.quay);
  k.tint(x0 - 1, z0, x0, z1, v.quay); k.tint(x1, z0, x1 + 1, z1, v.quay);
  // Steps against the quay, out of the way of each other.
  const along = Math.max(1, Math.floor((v.w - 8) / v.every)), first = -(along - 1) * v.every / 2;
  for (let i = 0; i < along; i++) {
    const x = first + i * v.every;
    k.stairs(x, -v.depth, z0 + 0.3, 2, n, 'n', v.quay, rise);
    k.stairs(x, -v.depth, z1 - 0.3, 2, n, 's', v.quay, rise);
  }
  k.stairs(x0 + 0.3, -v.depth, 0, 2, n, 'w', v.quay, rise);
  k.stairs(x1 - 0.3, -v.depth, 0, 2, n, 'e', v.quay, rise);
});

/** Planks out over the water on piles, standing on the bottom with its deck `h` above that, running south from 0, 0. A ladder at its far end climbs out of the water. */
piece('Getting about', 'ground', 'Jetty', { l: num(12, 4, 40), w: num(3, 1.6, 8), h: num(1.3, 0.8, 3), ladder: yes(), c: colour(C.wood) }, (k, v) => {
  const z = v.l / 2;
  // Solid down to the bottom, so that nobody gets wedged under it.
  k.box(v.w, v.h, v.l, v.c, 0, 0, z);
  for (let a = 0.6; a < v.l; a += 1.2) k.deco(v.w + 0.04, 0.04, 0.12, C.dark, 0, v.h - 0.02, a);
  for (let a = 1; a < v.l - 0.5; a += 3) for (const s of [-1, 1]) k.deco(0.3, v.h + 0.15, 0.3, C.trunk, s * (v.w / 2 + 0.1), 0, a);
  for (const s of [-1, 1]) k.off(0.4, 0.5, 0.4, C.ink, s * (v.w / 2 - 0.35), v.h, v.l - 0.6);
  if (v.ladder) k.ladder(0, v.l, 0, v.h, 's');
});

/** A fishing boat tied up, standing on the bottom with its deck `h` above that. Its bow is to the south. */
piece('Cover and props', 'ground', 'Boat', { l: num(9, 6, 14), h: num(1.5, 1, 3), c: colour(C.red), cabin: yes(), ladder: yes() }, (k, v) => {
  const w = 3, half = v.l / 2, bow = 2.2;
  // The hull, narrowing to the bow.
  k.box(w, v.h, v.l - bow, HULL, 0, 0, -bow / 2);
  k.box(w * 0.66, v.h, 1.2, HULL, 0, 0, half - bow + 0.6);
  k.box(w * 0.33, v.h, 1, HULL, 0, 0, half - 0.5);
  k.deco(w + 0.06, 0.35, v.l - bow + 0.06, v.c, 0, v.h - 0.9, -bow / 2);
  k.deco(w * 0.66 + 0.06, 0.35, 1.26, v.c, 0, v.h - 0.9, half - bow + 0.6);
  k.deco(w * 0.33 + 0.06, 0.35, 1.06, v.c, 0, v.h - 0.9, half - 0.5);
  for (const s of [-1, 1]) k.off(0.16, 0.5, v.l - bow - 0.4, v.c, s * (w / 2 - 0.08), v.h, -bow / 2);
  k.off(w, 0.5, 0.16, v.c, 0, v.h, -half + 0.08);
  if (v.cabin) {
    // The wheelhouse, at the stern: shelter to stand behind, with windows all round.
    const cz = -half + 2.4;
    k.off(2.2, 2.1, 2, C.cream, 0, v.h, cz);
    k.deco(2.26, 0.5, 2.06, '#8fc6e0', 0, v.h + 1.2, cz);
    k.off(2.6, 0.25, 2.4, v.c, 0, v.h + 2.1, cz);
    k.deco(0.12, 2.4, 0.12, C.ink, 0.7, v.h + 2.35, cz - 0.4);
  }
  // A mast, with its light for the night.
  k.deco(0.18, 4.2, 0.18, C.trunk, 0, v.h, half - bow - 0.6);
  k.deco(2.6, 0.12, 0.12, C.trunk, 0, v.h + 3.2, half - bow - 0.6);
  k.lantern(0, v.h + 4.3, half - bow - 0.6, 4);
  // Signal pennants and the floats lashed to the gunwales.
  for (const side of [-1, 1]) {
    k.deco(0.54, 0.54, 0.07, side < 0 ? '#ffac31' : v.c, side * 0.87, v.h + 2.66, half - bow - 0.6);
    k.deco(0.56, 0.12, 0.09, HULL, side * 0.87, v.h + 2.87, half - bow - 0.6);
    for (const z of [-half + 1, half - bow - 0.7]) {
      k.deco(0.16, 0.52, 0.08, C.trunk, side * 1.52, v.h - 0.12, z);
      k.deco(0.32, 0.54, 0.32, '#f57937', side * 1.61, v.h - 0.55, z);
      k.deco(0.34, 0.14, 0.34, HULL, side * 1.61, v.h - 0.36, z);
    }
  }
  k.off(1.1, 0.5, 0.8, '#e8863c', 0.5, v.h, half - bow - 1.6);
  if (v.ladder) k.ladder(0.6, -half, 0, v.h, 'n');
});

piece('Cover and props', 'ground', 'Bollard', {}, k => { k.off(0.45, 0.6, 0.45, C.ink, 0, 0, 0); k.deco(0.6, 0.12, 0.6, C.ink, 0, 0.6, 0); });
piece('Cover and props', 'ground', 'Lobster pots', {}, k => {
  for (const [x, z, y] of [[-0.5, -0.4, 0], [0.5, -0.4, 0], [0, 0.45, 0], [0, -0.1, 0.7]]) { k.off(0.9, 0.7, 0.8, '#c98d4d', x, y, z); k.deco(0.94, 0.08, 0.84, C.dark, x, y + 0.35, z); }
  k.deco(1.4, 0.1, 0.1, '#e8863c', 0.2, 0.05, 0.95);
});

/** Four storeys of tower with stairs inside, and its lamp room on the roof. Doors north and south. */
piece('Landmarks', 'ground', 'Lighthouse', { storeys: num(4, 2, 4, 1), walls: colour(C.cream), stripes: colour(C.red) }, (k, v) => {
  const s = 7.6, up = { n: [win(0, 1)], s: [win(0, 1)], e: [win(0, 1)], w: [win(0, 1)] };
  const top = k.house(0, 0, s, s, { fl: v.storeys, r: 'flat', c: v.walls, n: [door()], s: [door()], e: [win(0, 1)], w: [win(0, 1)], up, inner: false, parapet: 1.1, deck: '#8d97a8' });
  // Bands round the outside only: a box through the tower would meet the floor above it, and flicker there.
  for (let f = 0; f < v.storeys; f++) for (const i of [-1, 1]) {
    k.deco(s + 0.08, 0.6, 0.12, v.stripes, 0, f * 3 + 2.4, i * (s / 2 - 0.02));
    k.deco(0.12, 0.6, s - 0.16, v.stripes, i * (s / 2 - 0.02), f * 3 + 2.4, 0);
  }
  for (let f = 0; f < v.storeys; f++) k.lamp(0.8, f * 3 + 2.7, 0.8, 5);
  // The lamp room, in the middle of the roof, clear of the hatch along a wall.
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.off(0.25, 2.2, 0.25, C.ink, i * 1.2, top, j * 1.2);
  k.deco(2, 1.4, 2, '#fff0b0', 0, top + 0.4, 0, { glow: true });
  k.off(3, 0.3, 3, v.stripes, 0, top + 2.2, 0); k.off(1.6, 0.4, 1.6, v.stripes, 0, top + 2.5, 0); k.deco(0.12, 0.8, 0.12, IRON, 0, top + 2.9, 0);
  k.lamps.push({ x: 0, y: top + 1.1, z: 0, i: 14, night: true });
});

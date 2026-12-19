// A harbour: its basin of shallow water behind stone quays, jetties out into it, boats tied up along them, and the lighthouse.
import { C, RUN, cut, door, win, type Axis, type Kit, type Rect } from '../kit.ts';
import { GOLD, IRON, both, word } from './parts.ts';
import { colour, num, piece, yes } from './piece.ts';

const QUAY = '#a9a49a', BED = '#b9a77d', HULL = '#f4ecd6';
const CLOTH = '#f6efe0', ICE = '#e4f3f6', SILVER = '#c3ccd6', TIMBER = '#7a5a3c', RING = '#f26a2e', TERRACOTTA = '#c8673e', SLATE = '#3c4a52';
const FLAGS = ['#e2433a', '#f6c544', '#2f6fb0', CLOTH, '#2e9a6a'];
type Flags = Parameters<Kit['deco']>[7];

/** Decoration from one point to another, `w` across and `h` thick. */
function link(k: Kit, a: [number, number, number], b: [number, number, number], w: number, h: number, c: string, f: Flags = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz), h, w, c, a[0] + dx / 2, a[1] + dy / 2 - h / 2, a[2] + dz / 2, { ry: Math.atan2(-dz, dx), rz: Math.atan2(dy, Math.hypot(dx, dz)), ...f });
}
/** A life ring in eight pieces, banded, its middle at x, y, z and facing along an axis. */
function lifeRing(k: Kit, ax: Axis, x: number, y: number, z: number, r = 0.34) {
  const l = 2 * r * Math.tan(Math.PI / 8) + 0.05, t = r * 0.4;
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4, u = r * Math.cos(a), v = r * Math.sin(a), c = i % 2 ? CLOTH : RING;
    // The white bands wrap around the orange segments at the joints.
    const depth = i % 2 ? t + 0.02 : t;
    if (ax === 'z') k.deco(l, t, depth, c, x + u, y + v - t / 2, z, { rz: a + Math.PI / 2 });
    else k.deco(depth, t, l, c, x, y + v - t / 2, z + u, { rx: -(a + Math.PI / 2) });
  }
}
/** Signal flags along a line from a to b, hanging below it. */
function bunting(k: Kit, a: [number, number, number], b: [number, number, number], n: number) {
  link(k, a, b, 0.044, 0.044, C.ink);
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1), p = a.map((q, j) => q + (b[j] - q) * t), along = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
    k.deco(along ? 0.36 : 0.04, 0.36, along ? 0.04 : 0.36, FLAGS[i % FLAGS.length], p[0], p[1] - 0.36, p[2], { breeze: 0.15 });
  }
}
/** A fish in profile on a face that looks along an axis, `s` long, nose towards +x (or +z). */
function fish(k: Kit, ax: Axis, x: number, y: number, z: number, s: number, c: string, t = 0.06) {
  const put = (w: number, h: number, u: number, v: number, cc: string, f: Flags = {}, depth = t) => ax === 'z' ? k.deco(w, h, depth, cc, x + u, y + v - h / 2, z, f) : k.deco(depth, h, w, cc, x, y + v - h / 2, z + u, f);
  const turn = (a: number): Flags => ax === 'z' ? { rz: a } : { rx: -a };
  put(s * 0.56, s * 0.3, 0, 0, c);
  put(s * 0.24, s * 0.24, s * 0.26, 0, c, turn(Math.PI / 4));
  put(s * 0.26, s * 0.26, -s * 0.34, 0, c, turn(Math.PI / 4));
  put(s * 0.06, s * 0.06, s * 0.24, s * 0.04, C.ink, {}, t + 0.03);
}
/** Harbour Town's dry raised ground inside its basin, in the basin's own coordinates. */
const ISLANDS: Rect[] = [[-53, -5, -41, 5], [-14, -9, 14, 9]];

/**
 * Water to wade through, as deep as a jetty or a boat stands on: under a quay that drops straight into it, with steps up
 * at every `every` metres along its north and south sides, and at both ends.
 */
piece('Terrain and water', 'ground', 'Harbour basin', { w: num(60, 12, 240, 2), d: num(30, 8, 80, 2), depth: num(1.3, 0.8, 1.3, 0.1), every: num(24, 8, 60, 2), quay: colour(QUAY), islands: yes(false) }, (k, v) => {
  const x0 = -v.w / 2, z0 = -v.d / 2, x1 = v.w / 2, z1 = v.d / 2, n = 3, rise = v.depth / n;
  k.dig(x0, z0, x1, z1, -v.depth, BED);
  // Islands: leave Harbour Town's raised ground dry, clipped to the basin whatever its size.
  for (const r of cut([x0, z0, x1, z1], v.islands ? ISLANDS : [])) k.water(...r, -0.6);
  // The quay's edge, a metre of stone all round.
  k.tint(x0 - 1, z0 - 1, x1 + 1, z0, v.quay); k.tint(x0 - 1, z1, x1 + 1, z1 + 1, v.quay);
  k.tint(x0 - 1, z0, x0, z1, v.quay); k.tint(x1, z0, x1 + 1, z1, v.quay);
  // Kit.stairs starts at the lowest tread. The last tread ends at the quay wall.
  const inset = (n - 0.5) * RUN;
  const along = Math.max(1, Math.floor((v.w - 8) / v.every)), first = -(along - 1) * v.every / 2;
  for (let i = 0; i < along; i++) {
    const x = first + i * v.every;
    k.stairs(x, -v.depth, z0 + inset, 2, n, 'n', v.quay, rise);
    k.stairs(x, -v.depth, z1 - inset, 2, n, 's', v.quay, rise);
  }
  k.stairs(x0 + inset, -v.depth, 0, 2, n, 'w', v.quay, rise);
  k.stairs(x1 - inset, -v.depth, 0, 2, n, 'e', v.quay, rise);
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
/** With `signal`, a life ring on its wheelhouse and a hoist of signal flags from masthead to stern. */
piece('Cover and props', 'ground', 'Boat', { l: num(9, 6, 14), h: num(1.5, 1, 3), c: colour(C.red), cabin: yes(), ladder: yes(), signal: yes(false) }, (k, v) => {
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
  if (v.signal) {
    // Tie the line to a short staff on the wheelhouse, or directly to the stern rail.
    const aft = -half + (v.cabin ? 1.3 : 0.08);
    if (v.cabin) {
      for (const side of both) lifeRing(k, 'x', side * 1.14, v.h + 0.95, -half + 2.7);
      k.deco(0.08, 0.45, 0.08, C.ink, 0, v.h + 2.35, aft);
    }
    bunting(k, [0, v.h + 4.2, half - bow - 0.6], [0, v.h + (v.cabin ? 2.75 : 0.5), aft], 6);
  }
  if (v.ladder) k.ladder(0.6, -half, 0, v.h, 'n');
});

piece('Cover and props', 'ground', 'Bollard', {}, k => { k.off(0.45, 0.6, 0.45, C.ink, 0, 0, 0); k.deco(0.6, 0.12, 0.6, C.ink, 0, 0.6, 0); });
piece('Cover and props', 'ground', 'Lobster pots', {}, k => {
  for (const [x, z, y] of [[-0.5, -0.4, 0], [0.5, -0.4, 0], [0, 0.45, 0], [0, -0.1, 0.7]]) { k.off(0.9, 0.7, 0.8, '#c98d4d', x, y, z); k.deco(0.94, 0.08, 0.84, C.dark, x, y + 0.35, z); }
  k.deco(1.4, 0.1, 0.1, '#e8863c', 0.2, 0, 0.9);
});

const NAVY = '#143955', MARINE = '#15716e';

/** Small fittings screwed to each face of the lighthouse. Deck and window
 * openings stay clear, including the doors on the two long approaches. */
function lightkeeper(k: Kit, size: number, floors: number, top: number, red: string) {
  for (const sign of both) for (const axis of ['x', 'z'] as const) {
    // Offsets are across the face, above the floor and out from the plaster.
    const face = (w: number, h: number, d: number, c: string, x: number, y: number, out = 0, angle = 0) => {
      const at = sign * (size / 2 + d / 2 + out);
      if (axis === 'z') k.deco(w, h, d, c, x, y, at, { rz: angle });
      else k.deco(d, h, w, c, at, y, x, { rx: -angle });
    };
    const door = axis === 'z';
    for (const i of both) {
      // Plinth and iron straps under the gallery.
      face(2.9, .46, .13, NAVY, i * 2.35, 0);
      face(2.9, .07, .16, GOLD, i * 2.35, .46);
      for (const x of [1.94, 3.32]) {
        face(.2, .54, .21, NAVY, i * x, top - .86);
        face(.25, .2, .4, NAVY, i * x, top - .52);
        face(.13, .13, .05, GOLD, i * x, top - .77, .21);
      }
    }
    if (!door) {
      face(1.8, .46, .13, NAVY, 0, 0);
      face(1.8, .07, .16, GOLD, 0, .46);
    } else {
      for (const i of both) {
        face(.18, 2.4, .16, NAVY, i * .95, 0);
        lifeRing(k, axis, i * 2.18, 1.52, sign * 3.94, .47);
      }
      face(2.24, .13, .29, NAVY, 0, 2.31);
      face(2.1, .07, .18, GOLD, 0, 2.44);
    }
    // Hinged shutters with inset panels. The clear middle is exactly one metre.
    for (let j = +door; j < floors; j++) {
      const y = 3 * j + 1.1;
      for (const i of both) {
        face(.45, 1.19, .11, NAVY, i * .78, y - .04);
        face(.32, .93, .04, MARINE, i * .78, y + .09, .11);
        for (const dy of [.14, .86]) face(.28, .075, .055, GOLD, i * .7, y + dy, .15);
      }
      face(1.36, .11, .19, NAVY, 0, y - .14);
      face(1.22, .085, .2, GOLD, 0, y + 1.12);
    }
    // A steering wheel in relief, with a brass boss in the centre.
    const y = top + .05;
    face(1.82, 1.82, .12, NAVY, 0, y - .91, .26);
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, x = Math.cos(a), h = Math.sin(a);
      face(.49, .095, .065, GOLD, .55 * x, y + .55 * h - .0475, .45, a + Math.PI / 2);
      face(.78, .08, .07, CLOTH, .39 * x, y + .39 * h - .04, .38, a);
      face(.16, .125, .08, GOLD, .72 * x, y + .72 * h - .0625, .45, a);
    }
    face(.34, .34, .12, red, 0, y - .17, .46, Math.PI / 4);
    face(.18, .18, .09, GOLD, 0, y - .09, .58);
  }

  // The optic sits high on the signal mast, out of reach even from the
  // lamp-room roof. The stepped glass catches the sun between the brass rings.
  const y = top + 4.82;
  k.deco(.83, 1.83, .83, NAVY, 0, top + 2.9, 0);
  k.deco(1.28, .34, 1.28, NAVY, 0, top + 2.9, 0);
  for (const h of [3.22, 4.15]) k.deco(1.09, .16, 1.09, GOLD, 0, top + h, 0);
  for (const [h, width, c] of [[-.3, 1.4, NAVY], [-.16, 2.55, GOLD], [0, 3.1, NAVY], [1.85, 3.24, NAVY], [2, 3.6, GOLD], [2.15, 3.22, red], [2.36, 2.6, red], [2.57, 1.92, red], [2.78, .92, NAVY]] as const)
    k.deco(width, .16 + (h >= 2.15 ? .055 : 0), width, c, 0, y + h, 0);
  for (const i of both) for (const j of both) k.deco(.16, 1.69, .16, NAVY, 1.14 * i, y + .16, 1.14 * j);
  k.deco(1.86, 1.69, 1.86, '#ffdc73', 0, y + .16, 0, { glow: true, emit: 'sweep' });
  for (let j = 0; j < 5; j++) {
    const width = 2.16 - .12 * Math.abs(j - 2);
    k.deco(width, .235, width, j === 2 ? '#fffbe4' : '#fff0aa', 0, y + .28 + j * .305, 0, { glow: true });
  }
}

/**
 * Four storeys of tower with stairs inside, and its lamp room on the roof. Doors north and south.
 * With `signal`, a cornice, a railed gallery round the lantern and a signal mast flying pennants: all decoration, clear of the roof's floor.
 */
piece('Landmarks', 'ground', 'Lighthouse', { storeys: num(4, 2, 4, 1), walls: colour(C.cream), stripes: colour(C.red), signal: yes(false) }, (k, v) => {
  const s = 7.6, up = { n: [win(0, 1)], s: [win(0, 1)], e: [win(0, 1)], w: [win(0, 1)] };
  const top = k.house(0, 0, s, s, { fl: v.storeys, r: 'flat', c: v.walls, n: [door()], s: [door()], e: [win(0, 1)], w: [win(0, 1)], up, inner: false, parapet: 1.1, deck: '#8d97a8' });
  // Bands round the outside only: a box through the tower would meet the floor above it, and flicker there.
  for (let f = 0; f < v.storeys - (v.signal ? 1 : 0); f++) for (const i of [-1, 1]) {
    k.deco(s + 0.08, 0.6, 0.12, v.stripes, 0, f * 3 + 2.4, i * (s / 2 - 0.02));
    k.deco(0.12, 0.6, s - 0.16, v.stripes, i * (s / 2 - 0.02), f * 3 + 2.4, 0);
  }
  for (let f = 0; f < v.storeys; f++) k.lamp(0.8, f * 3 + (f === v.storeys - 1 ? 2.5 : 2.6), 0.8, 5);
  // The lamp room, in the middle of the roof, clear of the hatch along a wall.
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.off(0.25, 2.2, 0.25, C.ink, i * 1.2, top, j * 1.2);
  k.deco(1.9, 0.4, 1.9, IRON, 0, top, 0);
  k.deco(2, 1.4, 2, '#fff0b0', 0, top + 0.4, 0, { glow: true });
  k.off(3, 0.3, 3, v.stripes, 0, top + 2.2, 0); k.off(1.6, 0.4, 1.6, v.stripes, 0, top + 2.5, 0); k.deco(0.12, 0.8, 0.12, IRON, 0, top + 2.9, 0);
  k.lamps.push({ x: 0, y: top + 1.1, z: 0, i: 14, night: true });
  if (v.signal) {
    // A cornice under the parapet's lip, and another at its foot.
    for (const [y, o, c] of [[top - 0.32, 0.5, CLOTH], [top - 0.5, 0.3, v.stripes], [top + 0.94, 0.34, CLOTH]] as const)
      for (const i of [-1, 1]) { k.deco(s + o, 0.16, o / 2, c, 0, y, i * (s + o / 2) / 2); k.deco(o / 2, 0.16, s + o, c, i * (s + o / 2) / 2, y, 0); }
    // Seat the gallery on the four lamp-room posts, clear of the roof walkway.
    const g = 1.85, inner = 1.2, outer = g + 0.05, mid = (inner + outer) / 2;
    for (const i of [-1, 1]) {
      k.deco(2 * outer, 0.1, outer - inner, C.ink, 0, top + 2, i * mid);
      k.deco(outer - inner, 0.1, 2 * inner, C.ink, i * mid, top + 2, 0);
      k.deco(2 * g + 0.2, 0.06, 0.06, C.ink, 0, top + 2.7, i * g); k.deco(0.06, 0.06, 2 * g + 0.2, C.ink, i * g, top + 2.7, 0);
      for (let j = -3; j <= 3; j++) {
        k.deco(0.05, 0.6, 0.05, C.ink, j * g / 3, top + 2.1, i * g);
        if (Math.abs(j) < 3) k.deco(0.05, 0.6, 0.05, C.ink, i * g, top + 2.1, j * g / 3);
      }
    }
    lightkeeper(k, s, v.storeys, top, v.stripes);
    k.deco(.14, 1.72, .14, NAVY, 0, top + 7.65, 0);
    k.deco(5.2, .1, .1, NAVY, 0, top + 8.1, 0);
    k.deco(1.25, .65, .055, FLAGS[0], .69, top + 8.57, 0, { breeze: .6 });
    k.deco(.26, .26, .26, GOLD, 0, top + 9.28, 0);
    for (const i of both) for (const j of both) bunting(k, [i * 2.6, top + 8.1, 0], [i * (s / 2 - .1), top + 1.1, j * (s / 2 - .1)], 6);
  }
});

/** A fish auction under a high striped canvas gable on timber posts, open all round, with ice trays either side of a clear aisle from south to north. `c` is its canvas. */
piece('Buildings', 'ground', 'Fish auction', { c: colour('#d4553a') }, (k, { c }) => {
  const W = 12, D = 6, eave = 3.2, ridge = 5.6, xs = [-5.85, -1.6, 1.6, 5.85];
  // Wet stone underfoot, a drain down the aisle.
  k.deco(W, 0.04, D, '#c9c6bd', 0, 0, 0); k.deco(0.3, 0.02, D, '#8f9aa0', 0, 0.04, 0);
  const roost = k.boxes.length;
  for (const x of xs) for (const i of both) k.off(0.26, eave, 0.26, TIMBER, x, 0, i * (D / 2 - 0.15), { roost });
  // Eave plates, ties and king posts, so each gable reads as a truss.
  for (const i of both) k.deco(W + 0.3, 0.26, 0.26, TIMBER, 0, eave - 0.26, i * (D / 2 - 0.15));
  for (const x of xs) { k.deco(0.2, 0.22, D, TIMBER, x, eave - 0.2, 0); k.deco(0.16, ridge - eave, 0.16, TIMBER, x, eave, 0); }
  // The canvas, in stripes down each slope, with a scalloped valance below the eaves.
  const run = D / 2 + 0.5, rise = ridge - eave + 0.1, l = Math.hypot(run, rise), n = 12;
  for (const i of both) for (let j = 0; j < n; j++) {
    const x = -W / 2 - 0.3 + (j + 0.5) * (W + 0.6) / n, cc = j % 2 ? CLOTH : c;
    k.deco((W + 0.6) / n, 0.1, l, cc, x, eave - 0.1 + rise / 2 - 0.05, i * run / 2, { rx: i * Math.atan2(rise, run) });
    k.deco((W + 0.6) / n * 0.7, 0.32, 0.04, cc, x, eave - 0.41, i * run, { breeze: 0.2 });
  }
  k.deco(W + 0.8, 0.2, 0.3, TIMBER, 0, ridge, 0, { emit: 'gulls', roost });
  for (const i of both) {
    // Open gables, with the fish over each end of the aisle and a weathervane fish on the ridge.
    fish(k, 'x', i * (W / 2 - 0.05), eave + 0.9, 0, 1.4, c, 0.08);
    fish(k, 'z', 0, eave - 0.9, i * (D / 2 + 0.05), 1.1, SLATE);
    k.deco(1.6, 0.5, 0.06, CLOTH, 0, eave - 1.15, i * (D / 2 + 0.02));
    for (const e of both) k.deco(0.03, 0.6, 0.03, IRON, e * 0.6, eave - 0.68, i * (D / 2 - 0.005));
  }
  k.deco(0.06, 0.7, 0.06, IRON, 0, ridge + 0.2, 0); fish(k, 'z', 0, ridge + 1.0, 0, 0.9, '#d9a441', 0.05);
  // Ice trays on trestles either side of the aisle, silver fish laid out head to tail.
  for (const i of both) {
    const x = i * 3.7;
    k.off(2.6, 0.85, 4.4, TIMBER, x, 0, 0);
    k.deco(2.7, 0.14, 4.5, '#8fa3ab', x, 0.85, 0); k.deco(2.4, 0.08, 4.2, ICE, x, 0.92, 0);
    for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) {
      const z = -1.6 + r * 1.07, xx = x + (q - 0.5) * 1.05, a = ((r * 3 + q * 5) % 7 - 3) * 0.08;
      k.deco(0.62, 0.08, 0.16, SILVER, xx, 1.0, z, { ry: a }); k.deco(0.14, 0.06, 0.2, '#7f8c99', xx - 0.36 * Math.cos(a), 1.01, z + 0.36 * Math.sin(a), { ry: a });
      if ((r + q) % 3 === 0) k.deco(0.5, 0.06, 0.18, '#e27a5c', xx + 0.04, 1.0, z + 0.34, { ry: -a });
    }
    // Tally slate, crates of ice and a hanging scale.
    k.deco(0.06, 0.8, 1.0, SLATE, i * 5.72, 1.4, -1.6); for (const e of both) k.deco(0.06, 1.4, 0.06, TIMBER, i * 5.76, 0, -1.6 + e * 0.4); k.deco(0.07, 0.04, 0.7, CLOTH, i * 5.72, 1.9, -1.6);
    k.off(0.9, 0.6, 0.7, '#6e8fa6', i * 5.2, 0, 2.5); k.off(0.9, 0.6, 0.7, '#9db8c6', i * 5.2, 0.6, 2.5); k.deco(0.8, 0.05, 0.6, ICE, i * 5.2, 1.2, 2.5);
    k.deco(0.03, 0.9, 0.03, C.ink, i * 1.6, eave - 1.1, -2.2); k.deco(0.36, 0.36, 0.08, IRON, i * 1.6, eave - 1.46, -2.2); k.deco(0.5, 0.05, 0.4, SILVER, i * 1.6, eave - 1.7, -2.2);
    for (const e of both) link(k, [i * 1.6, eave - 1.45, -2.2], [i * 1.6 + e * 0.22, eave - 1.66, -2.2], 0.025, 0.025, IRON);
  }
  // The auctioneer's bell on the post by the aisle.
  k.deco(0.24, 0.26, 0.24, '#d9a441', 1.6, 2.2, 3.05, { emit: 'auction', roost }); k.deco(0.06, 0.1, 0.06, C.ink, 1.6, 2.1, 3.05);
  for (const i of both) {
    k.deco(0.05, rise * (1 - 1.5 / run) + 0.1, 0.05, IRON, 0, eave - 0.2, i * 1.5);
    k.lamp(0, eave - 0.4, i * 1.5, 6);
  }
});

/** The ferry's ticket office: a little booth with its window to the south, and a waiting bench either side under one open canopy with a clock. `c` is its paint. */
piece('Buildings', 'ground', 'Packet office', { c: colour('#2f6f8f') }, (k, { c }) => {
  const W = 10, D = 6, h = 3, f = 0.36;
  k.deco(W, 0.04, D, '#d8cbb0', 0, 0, 0);
  for (const x of [-4.85, 4.85]) for (const i of both) k.off(0.2, h, 0.2, c, x, 0, i * 2.85);
  for (const i of both) k.deco(0.2, 0.2, D, c, i * 4.85, h - 0.2, 0);
  // The canopy: a shallow hip of painted boards, white fascia lettered, and a striped valance.
  k.deco(W + 0.6, f, D + 0.6, CLOTH, 0, h, 0); k.deco(W, 0.3, D, c, 0, h + f, 0); k.deco(W - 2, 0.25, D - 2, c, 0, h + f + 0.3, 0);
  for (let x = -W / 2; x < W / 2 - 0.1; x += 0.5) for (const i of both) k.deco(0.5, 0.26, 0.04, Math.round(x * 2) % 2 ? CLOTH : c, x + 0.25, h - 0.26, i * (D / 2 + 0.31));
  for (const i of both) word(k, 'FERRY', -2.4 * i, h + f / 2, i * (D / 2 + 0.32), 0.05, c, i);
  // The booth: solid, with its window, counter, clock above and a life ring by the door.
  k.off(3.2, h, 2.4, CLOTH, 0, 0, -1.6);
  k.deco(3.3, 0.3, 2.5, c, 0, 0, -1.6); k.deco(3.3, 0.14, 2.5, c, 0, h - 0.14, -1.6);
  k.deco(1.8, 0.9, 0.06, '#8fc6e0', 0, 1.15, -0.38); k.deco(0.06, 0.94, 0.08, c, 0, 1.13, -0.35);
  k.deco(2.2, 0.08, 0.4, TIMBER, 0, 1.05, -0.2);
  word(k, 'TICKETS', 0, 2.3, -0.37, 0.045, c);
  for (const [r, cc, dz] of [[0.42, c, 0], [0.36, CLOTH, 0.02]] as const) for (let j = 0; j < 2; j++) k.deco(1.66 * r, 1.66 * r, 0.06, cc, 0, h + f + 0.55 - 0.83 * r, D / 2 + 0.3 + dz, { rz: j * Math.PI / 4 });
  k.deco(0.04, 0.3, 0.03, C.ink, 0, h + f + 0.55, D / 2 + 0.36); k.deco(0.22, 0.04, 0.03, C.ink, 0.1, h + f + 0.55, D / 2 + 0.36);
  k.deco(0.1, 0.1, 0.1, c, 0, h + f, D / 2 + 0.3);
  lifeRing(k, 'x', 1.64, 1.5, -1.6); lifeRing(k, 'x', -1.64, 1.5, -1.6);
  // Benches either side, facing the water, and luggage left by one.
  for (const i of both) {
    const x = i * 3.3;
    k.off(2.6, 0.45, 0.5, TIMBER, x, 0, 0.4); k.deco(2.6, 0.5, 0.08, TIMBER, x, 0.5, 0.15);
    for (const e of both) k.deco(0.08, 0.95, 0.5, IRON, x + e * 1.2, 0, 0.4);
  }
  k.off(0.7, 0.5, 0.4, '#9c5b34', 4.2, 0, 1.6); k.off(0.5, 0.35, 0.35, '#3d6b52', 4.2, 0.5, 1.6);
  for (const i of both) k.lamp(i * 2.5, h - 0.2, -1.6, 6);
});

/** A shipping container on the ground: solid to climb on, ribbed, with locking bars on its doors to the east. Its line's livery, in the lighthouse's cream and red, is on both long sides. */
piece('Cover and props', 'ground', 'Freight', { c: colour('#c0462f') }, (k, { c }) => {
  const L = 6, W = 2.4, H = 2.4;
  k.box(L, H, W, c, 0, 0, 0);
  // Each rib runs right through, standing proud of both long sides at once.
  for (let x = -2.5; x < 2.6; x += 0.5) k.deco(0.16, H - 0.32, W + 0.05, c, x, 0.16, 0);
  for (const x of both) for (const z of both) k.deco(0.2, H + 0.02, 0.2, SLATE, x * (L / 2 - 0.08), 0, z * (W / 2 - 0.08));
  for (const i of both) {
    k.deco(L - 0.2, 0.15, 0.08, SLATE, 0, H - 0.16, i * (W / 2 + 0.01)); k.deco(L - 0.2, 0.15, 0.08, SLATE, 0, 0.01, i * (W / 2 + 0.01));
    // Keep the livery behind the ladder face, 0.1 m out from the wall.
    const z = i * (W / 2 + 0.035);
    k.deco(L - 0.4, 1.1, 0.04, C.cream, 0, 0.8, z);
    k.deco(3.4, 0.36, 0.04, C.red, 1.1, 1.17, i * (W / 2 + 0.07));
    k.deco(3.4, 0.08, 0.04, SLATE, 1.1, 1.0, i * (W / 2 + 0.07));
    word(k, 'HT', -1.75, 1.35, i * (W / 2 + 0.065), 0.16, C.red, i);
  }
  // The doors, their four locking bars, cams and handles.
  k.deco(0.04, H - 0.3, 0.02, SLATE, L / 2 + 0.02, 0.15, 0);
  for (const z of [-0.85, -0.35, 0.35, 0.85]) {
    k.deco(0.06, H - 0.2, 0.06, IRON, L / 2 + 0.05, 0.1, z);
    for (const y of [0.25, H - 0.35]) k.deco(0.12, 0.1, 0.14, IRON, L / 2 + 0.06, y, z);
    k.deco(0.08, 0.06, 0.32, IRON, L / 2 + 0.08, 1.05, z + (z < 0 ? 0.14 : -0.14));
  }
  for (const z of [-0.6, 0.6]) k.deco(0.04, 0.3, 0.5, CLOTH, L / 2 + 0.02, 1.7, z);
});

/** A small orange tree in a round terracotta planter, under two metres across. */
piece('Nature and rock', 'ground', 'Orange tree', {}, k => {
  // The two squares in each layer share a centre. Recess the turned one on both visible faces.
  for (const ry of [0, Math.PI / 4]) {
    const inset = ry ? 0.012 : 0;
    k.off(1.1, 0.7 - inset, 1.1, TERRACOTTA, 0, 0, 0, { ry });
    k.deco(1.24, 0.12 - 2 * inset, 1.24, '#d98a5e', 0, 0.62 + inset, 0, { ry });
    for (const [w, h, y, c] of [[1.5, 0.7, 1.5, C.leaf], [1.25, 0.5, 2.15, C.leaf2], [0.7, 0.3, 2.6, C.leaf3]] as const)
      k.off(w, h - 2 * inset, w, c, 0, y + inset, 0, { ry, breeze: 0.2 });
  }
  k.deco(0.98, 0.05, 0.98, '#6b4a33', 0, 0.705, 0);
  k.off(0.16, 1.0, 0.16, C.trunk, 0, 0.7, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.62 + (i % 3) * 0.06;
    k.deco(0.16, 0.16, 0.16, '#f39a1f', Math.cos(a) * r, 1.55 + (i % 4) * 0.25, Math.sin(a) * r);
  }
});

// AURORA is frozen in the pack, port side to the expedition camp. The deck is six metres above the ice.
import type { Kit } from '../../../engine/kit.ts';
import { lifeRing } from '../../../engine/pieces/harbour.ts';
import { beam, both, glow, link, TAU, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const deck = 6;
const hull = '#ef4224';
const red = '#bd3028';
const navy = '#163055';
const ivory = '#fff6dc';
const steel = '#4c7190';
const teal = '#128c97';
const gold = '#ffb322';
const timber = '#c48a50';
const snow = '#f5feff';
const floe = '#78d7ee';
const blue = '#2f87ba';
const glass = '#64dcec';
const light = '#fff0ad';

function beacon(k: Kit, x: number, y: number, z: number, c = light) {
  k.deco(0.32, 0.42, 0.32, c, x, y - 0.21, z, glow);
  for (const s of both) k.deco(0.4, 0.09, 0.4, navy, x, y - 0.045 + s * 0.24, z);
  k.lamps.push({ x, y, z, i: 7, night: true, halo: c });
}

// Shallow fissures in the crust, well away from the open lead.
function cracks(k: Kit) {
  for (const [x, z, angle] of [
    [-40, 41, 0.4],
    [12, 47, -0.27],
    [-24, 24, -1.2],
    [8, 21, 0.5],
    [-37, 9, 0.71],
    [7, -40, 1.25],
    [-27, -33, 0.64],
    [32, -42, -0.28],
    [40, 22, 1.42],
    [33, -3, 0.87],
    [-35, -37, 0.2],
  ]) {
    let a = x,
      b = z;
    for (let i = 0; i < 6; i++) {
      const t = angle + k.rnd(-0.73, 0.73);
      const u = a + Math.cos(t) * 2.3,
        v = b + Math.sin(t) * 2.3;
      const w = 0.16 - 0.02 * i;
      link(k, [a, 0, b], [u, 0, v], w, 0.026, '#83cee6');
      if (i % 3 === 0) link(k, [a, 0, b], [a + Math.sin(t) * 2, 0, b - Math.cos(t) * 2], w * 0.63, 0.024, '#9bddee');
      a = u;
      b = v;
    }
  }
}

// The crack in the ice slopes down under two sheets of unbroken crust and comes up at the cargo door.
piece('Terrain and water', 'both', 'Pack ice', {}, k => {
  k.tint(-10, -17, 10, -6, steel);
  k.tint(-4, -6, 4, 36, '#abe9f9');
  // A little of the sea has broken through the pack at each end of the ship.
  for (const s of both) {
    for (let z = -31; z < -3; z++) {
      const a = 42 + Math.round(Math.abs(z + 17) * 0.23 + 1.4 * Math.sin(0.74 * z));
      const x0 = s > 0 ? a : -50,
        x1 = s > 0 ? 50 : -a;
      k.dig(
        x0,
        z,
        x1,
        z + 1,
        x => -Math.min(1.3, (Math.abs(x + 0.5) - a + 0.5) * 0.5, (z + 32) * 0.5, (-3 - z) * 0.5),
        blue,
      );
    }
    k.water(s < 0 ? -50 : 40, -31, s < 0 ? -40 : 50, -3, -0.6);
  }
  k.dig(-3, -4, 3, 35, (_x, z) => Math.max(-3.5, (-z - 5) / 2, (z - 35) / 2), '#78bede');
  for (const [a, b] of [
    [4, 14],
    [19, 26],
  ]) {
    k.roof(-3, a, 3, b, 0, '#b9edf8');
    for (const s of both) {
      beacon(k, 2.68 * s, -1.1, (a + b) / 2, glass);
      for (const end of [a, b]) {
        for (let i = 0; i < 6; i++) {
          const length = k.rnd(0.5, 1.18);
          const x = s * (0.31 + i * 0.49);
          k.deco(0.27, length, 0.31, i % 2 ? '#a8e8ff' : snow, x, -length, end);
          k.deco(0.12, 0.22, 0.17, '#c2fbff', x, -length - 0.2, end);
        }
      }
    }
  }
  for (const s of both) {
    for (let z = 2; z < 29; z += 3) {
      k.deco(0.18, k.rnd(0.28, 0.5), 2.9, '#6bcddd', s * 2.98, -3.51, z);
      k.deco(0.12, 0.16, 2.6, glass, s * 2.99, -2.5, z, { rx: k.rnd(-0.12, 0.12) });
    }
    for (const z of [-4, 15, 28, 35]) {
      k.off(0.16, 1.45, 0.16, gold, s * 3.3, 0, z);
      k.deco(0.19, 0.28, 0.19, navy, s * 3.3, 0.72, z);
      beacon(k, s * 3.3, 1.69, z);
    }
  }
  cracks(k);
});

// The icebreaker has a stepped knife bow on the west and a short square stern on the east.
function bulwark(k: Kit, x0: number, x1: number, z: number, height = 1) {
  const x = (x0 + x1) / 2,
    w = x1 - x0;
  k.off(w, height, 0.4, hull, x, deck, z);
  k.deco(w, 0.14, 0.48, ivory, x, deck + height - 0.08, z);
  const side = Math.sign(z);
  for (let u = x0 + 0.3; u < x1; u += 2.5) k.deco(0.17, height - 0.12, 0.52, red, u, deck, z - side * 0.05);
}

/** Belt at the ice line, a white rubbing strake and a row of scuttles. */
function plates(k: Kit, x0: number, x1: number, z: number, scuttles = true) {
  const x = (x0 + x1) / 2,
    w = x1 - x0,
    s = Math.sign(z);
  k.deco(w, 1.3, 0.12, navy, x, 0, z);
  k.deco(w, 0.26, 0.14, teal, x, 1.3, z);
  k.deco(w, 0.48, 0.18, ivory, x, 5.52, z);
  k.deco(w, 0.15, 0.21, navy, x, 5.35, z);
  if (!scuttles) return;
  for (let u = x0 + 1.25; u <= x1 - 1; u += 2.5) {
    k.deco(0.91, 0.91, 0.74, ivory, u, 4.1, z - s * 0.32);
    k.deco(0.68, 0.68, 0.74, navy, u, 4.21, z - s * 0.28);
    k.deco(0.46, 0.15, 0.1, glass, u, 4.59, z + s * 0.06);
  }
}

// The windlass pays out through a pair of pipes either side of the bow.
function anchors(k: Kit) {
  k.off(2.7, 1.25, 3, navy, -35.5, deck, 0);
  k.deco(2.94, 0.21, 3.18, steel, -35.5, deck + 1.13, 0);
  for (const s of both) {
    k.deco(0.98, 0.98, 0.88, gold, -35.5, deck + 0.22, s * 1.73);
    k.deco(1.43, 1.43, 0.19, red, -35.5, deck + 0.02, s * 2.22, { rz: TAU / 8 });
    k.deco(0.56, 0.56, 0.24, ivory, -35.5, deck + 0.46, s * 2.24);
    k.deco(1.21, 0.18, 1.25, navy, -35.5, deck, s * 5.42);
    for (let i = 0; i < 7; i++)
      k.deco(i % 2 ? 0.17 : 0.45, i % 2 ? 0.45 : 0.17, 0.49, steel, -35.5, deck + 0.05, s * (2.56 + 0.47 * i));
    const z = s * 6.79;
    k.deco(0.92, 0.77, 0.46, navy, -35.5, 4.26, z);
    k.deco(0.69, 0.55, 0.5, steel, -35.5, 4.39, z);
    k.deco(0.31, 2.81, 0.41, navy, -35.5, 1.69, z);
    k.deco(1.47, 0.26, 0.42, navy, -35.5, 3.73, z);
    for (const t of both) {
      beam(k, [-35.5, 1.76, z], [-35.5 + 1.04 * t, 2.41, z], 0.34, navy);
      k.deco(0.52, 0.51, 0.41, navy, -35.5 + 1.04 * t, 2.21, z, { rz: TAU / 8 });
    }
  }
}

// Handrails in three-tread panels. The breaks at the feet and heads leave safe runout.
function gangway(k: Kit, x: number, z: number, top: number, n: number, run: number, w: number, sign: number) {
  const direction = sign === 1 ? 'n' : 's';
  const y = top - n * 0.5;
  k.stairs(x, y, z + sign * (n - 0.5) * run, w, n, direction, navy, 0.5, run);
  for (let j = 0; j < n; j++) {
    const u = z + sign * (j + 0.5) * run;
    const h = top - j * 0.5;
    k.deco(w, 0.035, run * 0.92, steel, x, h - 0.02, u);
    k.deco(w, 0.045, run * 0.11, gold, x, h - 0.02, u + sign * run * 0.41);
    if (j % 3 === 0)
      for (const s of both) {
        const a = x + s * (w / 2 - 0.12);
        k.off(0.23, 1.65, run * 3, ivory, a, h - 1, z + sign * (j + 1.5) * run);
        k.deco(0.27, 0.15, run * 3, hull, a, h + 0.6, z + sign * (j + 1.5) * run);
        if (j === 0 || j === n - 3) beacon(k, a, h + 1.01, z + sign * (j + 1.5) * run);
      }
  }
}

// The open hold is shallow. The stairs and the ladder both reach the deck through their own hatches.
piece('Landmarks', 'ground', 'Icebreaker', {}, k => {
  k.off(59, 5.7, 11, hull, 1.5, 0, -5.5);
  k.off(18, 5.7, 11, hull, -19, 0, 5.5);
  k.off(21, 5.7, 11, hull, 20.5, 0, 5.5);
  for (const s of both) k.off(6.5, 5.7, 1, hull, s * 6.75, 0, 10.5);
  k.off(7, 1.3, 1, hull, 0, 4.4, 10.5);
  k.slab(
    [-28, -11, 31, 11],
    deck,
    timber,
    [
      [-9.25, 3, -6.75, 5.6],
      [-1.2, 3, 6, 7],
    ],
    0.3,
  );
  for (const [x, w, d] of [
    [-29.5, 3, 20],
    [-32.5, 3, 17],
    [-35.5, 3, 13],
    [-38, 2, 9],
    [-40, 2, 4],
    [32.5, 3, 20],
    [35, 2, 16],
  ]) {
    k.off(w, 5.7, d, hull, x, 0, 0);
    k.box(w, 0.3, d, timber, x, 5.7, 0);
    for (const s of both) {
      plates(k, x - w / 2, x + w / 2, (s * d) / 2, x !== -35.5);
      bulwark(k, x - w / 2, x + w / 2, s * (d / 2 - 0.2));
    }
    k.deco(w + 0.08, 1.3, d - 0.01, navy, x, 0, 0);
    k.deco(w + 0.08, 0.26, d - 0.01, teal, x, 1.3, 0);
    k.deco(w + 0.08, 0.48, d - 0.01, ivory, x, 5.52, 0);
  }
  plates(k, -28, -3.5, 11);
  plates(k, 3.5, 31, 11);
  plates(k, -28, 31, -11);
  anchors(k);
  word(k, 'AURORA', -11.18, 2.9, 10.7, 0.34, ivory, 1, {}, 0.72);
  word(k, '07', 28, 2.9, 10.7, 0.35, ivory, 1, {}, 0.72);
  // Longitudinal seams between the planks stop at the hatchways.
  for (let z = -10; z <= 10; z++) {
    if (z >= 3 && z <= 7) {
      k.deco(18.75, 0.02, 0.04, '#996444', -18.625, 5.993, z);
      k.deco(25, 0.02, 0.04, '#996444', 18.5, 5.993, z);
    } else k.deco(59, 0.02, 0.04, '#996444', 1.5, 5.993, z);
  }
  for (const [a, b] of [
    [-28, -24.5],
    [-19.5, 22.35],
    [27.65, 31],
  ])
    bulwark(k, a, b, 10.8);
  for (const [a, b] of [
    [-28, -11.25],
    [11.25, 31],
  ])
    bulwark(k, a, b, -10.8);
  bulwark(k, -6.75, 6.75, -10.8, 1.5);
  for (const s of both) {
    const x = 3.62 * s;
    k.deco(0.36, 4.5, 0.17, navy, x, 0, 11.06);
    for (let i = 0; i < 7; i++) k.deco(0.34, 0.28, 0.16, gold, x, i * 0.61 + 0.2, 11.1, { rz: 0.34 * s });
    lifeRing(k, 'z', 5 * s, 2.85, 11.2, 0.67);
    beacon(k, 4.2 * s, 3.95, 11.25);
    for (const z of [-10.8, 10.8]) beacon(k, 15 * s, 7.3, z);
  }
  k.deco(7, 0.22, 0.24, gold, 0, 4.38, 11.04);
  word(k, 'HOLD', 0, 5.04, 10.7, 0.15, ivory, 1, {}, 0.72);
  // A gantry, ribs and pipework under the deck pick out both exits from below.
  k.deco(19.9, 0.5, 0.36, navy, 0, 5.2, 8.9);
  k.deco(19.9, 0.35, 0.23, steel, 0, 2.1, 0.06);
  for (const s of both) {
    k.deco(0.34, 5.5, 0.46, navy, s * 9.87, 0, 8.9);
    k.deco(0.24, 0.22, 8.8, red, s * 9.76, 4.8, 4.44);
    for (let z = 1; z < 9; z += 2) k.deco(0.22, 5.7, 0.23, steel, s * 9.94, 0, z);
  }
  word(k, 'DECK', -4.1, 3.9, 0.14, 0.22, ivory);
  for (const s of both) beam(k, [-1.64, 3.9, 0.14], [-2.07, 3.9 + s * 0.46, 0.14], 0.18, gold);
  k.stairs(-0.9, 0, 5, 4, 12, 'e', steel, 0.5, 0.6);
  for (let i = 0; i < 12; i++) k.deco(0.09, 0.07, 4, gold, -1.2 + i * 0.6, 0.45 + i * 0.5, 5);
  k.off(2.5, 5.7, 0.3, teal, -8, 0, 2.85);
  k.ladder(-8, 3, 0, deck, 's', gold);
  // A three-sided coaming keeps the crew crossing the deck from falling into the ladder hatch.
  k.off(3, 1.25, 0.25, teal, -8, deck, 5.75);
  k.deco(3, 0.12, 0.29, gold, -8, deck + 1.18, 5.75);
  for (const s of both) {
    k.off(0.25, 1.25, 2.7, teal, -8 + s * 1.4, deck, 4.35);
    k.deco(0.29, 0.12, 2.7, gold, -8 + s * 1.4, deck + 1.18, 4.35);
    k.lamp(s * 4, 5.36, 8.3);
    k.lamp(s * 4, 5.36, 1.65);
    gangway(k, s * 9, -11, deck, 12, 0.75, 4, -1);
  }
  gangway(k, -22, 11, deck, 12, 1, 4.6, 1);
});

// A broad platform halfway up gives the stern route somewhere to duck behind the freight.
piece('Getting about', 'ground', 'Supply pier', {}, k => {
  gangway(k, 0, 11, 3, 6, 1, 5, 1);
  k.box(13, 3, 11, timber, 0, 0, 5.5);
  gangway(k, 0, -6, deck, 6, 1, 5, 1);
  k.off(5, 3, 6, timber, 0, 0, -3);
  for (const s of both) {
    for (const z of [0.3, 5.5, 10.7]) {
      k.off(0.55, 4.1, 0.55, navy, 6.34 * s, 0, z);
      k.deco(0.65, 0.17, 0.65, ivory, 6.34 * s, 4, z);
    }
    for (const h of [0.52, 2.69, 3.84]) k.off(0.24, 0.21, 11, steel, 6.44 * s, h, 5.5);
    for (const z of [0, 11]) lifeRing(k, 'z', 4.6 * s, 1.7, z + (z === 0 ? -0.09 : 0.09), 0.52);
  }
});

// Both rows of windows wrap the corners. The navigator looks out over the red towers of the stacks.
piece('Buildings', 'ground', 'Icebreaker bridge', {}, k => {
  k.off(12, 6.3, 10, ivory, 0, 0, 0);
  k.off(13, 3, 11, navy, 0, 6.3, 0);
  k.deco(12.15, 0.74, 10.15, teal, 0, 0, 0);
  k.deco(12.22, 0.15, 10.22, gold, 0, 0.74, 0);
  k.deco(13.4, 0.33, 11.4, red, 0, 6.18, 0);
  k.deco(13.4, 0.36, 11.4, ivory, 0, 9.24, 0);
  k.deco(13.1, 0.19, 11.1, gold, 0, 9.58, 0);
  for (const s of both) {
    for (let x = -5; x <= 5; x += 2) {
      k.deco(1.68, 1.72, 0.22, '#177599', x, 7, 5.46 * s);
      k.deco(1.68, 0.32, 0.26, glass, x, 8.4, 5.46 * s, glow);
      k.deco(0.2, 0.93, 0.12, '#91f8f7', x - 0.44, 7.58, 5.59 * s, { rz: -0.35 });
      k.deco(0.91, 1, 0.71, navy, x, 4.29, 4.7 * s);
      k.deco(0.68, 0.75, 0.74, glass, x, 4.42, 4.74 * s);
    }
    for (let z = -4; z <= 4; z += 2) {
      k.deco(0.22, 1.72, 1.68, '#177599', 6.46 * s, 7, z);
      k.deco(0.26, 0.32, 1.68, glass, 6.46 * s, 8.4, z, glow);
      k.deco(0.71, 1, 0.91, navy, 5.7 * s, 4.29, z);
      k.deco(0.74, 0.75, 0.68, glass, 5.74 * s, 4.42, z);
    }
    k.deco(2.5, 3.35, 0.13, navy, 0, 0, 5.04 * s);
    k.deco(2.13, 3.1, 0.13, teal, 0, 0, 5.07 * s);
    k.deco(0.96, 0.94, 0.1, ivory, 0, 1.75, 5.13 * s);
    k.deco(0.7, 0.68, 0.09, glass, 0, 1.88, 5.2 * s);
    k.deco(0.44, 0.14, 0.28, gold, 0.71 * s, 1.27, 5.21 * s);
    lifeRing(k, 'z', -3.1, 2.36, s * 5.16, 0.71);
    beacon(k, 0, 3.65, s * 5.28);
    for (const z of [-4.8, 4.8]) {
      k.deco(0.28, 5.62, 0.28, red, 6 * s, 0.71, z);
      k.deco(0.5, 0.5, 0.5, navy, 6 * s, 9.74, z);
      beacon(k, 6 * s, 10.48, z, s > 0 ? '#56ffb0' : '#ff7b56');
    }
    const x = s * 3;
    k.off(3.5, 6, 4, hull, x, 9.3, -1);
    k.deco(3.9, 0.63, 4.4, navy, x, 9.76, -1);
    k.deco(3.62, 1.09, 4.12, ivory, x, 12.72, -1);
    k.deco(3.65, 0.3, 4.15, gold, x, 12.42, -1);
    k.deco(3.86, 1.23, 4.38, navy, x, 14.32, -1);
    k.deco(2.86, 0.1, 3.39, '#071e36', x, 15.54, -1, { emit: 'smoke' });
    k.deco(0.19, 5.1, 0.28, steel, x + s * 1.87, 9.65, -1);
  }
  // Twin stays, a radar bar and a swallowtail burgee at the masthead.
  k.deco(0.44, 9.31, 0.44, navy, -5, 9.7, 2.8);
  for (const s of both) beam(k, [-5, 14, 2.8], [-5 + 1.38 * s, 9.7, 2.8], 0.17, steel);
  k.deco(5.43, 0.27, 0.36, ivory, -5, 15.97, 2.8);
  k.deco(3.26, 0.57, 0.74, navy, -5, 16.51, 2.8);
  k.deco(0.57, 0.52, 0.57, gold, -5, 18.82, 2.8);
  beacon(k, -5, 19.58, 2.8, '#ff8665');
  k.deco(2.85, 1.46, 0.13, red, -3.55, 17.33, 2.8, { breeze: 0.26 });
  for (const s of both) k.deco(0.58, 0.45, 0.13, red, -1.86, 17.835 + 0.5 * s, 2.8, { breeze: 0.26 });
  k.deco(0.5, 1.46, 0.18, ivory, -4.15, 17.33, 2.8, { breeze: 0.26 });
});

function hoist(k: Kit) {
  // Two triangular trusses and the cables that run back to the counterweight.
  for (const s of both) {
    const z = s * 0.69;
    beam(k, [-14, 11.5, z], [0, 6.6, z], 0.34, gold);
    beam(k, [-14, 13.2, z], [0, 8.3, z], 0.34, gold);
    for (let i = 0; i < 10; i++) {
      const a = (j: number) => [-j * 1.4, 6.6 + 0.49 * j + (j % 2) * 1.7, z];
      beam(k, a(i), a(i + 1), 0.24, hull);
    }
    beam(k, [-14, 13.2, z], [0, 14.51, z], 0.18, navy);
    beam(k, [0, 14.51, z], [3, 6.24, z], 0.18, navy);
    beam(k, [0, 14.51, z], [0, 8, z], 0.31, gold);
    beam(k, [-14, 12, z], [-14, 8.1, z], 0.16, navy);
    beam(k, [-14, 7.2, 0], [-14 + s * 1.32, 5.8, 0], 0.12, navy);
  }
  k.deco(1.06, 1.2, 1.85, navy, -14, 11.76, 0);
  k.deco(0.74, 1.1, 1.74, red, -14, 7.15, 0);
  k.deco(3.37, 2.5, 3.37, timber, -14, 3.38, 0);
  for (const s of both) {
    k.deco(0.24, 2.62, 3.53, navy, -14 + 1.27 * s, 3.32, 0);
    for (const t of both) beam(k, [-15.13, 4.63 + t, 1.74 * s], [-12.87, 4.63 - t, 1.74 * s], 0.22, ivory);
  }
}

piece('Cover and props', 'ground', 'Cargo crane', {}, k => {
  k.off(4, 2.5, 4, teal, 0, 0, 0);
  k.off(2, 6, 2, gold, 0, 2.5, 0);
  k.deco(4.26, 0.43, 4.26, navy, 0, 0, 0);
  k.deco(4.26, 0.35, 4.26, gold, 0, 2.28, 0);
  k.deco(3.4, 2.26, 3.78, navy, 0.66, 4.41, 0);
  k.deco(3.11, 1.53, 3.92, glass, 0.66, 4.87, 0);
  k.deco(3.9, 0.41, 4.26, hull, 0.66, 6.6, 0);
  k.deco(0.17, 1.78, 4, navy, 0.16, 4.83, 0);
  k.deco(2.1, 2.22, 3.21, teal, 2.97, 4.4, 0);
  k.deco(2.37, 0.43, 3.53, navy, 2.97, 4.31, 0);
  k.deco(0.52, 0.48, 2.08, red, 0, 14.29, 0);
  beacon(k, 0, 15.02, 0, '#ff8665');
  hoist(k);
});

// The signal halyard sags over the point between the crane and the mast.
function pennants(k: Kit) {
  const line = (i: number) => {
    const t = i / 14;
    return [-17 + t * 28, 14.56 + 1.44 * t - 4 * 4 * t * (1 - t), 4 + 3.8 * t];
  };
  const flags = [red, gold, teal, ivory, blue];
  for (let i = 1; i <= 14; i++) {
    const p = line(i);
    link(k, line(i - 1), p, 0.16, 0.16, navy);
    if (i === 14) break;
    const [x, y, z] = p;
    k.deco(1.22, 1.38, 0.15, flags[i % 5], x, y - 1.37, z, { breeze: [0.31, 0] });
    k.deco(i % 2 ? 0.38 : 1.22, i % 2 ? 1.38 : 0.43, 0.2, flags[(i + 3) % 5], x, y - (i % 2 ? 1.37 : 0.92), z, {
      breeze: [0.31, 0],
    });
  }
}

piece('Landmarks', 'ground', 'Icebreaker helm', {}, k => {
  k.off(4.5, 1.45, 1.3, navy, 0, 0, 0);
  k.off(0.55, 2.4, 0.6, timber, 0, 1.45, 0);
  k.deco(4.61, 0.17, 1.4, gold, 0, 1.37, 0);
  k.deco(4.62, 0.24, 1.42, teal, 0, 0, 0);
  for (const s of both) {
    k.deco(1.49, 0.8, 1.33, steel, s * 1.13, 0.38, 0);
    for (let i = 0; i < 3; i++) k.deco(1.2, 0.11, 1.36, navy, s * 1.13, 0.51 + i * 0.21, 0);
    beacon(k, s * 2, 1.77, 0, s > 0 ? '#56ffb0' : '#ff7b56');
  }
  // Eight turned handles, a double rim and brass plates on the hub.
  const oak = '#713626';
  const centre = 3.87;
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    const point = (angle: number, r: number, z = 0.44) => [r * Math.cos(angle), centre + r * Math.sin(angle), z];
    beam(k, point(a, 0.12), point(a, 2.38), 0.2, oak);
    beam(k, point(a, 0.72), point(a, 1.23), 0.29, timber);
    beam(k, point(a, 1.84), point(a, 2.33), 0.32, gold);
    beam(k, point(a, 2.33), point(a, 2.44), 0.37, oak);
    for (const d of [0, TAU / 16]) {
      beam(k, point(a + d, 1.55), point(a + d + TAU / 16, 1.55), 0.36, oak, {}, 0.32);
      beam(k, point(a + d, 1.55, 0.61), point(a + d + TAU / 16, 1.55, 0.61), 0.14, gold);
    }
    const [x, y, z] = point(a, 1.55);
    k.deco(0.19, 0.19, 0.62, light, x, y - 0.095, z, { rz: a, glow: true });
  }
  k.deco(1, 1, 1.3, oak, 0, centre - 0.5, 0.16, { rz: TAU / 8 });
  k.deco(0.92, 0.92, 1.37, gold, 0, centre - 0.46, 0.16);
  k.deco(0.61, 0.61, 1.42, navy, 0, centre - 0.305, 0.16, { rz: TAU / 8 });
  k.deco(0.3, 0.3, 1.49, light, 0, centre - 0.15, 0.16, glow);
  pennants(k);
});

piece(
  'Cover and props',
  'ground',
  'Deck locker',
  { w: num(4, 2, 8), h: num(1.3, 1, 3), c: colour(teal) },
  (k, { w, h, c }) => {
    k.off(w, h, 1.65, c, 0, 0, 0);
    k.deco(w + 0.12, 0.19, 1.75, navy, 0, 0, 0);
    k.deco(w + 0.12, 0.17, 1.75, navy, 0, h - 0.22, 0);
    k.deco(w + 0.06, 0.09, 1.68, ivory, 0, h - 0.05, 0);
    for (const s of both) {
      k.deco(0.16, h, 1.76, steel, s * (w / 2 - 0.3), 0, 0);
      for (const z of both) k.deco(0.22, 0.3, 0.09, gold, s * (w / 2 - 0.3), h - 0.4, z * 0.92);
      k.deco(0.58, 0.21, 0.12, navy, 0, h - 0.45, s * 0.86);
      k.deco(0.12, 0.21, 0.58, navy, s * (w / 2 + 0.04), h - 0.45, 0);
      if (h > 1.6) for (let i = 0; i < 3; i++) k.deco(w - 1.42, 0.065, 0.12, navy, 0, 0.48 + i * 0.15, s * 0.78);
    }
  },
);

piece('Cover and props', 'ground', 'Freight container', { c: colour(teal) }, (k, { c }) => {
  k.off(7.6, 3.2, 3.2, c, 0, 0, 0);
  for (let i = -5; i <= 5; i++) k.deco(0.22, 3.1, 3.38, c, i * 0.62, 0, 0);
  k.deco(7.72, 0.19, 3.48, navy, 0, 0, 0);
  k.deco(7.72, 0.16, 3.48, navy, 0, 3.03, 0);
  k.deco(7.68, 0.15, 3.36, snow, 0, 3.17, 0);
  for (const s of both) {
    k.deco(0.25, 3.2, 3.5, steel, 3.65 * s, 0, 0);
    k.deco(0.2, 3.1, 0.11, navy, 3.76 * s, 0, 0);
    for (const t of both) {
      k.deco(0.13, 3.05, 0.13, ivory, 3.84 * s, 0.08, 0.81 * t);
      k.deco(0.17, 0.14, 0.62, gold, 3.94 * s, 1.32, 0.7 * t);
    }
    k.deco(1.14, 0.58, 0.07, ivory, s * 2.64, 2.22, s * 1.72);
    for (let i = 0; i < 4; i++) k.deco(0.09, 0.37, 0.1, navy, s * 2.64 - 0.4 + 0.23 * i, 2.31, s * 1.74);
  }
});

// Pale fractured faces above a band of older, denser ice. Keep the crest low on the crouching pieces.
piece('Cover and props', 'ground', 'Pressure ridge', { w: num(7, 3, 16), h: num(2.4, 1, 7) }, (k, { w, h }) => {
  k.off(w, h, 3, floe, 0, 0, 0);
  k.deco(w + 0.04, 0.3 * h, 3.04, '#4db8de', 0, 0, 0);
  k.deco(w + 0.09, 0.24, 3.11, snow, 0, h - 0.21, 0);
  const n = Math.ceil(w / 2.4);
  const size = w / n;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * size - w / 2;
    const tilt = k.rnd(-0.31, 0.31);
    if (h > 2) {
      const y = h + k.rnd(0.11, Math.min(1.1, h * 0.32)) - 0.86;
      const width = size * k.rnd(0.63, 1.04);
      k.deco(width, 1.36, 2.7, '#a0eaf8', x, y - 0.59, 0, { rz: tilt });
      k.deco(width + 0.07, 0.31, 2.83, snow, x - 0.72 * Math.sin(tilt), y + 0.62, 0, { rz: tilt });
    }
    for (const s of both) {
      const face = k.rnd(0.48, 0.88) * size;
      const height = h * k.rnd(0.43, 1);
      k.deco(face, height, 0.35, i % 2 ? '#8de9f6' : '#5acade', x, 0, 1.4 * s, { rz: tilt });
      k.deco(face + 0.02, 0.24, 0.39, '#c2f5ff', x - 0.46 * height * Math.sin(tilt), height - 0.2, 1.4 * s, {
        rz: tilt,
      });
      k.deco(size * k.rnd(0.48, 1), k.rnd(0.2, 0.45), 0.59, snow, x, -0.07, 1.53 * s, { rz: -tilt });
    }
  }
});

piece('Cover and props', 'ground', 'Snowcat', {}, k => {
  k.off(6.8, 1.7, 3.6, red, 0, 0, 0);
  k.off(3.8, 1.45, 3.2, gold, -1.2, 1.7, 0);
  k.deco(6.93, 1.04, 3.87, navy, 0, 0, 0);
  k.deco(6.98, 0.22, 3.95, gold, 0, 1.04, 0);
  k.deco(4.1, 0.23, 3.46, hull, -1.2, 3.1, 0);
  k.deco(3.94, 0.12, 3.33, snow, -1.2, 3.31, 0);
  k.deco(2.32, 0.56, 2.92, steel, 1.92, 1.7, 0);
  k.deco(1.84, 0.27, 0.58, navy, -1.3, 3.42, 0);
  k.deco(1.55, 0.22, 0.41, gold, -1.3, 3.59, 0, glow);
  for (const s of both) {
    k.deco(1.52, 1.05, 3.32, navy, -1.2 + 0.89 * s, 1.94, 0);
    k.deco(1.35, 0.87, 3.4, glass, -1.2 + 0.89 * s, 2.03, 0);
    k.deco(3.92, 1.12, 1.36, navy, -1.2, 1.93, 0.73 * s);
    k.deco(4, 0.93, 1.19, glass, -1.2, 2.03, 0.73 * s);
    k.deco(0.22, 0.32, 0.54, light, -3.46, 1.32, 1.29 * s, glow);
    k.deco(0.2, 1.76, 0.2, navy, 1.25, 1.73, 1.58 * s);
    k.deco(0.28, 0.28, 0.28, steel, 1.25, 3.33, 1.58 * s);
    for (let i = -2; i <= 2; i++) {
      k.deco(0.83, 0.83, 0.12, steel, i * 1.32, 0.13, s * 1.94, { rz: TAU / 16 });
      k.deco(0.43, 0.43, 0.14, gold, i * 1.32, 0.31, s * 1.97);
    }
    for (let i = 0; i < 9; i++) k.deco(0.62, 0.02, 0.67, '#aad9ef', 3.86 + 0.97 * i, -0.01, 1.36 * s);
  }
});

// Pickets pegged to the snow on the approach side. Both ends of the ridge lead to the same crossing.
piece('Cover and props', 'ground', 'Ice marker', { way: choice('HOLD', 'BOW', 'HOLD', 'PIER') }, (k, { way }) => {
  const c = way === 'BOW' ? gold : way === 'HOLD' ? glass : hull;
  k.deco(5.72, 1.4, 0.18, navy, 0, 1.25, 0);
  k.deco(5.84, 0.12, 0.24, c, 0, 2.63, 0);
  word(k, way, 0, 1.95, 0.11, 0.184, ivory);
  for (const s of both) {
    k.deco(0.21, 3.23, 0.19, gold, s * 1.8, 0, -0.12);
    for (const t of both) beam(k, [2.56 * s, 1.95, 0.15], [2.15 * s, 1.95 + t * 0.36, 0.15], 0.19, c);
    beacon(k, 1.8 * s, 3.45, -0.12);
  }
});

// The expedition's insulated tents, with short radio masts and a lit storm flap at each entrance.
piece('Buildings', 'ground', 'Polar tent', { c: colour('#ff872e') }, (k, { c }) => {
  k.off(7.6, 2.65, 6.1, c, 0, 0, 0);
  k.off(5.55, 1.15, 6, c, 0, 2.65, 0);
  k.deco(7.74, 0.54, 6.2, navy, 0, 0, 0);
  k.deco(5.77, 0.18, 6.28, snow, 0, 3.78, 0);
  k.deco(2.73, 2.62, 0.24, navy, 0, 0, 3.06);
  k.deco(2.24, 2.39, 0.16, ivory, 0, 0, 3.17);
  k.deco(0.13, 2.41, 0.09, red, 0, 0, 3.26);
  k.deco(1.16, 0.55, 0.24, light, 0, 2.77, 3.03, glow);
  k.deco(0.18, 3.75, 0.18, navy, 2, 3.86, -2);
  k.deco(1.74, 1.18, 0.11, red, 2.88, 6.19, -2, { breeze: 0.3 });
  k.deco(0.91, 0.26, 0.14, ivory, 2.88, 6.65, -2, { breeze: 0.3 });
  beacon(k, 2, 7.84, -2, '#ff995b');
  for (const s of both) {
    beam(k, [s * 2.81, 3.84, 0], [s * 3.8, 2.63, 0], 0.28, c, {}, 6.22);
    for (let z = -2; z < 3; z += 2) {
      k.deco(0.12, 2.8, 0.19, navy, 3.85 * s, 0, z);
      beam(k, [s * 2.81, 3.91, z], [s * 3.89, 2.63, z], 0.22, navy);
      k.deco(5.72, 0.12, 0.19, navy, 0, 3.91, z);
    }
    k.deco(0.95, 0.94, 6.2, steel, s * 2.58, 1.35, 0);
    k.deco(0.74, 0.72, 6.26, light, s * 2.58, 1.46, 0, glow);
  }
});

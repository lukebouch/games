// The people who watch the mountain, and those who came to sit in its hot water.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { chestAt, word } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import {
  BASALT,
  both,
  BRASS,
  BRASS2,
  brazier,
  CORAL,
  courses,
  CREAM,
  disc,
  EDGE,
  EMBER,
  FLAME,
  INK,
  lantern,
  link,
  MAGMA,
  PLANK,
  TAU,
  TEAL,
  TIMBER,
  TIMBER2,
} from './stone.ts';

const HULL = '#f4efe4';
const HULL2 = '#e3dccd';

/** The drum that draws what the mountain is saying, and its needle, which never stops. */
function seismograph(k: Kit, z: number) {
  k.off(4.6, 0.6, 2, INK, 0, 0, z);
  k.off(4.2, 1.3, 1.1, CREAM, 0, 0.9, z);
  k.off(4.2, 1, 1.4, CREAM, 0, 1.05, z);
  for (const s of both) k.off(0.3, 2, 1.7, BRASS, s * 2.25, 0.5, z);
  let y = 1.55;
  for (let i = 0; i < 26; i++) {
    const wild = Math.abs(i - 15) < 5 ? 0.9 : 0.2;
    const to = 1.55 + wild * (hash(i, 3, 681) - 0.5);
    link(k, [-2 + i * 0.154, y, z + 0.73], [-2 + (i + 1) * 0.154, to, z + 0.73], 0.03, 0.05, '#d8402f');
    y = to;
  }
  for (const s of both) link(k, [s * 2.25, 2.4, z + 0.7], [s * 1.65, 2.9, z + 1.3], 0.09, 0.09, BRASS);
  link(k, [0.6, 2.9, z + 1.3], [0.35, 1.7, z + 0.73], 0.07, 0.07, BRASS);
  k.deco(3.4, 0.1, 0.1, BRASS, 0, 2.86, z + 1.3);
}

/** Rumble Station: a white dome with a lookout on top, where they listen to the mountain. 14 m by 14, doors south and north. */
piece('Landmarks', 'ground', 'Rumble station', {}, k => {
  const H = 3.3;
  k.deco(12.6, 0.05, 9, '#8d93a2', 0, 0, 0);
  k.deco(9, 0.052, 12.6, '#8d93a2', 0, 0, 0);
  for (const s of both) {
    k.wall(
      'x',
      0,
      s * 6.6,
      8,
      H,
      [
        [0, 2, 0, 2.5],
        [-2.7, 1.3, 1.1, 2.3],
        [2.7, 1.3, 1.1, 2.3],
      ],
      HULL,
      0,
      0.5,
      TEAL,
    );
    k.wall(
      'z',
      s * 6.6,
      0,
      8,
      H,
      [
        [-1.9, 1.6, 1.1, 2.3],
        [1.9, 1.6, 1.1, 2.3],
      ],
      HULL,
      0,
      0.5,
      TEAL,
    );
    for (const t of both) {
      for (let i = 0; i < 4; i++)
        k.off(1.1, H - i * 0.004, 1.1, i % 2 ? HULL2 : HULL, s * (4.2 + i * 0.72), 0, t * (6.36 - i * 0.72));
      k.footing(0.9, H + 0.5, 0.9, TEAL, s * 5.5, 0, t * 5.5);
    }
  }
  // The deck round the dome, and up on to it.
  k.box(9, 0.3, 13.6, HULL2, 0, H, 0);
  for (const s of both) k.box(2.3, 0.3, 9, HULL2, s * 5.65, H, 0);
  k.railing(
    [-4.5, -6.8, 4.5, 6.8],
    H + 0.3,
    [
      ['e', 0, 9],
      ['w', 0, 9],
    ],
    0.7,
    TEAL,
    0.14,
  );
  for (const s of both) k.rail('z', s * 6.72, H + 0.3, 0, 9, s > 0 ? [[2.6, 1.7]] : [], 0.7, TEAL, 0.14);
  k.ladder(6.8, 2.6, 0, H + 0.3, 'e');
  // The dome, solid, with a band of glass and a slot in it.
  for (let i = 0; i < 6; i++) {
    const r = 4.3 * Math.cos((i / 6) * (Math.PI / 2) * 0.93);
    disc(k, 'off', r, 0.72, i === 1 ? '#54c4d6' : i % 2 ? HULL2 : HULL, 0, H + 0.3 + i * 0.7, 0);
  }
  for (let i = 0; i < 5; i++)
    k.deco(0.7 - i * 0.025, 0.8, 0.3, CORAL, 0, H + 0.5 + i * 0.72, 4.4 * Math.cos((i / 6) * 1.46) + 0.1, {
      rx: -i * 0.2,
    });
  const top = H + 4.5;
  k.off(0.3, 6, 0.3, '#8d93a2', 0, top, 0);
  for (let i = 0; i < 4; i++)
    k.deco(2.4 - i * 0.5, 0.1, 0.1, i % 2 ? CORAL : HULL, 0, top + 2.4 + i * 0.9, 0, { ry: i * 0.8 });
  k.moving({ kind: 'rock', x: 0, y: top + 1.6, z: 0, yaw: 0, axis: 'up', swing: 1.2, rate: 0.4 }, () => {
    k.deco(0.22, 0.22, 0.54, HULL2, 0, top + 1.5, 0.26);
    k.deco(2.2, 1.3, 0.16, HULL, 0, top + 1, 0.5);
    k.deco(1.4, 0.9, 0.2, TEAL, 0, top + 1.2, 0.56);
  });
  k.deco(0.34, 0.34, 0.34, '#ff3b30', 0, top + 6, 0, { glow: true });
  k.lamps.push({ x: 0, y: top + 6.4, z: 0, i: 6, night: true, halo: '#ff3b30' });
  seismograph(k, -1.2);
  // A model of the mountain on a table, desks, and a board of lights.
  k.off(2.6, 0.9, 2, TIMBER, -3.9, 0, 2.6);
  for (let i = 0; i < 4; i++)
    k.deco(
      2 - i * 0.46,
      0.24,
      1.5 - i * 0.32,
      ['#55a844', '#8b944c', BASALT[2], BASALT[0]][i],
      -3.9,
      0.9 + i * 0.24,
      2.6,
    );
  k.deco(0.3, 0.2, 0.3, EMBER, -3.9, 1.82, 2.6, { glow: true });
  k.off(0.7, 2.1, 4, INK, 6, 0, -0.1);
  for (let i = 0; i < 15; i++)
    k.deco(
      0.06,
      0.2,
      0.3,
      [TEAL, EMBER, '#8fdc5a', '#ff3b30'][Math.floor(4 * hash(i, 8, 682))],
      5.62,
      0.8 + (i % 3) * 0.4,
      -1.6 + Math.floor(i / 3) * 0.75,
      { glow: true },
    );
  k.off(2, 0.8, 0.9, CREAM, 3.6, 0, 4.4);
  k.deco(0.7, 0.5, 0.1, '#54c4d6', 3.6, 0.8, 4.2, { glow: true });
  for (const s of both) k.deco(0.14, 0.14, 1, TIMBER2, s * 1.8, 3.2, 6.45);
  k.deco(4.4, 0.9, 0.12, TEAL, 0, 2.7, 6.95);
  word(k, 'RUMBLE', 0, 3.1, 7.03, 0.13, CREAM);
  k.lamps.push({ x: 0, y: 2.8, z: 1.6, i: 9 });
});

/** A dish on a stand that listens to the ground, and the wires off it. */
piece('Cover and props', 'ground', 'Listening post', { turned: num(0, 0, 3, 1) }, (k, { turned }) => {
  k.footing(1.6, 0.5, 1.6, BASALT[2], 0, 0, 0);
  k.off(0.9, 1.3, 0.9, HULL, 0, 0.5, 0);
  k.deco(1, 0.2, 1, TEAL, 0, 1.4, 0);
  const f = { ry: turned * 1.3, rx: -0.6 };
  k.deco(2.4, 0.16, 1.7, HULL, 0, 2.1, 0, f);
  k.deco(1.7, 0.18, 2.4, HULL2, 0, 2.1, 0, f);
  k.deco(0.12, 1.2, 0.12, CORAL, 0, 2.1, 0, f);
  k.off(0.3, 0.8, 0.3, '#8d93a2', 0, 1.6, 0);
  k.deco(0.2, 0.2, 0.2, '#ff3b30', 0.36, 1.62, 0.36, { glow: true });
});

/** The beacon: a tower of black stone with a fire on top that can be seen from the next island. Stairs up inside. 9 m by 9. */
piece('Landmarks', 'ground', 'Great beacon', { storeys: num(4, 2, 5, 1) }, (k, { storeys }) => {
  const n = Math.round(storeys);
  for (let f = 0; f < 2; f++) k.footing(9.4 - f, 0.24, 9.4 - f, BASALT[3], 0, -0.24 - (1 - f) * 0.02, 0);
  k.house(0, 0, 7, 7, {
    fl: n,
    c: BASALT[0],
    r: 'flat',
    s: [[0, 1.7, 0, 2.3]],
    n: [[0, 1.7, 0, 2.3]],
    e: [],
    w: [],
    up: { n: [[0, 0.8, 0.9, 2.4]], s: [[0, 0.8, 0.9, 2.4]], e: [[1.6, 0.8, 0.9, 2.4]], w: [[-1.6, 0.8, 0.9, 2.4]] },
    inner: false,
    floor: PLANK,
    deck: '#625e6d',
    parapet: 0.9,
  });
  const top = n * 3;
  for (const s of both) {
    courses(k, 'x', s * 3.54, -3.4, 3.4, 0, top, 5 + s, u => Math.abs(u) < 1.6);
    courses(k, 'z', s * 3.54, -3.4, 3.4, 0, top, 9 + s, u => Math.abs(u) > 0.6 && Math.abs(u) < 2.9);
    for (const t of both) {
      k.footing(1.3, top - 1.2, 1.3, BASALT[3], s * 3.3, 0, t * 3.3);
      // Horns at the corners, that hold the bowl.
      let [x, y] = [3.35, top - 1.2];
      for (let i = 0; i < 5; i++) {
        const nx = 3.35 + 0.55 * Math.sin(i * 0.8) - (i > 2 ? (i - 2) * 0.72 : 0);
        const ny = y + 1.35;
        link(k, [s * x, y, t * x], [s * nx, ny, t * nx], 0.8 - i * 0.09, 0.8 - i * 0.09, BASALT[i % 4]);
        [x, y] = [nx, ny];
      }
      k.deco(0.4, 0.6, 0.4, BRASS, s * x, y, t * x);
    }
    k.deco(2, 3.2, 0.1, CORAL, 0, top - 4, s * 3.62, { breeze: 0.08 });
    k.deco(0.9, 0.9, 0.14, FLAME, 0, top - 2.6, s * 3.64, { rz: 0.78 });
  }
  // The bowl stands on legs, high enough to walk about under.
  for (const s of both) for (const t of both) k.off(0.4, 2.7, 0.4, BRASS2, s * 1.1, top, t * 1.1);
  disc(k, 'off', 1.7, 0.4, BRASS2, 0, top + 2.6, 0);
  disc(k, 'off', 2.2, 0.5, BRASS, 0, top + 3, 0);
  disc(k, 'deco', 1.9, 0.3, MAGMA, 0, top + 3.4, 0, true);
  for (let i = 0; i < 12; i++) {
    const r = (s: number) => hash(i, 4, 690 + s);
    const a = i * 2.4;
    const far = 1.3 * (i / 12);
    k.deco(
      0.7 + 0.4 * r(1),
      2.6 - far * 1.3 + r(2),
      0.7,
      [FLAME, EMBER, MAGMA][i % 3],
      far * Math.cos(a),
      top + 3.5,
      far * Math.sin(a),
      {
        glow: true,
        ry: r(3) * 3,
        breeze: 0.35,
        ...(i < 2 ? { emit: 'embers' as const } : {}),
      },
    );
  }
  k.lamps.push({ x: 0, y: top + 5.4, z: 0, i: 26, night: true, halo: EMBER }, { x: 0, y: 2.4, z: 0, i: 6 });
});

/** A bath house with a pool of hot water in the floor, open on all sides under two roofs. 14 m by 11. */
piece('Buildings', 'ground', 'Bath house', {}, k => {
  const [w, d] = [14, 11];
  const deck = 1;
  // A floor of planks round the pool, up two steps.
  k.slab([-w / 2, -d / 2, w / 2, d / 2], deck, PLANK, [[-4, -3, 4, 3]], 0.3);
  k.footing(w - 0.3, 0.7, d - 0.3, BASALT[1], 0, 0, 0);
  for (const s of both) {
    k.deco(8.4, 0.44, 0.4, EDGE, 0, deck - 0.32, s * 3.15);
    k.deco(0.4, 0.442, 6.4, EDGE, s * 4.15, deck - 0.322, 0);
    k.stairs(0, 0, s * (d / 2 + 0.9), 4, 2, s > 0 ? 'n' : 's', BASALT[2], 0.5, 0.6);
    k.stairs(s * (w / 2 + 0.9), 0, 0, 3, 2, s > 0 ? 'w' : 'e', BASALT[2], 0.5, 0.6);
    for (const x of [-6.6, -2.5, 2.5, 6.6]) k.off(0.36, 3, 0.36, '#c8402f', x, deck, s * (d / 2 - 0.4));
    for (const z of [-2, 2]) k.off(0.36, 3, 0.36, '#c8402f', s * 6.6, deck, z);
    // Screens to hide behind.
    k.off(3.2, 1.9, 0.14, CREAM, s * 4.6, deck, -s * (d / 2 - 0.4));
    for (let i = -1; i < 2; i++) k.deco(0.1, 1.9, 0.18, TIMBER2, s * 4.6 + i * 1.06, deck, -s * (d / 2 - 0.4));
    for (const t of both) k.deco(0.05, 0.17, 0.05, INK, s * 3.4, deck + 2.83, t * (d / 2 - 0.3));
    lantern(k, s * 3.4, deck + 2.8, d / 2 - 0.3);
    lantern(k, s * 3.4, deck + 2.8, -d / 2 + 0.3, '#ff5a3a', false);
  }
  k.deco(8, 0.02, 6, '#2f9f98', 0, 0.71, 0);
  k.water(-4, -3, 4, 3, 0.95);
  k.deco(0.5, 0.2, 0.5, '#fff', 1.4, 1.2, 0.6, { hide: true, emit: 'smoke' });
  const y = deck + 3;
  for (let i = 0; i < 3; i++)
    k.off(w + 2 - i * 2.2, 0.4, d + 2 - i * 2.2, i % 2 ? '#1a6f7a' : '#23909c', 0, y + i * 0.4, 0);
  k.off(8, 1.1, 5, CREAM, 0, y + 1.2, 0);
  for (let i = 0; i < 4; i++)
    k.off(10.4 - i * 1.3, 0.4, 7.4 - i * 1.9, i % 2 ? '#1a6f7a' : '#23909c', 0, y + 2.3 + i * 0.4, 0);
  for (const s of both) {
    for (const t of both) link(k, [s * 7.2, y + 0.3, t * 5.6], [s * 8.8, y + 1, t * 7.2], 0.5, 0.24, '#1a6f7a');
    k.deco(0.5, 0.9, 0.5, BRASS, s * 2.7, y + 3.9, 0);
  }
  k.deco(3.6, 0.9, 0.12, INK, 0, y - 0.6, d / 2 + 0.7);
  word(k, 'BATHS', 0, y - 0.2, d / 2 + 0.78, 0.13, FLAME);
  k.lamps.push({ x: 0, y: deck + 2.6, z: 0, i: 8 });
});

/** The old turtle of the lagoon, 16 m long, asleep with a garden on its back and room under its shell. */
piece('Landmarks', 'ground', 'Stone turtle', {}, k => {
  const SHELL = ['#5f7f55', '#6f8f5c', '#557349', '#7f9c63'];
  const SKIN = ['#7c8a78', '#6d7b6b', '#8a9785'];
  // The shell, a storey clear of the ground at each side, and hollow.
  for (const s of both) {
    support(k, 9, 1.6, 1.2, SKIN[1], 0, s * 4.6);
    k.off(9, 1.2, 1.2, SHELL[0], 0, 1.6, s * 4.6);
    for (const x of [-4.6, 4.8]) {
      support(k, 2.8, 1.1, 3, SKIN[0], x, s * 5.6);
      support(k, 2, 0.7, 2, SKIN[2], x + 1, s * 7.2);
    }
    support(k, 1.2, 2.8, 3, SKIN[1], s * 5, 3.1);
    support(k, 1.2, 2.8, 2, SKIN[1], s * 5, -3.6);
  }
  // Its belly, dry when it lies in shallow water, and a lower step for whoever swims to it.
  support(k, 9, 0.3, 8, SKIN[2], 0, 0);
  support(k, 2.4, 0.2, 1.2, SKIN[2], -1.4, 9.2);
  k.box(12.4, 0.6, 9.4, SHELL[1], 0, 2.8, 0);
  k.box(10.6, 0.5, 10.8, SHELL[0], 0, 2.85, 0);
  k.box(9.4, 0.5, 7.4, SHELL[2], 0, 3.4, 0);
  k.box(7.4, 0.5, 5.6, SHELL[3], 0, 3.9, 0);
  k.box(5, 0.5, 3.6, SHELL[1], 0, 4.4, 0);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU;
    k.deco(1.9, 0.34, 1.6, SHELL[i % 4], 5.4 * Math.cos(a), 3.2, 4.5 * Math.sin(a), { ry: -a, rz: -0.2 });
  }
  for (const [x, z] of [
    [-2.6, 0],
    [2.6, 0],
    [0, 2.2],
    [0, -2.2],
  ])
    k.deco(1.5, 0.12, 1.5, '#8fae6a', x, Math.abs(z) > 1 ? 4.4 : 4.4, z, { ry: 0.78 });
  // Its head, out to the east with its eyes shut, and its tail.
  support(k, 5.2, 2.2, 2.6, SKIN[0], 7, 0);
  k.off(3, 2.2, 2.9, SKIN[2], 9.4, 0.8, 0);
  k.off(1.2, 1.2, 2.3, SKIN[0], 11.2, 0.9, 0);
  for (const s of both) {
    k.deco(0.9, 0.12, 0.1, INK, 10, 2.2, s * 1.47, { rz: 0.16 });
    k.deco(1.1, 0.3, 0.2, SKIN[1], 9.9, 2.5, s * 1.46);
  }
  k.deco(1.3, 0.1, 1.9, INK, 11.24, 1.32, 0);
  support(k, 4, 1.1, 1.2, SKIN[1], -6.4, 0);
  // Steps up its side, where the shell has worn.
  for (let i = 0; i < 6; i++) {
    const z = 8.4 - i * 0.6;
    support(k, 2, 0.5 + 0.55 * i, 0.6, SHELL[(i + 1) % 4], -1.4, z, true);
  }
  chestAt(k, 0, 0.3, -1, 'gilded');
  for (const s of both) k.deco(0.3, 0.3, 0.3, '#35c3b8', s * 2.6, 0.2, -1.4, { glow: true, ry: 0.5 });
  k.lamps.push({ x: 0, y: 1.9, z: 1.2, i: 5, halo: '#35c3b8' });
  brazier(k, 1.6, 4.9, 0.8, 0.3, 0.7);
});

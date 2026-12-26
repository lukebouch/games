// The circus: a striped big top with a ring, a high wire and two swings, a cannon, a strong man's bell and a very
// fierce lion.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  DARK,
  GAY,
  GOLD,
  INK,
  IRON,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  STEEL,
  STRAW,
  TEAL,
  TIMBER,
  WHITE,
  around,
  ball,
  both,
  bulbs,
  columns,
  fling,
  glow,
  off,
  pennants,
  rod,
  slice,
  wheel,
  type Visitor,
} from './parts.ts';

/**
 * The big top: its middle, how far out its wall is, how high that is, how high the platforms of the high wire are, and
 * how far from the middle its two poles stand.
 */
const TX = -1;
const TZ = -3;
const R = 7.5;
const EAVE = 3.5;
const WIRE = 3.8;
const POLE = 3;
const canvas = (x: number, z: number) => (slice(x, z, 16) % 2 ? RED : CREAM);
/** The roof's height over a point: steeper toward the poles, as canvas hangs. */
const roof = (r: number) => EAVE + 8.2 * Math.max(0, 1 - r / R) ** 1.2;
/** The hole in the crown, for whoever climbs up there. */
const CROWN = 1.05;

const inside = (x: number, z: number) => around(x, z) <= R;
/** The four ways out of a square of the ground. */
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** The wall, a panel to each metre of its edge, open to the south and north. */
function tentWall(k: Kit) {
  const n = Math.ceil(R);
  for (let j = -n; j < n; j++) {
    for (let i = -n; i < n; i++) {
      const x = i + 0.5;
      const z = j + 0.5;
      if (!inside(x, z)) continue;
      for (const [a, b] of SIDES) {
        if (inside(x + a, z + b)) continue;
        if (b && Math.abs(x) < (b > 0 ? 2 : 1.5)) continue;
        panel(k, x, z, a, b);
      }
    }
  }
}
/** The panel on side a, b of the square whose middle is x, z. */
function panel(k: Kit, x: number, z: number, a: number, b: number) {
  const c = canvas(x + a * 0.5, z + b * 0.5);
  const px = TX + x + a * 0.4;
  const pz = TZ + z + b * 0.4;
  k.off(a ? 0.2 : 1, EAVE, b ? 0.2 : 1, c, px, 0, pz);
  // A scalloped valance under the eave, in the other colour.
  const other = c === RED ? CREAM : RED;
  k.deco(a ? 0.1 : 0.9, 0.42, b ? 0.1 : 0.9, other, px + a * 0.24, EAVE - 0.34, pz + b * 0.24);
  k.deco(a ? 0.1 : 0.5, 0.2, b ? 0.1 : 0.5, GOLD, px + a * 0.25, EAVE - 0.5, pz + b * 0.25);
}
function tentRoof(k: Kit) {
  columns(
    k,
    R + 1,
    0.5,
    (x, z) => {
      const r = around(x, z);
      if (r > R + 0.4 || r < CROWN) return null;
      return [canvas(x, z), Math.round((roof(r + 0.75) - 0.12) * 10) / 10, Math.round(roof(r) * 10) / 10];
    },
    off,
    TX,
    TZ,
  );
}
/** Sawdust, and the ring's kerb in red and white, open where the ways in are. */
function ring(k: Kit) {
  columns(
    k,
    R,
    0.5,
    (x, z) => {
      const r = around(x, z);
      if (r > R - 0.2) return null;
      if (r < 3.1) return [STRAW, 0, 0.045];
      return [(Math.floor(x) + Math.floor(z)) & 1 ? '#c9a468' : '#cfac72', 0, 0.03];
    },
    { deco: true },
    TX,
    TZ,
  );
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * Math.PI * 2;
    const x = Math.cos(a) * 3.35;
    const z = Math.sin(a) * 3.35;
    if (Math.abs(x) > 1.1) {
      k.off(0.95, 0.42, 0.95, i & 1 ? RED : WHITE, TX + x, 0, TZ + z);
      k.deco(1, 0.08, 1, GOLD, TX + x, 0.42, TZ + z);
    }
  }
}
/** Benches in three steps either side, blue with a star on each end. */
function benches(k: Kit) {
  for (const s of both) {
    for (let t = 0; t < 3; t++) {
      const x = TX + s * (4.75 + t * 0.85);
      const l = [6.4, 6, 6][t];
      k.box(0.85, 0.5 * (t + 1), l, t & 1 ? SKY : NAVY, x, 0, TZ);
      if (t > 1) k.box(1.05, 0.5 * (t + 1), l, NAVY, x + s * 0.95, 0, TZ);
      k.deco(0.5, 0.05, l - 0.2, CREAM, x, 0.5 * (t + 1), TZ);
      for (const e of both) k.deco(0.4, 0.4, 0.04, GOLD, x, 0.5 * t + 0.06, TZ + e * (l / 2 + 0.01), { rz: 0.78 });
    }
  }
}

/** Two king poles with a platform each, up a ladder, and a plank of a wire between them. */
function highWire(k: Kit) {
  for (const s of both) {
    const z = TZ + s * POLE;
    k.off(0.4, roof(POLE) - 0.3, 0.4, CREAM, TX + 1.05, 0, z);
    for (let y = 0.5; y < 6.4; y += 0.9) k.deco(0.44, 0.45, 0.44, RED, TX + 1.05, y, z);
    k.span(TX - 0.85, WIRE - 0.2, z - 0.8, TX + 0.85, WIRE, z + 0.8, PLANK);
    k.deco(1.86, 0.16, 1.76, GOLD, TX, WIRE - 0.3, z);
    for (const e of both) {
      k.off(0.1, 0.75, 1.5, TIMBER, TX + e * 0.8, WIRE, z);
      k.deco(0.16, 0.1, 1.6, GOLD, TX + e * 0.8, WIRE + 0.75, z);
    }
    k.ladder(TX, z + s * 0.8, 0, WIRE, s > 0 ? 's' : 'n', GOLD);
    for (const e of both) rod(k, [TX + e * 0.75, WIRE + 0.2, z], [TX + 1.05, WIRE + 1.9, z], 0.07, IRON);
  }
  // The wire, wide enough to walk for those who dare, and its net.
  k.box(0.34, 0.12, POLE * 2 - 1.6, STEEL, TX, WIRE - 0.12, TZ);
  for (let i = -5; i <= 5; i++) rod(k, [TX - 2.2, 2.7, TZ + i * 0.4], [TX + 2.2, 2.7, TZ + i * 0.4], 0.035, WHITE);
  for (let i = -5; i <= 5; i++) rod(k, [TX + i * 0.44, 2.7, TZ - 2], [TX + i * 0.44, 2.7, TZ + 2], 0.035, WHITE);
  for (const i of both) {
    for (const j of both) rod(k, [TX + i * 2.2, 2.7, TZ + j * 2], [TX + i * 2.9, 0.42, TZ + j * 2.5], 0.09, IRON);
  }
  // Two swings, to and fro across the ring.
  for (const s of both)
    k.moving(
      {
        kind: 'rock',
        axis: 'across',
        swing: 0.5,
        rate: 1.5,
        phase: s,
        x: TX + s * 2.2,
        y: 6.9,
        z: TZ + s * 1.4,
        yaw: 0,
      },
      () => {
        const x = TX + s * 2.2;
        const z = TZ + s * 1.4;
        for (const e of both) k.deco(0.05, 2.6, 0.05, CREAM, x, 4.3, z + e * 0.45);
        k.deco(0.12, 0.12, 1.2, GOLD, x, 4.2, z);
      },
    );
}

/** The way in, with the name over it in lights. */
function entrance(k: Kit) {
  const z = TZ + R + 0.9;
  for (const s of both) {
    k.off(0.7, 5.2, 0.7, NAVY, TX + s * 3.4, 0, z);
    k.deco(0.82, 0.3, 0.82, GOLD, TX + s * 3.4, 0, z);
    k.deco(0.86, 0.26, 0.86, GOLD, TX + s * 3.4, 5.2, z);
    for (let y = 0.6; y < 5; y += 0.55) k.deco(0.2, 0.2, 0.2, '#ffe08a', TX + s * 3.4, y, z + 0.38, glow);
    ball(k, TX + s * 3.4, 5.75, z, 0.45, 0.225, (_, y) => (y > 0 ? GOLD : RED), { deco: true });
    // Drapes tied back.
    k.deco(0.5, 3.3, 0.16, RED, TX + s * 1.95, 0.1, z - 0.6);
    k.deco(0.3, 3.3, 0.18, '#b8352c', TX + s * 1.65, 0.1, z - 0.62);
    k.deco(0.62, 0.2, 0.22, GOLD, TX + s * 1.85, 1.3, z - 0.6);
  }
  k.off(6.6, 1.7, 0.4, RED, TX, 3.5, z);
  k.deco(6.9, 0.18, 0.56, GOLD, TX, 3.36, z);
  k.deco(6.9, 0.18, 0.56, GOLD, TX, 5.14, z);
  word(k, 'CIRCUS', TX, 4.35, z + 0.23, 0.235, '#fff4cf', 1, glow);
  for (let i = 0; i <= 12; i++) {
    for (const y of [3.4, 5.18]) k.deco(0.16, 0.16, 0.16, '#ffe08a', TX - 3.3 + i * 0.55, y, z + 0.32, glow);
  }
  // A striped awning from it to the tent.
  for (let i = 0; i < 6; i++) k.off(0.84, 0.14, 1.5, i & 1 ? CREAM : RED, TX - 2.1 + i * 0.84, 3.36, z - 0.85);
}

/** The strong man's tower: paint its button and the puck flies up to the bell. */
const SX = -8.7;
const SZ = 8.2;
function strongman(k: Kit) {
  k.box(2.4, 0.3, 2.2, PLANK, SX, 0, SZ);
  k.deco(2.5, 0.1, 2.3, GOLD, SX, 0.02, SZ);
  k.off(1.3, 7.4, 0.35, NAVY, SX, 0.3, SZ - 0.7);
  for (const s of both) k.off(0.18, 7.8, 0.5, GOLD, SX + s * 0.7, 0.3, SZ - 0.7);
  for (let i = 0; i < 9; i++) {
    k.deco(i % 2 ? 0.34 : 0.6, 0.09, 0.05, CREAM, SX - 0.3, 1.1 + i * 0.68, SZ - 0.5);
    k.deco(
      0.3,
      0.3,
      0.05,
      [TEAL, TEAL, SKY, SKY, '#ffcf3f', '#ffcf3f', PINK, RED, RED][i],
      SX + 0.36,
      1 + i * 0.68,
      SZ - 0.5,
    );
  }
  k.deco(0.1, 6.4, 0.06, IRON, SX, 0.9, SZ - 0.49);
  // The bell, and a gold star over it.
  k.off(1.9, 0.2, 0.7, RED, SX, 8, SZ - 0.7);
  for (const [w, h, y] of [
    [0.9, 0.25, 7.2],
    [0.7, 0.35, 7.45],
    [0.4, 0.2, 7.8],
  ])
    k.deco(w, h, w, GOLD, SX, y - 0.1, SZ - 0.2);
  for (const a of [0, 0.785]) k.deco(0.8, 0.8, 0.16, GOLD, SX, 8.3, SZ - 0.7, { rz: a });
  k.off(0.9, 0.3, 0.9, RED, SX, 0.3, SZ + 0.35);
  k.deco(1.1, 0.14, 1.1, IRON, SX, 0.3, SZ + 0.35);
  k.deco(0.6, 0.06, 0.6, '#ff7a66', SX, 0.6, SZ + 0.35);
  // His mallet and dumb-bell, left where he had enough.
  rod(k, [SX + 1.5, 0.12, SZ + 1], [SX + 1.7, 0.12, SZ - 0.3], 0.1, TIMBER);
  k.deco(0.7, 0.4, 0.4, RED, SX + 1.72, 0, SZ - 0.5);
  k.off(0.5, 0.5, 0.5, INK, SX + 1.5, 0, SZ - 1.6);
  k.off(0.5, 0.5, 0.5, INK, SX + 3, 0, SZ - 1.6);
  k.deco(1.4, 0.12, 0.12, STEEL, SX + 2.25, 0.2, SZ - 1.6);
  k.deco(0.3, 0.2, 0.02, WHITE, SX + 1.5, 0.16, SZ - 1.34);
  k.deco(0.3, 0.2, 0.02, WHITE, SX + 3, 0.16, SZ - 1.34);
}

/** The cannon, on its carriage, pointing over the big top. */
const CX = 7.6;
const CZ = 7.4;
function cannon(k: Kit) {
  const up = 0.62;
  const at = (u: number) => [CX - 0.55 - Math.cos(up) * u, 1.65 + Math.sin(up) * u] as const;
  for (const [u, l, t, c] of [
    [-1.35, 0.5, 1.2, GOLD],
    [-0.3, 1.8, 1.5, RED],
    [0.75, 0.35, 1.62, GOLD],
    [1.75, 1.8, 1.36, RED],
    [2.75, 0.35, 1.5, GOLD],
    [3.4, 1, 1.3, RED],
    [3.95, 0.4, 1.56, GOLD],
  ] as const) {
    const [x, y] = at(u);
    k.deco(l, t, t, c, x, y - t / 2, CZ, { rz: -up });
  }
  const [mouthX, mouthY] = at(4.16);
  k.deco(0.06, 1.05, 1.05, INK, mouthX, mouthY - 0.52, CZ, { rz: -up });
  for (let i = 0; i < 4; i++) {
    for (const s of both) {
      const [x, y] = at(-0.4 + i * 1.05);
      k.deco(0.34, 0.34, 0.04, CREAM, x, y - 0.17, CZ + s * (i > 2 ? 0.67 : i ? 0.7 : 0.77), { rz: 0.4 });
    }
  }
  // What stops balls and people, in steps under the barrel.
  for (const [u, t] of [
    [-0.6, 1.4],
    [0.7, 1.4],
    [2, 1.2],
    [3.3, 1.2],
  ]) {
    const [x, y] = at(u);
    k.box(1.5, t * 0.9, 1.2, RED, x, y - t * 0.45, CZ, { hide: true, off: true });
  }
  k.off(3.4, 0.45, 1.5, NAVY, CX, 0.65, CZ);
  k.off(1.2, 0.5, 1.2, NAVY, CX + 0.2, 1.05, CZ);
  k.off(1.6, 0.3, 0.5, NAVY, CX + 2.2, 0.3, CZ);
  for (const s of both) {
    wheel(k, CX - 0.7, 0, CZ + s * 0.95, 0.85, GOLD, RED, 'z', 0.24);
    k.off(1.2, 1.4, 0.26, GOLD, CX - 0.7, 0.1, CZ + s * 0.95, { hide: true });
  }
  // A crate of balls, and the crash helmet nobody is wearing.
  k.crate(CX + 2.5, CZ - 1.7, 1.1);
  for (const [i, j] of [
    [0, 0],
    [0.5, 0.1],
    [0.2, -0.45],
  ])
    ball(k, CX + 1.2 + i, 0.25, CZ - 2 + j, 0.26, 0.13, () => INK, { deco: true });
  k.deco(0.5, 0.26, 0.5, WHITE, CX + 2.5, 1.1, CZ - 1.7);
  k.deco(0.52, 0.08, 0.16, RED, CX + 2.5, 1.32, CZ - 1.7);
  k.deco(0.42, 0.14, 0.06, SKY, CX + 2.5, 1.14, CZ - 1.42);
}

/** A cage on wheels. The sign says LION. */
const LX = 8.8;
const LZ = -4;
function lion(k: Kit) {
  k.placed(LX, 0, LZ, 1, () => {
    k.box(5, 0.35, 2.5, RED, 0, 0.75, 0);
    k.deco(5.2, 0.14, 2.7, GOLD, 0, 0.98, 0);
    k.off(5.2, 0.3, 2.8, NAVY, 0, 3.3, 0);
    k.off(4.4, 0.25, 2, NAVY, 0, 3.6, 0);
    k.deco(5.4, 0.14, 3, GOLD, 0, 3.24, 0);
    k.off(0.4, 2.2, 2.5, RED, -2.3, 1.1, 0);
    for (const e of both) k.off(0.4, 2.2, 0.5, RED, 2.3, 1.1, e);
    for (const s of both) {
      k.deco(0.44, 1.6, 0.1, GOLD, s * 2.3, 1.4, 1.27);
      k.deco(0.44, 1.6, 0.1, GOLD, s * 2.3, 1.4, -1.27);
    }
    k.off(4.4, 2.2, 0.2, '#b8352c', 0, 1.1, -1.1);
    // Bars. Balls go between them.
    for (let i = 0; i < 9; i++) k.deco(0.09, 2.2, 0.09, IRON, -1.9 + i * 0.46, 1.1, 1.14);
    k.off(4.4, 2.2, 0.1, IRON, 0, 1.1, 1.14, { hide: true, see: true });
    for (const s of both) {
      for (const e of both) wheel(k, s * 1.6, 0, e * 1.3, 0.62, GOLD, SKY, 'z', 0.18);
    }
    k.deco(2.4, 0.75, 0.1, GOLD, 0, 3.75, 1.3);
    k.deco(2.2, 0.6, 0.12, RED, 0, 3.82, 1.31);
    word(k, 'LION', 0, 4.12, 1.39, 0.1, CREAM);
    // A cat, asleep on a cushion.
    k.deco(1.1, 0.16, 0.9, PINK, -0.9, 1.1, 0);
    k.deco(0.6, 0.26, 0.4, '#e8963c', -0.9, 1.26, 0);
    k.deco(0.1, 0.27, 0.41, '#c9742a', -0.8, 1.26, 0);
    k.deco(0.1, 0.27, 0.41, '#c9742a', -1.02, 1.26, 0);
    k.deco(0.28, 0.25, 0.28, '#e8963c', -1.28, 1.26, 0.12);
    for (const e of both) k.deco(0.08, 0.09, 0.05, '#e8963c', -1.28 + e * 0.09, 1.5, 0.12);
    k.deco(0.3, 0.09, 0.1, '#c9742a', -0.6, 1.26, 0.26, { ry: 0.6 });
    k.deco(0.05, 0.04, 0.02, PINK, -1.28, 1.34, 0.27);
    // Steps up to the end, which somebody has left open.
    k.box(0.5, 0.75, 1.2, PLANK, 2.8, 0, 0);
    k.box(0.5, 0.4, 1.2, PLANK, 3.3, 0, 0);
    k.deco(0.1, 2.1, 1.3, IRON, 2.62, 1.12, 1.5, { ry: 0.9 });
  });
}
/** The flag at the crown stands on a frame over the hole. */
function crown(k: Kit) {
  for (const s of both) rod(k, [TX + s * 1.3, roof(1.3) - 0.2, TZ], [TX, roof(0) + 0.9, TZ], 0.12, GOLD);
  k.deco(0.14, 1.4, 0.14, GOLD, TX, roof(0) + 0.8, TZ);
  k.flag(TX, roof(0) + 1.4, TZ, GOLD);
}
/** Pennants from the crown out to poles at the corners. */
function guys(k: Kit) {
  for (const [x, z] of [
    [-10.2, 3],
    [10, 1.6],
    [-10.2, -10.2],
    [10, -10.2],
  ]) {
    k.off(0.2, 5.2, 0.2, CREAM, x, 0, z);
    k.deco(0.34, 0.3, 0.34, GOLD, x, 5.2, z);
    pennants(k, [TX + Math.sign(x) * 1.6, roof(1.6), TZ + Math.sign(z - TZ) * 0.6], [x, 5.2, z], 1);
  }
}
/** Popcorn, and a ball on a tub that somebody balances on. */
function popcorn(k: Kit) {
  k.placed(-7.9, 0, 3.6, 0, () => {
    k.off(1.7, 1, 1.1, RED, 0, 0.3, 0);
    k.deco(1.76, 0.12, 1.16, GOLD, 0, 1.24, 0);
    k.off(1.4, 1.1, 0.8, '#d8f1fb', 0, 1.36, 0);
    k.deco(1.44, 0.55, 0.84, '#fff2c4', 0, 1.34, 0);
    for (let i = 0; i < 6; i++) k.deco(0.3, 0.42, 1.9, i & 1 ? CREAM : RED, -0.75 + i * 0.3, 2.5, 0);
    k.deco(1.9, 0.12, 2, GOLD, 0, 2.44, 0);
    for (const s of both) wheel(k, s * 0.6, 0, 0.62, 0.4, GOLD, RED, 'z', 0.1);
  });
  k.off(1.4, 0.65, 1.4, SKY, 4.8, 0, 8.6);
  k.deco(1.5, 0.14, 1.5, GOLD, 4.8, 0.55, 8.6);
  for (const a of [0, 0.785]) k.deco(0.44, 0.44, 0.04, CREAM, 4.8, 0.1, 9.32, { rz: a });
  ball(k, 4.8, 1.45, 8.6, 0.78, 0.26, (x, _, z) => GAY[slice(x, z, 6)]);
}
/** How far up the puck is, `s` seconds after its button was painted, 1 at the bell. */
function puckUp(s: number) {
  if (s < 0.45) return 1 - (1 - s / 0.45) ** 2;
  return s < 1.6 ? 1 - ((s - 0.45) / 1.15) ** 2 : 0;
}
/** The puck, up and down again. Without anyone to hit it, it lies at the bottom. */
function drawPuck(r: Rig, s: number) {
  r.push().move(SX, 0.95 + puckUp(s) * 6.1, SZ - 0.36);
  r.box(0.42, 0.24, 0.16, RED).box(0.46, 0.08, 0.18, GOLD);
  r.pop();
}
/** Paper out of the cannon's mouth. */
function drawPaper(r: Rig, s: number) {
  if (s >= 4) return;
  for (let i = 0; i < 46; i++) {
    const [x, y, z] = fling(i, s, 9, 7);
    if (y < -4.4) continue;
    r.push()
      .move(CX - 4.4 - x * 0.5 - 4 * (1 - Math.exp(-s)), 4.6 + y, CZ + z)
      .rx(s * 5 + i)
      .ry(s * 3 + i * 2)
      .box(0.2, 0.03, 0.14, GAY[i % 6])
      .pop();
  }
}

export const circus: Visitor = {
  id: 'circus',
  name: 'Circus',
  c: RED,
  build(k) {
    tentWall(k);
    tentRoof(k);
    ring(k);
    benches(k);
    highWire(k);
    entrance(k);
    strongman(k);
    cannon(k);
    lion(k);
    crown(k);
    guys(k);
    bulbs(k, [TX + 2.8, 4.6, TZ + R + 0.9], [CX - 4, 4.4, CZ + 2.6], 0.6);
    bulbs(k, [TX - 2.8, 4.6, TZ + R + 0.9], [SX + 1, 4.6, SZ - 0.7], 0.6);
    k.off(0.16, 4.4, 0.16, CREAM, CX - 4, 0, CZ + 2.6);
    popcorn(k);
    for (const z of [-6.5, -4.9])
      k.placed(-9.6, 0, z, 0, () => {
        k.off(1.5, 1, 1.2, STRAW, 0, 0, 0);
        for (const s of both) k.deco(0.1, 1.02, 1.24, DARK, s * 0.4, 0, 0);
      });
  },
  finds: [
    [TX, WIRE, TZ - POLE, ['goldRifle', 'goldSniper', 'goldMachine']],
    [LX, 1.1, LZ + 0.6, ['smock', 'boots']],
    [TX, 0.05, TZ, ['paint', 'grenades']],
    [CX + 2.4, 0, CZ + 1.8, ['machine', 'rpg']],
  ],
  answers: [
    { at: [SX, 0.6, SZ + 0.2], r: 1.15, sound: 'bell' },
    { at: [CX - 1.5, 2.2, CZ], r: 2.7, sound: 'boom' },
  ],
  draw(r, _t, since) {
    drawPuck(r, since(0));
    drawPaper(r, since(1));
  },
};

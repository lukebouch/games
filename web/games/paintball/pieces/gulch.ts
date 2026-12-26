// What stands about Rattlesnake Gulch: its rocks, its mine's gear and its animals.
import { type Kit, hash, spin } from '../../../engine/kit.ts';
import {
  BARN,
  BEDS,
  DIRT,
  type Flags,
  SAGE,
  STRATA,
  TIN,
  TRIM,
  beam,
  hoop,
  lit,
} from '../../../engine/pieces/gulch.ts';
import {
  BOARD,
  BRASS,
  DARK,
  GOLD,
  INK,
  IRON,
  K1,
  K2,
  K3,
  SEAM,
  TIMBER,
  WHITE,
  both,
} from '../../../engine/pieces/parts.ts';
import { choice, gaps, num, yes } from '../../../engine/pieces/piece.ts';
import type { TrackPoint } from '../../../engine/world.ts';
import { piece } from './piece.ts';
import { boulder, cliff, crag } from './strata.ts';

const STRAW = '#d9b871';
const STRAW_LIGHT = '#f0d58c';

/** Something on top of a mesa that trips nobody: a slab of bare rock, sage or dry grass. */
function growth(k: Kit, i: number, x: number, h: number, z: number, r: (n: number) => number) {
  if (i % 5 < 2) k.deco(1.5 + 1.8 * r(2), 0.04 + 0.05 * (i % 2), 0.9 + 1.2 * r(3), [K1, '#edb07c', K2][i % 3], x, h, z);
  else if (i % 5 === 2) {
    k.deco(0.7, 0.3, 0.6, i % 2 ? SAGE : '#b4c49c', x, h, z, { breeze: 0.3 });
    k.deco(0.36, 0.16, 0.3, '#c3d0ab', x + 0.1, h + 0.3, z - 0.05, { breeze: 0.5 });
  } else {
    for (let j = 0; j < 3; j++)
      k.deco(
        0.14 + 0.1 * r(4 + j),
        0.2 + 0.3 * r(7 + j),
        0.14,
        j % 2 ? STRAW_LIGHT : STRAW,
        x + (j - 1) * 0.2,
        h,
        z + (r(10 + j) - 0.5) * 0.4,
        { breeze: 0.5 },
      );
  }
}

/** The high lane's rock, to walk along the top of. Keep `gaps` clear of strata wherever a ladder climbs a side. */
piece(
  'Nature and rock',
  'ground',
  'Mesa',
  { w: num(24, 6, 30), d: num(12, 6, 24), h: num(5, 3, 8, 0.5), seed: num(1, 0, 99, 1), gaps: gaps() },
  (k, { w, d, h, seed, gaps }) => {
    crag(k, w, d, h, seed, gaps);
    for (const s of both) boulder(k, (s * w) / 4, h, 0, 1.6, 1.2, 1.2, s < 0 ? K2 : K1);
    for (let i = 0; i < (w * d) / 16; i++) {
      const r = (n: number) => hash(seed * 31 + i, n);
      growth(k, i, (r(0) - 0.5) * (w - 1.8), h, (r(1) - 0.5) * (d - 1.8), r);
    }
    // A bleached log and somebody's cairn.
    const lx = (hash(seed, 70) - 0.5) * (w - 5);
    const lz = (hash(seed, 71) < 0.5 ? -1 : 1) * (d / 2 - 1.4);
    k.deco(1.9, 0.2, 0.22, '#e2d6c0', lx, h, lz, { ry: hash(seed, 72) * 3 });
    k.deco(0.6, 0.12, 0.12, '#d3c5ac', lx, h + 0.05, lz, { ry: hash(seed, 72) * 3 + 1 });
    const cairn: [size: number, t: number, c: string][] = [
      [0.52, 0.2, K2],
      [0.38, 0.18, K1],
      [0.22, 0.16, '#f0bd8c'],
    ];
    cairn.forEach(([size, t, c], i) =>
      k.deco(size, t, size * 0.9, c, -lx * 0.8, h + i * 0.19, -lz * 0.7, { ry: i * 0.5 }),
    );
  },
);

/** Stacked beds of rock, nobody's to stand on. Twins want the same seed. */
piece(
  'Nature and rock',
  'ground',
  'Rock outcrop',
  { w: num(8, 3, 16), d: num(6, 3, 16), h: num(3, 1.5, 8), seed: num(1, 0, 9, 1) },
  (k, { w, d, h, seed }) => {
    let n = 0;
    let x0 = -w / 2;
    let x1 = w / 2;
    let z0 = -d / 2;
    let z1 = d / 2;
    const r = () => hash(seed + 100, n++);
    const less = (l: number) => r() * Math.min(0.9, (l - 1.4) / 2);
    const thickness = (y: number) => {
      if (h - y < 2) return h - y;
      return y ? 0.7 + 0.8 * r() : 1.3 + 0.5 * r();
    };
    for (let y = 0, i = seed; y < h - 0.01; i++) {
      const t = thickness(y);
      k.span(x0, y, z0, x1, y + t, z1, STRATA[i % BEDS], { off: true });
      if (y) {
        const mid = y + t * 0.5;
        const band = STRATA[(i + 2) % BEDS];
        k.span(x0 - 0.08, mid, z0 - 0.08, x1 + 0.08, mid + 0.15, z1 + 0.08, band, { deco: true });
        const x = x0 + (x1 - x0) * r();
        if (i % 2) k.deco(0.6, 0.3, 0.5, SAGE, x, y, z1 + 0.2, { breeze: 0.3 });
        else k.deco(0.6, 0.3, 0.5, K1, x, y, z0 - 0.2, { breeze: 0 });
      } else {
        for (const out of both) {
          cliff(k, { ax: 'x', v: (out * d) / 2, a: x0, b: x1, y0: 0, h: t, out }, seed * 4 + out);
          cliff(k, { ax: 'z', v: (out * w) / 2, a: z0, b: z1, y0: 0, h: t, out }, seed * 4 + out + 50);
        }
      }
      y += t;
      x0 += less(x1 - x0);
      x1 -= less(x1 - x0);
      z0 += less(z1 - z0);
      z1 -= less(z1 - z0);
    }
    k.deco(0.9, 0.4, 0.7, K2, (x0 + x1) / 2, h, (z0 + z1) / 2);
    for (const s of both) k.deco(0.8, 0.35, 0.7, s < 0 ? SEAM : K3, s * (w / 2 + 0.2), 0, s * (d / 2 - 1) * r());
  },
);

/**
 * Strata on a pit's wall. It stands on the gulch floor with the wall along x behind it and its face to the south: give
 * `y`, since the ground under a wall's line is the floor on one bank and the rim on the other. Nothing touches it, so
 * it narrows nothing.
 */
piece(
  'Nature and rock',
  'ground',
  'Gulch wall',
  { l: num(10, 2, 30, 1), h: num(4, 1, 6, 0.5), seed: num(1, 0, 99, 1), gaps: gaps() },
  (k, { l, h, seed, gaps }) => {
    // Leave the rim clear at stairs and bridge ends, keeping the layered rock underneath.
    const clear = gaps.map(([, at, w]): [number, number] => [at - w / 2, at + w / 2]);
    cliff(k, { ax: 'x', v: 0, a: -l / 2 - 0.25, b: l / 2 + 0.25, y0: 0, h, out: 1 }, seed + 200, {
      lip: 0.06,
      gaps: clear,
    });
    for (let i = 0; i < l / 6; i++) {
      const x = (hash(seed, 90 + i) - 0.5) * (l - 1.2);
      const s = 0.45 + 0.4 * hash(seed, 95 + i);
      if (!clear.some(([a, b]) => x + s / 2 > a && x - s / 2 < b))
        k.deco(s, s * 0.7, s * 0.8, STRATA[(seed + i) % 4], x, h, -s * 0.45);
      k.deco(s * 0.8, s * 0.45, s * 0.7, STRATA[(seed + i + 2) % 4], -x * 0.9, 0, 0.55 + s * 0.2);
    }
  },
);

/** A sheave turning on an A-frame, to stand on the roof of a mine lift's headframe. */
piece(
  'Landmarks',
  'ground',
  'Winding wheel',
  { r: num(1.2, 0.6, 2) },
  (k, { r }) => {
    const y = r + 0.8;
    for (const s of both) {
      for (const t of both) beam(k, [s * 0.4, 0.25, t * (r * 0.6 + 0.5)], [s * 0.4, y, 0], 0.18, TIMBER);
      k.deco(0.2, 0.2, r * 1.2 + 1.2, DARK, s * 0.4, 0.25, 0);
      k.deco(0.3, 0.3, 0.3, IRON, s * 0.4, y - 0.15, 0);
    }
    k.deco(0.05, y - 0.25, 0.05, INK, 0, 0.25, r);
    k.deco(0.05, y - 0.25, 0.05, INK, 0, 0.25, -r);
    k.moving({ kind: 'wheel', x: 0, y, z: 0, yaw: 0, r }, () => {
      hoop(k, 'x', 0, y, 0, r, 10, 0.14, IRON, 3, 0.2);
      k.deco(0.9, 0.3, 0.3, DARK, 0, y - 0.15, 0);
    });
  },
  5.6,
);

/** Posts and two rails. Jump it, or shoot through it. A gate is 2 m of nothing under a high beam. */
piece('Walls and forts', 'ground', 'Corral fence', { l: num(8, 2, 30), gate: yes(false) }, (k, { l, gate }) => {
  const open = gate && l >= 5;
  const n = Math.max(1, Math.round(l / 2.6));
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * l;
    if (!open || Math.abs(x) > 1.3) k.off(0.2, 1.3, 0.2, TIMBER, x, 0, 0);
  }
  for (const s of open ? both : [0]) {
    const a = open ? l / 2 - 1 : l;
    const x = s * (l / 4 + 0.5);
    for (const y of [0.45, 0.95]) k.deco(a, 0.13, 0.08, BOARD, x, y, y > 0.5 ? 0.02 : -0.02);
    k.barrier(a, 1.1, 0.12, x, 0, 0);
    if (!s) continue;
    k.off(0.26, 3, 0.26, TIMBER, s * 1.13, 0, 0);
    // The gate itself is swung right back against the fence.
    if (s > 0) {
      for (const y of [0.3, 0.7, 1.1]) k.deco(1.9, 0.1, 0.06, WHITE, 2.2, y, 0.16);
      beam(k, [1.3, 0.3, 0.16], [3.1, 1.15, 0.16], 0.1, WHITE, {}, 0.06);
    }
  }
  if (open) {
    k.deco(3, 0.22, 0.22, DARK, 0, 2.8, 0);
    k.deco(1.2, 0.4, 0.06, BOARD, 0, 2.3, 0, { breeze: 0.3 });
    for (const s of both) k.deco(0.04, 0.14, 0.04, INK, s * 0.5, 2.68, 0);
    k.deco(0.5, 0.16, 0.08, BRASS, 0, 2.42, 0, { breeze: 0.3 });
  }
});

/** Bars and coins that shine in the dark. Half size or less is a few dropped ones, with nothing solid. */
piece('Cover and props', 'ground', 'Gold pile', { n: num(1, 0.5, 2) }, (k, { n }) => {
  const core = n > 0.5;
  const bar = (x: number, y: number, z: number, i: number, f: Flags = {}) =>
    k.deco(0.44 * n, 0.15 * n, 0.2 * n, [GOLD, '#ffd766', '#e3a92f'][i % 3], x * n, y * n, z * n, { glow: true, ...f });
  if (core) {
    k.off(1.2 * n, 0.6 * n, 0.9 * n, '#e3a92f', 0, 0, 0, lit);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 3; i++) {
        bar(-0.47 + i * 0.47, j * 0.15, 0.36, i + j);
        bar(-0.47 + i * 0.47, j * 0.15, -0.36, i + j + 1);
      }
    }
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 3 - j; i++) {
        for (const z of [-0.12, 0.12]) {
          if (z < 0 || j < 2) bar((i - (2 - j) / 2) * 0.47, 0.6 + j * 0.15, j < 2 ? z : 0, i + j * 2 + (z > 0 ? 1 : 0));
        }
      }
    }
    k.lamps.push({ x: 0, y: 1.2 * n, z: 0.5 * n, i: 3 * n });
  }
  for (let i = 0; i < (core ? 12 : 5); i++) {
    const a = i * 2.4;
    const d = (core ? 0.93 : 0.3) + hash(i, 3) * 0.5;
    if (i % 4 === 3 || (!core && i < 3)) bar(Math.cos(a) * d, 0, Math.sin(a) * d * 0.9, i, { ry: a * 3 });
    else
      k.deco(0.13 * n, 0.04 * n, 0.13 * n, '#ffe27a', Math.cos(a) * d * n, 0, Math.sin(a) * d * 0.9 * n, {
        ry: a,
        glow: true,
      });
  }
  if (core) {
    for (let i = 0; i < 3; i++)
      k.deco(0.07, 0.07, 0.07, '#fffbe0', (i - 1) * 0.4 * n, (1.06 - Math.abs(i - 1) * 0.3) * n, 0.1 * n, {
        glow: true,
        breeze: 1,
      });
  }
});

/** Spoil from somebody's digging, and what it was dug with. For the sides of rooms: never across a tunnel. */
piece('Mine and sewer dressing', 'underground', 'Dig heap', {}, k => {
  k.off(1.2, 0.5, 0.8, DIRT, 0, 0, 0);
  k.deco(0.75, 0.22, 0.5, '#bd7447', -0.1, 0.5, 0);
  k.deco(0.4, 0.16, 0.3, DIRT, 0.7, 0, 0.3);
  k.deco(0.2, 0.12, 0.2, K2, -0.75, 0, -0.2);
  beam(k, [0.15, 0.6, 0], [0.34, 1.05, 0], 0.05, TIN);
  k.deco(0.14, 0.2, 0.04, TIN, 0.37, 1.02, 0, { rz: 1.17 - Math.PI / 2 });
});

/** Boards across an opening `w` wide, broken through from inside: everything in the way of a walker is gone. */
piece('Mine and sewer dressing', 'underground', 'Boarded drift', { w: num(2, 2, 6) }, (k, { w }) => {
  for (const s of both) {
    k.off(0.25, 2.65, 0.25, DARK, s * (w / 2 + 0.13), 0, 0);
    for (const [y, l, tilt] of [
      [0.62, 0.5, 0.2],
      [1.1, 0.36, -0.15],
      [1.55, 0.56, 0.1],
    ]) {
      const length = l + s * 0.08;
      k.deco(length, 0.2, 0.06, s * y > 1 ? TIMBER : BOARD, s * (w / 2 + 0.04 - length / 2), y + s * 0.07, s * 0.02, {
        rz: s * tilt,
      });
    }
  }
  k.deco(w + 0.5, 0.22, 0.07, BOARD, 0, 2.3, 0.02, { rz: 0.03 });
  k.deco(w + 0.4, 0.22, 0.07, TIMBER, 0, 1.98, 0, { rz: -0.04 });
  k.deco(w + 0.4, 0.2, 0.07, BOARD, 0, 0.12, 0.02, { rz: 0.03 });
  k.deco(0.7, 0.3, 0.03, WHITE, 0, 2.12, 0.07, { rz: -0.06 });
  for (const x of [-0.2, 0, 0.2]) k.deco(0.1, 0.12, 0.03, BARN, x, 2.21, 0.09);
  k.deco(1.3, 0.06, 0.22, BOARD, w / 2 - 0.5, 0, 0.6, { ry: 0.5 });
  k.deco(1, 0.06, 0.22, TIMBER, -w / 2 + 0.3, 0, 0.8, { ry: -0.9 });
  k.deco(0.6, 0.06, 0.2, BOARD, 0.1, 0, 1.2, { ry: 0.2 });
  k.lamp(w / 2 + 0.13, 2.4, 0.3, 4);
});

/** A tramway overhead along x. Its cart goes out, waits, and comes back. Nothing here is solid. */
piece('Landmarks', 'ground', 'Ore tram', { l: num(16, 6, 40, 2), h: num(2.8, 2.4, 5) }, (k, { l, h }) => {
  const bents = Math.round(l / 4);
  const m = l - 3;
  const x0 = 1.5 - l / 2;
  const points: TrackPoint[] = [];
  const times = [0];
  for (let i = 0; i <= bents; i++) {
    const x = (i / bents - 0.5) * (l - 0.6);
    for (const s of both) {
      k.deco(0.22, h - 0.2, 0.22, TIMBER, x, 0, s * 0.7);
      if (i) beam(k, [x - 1, h - 0.3, s * 0.7], [x, h - 1.2, s * 0.7], 0.12, DARK);
    }
    k.deco(0.26, 0.2, 1.9, DARK, x, h - 0.4, 0);
  }
  for (const s of both) {
    k.deco(l, 0.2, 0.2, TIMBER, 0, h - 0.2, s * 0.6);
    k.deco(l, 0.08, 0.08, IRON, 0, h + 0.06, s * 0.45);
    k.deco(0.3, 0.6, 1.4, DARK, s * (l / 2 - 0.15), h + 0.06, 0);
  }
  for (let x = 0.5 - l / 2; x < l / 2; x++) k.deco(0.2, 0.06, 1.5, DARK, x, h, 0);
  for (let i = 0; i <= 2 * m + 1; i++) {
    const u = i <= m ? i : 2 * m + 1 - i;
    points.push([x0 + u, h + 0.14, 0]);
    times.push(times[i] + (i === m || i === 2 * m + 1 ? 4 : 0.5));
  }
  k.moving({ kind: 'train', x: x0, y: h + 0.14, z: 0, yaw: 0, track: { points, times, step: 1 }, offset: 0 }, () => {
    k.deco(1.3, 0.7, 0.9, IRON, x0, h + 0.4, 0);
    k.deco(1.4, 0.1, 1, INK, x0, h + 1.06, 0);
    k.deco(1, 0.26, 0.7, K2, x0, h + 1.1, 0);
    k.deco(0.5, 0.2, 0.4, SEAM, x0 - 0.1, h + 1.36, 0.05);
    k.deco(0.18, 0.16, 0.18, GOLD, x0 + 0.3, h + 1.36, -0.1, lit);
    for (const s of both) {
      for (const t of both) k.deco(0.32, 0.32, 0.1, INK, x0 + s * 0.4, h + 0.14, t * 0.45);
    }
  });
});

/** Dry grass in tufts, no two alike: `seed` picks which. It stops nothing. */
piece('Nature and rock', 'ground', 'Bunch grass', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  for (let i = 0; i < 7; i++) {
    const a = ((seed * 37 + i * 61) % 100) / 100;
    const b = ((seed * 53 + i * 29) % 100) / 100;
    const h = 0.22 + a * 0.3;
    k.deco(0.3 + b * 0.24, h, 0.26 + a * 0.2, i % 3 ? STRAW : '#c9a25e', (a - 0.5) * 3.4, 0, (b - 0.5) * 2.6);
    k.deco(0.22 + b * 0.16, 0.16, 0.2, i % 2 ? STRAW_LIGHT : '#e6c67a', (a - 0.5) * 3.4, h, (b - 0.5) * 2.6, {
      breeze: 0.4,
    });
  }
});

const COAT = '#3a3340';
const WING = '#2b2630';
const BALD = '#e0705c';
const BONE = '#f0e0b0';
/** Wheeling `r` out from where it is put. */
function circling(k: Kit, r: number) {
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0.6 }, () => {
    k.deco(0.34, 0.24, 0.9, COAT, r, 0, 0);
    k.deco(0.16, 0.14, 0.2, BALD, r, 0.06, -0.55);
    k.deco(0.08, 0.07, 0.12, BONE, r, 0.08, -0.7);
    k.deco(0.3, 0.08, 0.1, BONE, r, 0.1, -0.42);
    k.deco(0.5, 0.06, 0.4, WING, r, 0.08, 0.6);
    for (const s of both) {
      k.deco(1.1, 0.07, 0.55, COAT, r + s * 0.7, 0.2, 0, { rz: s * 0.2 });
      k.deco(0.9, 0.06, 0.46, WING, r + s * 1.6, 0.44, 0, { rz: s * 0.32 });
      for (const z of [-0.16, 0, 0.16]) k.deco(0.34, 0.04, 0.1, WING, r + s * 2.15, 0.64, z, { rz: s * 0.4 });
    }
  });
}
/** Hunched, its head turning slowly from side to side and back, whoever is about. */
function perched(k: Kit) {
  const s = 1.4;
  const part = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, f: Flags = {}) =>
    k.deco(w * s, h * s, d * s, c, x * s, y * s, z * s, f);
  part(0.34, 0.42, 0.3, COAT, 0, 0.06, -0.05, { rx: 0.25 });
  part(0.22, 0.3, 0.1, WING, 0, -0.14, -0.26, { rx: -0.2 });
  part(0.28, 0.1, 0.26, BONE, 0, 0.42, 0.05);
  for (const i of both) {
    part(0.15, 0.52, 0.36, WING, i * 0.2, 0.12, -0.1, { rx: 0.2 });
    part(0.08, 0.06, 0.16, '#e0b040', i * 0.09, 0, 0.04);
  }
  k.moving({ kind: 'rock', x: 0, y: 0.5 * s, z: 0.06 * s, yaw: 0, axis: 'up', swing: 0.7, rate: 0.6 }, () => {
    part(0.1, 0.12, 0.12, BALD, 0, 0.44, 0.1);
    part(0.16, 0.15, 0.2, BALD, 0, 0.4, 0.2);
    part(0.07, 0.07, 0.13, BONE, 0, 0.42, 0.35);
    part(0.07, 0.07, 0.05, BONE, 0, 0.36, 0.4);
    for (const i of both) part(0.03, 0.04, 0.04, INK, i * 0.075, 0.48, 0.26);
  });
}
/**
 * Hunched on whatever it is set on, watching, or wheeling `r` out from where it is put, 14 m up unless `y` says. Give a
 * perched one its perch's height.
 */
piece(
  'Nature and rock',
  'ground',
  'Vulture',
  { mode: choice('perched', 'perched', 'circling'), r: num(8, 3, 16) },
  (k, { mode, r }) => (mode === 'circling' ? circling(k, r) : perched(k)),
  14,
);

/** Where a hen stands, the quarter turns it is turned by and its colour. */
const HENS: [x: number, z: number, turns: number, c: string][] = [
  [0, 0, 0, WHITE],
  [0.9, 0.5, 1, '#b5693f'],
  [-0.5, 0.9, 3, '#6b6570'],
];
/** How far forward they are pitched. */
const PITCH = 0.35;
/** A tilt of `PITCH` towards where a hen that is turned by quarter `turns` faces. */
function pitch(turns: number): Flags {
  if (turns % 2) return { rx: turns === 1 ? PITCH : -PITCH };
  return { rz: turns ? PITCH : -PITCH };
}

/**
 * Three hens pecking. They are pitched by whole quarter turns only, so they come out right however the piece is turned.
 */
piece('Nature and rock', 'ground', 'Chickens', {}, k => {
  HENS.forEach(([x, z, turns, c], i) => {
    const tip = pitch(turns);
    const across = turns % 2 === 1;
    const part = (l: number, h: number, w: number, col: string, u: number, y: number, side = 0, f: Flags = tip) => {
      const [a, b] = spin(u * Math.cos(PITCH) + (y + h / 2) * Math.sin(PITCH), side, turns);
      const up = -u * Math.sin(PITCH) + (y + h / 2) * Math.cos(PITCH) - h / 2;
      k.deco((across ? w : l) * 1.3, h * 1.3, (across ? l : w) * 1.3, col, x + a * 1.3, up * 1.3, z + b * 1.3, f);
    };
    k.moving(
      {
        kind: 'rock',
        x,
        y: 0.1,
        z,
        yaw: (-turns * Math.PI) / 2,
        axis: 'across',
        swing: 0.4,
        rate: 2.6 + i * 0.5,
        phase: i * 2.1,
      },
      () => {
        part(0.3, 0.2, 0.2, c, 0, 0.14);
        part(0.08, 0.18, 0.14, c, -0.18, 0.26);
        part(0.1, 0.2, 0.12, c, 0.17, 0.3);
        part(0.06, 0.05, 0.04, BARN, 0.17, 0.5);
        part(0.07, 0.04, 0.05, '#f0a030', 0.25, 0.4);
        part(0.03, 0.06, 0.04, BARN, 0.22, 0.33);
        for (const s of both) part(0.18, 0.1, 0.03, i ? DARK : TRIM, -0.02, 0.2, s * 0.11);
      },
    );
    for (const s of both) part(0.03, 0.14, 0.03, '#f0a030', 0, -0.06, s * 0.05, {});
    for (let j = 0; j < 3; j++)
      k.deco(0.04, 0.02, 0.04, '#f0cf6a', x + (hash(i, j) - 0.5) * 0.9, 0, z + (hash(j, i + 4) - 0.5) * 0.9);
  });
});

/** A brass rooster on an arrow, for a roof's ridge. It turns steadily rather than veering. */
piece('Building parts', 'ground', 'Weather vane', {}, k => {
  k.deco(0.07, 1, 0.07, IRON, 0, 0, 0);
  k.deco(0.8, 0.04, 0.04, IRON, 0, 0.5, 0);
  k.deco(0.04, 0.04, 0.8, IRON, 0, 0.5, 0);
  for (const s of both) {
    k.deco(0.1, 0.1, 0.1, BRASS, s * 0.4, 0.47, 0);
    k.deco(0.1, 0.1, 0.1, BRASS, 0, 0.47, s * 0.4);
  }
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0 }, () => {
    k.deco(1.2, 0.05, 0.04, INK, 0, 1, 0);
    k.deco(0.18, 0.18, 0.04, INK, 0.6, 0.935, 0, { rz: Math.PI / 4 });
    k.deco(0.24, 0.24, 0.03, INK, -0.55, 0.9, 0);
    k.deco(0.34, 0.2, 0.05, BRASS, 0, 1.15, 0);
    k.deco(0.1, 0.24, 0.05, BRASS, 0.15, 1.28, 0);
    k.deco(0.1, 0.06, 0.05, BARN, 0.15, 1.52, 0);
    k.deco(0.07, 0.04, 0.05, BRASS, 0.24, 1.42, 0);
    k.deco(0.12, 0.32, 0.05, BRASS, -0.2, 1.2, 0, { rz: 0.5 });
    k.deco(0.04, 0.11, 0.04, BRASS, 0, 1.05, 0);
  });
});

/** Firelight for night games, with nothing to see by day: set it on a campfire. */
piece(
  'Lights',
  'ground',
  'Camp light',
  {},
  k => {
    k.lamps.push({ x: 0, y: 0, z: 0, i: 7, night: true });
  },
  0.8,
);

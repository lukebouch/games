// What only Paintball's maps have, besides what engine/pieces/fair.ts has for any.
import { type Axis, type Kit, type Rect, cut } from '../../../engine/kit.ts';
import {
  BILL,
  BLUE,
  CANVAS,
  FLOWERS,
  GILT,
  GREEN,
  LIP,
  type Part,
  RED,
  STEEL,
  STONE,
  STONE2,
  STRAW,
  duckling,
  facing,
  head,
  lit,
  rod,
} from '../../../engine/pieces/fair.ts';
import { BOARD, DARK, INK, IRON, TIMBER, WHITE, both } from '../../../engine/pieces/parts.ts';
import { choice, colour, num } from '../../../engine/pieces/piece.ts';
import type { TrackPoint } from '../../../engine/world.ts';
import { piece } from './piece.ts';

/**
 * The golden duck's straw nest under the north hill, about 1.5 across. Stand the duck on it at 0.12: she sinks into the
 * rim. Her eggs glow beside her; or they have hatched and tiny prints lead off three ways. Only drawn.
 */
piece('Landmarks', 'ground', 'Duck nest', { look: choice('eggs', 'eggs', 'hatched') }, (k, { look }) => {
  for (const ry of [0, Math.PI / 4]) k.deco(1.45, 0.05, 1.45, '#b58f4a', 0, 0, 0, { ry });
  k.deco(1.1, 0.07, 1.1, STRAW[1], 0, 0.05, 0, { ry: 0.2 });
  // Two rings of little bundles of straw, laid round, the upper one between the lower.
  for (let i = 0; i < 24; i++) {
    const up = i % 2;
    const a = ((i >> 1) * Math.PI) / 6 + (up * Math.PI) / 12;
    const r = up ? 0.6 : 0.68;
    k.deco(
      up ? 0.3 : 0.36,
      up ? 0.1 : 0.14,
      up ? 0.13 : 0.16,
      STRAW[(i + (i >> 2)) % 3],
      r * Math.cos(a),
      (up ? 0.14 : 0.03) + ((i >> 1) % 2) * 0.015,
      r * Math.sin(a),
      { ry: -a - Math.PI / 2 },
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    const r = 0.74 + (i % 3) * 0.05;
    k.deco(0.3, 0.02, 0.025, STRAW[(i + 1) % 3], r * Math.cos(a), 0.04 + (i % 2) * 0.13, r * Math.sin(a), {
      ry: -a + 0.5 * (i % 2 ? 1 : -1),
    });
  }
  const feather = (x: number, y: number, z: number, ry: number) => {
    k.deco(0.15, 0.012, 0.045, GILT, x, y, z, { ry });
    k.deco(0.12, 0.014, 0.008, '#e3a92f', x, y + 0.005, z, { ry });
  };
  if (look === 'eggs') {
    // Beside her bill and behind her wing, where they show.
    for (const [x, z] of [
      [0.2, 0.42],
      [-0.17, 0.45],
      [-0.3, -0.36],
    ]) {
      k.deco(0.12, 0.12, 0.12, '#ffdc5e', x, 0.12, z, lit);
      k.deco(0.08, 0.04, 0.08, '#ffe98f', x, 0.24, z, lit);
    }
    for (const [x, y, z, ry] of [
      [0.68, 0.24, -0.2, 0.7],
      [-0.95, 0.005, 0.5, -0.3],
      [0.3, 0.005, 0.98, 1.2],
      [-0.2, 0.24, -0.66, 2],
    ])
      feather(x, y, z, ry);
    return;
  }
  // Two shells cracked open, their bits about.
  for (const [x, z, s] of [
    [-0.18, 0.1, 1],
    [0.2, -0.12, -1],
  ]) {
    k.deco(0.13, 0.06, 0.13, '#ffdc5e', x, 0.12, z);
    k.deco(0.1, 0.02, 0.1, '#fff2c0', x, 0.165, z);
    for (const a of both) k.deco(0.04, 0.05, 0.02, '#ffdc5e', x + a * 0.04, 0.18, z + s * 0.055, { rz: a * 0.3 });
  }
  for (const [x, z, ry] of [
    [0.05, 0.25, 0.4],
    [-0.25, -0.2, 1.3],
    [0.32, 0.18, 2.2],
  ])
    k.deco(0.05, 0.015, 0.035, '#ffe98f', x, 0.12, z, { ry });
  feather(0.68, 0.24, 0.25, 0.4);
  // Tiny three-toed prints, left and right, wandering off south, east and north west.
  for (const [dx, dz, bend] of [
    [0, 1, 0.25],
    [1, 0, -0.3],
    [-0.7, -0.7, 0.3],
  ]) {
    for (let i = 0; i < 4; i++) {
      const d = 1.15 + i * 0.26;
      const a = Math.atan2(dz, dx) + bend * i * 0.15;
      const side = i % 2 ? 0.05 : -0.05;
      const x = d * Math.cos(a) - side * Math.sin(a);
      const z = d * Math.sin(a) + side * Math.cos(a);
      for (const t of [-0.6, 0, 0.6])
        k.deco(0.065, 0.008, 0.014, '#8a6a3a', x + 0.035 * Math.cos(a + t), 0.002, z + 0.035 * Math.sin(a + t), {
          ry: -(a + t),
        });
    }
  }
});

/**
 * A loop round a w by d rectangle with corners of radius r, from the middle of its south side heading east, every
 * `step`: weaving `weave` to each side every `stride`, and up `bob` twice a stride.
 */
function loop(
  w: number,
  d: number,
  r: number,
  step: number,
  stride: number,
  weave: number,
  bob: number,
): { points: TrackPoint[]; step: number } {
  const a = w / 2 - r;
  const b = d / 2 - r;
  const arc = (Math.PI * r) / 2;
  // Straights and the corners after them: start, heading, and the corner's middle.
  const legs: [x: number, z: number, dx: number, dz: number, l: number][] = [
    [0, d / 2, 1, 0, a],
    [a + r, b, 0, -1, 2 * b],
    [a, -d / 2, -1, 0, 2 * a],
    [-a - r, -b, 0, 1, 2 * b],
    [-a, d / 2, 1, 0, a],
  ];
  const corners = [
    [a, b],
    [a, -b],
    [-a, -b],
    [-a, b],
  ];
  const lap = 4 * a + 4 * b + 4 * arc;
  const n = Math.round(lap / step);
  const at = lap / n;
  const waves = Math.round(lap / stride);
  const where = (s: number): [number, number, number, number] => {
    for (let i = 0; i < 5; i++) {
      const [x, z, dx, dz, l] = legs[i];
      if (s <= l || i === 4) return [x + dx * s, z + dz * s, dx, dz];
      s -= l;
      if (s <= arc) {
        const [cx, cz] = corners[i];
        const t = Math.PI / 2 - (i * Math.PI) / 2 - s / r;
        return [cx + r * Math.cos(t), cz + r * Math.sin(t), Math.sin(t), -Math.cos(t)];
      }
      s -= arc;
    }
    throw new Error('Off the loop');
  };
  const points: TrackPoint[] = [];
  for (let i = 0; i < n; i++) {
    const s = i * at;
    const [x, z, dx, dz] = where(s);
    const wave = Math.sin((2 * Math.PI * waves * s) / lap);
    points.push([x - dz * weave * wave, bob * Math.abs(wave), z + dx * weave * wave]);
  }
  return { points, step: at };
}
/**
 * The mother duck, white, in the castle's ribbon, carrying its pennant in her bill. She faces along x and is about 0.7
 * long.
 */
function mother(p: Part) {
  const white = '#fbf8f0';
  const shade = '#e6dfcf';
  for (const v of both) {
    p(0.14, 0.03, 0.12, '#f59a3c', 0.12, 0, v * 0.12);
    p(0.42, 0.18, 0.05, shade, -0.05, 0.14, v * 0.26);
  }
  p(0.64, 0.3, 0.5, white, 0, 0.04);
  p(0.5, 0.06, 0.4, white, -0.02, 0.34);
  p(0.15, 0.12, 0.3, white, -0.36, 0.24, 0, { rz: -0.5 });
  p(0.06, 0.08, 0.06, shade, -0.42, 0.36, 0, { rz: -0.9 });
  p(0.2, 0.3, 0.24, white, 0.22, 0.3);
  p(0.3, 0.24, 0.26, white, 0.28, 0.56);
  p(0.2, 0.06, 0.18, BILL, 0.5, 0.6);
  p(0.16, 0.035, 0.15, LIP, 0.48, 0.565);
  for (const v of both) p(0.05, 0.06, 0.02, INK, 0.37, 0.68, v * 0.13);
  // A green ribbon round her neck, a gold rosette, and the pennant on its stick.
  p(0.24, 0.07, 0.27, GREEN, 0.22, 0.44);
  p(0.03, 0.14, 0.14, GILT, 0.345, 0.4);
  p(0.03, 0.06, 0.06, GREEN, 0.36, 0.44);
  p(0.025, 0.7, 0.025, BOARD, 0.56, 0.55);
  p(0.3, 0.16, 0.015, GREEN, 0.42, 1.06);
  p(0.3, 0.025, 0.02, GILT, 0.42, 1.22);
  p(0.14, 0.07, 0.015, GREEN, 0.21, 1.1);
}

/**
 * The fair's mascot parade: a mother duck and four ducklings waddling nose to tail round a loop 6 by 4, west to east
 * along its south side. Only drawn: paint anywhere in the loop sets them quacking.
 */
piece('Landmarks', 'ground', 'Duck parade', {}, k => {
  const { points, step } = loop(6, 4, 1.4, 0.06, 0.4, 0.022, 0.018);
  const times = [0];
  for (let i = 0; i < points.length; i++) times.push(times[i] + step / 0.45);
  const track = { points, times, step };
  const [x0, , z0] = points[0];
  (
    [
      [0, ''],
      [0.78, RED],
      [1.24, BLUE],
      [1.7, GREEN],
      [2.16, WHITE],
    ] as const
  ).forEach(([offset, scarf]) => {
    const x = x0 - offset;
    k.moving({ kind: 'train', x, y: 0, z: z0, yaw: 0, track, offset }, () => {
      const p = facing(k, 'x', x, 0, z0);
      if (scarf) {
        duckling(p, scarf);
        head(p);
      } else {
        mother(p);
      }
    });
  });
  k.deco(6.8, 0.6, 4.8, '#fff', 0, 0, 0, { hide: true, voice: 'quack' });
});

// ---- The tourney

/**
 * Upright cloth along an axis from u = a to b, at v across it, in stripes half a metre wide of `c` and canvas on a grid
 * from the middle, with holes [u0, y0, u1, y1]. Solid.
 */
function canvas(k: Kit, ax: Axis, v: number, a: number, b: number, h: number, c: string, holes: Rect[] = [], t = 0.2) {
  for (let u = Math.floor(a * 2) / 2; u < b; u += 0.5) {
    const p = Math.max(a, u);
    const q = Math.min(b, u + 0.5);
    const col = Math.round(u * 2) % 2 ? c : CANVAS;
    if (q - p < 0.01) continue;
    for (const [u0, y0, u1, y1] of cut([p, 0, q, h], holes)) {
      if (ax === 'x') k.off(u1 - u0, y1 - y0, t, col, (u0 + u1) / 2, y0, v);
      else k.off(t, y1 - y0, u1 - u0, col, v, y0, (u0 + u1) / 2);
    }
  }
}
/** A heater shield facing along +z (or -z, `s` -1), its top at y: a field, a border, and a charge. */
function shield(k: Kit, x: number, y: number, z: number, field: string, charge: string, s = 1, size = 1) {
  const w = 0.56 * size;
  const f = (bw: number, bh: number, c: string, dy: number, dz = 0) => k.deco(bw, bh, 0.05, c, x, y - dy, z + s * dz);
  f(w + 0.06, 0.42 * size, charge, 0.43 * size);
  f(w * 0.7, 0.14 * size, charge, 0.56 * size);
  f(w * 0.3, 0.1 * size, charge, 0.66 * size);
  f(w, 0.38 * size, field, 0.41 * size, 0.01);
  f(w * 0.62, 0.12 * size, field, 0.53 * size, 0.01);
  f(w * 0.24, 0.08 * size, field, 0.62 * size, 0.01);
  f(w - 0.04, 0.09 * size, charge, 0.27 * size, 0.02);
  f(0.13 * size, 0.13 * size, charge, 0.45 * size, 0.02);
}

/**
 * A knight's tent 5 by 5 striped in `c` and canvas, open 2 wide to the south and with a window flap at the back. Its
 * walls are 2.4 high and stop paint; its point is 5.1 up, and its pennant above that. A cot and an arming stand inside,
 * and a lantern.
 */
piece('Buildings', 'ground', 'Pavilion', { c: colour(RED) }, (k, { c }) => {
  const H = 2.4;
  canvas(k, 'x', 2.4, -2.5, 2.5, H, c, [[-1, 0, 1, 2.3]]);
  canvas(k, 'x', -2.4, -2.5, 2.5, H, c, [[-0.6, 1.1, 0.6, 1.8]]);
  for (const s of both) canvas(k, 'z', s * 2.4, -2.3, 2.3, H, c);
  // A stepped point in bands, and the pennant on a gold knob.
  [5.5, 4.7, 3.9, 3.1, 2.3, 1.5, 0.8].forEach((w, i) => k.off(w, 0.38, w, i % 2 ? CANVAS : c, 0, H + i * 0.38, 0));
  const top = H + 7 * 0.38;
  k.deco(0.06, 1.3, 0.06, DARK, 0, top, 0);
  k.deco(0.15, 0.15, 0.15, GILT, 0, top + 1.3, 0);
  for (const [x, l, h, br] of [
    [0.03, 0.55, 0.3, 0.5],
    [0.58, 0.45, 0.2, 0.75],
    [1.03, 0.35, 0.1, 1],
  ])
    k.deco(l, h, 0.03, c, x + l / 2, top + 1.1 - h / 2, 0, { breeze: br });
  // A valance round the eaves, scalloped under every canvas stripe, and the knight's arms over the door.
  for (const s of both) {
    k.deco(5.08, 0.26, 0.04, c, 0, H - 0.26, s * 2.52);
    k.deco(0.04, 0.26, 5.08, c, s * 2.52, H - 0.26, 0);
  }
  for (let u = -1.75; u < 2.5; u += 1) {
    for (const s of both) {
      k.deco(0.34, 0.12, 0.04, c, u, H - 0.38, s * 2.52);
      k.deco(0.18, 0.06, 0.04, c, u, H - 0.44, s * 2.52);
      k.deco(0.04, 0.12, 0.34, c, s * 2.52, H - 0.38, u);
      k.deco(0.04, 0.06, 0.18, c, s * 2.52, H - 0.44, u);
    }
  }
  for (const s of both) k.deco(5.12, 0.03, 0.05, GILT, 0, H - 0.25, s * 2.53);
  shield(k, 0, H + 0.12, 2.56, c, GILT, 1, 0.8);
  // The door's flaps, tied back, and the back window's rolled up.
  for (const s of both) {
    k.deco(0.6, 2.2, 0.04, s > 0 ? c : CANVAS, s * 1.3, 0.05, 2.62, { ry: s * 0.3, breeze: 0.25 });
    k.deco(0.06, 0.06, 0.1, GILT, s * 1.45, 1.2, 2.6);
  }
  k.deco(1.3, 0.16, 0.18, CANVAS, 0, 1.82, -2.6);
  for (const s of both) k.deco(0.03, 0.22, 0.03, GILT, s * 0.45, 1.72, -2.68);
  // Guy ropes to pegs, two a side.
  for (const s of both) {
    for (const u of [-1.6, 1.6]) {
      rod(k, [u, H, s * 2.7], [u, 0.12, s * 3.75], 0.03, '#d8c9a0');
      k.deco(0.07, 0.16, 0.07, DARK, u, 0, s * 3.78);
      rod(k, [s * 2.7, H, u], [s * 3.75, 0.12, u], 0.03, '#d8c9a0');
      k.deco(0.07, 0.16, 0.07, DARK, s * 3.78, 0, u);
    }
  }
  // Inside: a rug, a cot with the colours on it, a chest, and the knight's harness on its stand.
  k.deco(2.5, 0.02, 3.4, GREEN, 0.3, 0, -0.3);
  k.deco(2.2, 0.025, 3.1, GILT, 0.3, 0, -0.3);
  k.deco(2, 0.03, 2.9, GREEN, 0.3, 0, -0.3);
  k.off(0.85, 0.42, 1.9, TIMBER, -1.75, 0, -0.9);
  k.deco(0.9, 0.08, 1.5, c, -1.75, 0.42, -0.7);
  k.deco(0.6, 0.1, 0.35, CANVAS, -1.75, 0.42, -1.6);
  k.off(0.8, 0.5, 0.5, DARK, -1.75, 0, 0.6);
  k.deco(0.84, 0.06, 0.54, GILT, -1.75, 0.38, 0.6);
  k.deco(0.1, 1.45, 0.1, TIMBER, 1.5, 0, -1.6);
  k.deco(0.5, 0.06, 0.4, TIMBER, 1.5, 0, -1.6);
  k.deco(0.62, 0.08, 0.08, TIMBER, 1.5, 1.3, -1.6);
  k.deco(0.46, 0.5, 0.26, STEEL, 1.5, 0.85, -1.6);
  k.deco(0.3, 0.12, 0.28, IRON, 1.5, 0.75, -1.6);
  k.deco(0.28, 0.3, 0.28, STEEL, 1.5, 1.45, -1.6);
  k.deco(0.2, 0.025, 0.02, INK, 1.5, 1.6, -1.45);
  k.deco(0.06, 0.2, 0.2, c, 1.5, 1.75, -1.65, { rx: 0.5 });
  shield(k, 0.5, 1.4, -2.27, c, GILT, 1, 0.8);
  rod(k, [2.1, 0, 1.0], [2.1, 2.3, 0.7], 0.07, WHITE);
  rod(k, [2.1, 1.5, 0.804], [2.1, 1.65, 0.785], 0.09, GILT);
  k.hang(0, H, 0, 0.5);
});

/**
 * The barrier down the middle of the lists, `l` along x: solid boards 1.15 high between two posts, as good as a wall to
 * crouch behind. Hung with cloth for the joust, with lances racked at the ends and a shield on a post; or set out as
 * the archers' shooting line.
 */
piece(
  'Cover and props',
  'ground',
  'Tilt',
  { l: num(16, 8, 30), look: choice('joust', 'joust', 'archery') },
  (k, { l, look }) => {
    k.off(l - 0.4, 1.15, 0.24, BOARD, 0, 0, 0);
    for (const s of both) {
      k.off(0.32, 1.5, 0.32, DARK, s * (l / 2 - 0.16), 0, 0);
      k.deco(0.4, 0.12, 0.4, GILT, s * (l / 2 - 0.16), 1.5, 0);
    }
    k.deco(l - 0.4, 0.1, 0.34, TIMBER, 0, 1.15, 0);
    const n = Math.max(2, Math.round((l - 0.4) / 1.6));
    const w = (l - 0.4) / n;
    if (look === 'joust') {
      // Cloth hung over the rail both sides, green and gold by turns, with a point at the bottom of each.
      for (let i = 0; i < n; i++) {
        for (const s of both) {
          const x = -l / 2 + 0.2 + (i + 0.5) * w;
          const cloth = (i + (s > 0 ? 0 : 1)) % 2 ? GILT : GREEN;
          k.deco(w - 0.06, 0.85, 0.03, cloth, x, 0.25, s * 0.135);
          k.deco(w * 0.4, 0.1, 0.03, cloth, x, 0.15, s * 0.135);
          k.deco(0.1, 0.1, 0.03, cloth === GILT ? GREEN : GILT, x, 0.6, s * 0.15, { rz: Math.PI / 4 });
        }
      }
      // A rack of lances at each end, on opposite sides, painted red and blue for the two villages.
      for (const s of both) {
        const x = s * (l / 2 - 1.2);
        const z = -s * 0.9;
        for (const e of both) k.deco(0.12, 1.2, 0.12, DARK, x + e * 0.6, 0, z);
        k.deco(1.4, 0.1, 0.1, DARK, x, 1.1, z);
        [-0.35, 0, 0.35].forEach((u, i) => {
          const band = i === 1 ? GILT : s > 0 ? RED : BLUE;
          const b: TrackPoint = [x + u, 0.05, z - s * 0.4];
          const t: TrackPoint = [x + u, 3.2, z + s * 0.8];
          const at = (f: number): TrackPoint => [b[0], b[1] + (t[1] - b[1]) * f, b[2] + (t[2] - b[2]) * f];
          rod(k, b, at(0.98), 0.08, WHITE);
          rod(k, at(0.45), at(0.55), 0.1, band);
          rod(k, at(0.7), at(0.8), 0.1, band);
          rod(k, at(0.97), t, 0.12, STEEL);
          rod(k, at(0.22), at(0.27), 0.24, STEEL);
        });
      }
      k.deco(0.12, 2.3, 0.12, DARK, 0, 0, -0.4);
      shield(k, 0, 2.25, -0.33, GREEN, GILT, 1, 1.1);
      return;
    }
    // The archers' line: plain boards, bows racked at the ends, quivers, a chalk line and a rope of pennons along the
    // top.
    for (const s of both) {
      for (const y of [0.4, 0.8]) k.deco(l - 0.4, 0.03, 0.02, DARK, 0, y, s * 0.13);
    }
    k.deco(l, 0.012, 0.08, WHITE, 0, 0, 1.2);
    for (const s of both) {
      const x = s * (l / 2 - 1.2);
      const z = -s * 0.9;
      for (const e of both) k.deco(0.12, 1.2, 0.12, DARK, x + e * 0.6, 0, z);
      k.deco(1.4, 0.1, 0.1, DARK, x, 1.1, z);
      [-0.35, 0, 0.35].forEach(u => {
        const bx = x + u;
        const bz = z - s * 0.12;
        k.deco(0.05, 0.4, 0.06, TIMBER, bx, 0.6, bz);
        rod(k, [bx, 0.62, bz], [bx, 0.08, bz + s * 0.16], 0.05, TIMBER);
        rod(k, [bx, 0.98, bz], [bx, 1.52, bz + s * 0.16], 0.05, TIMBER);
        k.deco(0.015, 1.42, 0.015, WHITE, bx, 0.09, bz + s * 0.17);
      });
      for (const e of both) {
        const qx = x + e * 1.05;
        k.deco(0.16, 0.6, 0.16, '#8a5a36', qx, 0, z);
        k.deco(0.18, 0.05, 0.18, DARK, qx, 0.55, z);
        for (const [a, b] of [
          [-0.04, 0],
          [0.04, 0.03],
          [0, -0.04],
        ]) {
          k.deco(0.015, 0.3, 0.015, BOARD, qx + a, 0.55, z + b);
          k.deco(0.02, 0.08, 0.05, WHITE, qx + a, 0.82, z + b);
        }
      }
    }
    const stakes = Math.max(2, Math.round(l / 4));
    const gap = (l - 0.4) / stakes;
    for (let i = 0; i <= stakes; i++) k.deco(0.06, 0.6, 0.06, DARK, -l / 2 + 0.2 + i * gap, 1.25, 0);
    for (let i = 0; i < stakes; i++) {
      const x0 = -l / 2 + 0.2 + i * gap;
      rod(k, [x0, 1.82, 0], [x0 + gap / 2, 1.7, 0], 0.025, '#d8c9a0');
      rod(k, [x0 + gap / 2, 1.7, 0], [x0 + gap, 1.82, 0], 0.025, '#d8c9a0');
      for (let j = 1; j < gap / 0.5; j++) {
        const x = x0 + j * 0.5;
        const y = 1.7 + (0.12 * Math.abs(x - x0 - gap / 2)) / (gap / 2);
        const cl = [GREEN, GILT, RED, BLUE][(i * 7 + j) % 4];
        k.deco(0.22, 0.12, 0.02, cl, x, y - 0.14, 0, { breeze: 0.6 });
        k.deco(0.1, 0.08, 0.02, cl, x, y - 0.22, 0, { breeze: 0.9 });
      }
    }
  },
);

/**
 * The jousting dummy: an armoured trunk on a post, a shield on one arm and a sandbag on the other, that swings slowly
 * to and fro on its post. Only the post stops anything.
 */
piece('Cover and props', 'ground', 'Quintain', {}, k => {
  k.off(0.26, 1.95, 0.26, TIMBER, 0, 0, 0);
  k.deco(1.6, 0.18, 0.24, DARK, 0, 0, 0);
  k.deco(0.24, 0.18, 1.6, DARK, 0, 0, 0);
  for (const s of both) {
    rod(k, [s * 0.65, 0.18, 0], [s * 0.1, 0.9, 0], 0.1, DARK);
    rod(k, [0, 0.18, s * 0.65], [0, 0.9, s * 0.1], 0.1, DARK);
  }
  k.deco(0.6, 0.04, 0.6, '#e6d3a0', 0, 0, 0);
  k.moving({ kind: 'rock', x: 0, y: 1.95, z: 0, yaw: 0, axis: 'up', swing: 1.5, rate: 0.9 }, () => {
    k.deco(0.34, 0.12, 0.34, IRON, 0, 1.95, 0);
    k.deco(0.48, 0.53, 0.34, BOARD, 0, 2.07, 0);
    k.deco(0.5, 0.06, 0.36, TIMBER, 0, 2.3, 0);
    k.deco(0.42, 0.2, 0.04, STEEL, 0, 2.32, 0.17);
    k.deco(0.3, 0.3, 0.3, STEEL, 0, 2.6, 0);
    k.deco(0.24, 0.025, 0.02, INK, 0, 2.75, 0.155);
    k.deco(0.06, 0.12, 0.06, GILT, 0, 2.9, 0);
    k.deco(2.2, 0.12, 0.12, TIMBER, 0, 2.35, 0);
    // The shield, painted as a target, and the sandbag on its rope.
    shield(k, 1.0, 2.7, 0.08, WHITE, RED, 1, 1.1);
    k.deco(0.2, 0.2, 0.03, RED, 1.0, 2.15, 0.13);
    k.deco(0.1, 0.1, 0.03, GILT, 1.0, 2.2, 0.15);
    k.deco(0.03, 0.55, 0.03, '#d8c9a0', -1.0, 1.85, 0);
    k.deco(0.34, 0.48, 0.34, '#c9a46a', -1.0, 1.38, 0);
    k.deco(0.22, 0.08, 0.22, '#b38e55', -1.0, 1.86, 0);
    k.deco(0.36, 0.04, 0.36, '#a07c47', -1.0, 1.55, 0);
  });
});

/**
 * A maypole 8 m high on a low stone step: a crown of flowers at the top, and red, blue, green and gold ribbons out to
 * the ground 4 m away, going slowly round. Only the pole and the step stop anything.
 */
piece('Landmarks', 'ground', 'Maypole', {}, k => {
  k.box(2.4, 0.3, 1.5, STONE, 0, 0, 0);
  k.box(1.5, 0.3, 2.4, STONE, 0, 0, 0);
  k.box(1.3, 0.25, 1.3, STONE2, 0, 0.3, 0);
  for (const s of both) {
    k.deco(2.44, 0.05, 0.05, STONE2, 0, 0.27, s * 0.74);
    k.deco(0.05, 0.05, 2.44, STONE2, s * 0.74, 0.27, 0);
  }
  k.off(0.24, 7.5, 0.24, WHITE, 0, 0.55, 0);
  for (let y = 1, i = 0; y < 7.6; y += 0.55, i++) k.deco(0.26, 0.2, 0.26, i % 2 ? GILT : GREEN, 0, y, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const r = 1.5 + (i % 3) * 0.1;
    k.deco(0.12, 0.14, 0.12, FLOWERS[i % 5], r * Math.cos(a), 0.06, r * Math.sin(a));
    k.deco(0.24, 0.1, 0.2, '#5aa84a', (r + 0.06) * Math.cos(a), 0, (r + 0.06) * Math.sin(a));
  }
  k.deco(0.34, 0.34, 0.34, GILT, 0, 8.05, 0);
  k.deco(0.06, 0.5, 0.06, GILT, 0, 8.35, 0);
  // A collar holds the hanging streamers below the turning crown.
  k.deco(0.46, 0.09, 0.46, GILT, 0, 7.43, 0);
  for (const [x, z, c] of [
    [0.18, 0, RED],
    [-0.18, 0, BLUE],
    [0, 0.18, GILT],
    [0, -0.18, GREEN],
  ] as const)
    k.deco(0.06, 1.6, 0.06, c, x, 5.9, z, { breeze: 0.8 });
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0.08 }, () => {
    // Two spokes carry the flower hoop round the pole.
    k.deco(1, 0.06, 0.08, GILT, 0, 7.54, 0);
    k.deco(0.08, 0.06, 1, GILT, 0, 7.54, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(
        0.46,
        0.18,
        0.16,
        i % 2 ? '#3f9148' : '#4faa52',
        0.5 * Math.cos(a),
        i % 2 ? 7.47 : 7.45,
        0.5 * Math.sin(a),
        { ry: -a - Math.PI / 2 },
      );
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      k.deco(0.14, 0.14, 0.14, FLOWERS[i % 5], 0.58 * Math.cos(a), 7.6, 0.58 * Math.sin(a));
    }
    // Ribbons out to dancers' hands, then trailing on the grass.
    for (const [dx, dz, c] of [
      [1, 0, RED],
      [-1, 0, BLUE],
      [0, 1, GILT],
      [0, -1, GREEN],
    ] as const) {
      const at = (r: number, y: number): TrackPoint => [dx * r, y, dz * r];
      rod(k, at(0.5, 7.45), at(3.5, 1.1), 0.07, c, {}, 0.13);
      rod(k, at(3.5, 1.1), at(4.3, 0.05), 0.07, c, {}, 0.13);
      k.deco(0.1, 0.1, 0.1, c, dx * 3.5, 1.02, dz * 3.5);
    }
  });
});

/**
 * A low stage 4 by 3, its top 0.5 up, with a painted backdrop at the back that stops paint, a big trunk at the back
 * west, and lamps along the front. Minstrels have left a stool, a lute, a drum and a hat for coins; or there is a
 * puppet booth on the trunk, with a duck and a knight in it. A lute plays either way.
 */
piece('Landmarks', 'ground', 'Minstrel stage', { look: choice('minstrels', 'minstrels', 'puppets') }, (k, { look }) => {
  const Y = 0.5;
  k.box(4, Y, 3, BOARD, 0, 0, 0);
  for (let x = -1.75; x < 2; x += 0.5) k.deco(0.03, 0.012, 3, DARK, x, Y, 0);
  k.deco(4.1, 0.14, 3.1, TIMBER, 0, Y - 0.16, 0);
  k.box(1.4, 0.25, 0.4, TIMBER, 0, 0, 1.7);
  for (let x = -1.6, i = 0; x < 1.7; x += 0.8, i++) {
    k.deco(0.7, 0.22, 0.04, i % 2 ? GILT : GREEN, x, 0.06, 1.52);
    k.deco(0.36, 0.1, 0.04, i % 2 ? GILT : GREEN, x, -0.01, 1.52);
  }
  // The backdrop: a green flat in a gold frame, painted with the castle on its hill and a gold sun, and red curtains at
  // its sides.
  k.off(4, 2.7, 0.16, GREEN, 0, Y, -1.42);
  for (const s of both) {
    k.deco(0.12, 2.8, 0.06, GILT, s * 1.94, Y, -1.32);
    k.deco(0.4, 2.55, 0.06, '#c8453c', s * 1.68, Y, -1.28, { breeze: 0.15 });
    k.deco(0.44, 0.06, 0.08, GILT, s * 1.68, Y + 1.1, -1.26);
  }
  k.deco(3.8, 0.28, 0.06, '#c8453c', 0, Y + 2.34, -1.26);
  for (let x = -1.65; x < 1.7; x += 0.55) {
    k.deco(0.4, 0.1, 0.06, '#c8453c', x, Y + 2.24, -1.26);
    k.deco(0.2, 0.06, 0.06, '#c8453c', x, Y + 2.18, -1.26);
  }
  k.deco(4, 0.14, 0.06, GILT, 0, Y + 2.62, -1.32);
  k.deco(4, 0.08, 0.06, GILT, 0, Y, -1.32);
  k.deco(3, 0.5, 0.03, '#3f8a58', 0, Y + 0.08, -1.33);
  k.deco(1.6, 0.35, 0.03, '#4a9a62', -0.6, Y + 0.55, -1.33);
  k.deco(0.9, 0.7, 0.03, GILT, 0.4, Y + 0.7, -1.32);
  for (const x of [-0.05, 0.85]) k.deco(0.18, 0.95, 0.03, GILT, 0.4 + x - 0.4, Y + 0.7, -1.32);
  for (const x of [-0.08, 0.16, 0.4, 0.64, 0.88]) k.deco(0.12, 0.12, 0.03, GILT, x, Y + 1.4, -1.32);
  k.deco(0.45, 0.45, 0.03, '#ffe27a', -1.1, Y + 1.85, -1.32);
  for (const rz of [0, Math.PI / 4]) k.deco(0.65, 0.08, 0.025, '#ffe27a', -1.1, Y + 2.03, -1.31, { rz });
  k.deco(0.4, 0.4, 0.4, '#fff', 0, Y, 0, { hide: true, voice: 'lute' });
  // Lanterns on poles at the front corners, and footlights.
  for (const s of both) {
    k.deco(0.1, 2.45, 0.1, DARK, s * 1.9, Y, 1.4);
    k.bracket(s * 1.9, Y + 2.05, 1.4, s > 0 ? 'e' : 'w');
  }
  for (const x of [-1, 0, 1]) {
    k.deco(0.3, 0.07, 0.18, GILT, x, Y, 1.36);
    k.deco(0.22, 0.05, 0.1, '#fff0b0', x, Y + 0.07, 1.36, lit);
  }
  k.lamps.push({ x: 0, y: Y + 0.4, z: 1.1, i: 4, night: true });
  // The big trunk at the back west: in both looks the same, and the booth stands on it.
  k.off(1.6, 1.1, 0.8, '#8a5a36', -1.0, Y, -0.85);
  if (look === 'minstrels') {
    k.deco(1.66, 0.08, 0.86, DARK, -1.0, Y + 0.5, -0.85);
    k.deco(1.66, 0.06, 0.86, GILT, -1.0, Y + 1.04, -0.85);
    for (const s of both) k.deco(0.08, 1.1, 0.84, DARK, -1.0 + s * 0.6, Y, -0.85);
    k.deco(0.16, 0.12, 0.04, GILT, -1.0, Y + 0.38, -0.43);
    k.deco(0.9, 0.08, 0.5, RED, -1.2, Y + 1.1, -0.8, { ry: 0.15 });
    k.deco(0.2, 0.6, 0.06, BLUE, -0.45, Y + 1.1, -0.75, { breeze: 0.3 });
    // A stool, the lute leaning on it, a drum and the hat.
    for (const a of both) {
      for (const b of both) k.deco(0.05, 0.45, 0.05, TIMBER, 0.3 + a * 0.15, Y, 0.1 + b * 0.15);
    }
    k.deco(0.42, 0.06, 0.42, BOARD, 0.3, Y + 0.45, 0.1);
    k.deco(0.32, 0.38, 0.1, '#c98d4d', 0.65, Y + 0.02, 0.2, { rz: 0.35 });
    k.deco(0.24, 0.1, 0.1, '#c98d4d', 0.66, Y + 0.39, 0.2, { rz: 0.35 });
    k.deco(0.08, 0.08, 0.11, INK, 0.62, Y + 0.18, 0.2);
    rod(k, [0.58, Y + 0.45, 0.2], [0.42, Y + 0.85, 0.2], 0.05, DARK);
    rod(k, [0.42, Y + 0.85, 0.2], [0.33, Y + 0.85, 0.2], 0.05, DARK);
    for (const ry of [0, Math.PI / 4])
      k.deco(0.4, ry ? 0.29 : 0.3, 0.4, ry ? '#b23a35' : '#c8453c', 1.25, Y, 0.3, { ry });
    k.deco(0.42, 0.04, 0.42, '#f3e6c6', 1.25, Y + 0.3, 0.3);
    for (const s of both) rod(k, [1.25 + s * 0.1, Y + 0.33, 0.3], [1.25 + s * 0.3, Y + 0.6, 0.3], 0.025, BOARD);
    k.deco(0.42, 0.03, 0.42, INK, 0.2, Y, 1.0);
    k.deco(0.26, 0.1, 0.26, INK, 0.2, Y + 0.03, 1.0);
    k.deco(0.28, 0.025, 0.28, '#b23a35', 0.2, Y + 0.08, 1.0);
    for (const [x, z] of [
      [0.15, 0.95],
      [0.24, 1.03],
      [0.2, 0.92],
    ])
      k.deco(0.06, 0.02, 0.06, GILT, x, Y + 0.13, z, lit);
    return;
  }
  // The booth: striped cloth up from the trunk, a playboard, a little striped roof, and the show.
  const bx = -1.0;
  const bz = -0.85;
  const top = Y + 1.1;
  for (let i = 0; i < 4; i++) k.deco(0.4, 1.1, 0.04, i % 2 ? CANVAS : GREEN, bx - 0.6 + i * 0.4, Y, bz + 0.42);
  for (const s of both) {
    k.deco(0.04, 1.1, 0.84, GREEN, bx + s * 0.82, Y, bz);
    k.deco(0.1, 1.2, 0.1, TIMBER, bx + s * 0.78, top, bz + 0.38);
    k.deco(0.25, 0.9, 0.05, '#c8453c', bx + s * 0.62, top + 0.15, bz + 0.38, { breeze: 0.1 });
  }
  k.deco(1.7, 0.1, 0.24, GILT, bx, top, bz + 0.5);
  k.deco(1.66, 0.25, 0.06, GREEN, bx, top + 0.95, bz + 0.38);
  for (let i = 0; i < 4; i++)
    k.deco(0.44, 0.08, 0.9, i % 2 ? CANVAS : GREEN, bx - 0.66 + i * 0.44, top + 1.2, bz + 0.05, { rx: -0.15 });
  for (let i = 0; i < 4; i++)
    k.deco(0.3, 0.12, 0.04, i % 2 ? CANVAS : GREEN, bx - 0.66 + i * 0.44, top + 1.08, bz + 0.5);
  k.deco(1.6, 1, 0.04, '#24573a', bx, top + 0.1, bz - 0.36);
  // The duck bobs up and down in its crown; the knight tilts at it.
  k.moving({ kind: 'rock', x: bx - 0.3, y: top, z: bz + 0.3, yaw: 0, axis: 'lift', swing: 0.12, rate: 2.6 }, () => {
    const p = facing(k, 'x', bx - 0.3, top - 0.05, bz + 0.3, 1.5);
    p(0.2, 0.3, 0.22, GILT, 0, 0);
    p(0.18, 0.16, 0.18, GILT, 0.02, 0.3);
    p(0.12, 0.05, 0.12, BILL, 0.14, 0.34);
    for (const v of both) p(0.02, 0.04, 0.03, INK, 0.11, 0.39, v * 0.05);
    p(0.12, 0.04, 0.12, GILT, 0.02, 0.47);
    for (const v of both) p(0.03, 0.04, 0.03, GILT, 0.02, 0.5, v * 0.04);
  });
  k.moving(
    { kind: 'rock', x: bx + 0.35, y: top, z: bz + 0.3, yaw: 0, axis: 'across', swing: 0.35, rate: 1.7, phase: 1 },
    () => {
      k.deco(0.26, 0.42, 0.22, BLUE, bx + 0.35, top - 0.05, bz + 0.3);
      k.deco(0.22, 0.24, 0.2, STEEL, bx + 0.35, top + 0.37, bz + 0.3);
      k.deco(0.16, 0.025, 0.02, INK, bx + 0.35, top + 0.5, bz + 0.41);
      k.deco(0.05, 0.16, 0.05, RED, bx + 0.35, top + 0.61, bz + 0.3);
      k.deco(0.5, 0.04, 0.04, BOARD, bx + 0.1, top + 0.25, bz + 0.35);
    },
  );
});

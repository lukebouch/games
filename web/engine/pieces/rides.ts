// The rails and the vehicles use the same curve. Only the foundations, piers and stations are solid.
import { glow, TAU } from './parts.ts';
import type { Kit } from '../kit.ts';
import { piece } from './piece.ts';
import type { TrackPoint } from '../world.ts';

export { glow } from './parts.ts';

export const ivory = '#fff0ce';
export const cherry = '#e42b47';
export const navy = '#263859';
export const gold = '#ffbd22';
export const mint = '#19cbb9';
export const colours = [cherry, '#ff7634', gold, '#8dce37', mint, '#2488ed', '#9252d7', '#f04a96'];

export function beam(k: Kit, a: TrackPoint, b: TrackPoint, w: number, h: number, c: string, lit = false, lap = 0.05) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + lap, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
    glow: lit,
  });
}

/** Sample a Catmull-Rom spline by arc length, so coupled cars stay a fixed distance apart through bends. */
export function curve(keys: TrackPoint[], spacing: number, loop: boolean) {
  const raw: TrackPoint[] = [];
  const lengths = [0];
  const n = keys.length;
  const key = (i: number) => keys[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    for (let j = 0; j < 48; j++) {
      const u = j / 48;
      const at = (axis: number) => {
        const a = key(i - 1)[axis];
        const b = key(i)[axis];
        const c = key(i + 1)[axis];
        const d = key(i + 2)[axis];
        return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
      };
      raw.push([at(0), at(1), at(2)]);
    }
  }
  raw.push(key(loop ? 0 : n - 1));
  let length = 0;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i];
    lengths.push((length += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])));
  }
  const count = Math.ceil(length / spacing);
  const step = length / count;
  const points: TrackPoint[] = [];
  for (let i = 0, j = 1; i < count; i++) {
    while (lengths[j] < i * step) j++;
    const f = (i * step - lengths[j - 1]) / (lengths[j] - lengths[j - 1]);
    const at = (axis: number) => raw[j - 1][axis] * (1 - f) + raw[j][axis] * f;
    points.push([at(0), at(1), at(2)]);
  }
  if (!loop) points.push(raw.at(-1)!);
  return { points, step };
}

/** Move sideways across a track, keeping the gauge constant through a turn. */
export function side([x, y, z]: TrackPoint, a: TrackPoint, b: TrackPoint, width: number, lift = 0): TrackPoint {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const scale = width / Math.hypot(dx, dz);
  return [x - dz * scale, y + lift, z + dx * scale];
}

/** The smiling sun rocks on the axle while its rays turn with the wheel.
 * A stepped outline keeps the face legible across the midway. */
function sun(k: Kit, y: number) {
  for (const side of [-1, 1]) {
    const z = 5.988 * side;
    for (const [w, h, d] of [
      [8.38, 3.72, 0.58],
      [7.34, 6.06, 0.604],
      [6.04, 7.35, 0.627],
      [3.65, 8.39, 0.649],
    ]) {
      k.deco(w, h, d, '#ffbe2d', 0, y - h / 2, z);
    }
    for (const s of [-1, 1]) {
      k.deco(0.918, 1.32, 0.24, navy, s * 1.54, y + 0.08, side * 6.276);
      k.deco(0.374, 0.398, 0.149, ivory, s * 1.54 - 0.108, y + 0.811, side * 6.404, glow);
      k.deco(1.18, 0.594, 0.146, '#fe7349', s * 2.685, y - 0.953, side * 6.286);
      k.deco(0.479, 0.76, 0.22, navy, s * 1.187, y - 1.495, side * 6.284);
    }
    k.deco(2.38, 0.506, 0.26, navy, 0, y - 1.895, side * 6.286);
  }
}

/** An enamel star on each car. A pair of ducks ride in opposite cabins,
 * peering out through the windows without changing the clearance below. */
function cabin(k: Kit, x: number, h: number, passengers: boolean) {
  k.deco(3.72, 0.168, 3.56, ivory, x, h - 1.22, 0);
  k.deco(3.68, 0.204, 3.538, navy, x, h - 3.83, 0);
  k.deco(0.577, 0.577, 3.587, ivory, x, h - 3.444, 0, { rz: Math.PI / 4 });
  k.deco(0.32, 0.32, 3.658, gold, x, h - 3.315, 0, { rz: Math.PI / 4, glow: true });
  for (const s of [-1, 1]) {
    k.deco(0.732, 0.181, 3.739, ivory, x + 1.072 * s, h - 1.348, 0);
    if (passengers) {
      k.deco(0.88, 0.76, 3.42, '#ffd742', x + 0.748 * s, h - 2.414, 0);
      k.deco(0.53, 0.163, 3.675, '#ff7723', x + 0.748 * s, h - 2.31, 0);
      for (const a of [-1, 1]) k.deco(0.133, 0.173, 3.571, navy, x + 0.748 * s + 0.232 * a, h - 2, 0);
    }
  }
}

piece('Landmarks', 'ground', 'Ferris wheel', {}, k => {
  const y = 33;
  const r = 25;
  const n = 16;
  for (const s of [-1, 1]) {
    k.off(6, 3, 13, navy, s * 12, 0, 0);
    k.deco(6.3, 0.45, 13.3, gold, s * 12, 2.65, 0);
    for (const t of [-1, 1]) beam(k, [12 * s, 2, t * 5], [0, y, t * 4], 1.4, 1.6, cherry);
  }
  k.deco(3, 3, 12, navy, 0, y - 1.5, 0);
  k.moving({ kind: 'rock', x: 0, y, z: 0, yaw: 0, axis: 'across', swing: 0.116, rate: 0.82, lit: true }, () =>
    sun(k, y),
  );
  k.moving({ kind: 'ferris', x: 0, y, z: 0, yaw: 0, lit: true }, () => {
    const point = (i: number, radius: number, z: number): TrackPoint => [
      radius * Math.cos((i * TAU) / n),
      y + radius * Math.sin((i * TAU) / n),
      z,
    ];
    for (let i = 0; i < n; i++) {
      const c = colours[i % 8];
      beam(k, point(i, r, -2.4), point(i, r, 2.4), 0.45, 0.45, navy);
      for (const s of [-1, 1]) {
        const z = s * 2.3;
        // Reach inside the square axle even as the spokes turn past its narrowest point.
        beam(k, point(i, 1.3, z), point(i, r, z), 0.32, 0.38, ivory);
        beam(k, point(i, 7, z), point(i + 1, r - 3, z), 0.18, 0.18, c);
        // Alternate the rim depth so adjacent colours overlap cleanly at the joints.
        beam(k, point(i, r, z), point(i + 1, r, z), i % 2 ? 0.62 : 0.68, 0.68, c, true);
        beam(k, point(i, r - 3, z), point(i + 1, r - 3, z), 0.43, 0.43, ivory);
        beam(k, point(i, r, z), point(i + 1, r - 3, z), 0.26, 0.26, gold);
        for (const radius of [8, 13, 18, 25]) {
          const [x, h] = point(i, radius, z);
          k.deco(0.62, 0.62, 0.62, gold, x, h - 0.31, z + s * 0.24, glow);
        }
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        k.deco(9.64, 4.06, 0.78 + i * 0.028, cherry, 0, y - 2.03, s * 5.181, { rz: (i * Math.PI) / 4 });
      for (let i = 0; i < n; i++) {
        const z = 5.221 * s;
        const span = i % 2 ? 6.51 : 7.45;
        beam(k, point(i, 4.52, z), point(i, span - 0.65, z), 0.476, 1.39, gold);
        beam(k, point(i, span - 0.724, z), point(i, span, z), 0.468, 0.742, '#ff8d27');
        const [x, top] = point(i, 5.46, z);
        k.deco(0.478, 0.478, 0.196, ivory, x, top - 0.239, z + s * 0.27, glow);
      }
    }
  });
  for (let i = 0; i < n; i++) {
    const angle = (i * TAU) / n;
    const x = r * Math.cos(angle);
    const h = y + r * Math.sin(angle);
    const c = colours[i % 8];
    k.moving({ kind: 'gondola', x, y: h, z: 0, yaw: 0, r, angle, lit: true }, () => {
      k.deco(0.35, 0.78, 0.35, navy, x, h - 0.78, 0);
      k.deco(3.8, 0.5, 3.7, c, x, h - 1.1, 0);
      k.deco(3.4, 1.35, 3.3, '#66cdea', x, h - 2.45, 0);
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) k.deco(0.23, 1.42, 0.23, ivory, x + 1.65 * s, h - 2.5, 1.6 * t);
      }
      k.deco(3.65, 1.35, 3.5, c, x, h - 3.8, 0);
      k.deco(3.72, 0.17, 3.58, gold, x, h - 2.73, 0, glow);
      cabin(k, x, h, i % 8 === 0);
    });
  }
});

piece('Landmarks', 'ground', 'Carousel', {}, k => {
  for (const [w, d] of [
    [18, 8],
    [15, 14],
    [9, 18],
  ])
    k.off(w, 2, d, '#b63048', 0, 0, 0);
  k.off(4, 7, 4, gold, 0, 2, 0);
  const n = 16;
  for (const bob of [0, 1, -1])
    k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob, lit: true }, () => {
      if (!bob) k.deco(1.3, 4.2, 1.3, gold, 0, 8.95, 0);
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n;
        const c = i % 2 ? cherry : ivory;
        const box = (w: number, h: number, d: number, colour: string, radius: number, y: number, x = 0, lit = false) =>
          k.deco(w, h, d, colour, Math.sin(a) * radius + Math.cos(a) * x, y, Math.cos(a) * radius - Math.sin(a) * x, {
            ry: a,
            glow: lit,
          });
        if (!bob) {
          box(3.64, 0.4, 9.1, gold, 4.55, 2);
          box(0.13, 6.85, 0.13, gold, 7.5, 2.4);
          box(4.1, 1, 1.1, cherry, 9.55, 7.6);
          for (const dx of [-1.4, 0, 1.4]) box(0.31, 0.32, 0.3, gold, 10.14, 7.95, dx, true);
          // The cream panels overlap the red ones on both faces of the rotating canopy.
          const trim = i % 2 ? 0 : 0.035;
          for (let j = 0; j < 7; j++)
            box(4 - j * 0.51, 0.85 + 2 * trim, 1.9, c, 9.25 - j * 1.32, 8.45 + j * 0.69 - trim);
        } else if ((i % 2 ? -1 : 1) === bob) {
          const coat = [ivory, '#a15135', '#f4bc70', '#5e426b'][i % 4];
          box(2, 0.86, 0.8, coat, 7.5, 3.75);
          box(0.59, 1.36, 0.7, coat, 7.5, 4.05, 0.8);
          box(1.12, 0.54, 0.68, coat, 7.5, 5.04, 1.15);
          box(0.23, 1.02, 0.76, navy, 7.5, 4.61, 0.5);
          box(0.9, 0.5, 0.95, colours[i % 8], 7.5, 4.3);
          box(0.41, 1.1, 0.38, navy, 7.5, 3.5, -1.15);
          box(0.14, 0.14, 0.73, navy, 7.5, 5.36, 1.07);
          for (const s of [-1, 1]) {
            for (const t of [-1, 1]) box(0.28, 0.83, 0.27, coat, 7.5 + t * 0.26, 3.01, s * 0.71);
          }
        }
      }
    });
  k.deco(1.7, 1.7, 1.7, gold, 0, 13.1, 0, glow);
  k.deco(0.15, 3.5, 0.15, navy, 0, 14, 0);
  k.deco(3.5, 1.8, 0.14, cherry, 1.8, 15.7, 0, { breeze: 0.5 });
});

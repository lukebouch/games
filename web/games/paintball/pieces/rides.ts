// The rails and the vehicles use the same curve. Only the foundations, piers and stations are solid.
import { type Kit } from '../kit.ts';
import type { Track, TrackPoint } from '../world.ts';
import { piece } from './piece.ts';

const ivory = '#fff0ce', cherry = '#e42b47', navy = '#263859', gold = '#ffbd22', mint = '#19cbb9';
const colours = [cherry, '#ff7634', gold, '#8dce37', mint, '#2488ed', '#9252d7', '#f04a96'];
const tau = 2 * Math.PI, glow = { glow: true };

export function beam(k: Kit, a: TrackPoint, b: TrackPoint, w: number, h: number, c: string, lit = false, lap = 0.05) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + lap, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2,
    { ry: Math.atan2(-dz, dx), rz: Math.atan2(dy, Math.hypot(dx, dz)), glow: lit });
}

/** Sample a Catmull-Rom spline by arc length, so coupled cars stay a fixed distance apart through bends. */
export function curve(keys: TrackPoint[], spacing: number, loop: boolean) {
  const raw: TrackPoint[] = [], lengths = [0], n = keys.length;
  const key = (i: number) => keys[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    for (let j = 0; j < 48; j++) {
      const u = j / 48;
      const at = (axis: number) => {
        const a = key(i - 1)[axis], b = key(i)[axis], c = key(i + 1)[axis], d = key(i + 2)[axis];
        return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
      };
      raw.push([at(0), at(1), at(2)]);
    }
  }
  raw.push(key(loop ? 0 : n - 1));
  let length = 0;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i];
    lengths.push(length += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  }
  const count = Math.ceil(length / spacing), step = length / count, points: TrackPoint[] = [];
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
  const dx = b[0] - a[0], dz = b[2] - a[2], scale = width / Math.hypot(dx, dz);
  return [x - dz * scale, y + lift, z + dx * scale];
}

function railway(k: Kit, keys: TrackPoint[], coaster: boolean) {
  const { points, step } = curve(keys, coaster ? 1.35 : 2, true), times = [0], n = points.length;
  const at = (i: number) => points[(i + n) % n];
  const edge = (i: number, s: number, y = 0) => side(at(i), at(i - 1), at(i + 1), s, y);
  const width = coaster ? 1.15 : 0.82;
  // Shift two piers along the track to clear the boarding gate and the north terrace stairs.
  const piers = new Set<number>();
  for (let i = 0; i <= n - 5; i += coaster ? 9 : 7) {
    if (coaster && i === 0) piers.add(4);
    else if (coaster && i === 72) piers.add(74);
    else piers.add(i);
  }
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at(i);
    const speed = coaster ? Math.sqrt(70 + 15 * Math.max(0, 42 - y)) : 10;
    times.push(times[i] + step / speed);
    // The outer edge of the wide bed needs 20 cm of overlap in the tightest turns.
    // Nest alternating lengths at each joint so their top and bottom faces don't shimmer.
    const joint = i % 2 ? 0.02 : 0;
    for (const s of [-width, width]) beam(k, edge(i, s), edge(i + 1, s), 0.23 + joint, 0.26 + joint, coaster ? cherry : navy);
    beam(k, edge(i, -width - 0.33, -0.22), edge(i, width + 0.33, -0.22), 0.34, 0.22, coaster ? gold : '#a85539');
    beam(k, edge(i, 0, -0.55), edge(i + 1, 0, -0.55), (coaster ? 0.6 : 2.5) + joint, 0.56 + joint, coaster ? cherry : '#408690', false, 0.23);
    if (coaster) beam(k, edge(i, 0, -0.86), edge(i + 1, 0, -0.86), 0.65, 0.29, cherry, true);
    if (i % 2 === 0) k.deco(0.42, 0.45, 0.42, gold, x, y - 1.18, z, glow);
    if (!piers.has(i)) continue;
    // Leave the pedestrian mine, the crossing track and the central subway ramp clear.
    const mine = Math.abs(x + 59) < 16 && Math.abs(z + 56) < 3;
    const crossing = x < -81 && z > -42 && z < -36 && y > 20;
    const ramp = Math.abs(x) < 3 && z < -37 && z > -46;
    if (coaster && (mine || crossing || ramp)) continue;
    const foot = k.surface(x, z);
    k.off(1.1, y - 0.64 - foot, 1.1, coaster ? '#236187' : '#438895', x, foot, z);
    k.off(2, 1.1, 2, ivory, x, foot, z);
    k.deco(1.36, 0.32, 1.36, gold, x, foot + 1.1, z);
    for (const s of [-1, 1]) beam(k, [x, y - 3, z], edge(i, s * width, -0.33), 0.38, 0.38, ivory);
  }
  const track: Track = { points, times, step, ...(coaster ? { coaster: true } : {}) };
  // Each circuit starts on a straight heading east. The picture sees the train here too.
  for (let i = 0; i < (coaster ? 6 : 5); i++) {
    const offset = i * (coaster ? 3.35 : 5.4), x = keys[0][0] - offset, y = keys[0][1], z = keys[0][2];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track, offset, lit: true }, () => {
      const c = colours[(i * 2) % 8], engine = !coaster && !i, d = coaster ? 2.7 : 2.5;
      const box = (w: number, h: number, depth: number, colour: string, a: number, b: number, v = 0, lit = false) =>
        k.deco(w, h, depth, colour, x + a, y + b, z + v, { glow: lit });
      const l = coaster ? 3 : 5, deck = 0.72;
      // The body and chassis are flush. Meet at the deck without overlapping their side faces.
      box(l, deck - 0.37, d, navy, 0, 0.37);
      for (const s of [-1, 1]) for (const t of [-1, 1]) box(0.68, 0.6, 0.28, engine ? cherry : navy, s * l * 0.31, 0.1, t * width);
      if (engine) {
        box(2.85, 1.45, 1.8, cherry, 1.025, deck);
        box(2.1, 2.65 - deck, 2.5, mint, -1.45, deck);
        box(2.6, 0.3, 3, cherry, -1.45, 2.65);
        box(0.63, 0.84, 0.63, navy, 1.5, 2.17);
        box(0.95, 0.4, 0.95, gold, 1.5, 3);
        box(0.16, 0.62, 0.62, ivory, 2.5, 1.3, 0, true);
        for (const s of [-1, 1]) box(1.22, 0.94, 0.1, '#a4f4ff', -1.45, 1.46, s * 1.25);
      } else {
        box(l, 1.4 - deck, d, c, 0, deck);
        box(l + 0.05, 0.13, d + 0.06, gold, 0, 1.24, 0, true);
        for (const s of [-1, 1]) {
          box(0.46, 0.75, d * 0.35, navy, -l * 0.32, 1.4, s * d * 0.23);
          if (!coaster) for (const t of [-1, 1]) box(0.16, 1.38, 0.16, ivory, t * 2.2, 1.4, s * 1.1);
        }
        if (!coaster) box(5.18, 0.26, 2.9, c, 0, 2.75);
      }
    });
  }
}

piece('Landmarks', 'ground', 'Island express', {}, k => {
  const points: TrackPoint[] = [];
  for (const s of [1, -1]) {
    for (const x of [0, 30, 60, 79]) points.push([x * s, 6.5, 85 * s]);
    for (const [x, z] of [[92, 81], [98, 70], [99, 52], [99, 26], [99, 0], [99, -26], [99, -52], [98, -70], [92, -81], [79, -85], [60, -85], [30, -85]]) points.push([x * s, 6.5, z * s]);
  }
  railway(k, points, false);
});

piece('Landmarks', 'ground', 'Canyon coaster', {}, k => {
  railway(k, [
    [-45, 10, -23], [-27, 10, -23], [-7, 18, -27], [0, 29, -43], [-13, 42, -67],
    [-34, 35, -73], [-57, 17, -73], [-84, 20, -66], [-90, 14, -45], [-74, 10, -34],
    [-46, 15, -37], [-30, 16, -51], [-43, 10, -56], [-57, 10, -56], [-72, 10, -56],
    [-80, 19, -46], [-84, 29, -31], [-74, 20, -23], [-65, 10, -23], [-55, 10, -23],
  ], true);
});

/** The smiling sun rocks on the axle while its rays turn with the wheel.
 * A stepped outline keeps the face legible across the midway. */
function sun(k: Kit, y: number) {
  for (const side of [-1, 1]) {
    const z = 5.988 * side;
    for (const [w, h, d] of [[8.38, 3.72, .58], [7.34, 6.06, .604], [6.04, 7.35, .627], [3.65, 8.39, .649]]) {
      k.deco(w, h, d, '#ffbe2d', 0, y - h / 2, z);
    }
    for (const s of [-1, 1]) {
      k.deco(.918, 1.32, .24, navy, s * 1.54, y + .08, side * 6.276);
      k.deco(.374, .398, .149, ivory, s * 1.54 - .108, y + .811, side * 6.404, glow);
      k.deco(1.18, .594, .146, '#fe7349', s * 2.685, y - .953, side * 6.286);
      k.deco(.479, .76, .22, navy, s * 1.187, y - 1.495, side * 6.284);
    }
    k.deco(2.38, .506, .26, navy, 0, y - 1.895, side * 6.286);
  }
}

/** An enamel star on each car. A pair of ducks ride in opposite cabins,
 * peering out through the windows without changing the clearance below. */
function cabin(k: Kit, x: number, h: number, passengers: boolean) {
  k.deco(3.72, .168, 3.56, ivory, x, h - 1.22, 0);
  k.deco(3.68, .174, 3.538, navy, x, h - 3.8, 0);
  k.deco(.577, .577, 3.587, ivory, x, h - 3.444, 0, { rz: Math.PI / 4 });
  k.deco(.32, .32, 3.658, gold, x, h - 3.315, 0, { rz: Math.PI / 4, glow: true });
  for (const s of [-1, 1]) {
    k.deco(.732, .181, 3.739, ivory, x + 1.072 * s, h - 1.348, 0);
    if (passengers) {
      k.deco(.88, .76, 3.42, '#ffd742', x + .748 * s, h - 2.414, 0);
      k.deco(.53, .163, 3.675, '#ff7723', x + .748 * s, h - 2.31, 0);
      for (const a of [-1, 1]) k.deco(.133, .173, 3.571, navy, x + .748 * s + .232 * a, h - 2, 0);
    }
  }
}

piece('Landmarks', 'ground', 'Ferris wheel', {}, k => {
  const y = 33, r = 25, n = 16;
  for (const s of [-1, 1]) {
    k.off(6, 3, 13, navy, s * 12, 0, 0);
    k.deco(6.3, 0.45, 13.3, gold, s * 12, 2.65, 0);
    for (const t of [-1, 1]) beam(k, [12 * s, 2, t * 5], [0, y, t * 4], 1.4, 1.6, cherry);
  }
  k.deco(3, 3, 12, navy, 0, y - 1.5, 0);
  k.moving({ kind: 'rock', x: 0, y, z: 0, yaw: 0, axis: 'across', swing: .116, rate: .82, lit: true }, () => sun(k, y));
  k.moving({ kind: 'ferris', x: 0, y, z: 0, yaw: 0, lit: true }, () => {
    const point = (i: number, radius: number, z: number): TrackPoint => [radius * Math.cos(i * tau / n), y + radius * Math.sin(i * tau / n), z];
    for (let i = 0; i < n; i++) {
      const c = colours[i % 8];
      beam(k, point(i, r, -2.4), point(i, r, 2.4), 0.45, 0.45, navy);
      for (const s of [-1, 1]) {
        const z = s * 2.3;
        beam(k, point(i, 2, z), point(i, r, z), 0.32, 0.38, ivory);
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
      for (let i = 0; i < 4; i++) k.deco(9.64, 4.06, .78 + i * .028, cherry, 0, y - 2.03, s * 5.181, { rz: i * Math.PI / 4 });
      for (let i = 0; i < n; i++) {
        const z = 5.221 * s, span = i % 2 ? 6.51 : 7.45;
        beam(k, point(i, 4.52, z), point(i, span - .65, z), .476, 1.39, gold);
        beam(k, point(i, span - .724, z), point(i, span, z), .468, .742, '#ff8d27');
        const [x, top] = point(i, 5.46, z);
        k.deco(.478, .478, .196, ivory, x, top - .239, z + s * .27, glow);
      }
    }
  });
  for (let i = 0; i < n; i++) {
    const angle = i * tau / n, x = r * Math.cos(angle), h = y + r * Math.sin(angle), c = colours[i % 8];
    k.moving({ kind: 'gondola', x, y: h, z: 0, yaw: 0, r, angle, lit: true }, () => {
      k.deco(0.35, 0.78, 0.35, navy, x, h - 0.78, 0);
      k.deco(3.8, 0.5, 3.7, c, x, h - 1.1, 0);
      k.deco(3.4, 1.35, 3.3, '#66cdea', x, h - 2.45, 0);
      for (const s of [-1, 1]) for (const t of [-1, 1]) k.deco(0.23, 1.42, 0.23, ivory, x + 1.65 * s, h - 2.5, 1.6 * t);
      k.deco(3.65, 1.35, 3.5, c, x, h - 3.8, 0);
      k.deco(3.72, 0.17, 3.58, gold, x, h - 2.73, 0, glow);
      cabin(k, x, h, i % 8 === 0);
    });
  }
});

piece('Landmarks', 'ground', 'Carousel', {}, k => {
  for (const [w, d] of [[18, 8], [15, 14], [9, 18]]) k.off(w, 2, d, '#b63048', 0, 0, 0);
  k.off(4, 7, 4, gold, 0, 2, 0);
  const n = 16;
  for (const bob of [0, 1, -1]) k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob, lit: true }, () => {
    for (let i = 0; i < n; i++) {
      const a = tau * i / n, c = i % 2 ? cherry : ivory;
      const box = (w: number, h: number, d: number, colour: string, radius: number, y: number, x = 0, lit = false) =>
        k.deco(w, h, d, colour, Math.sin(a) * radius + Math.cos(a) * x, y, Math.cos(a) * radius - Math.sin(a) * x, { ry: a, glow: lit });
      if (!bob) {
        box(3.64, 0.4, 9.1, gold, 4.55, 2);
        box(0.13, 5.4, 0.13, gold, 7.5, 2.4);
        box(4.1, 1, 1.1, cherry, 9.55, 7.6);
        for (const dx of [-1.4, 0, 1.4]) box(0.31, 0.32, 0.3, gold, 10.14, 7.95, dx, true);
        // The cream panels overlap the red ones on both faces of the rotating canopy.
        const trim = i % 2 ? 0 : 0.035;
        for (let j = 0; j < 7; j++) box(4 - j * 0.51, 0.85 + 2 * trim, 1.9, c, 9.25 - j * 1.32, 8.45 + j * 0.69 - trim);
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

// A bank of flumes coils around a splash pool. The last drop is a curtain of water into the pool.
piece('Landmarks', 'ground', 'Rainbow falls', {}, k => {
  // Keep the radius of the last bend above 6.8 m so the inner lane never folds back on itself.
  const keys: TrackPoint[] = [[-18, 27, -12], [0, 25, -12], [14, 22, -10], [20, 18, 1], [15, 15, 12], [4, 12, 18], [-4.5, 10.5, 18]];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * i / 8;
    keys.push([-8 - 9 * Math.sin(a), 9.5 - 4.7 * i / 8, 9 + 9 * Math.cos(a)]);
  }
  keys.push([-4.5, 4.65, 0], [0, 4.5, 0]);
  const { points } = curve(keys, 1.35, false);
  const edge = (i: number, s: number, h = 0) => side(points[i], points[Math.max(0, i - 1)], points[Math.min(i + 1, points.length - 1)], s, h);
  // Piers and the launch platform straddle steps in the lazy river bed.
  const bed = -1.25;
  const rainbow = ['#fa395c', '#ff8322', '#ffda1c', '#72dd39', '#00c9e3', '#8744ee'];
  for (let i = 0; i < points.length - 1; i++) {
    const strip = (at: number, lift: number, w: number, h: number, c: string, lit = false) =>
      beam(k, edge(i, at, lift), edge(i + 1, at, lift), w, h, c, lit, 0.31);
    for (const [lane, colour] of rainbow.entries()) {
      strip(lane * 2.2 - 5.5, 0, 2.2, 0.65, colour);
      strip(lane * 2.2 - 6.6, 0.46, 0.4, 1.05, colour);
      strip(lane * 2.2 - 6.6, 1.01, 0.24, 0.11, colour, true);
    }
    strip(6.6, 0.46, 0.4, 1.05, rainbow[5]);
    for (const s of [-1, 1]) strip(6.82 * s, 0.74, 0.12, 0.24, s < 0 ? '#ff6094' : '#5ce9ff', true);
    if (i % 9 === 4 && i < points.length - 4) {
      beam(k, edge(i, -7, -0.62), edge(i, 7, -0.62), 0.75, 0.6, ivory);
      for (const s of [-1, 1]) {
        // Cantilever the first span over the returning flumes below.
        if (i === 4 && s === 1) continue;
        const [x, y, z] = edge(i, s * 4);
        k.off(0.9, y - 0.72 - bed, 0.9, '#177ba5', x, bed, z);
        k.deco(0.66, 0.66, 0.66, '#60f6ff', ...edge(i, s * 7, -1), glow);
      }
    }
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const x = -22 + s * 3.25, z = -12 + t * 6.5;
    k.off(1.25, 28.8, 1.25, ivory, x, 3.2, z);
    for (let y = 6; y < 26; y += 5) beam(k, [x, y, z], [x - s * 6.5, y + 5, z], 0.55, 0.55, '#168eaa');
  }
  k.off(8.7, 3.2 - bed, 15.3, '#1478a3', -22, bed, -12);
  for (let i = 1; i <= 5; i++) {
    k.off(8.7, 0.5, 15.3, '#1478a3', -22, 1.5 + i * 5, -12);
    k.deco(8.8, 0.13, 15.4, rainbow[i], -22, 1.7 + i * 5, -12, glow);
  }
  for (let j = 0; j < 5; j++) k.deco(11 - j * 2, 0.75, 18 - j * 1.6, j % 2 ? ivory : cherry, -22, 31.7 + j * 0.75, -12);
  for (let j = 0; j < 6; j++) {
    const z = -5.5 + j * 2.2;
    k.off(0.72, 4.5 - bed, 1.95, j % 2 ? '#50deed' : '#a3fbff', 0, bed, z);
    k.deco(2.5, 0.65, 2.25, ivory, 0.5, -0.5, z);
  }
});

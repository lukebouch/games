// What only Paintball's maps have, besides what engine/pieces/rides.ts has for any.
import type { Kit } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { beam, cherry, colours, curve, glow, gold, ivory, mint, navy, side } from '../../../engine/pieces/rides.ts';
import type { Track, TrackPoint } from '../../../engine/world.ts';
import { piece } from './piece.ts';

/** What sets the coaster and the island's steam railway apart: measures in metres, places in points of the track. */
type Line = {
  coaster: boolean;
  /** How far apart the points of the track are, about. */
  spacing: number;
  /** How far each rail is from the middle. */
  gauge: number;
  rail: string;
  sleeper: string;
  bed: { w: number; c: string };
  pierEvery: number;
  pier: string;
  /** Piers moved along the track to clear the boarding gate and the north terrace stairs, by where they were. */
  moved: Record<number, number>;
  /** How many cars there are, how far apart, and the size of each. */
  cars: number;
  apart: number;
  l: number;
  d: number;
};
const COASTER: Line = {
  coaster: true,
  spacing: 1.35,
  gauge: 1.15,
  rail: cherry,
  sleeper: gold,
  bed: { w: 0.6, c: cherry },
  pierEvery: 9,
  pier: '#236187',
  moved: { 0: 4, 72: 74 },
  cars: 6,
  apart: 3.35,
  l: 3,
  d: 2.7,
};
const RAILWAY: Line = {
  coaster: false,
  spacing: 2,
  gauge: 0.82,
  rail: navy,
  sleeper: '#a85539',
  bed: { w: 2.5, c: '#408690' },
  pierEvery: 7,
  pier: '#438895',
  moved: {},
  cars: 5,
  apart: 5.4,
  l: 5,
  d: 2.5,
};
/** The top of a car's chassis over the track. */
const DECK = 0.72;

/** Whether a pier at x, z would stand in the pedestrian mine, the crossing track or the central subway ramp. */
function inTheWay(x: number, y: number, z: number) {
  const mine = Math.abs(x + 59) < 16 && Math.abs(z + 56) < 3;
  const crossing = x < -81 && z > -42 && z < -36 && y > 20;
  const ramp = Math.abs(x) < 3 && z < -37 && z > -46;
  return mine || crossing || ramp;
}

/** The points of a track that have a pier under them. */
function pierPoints({ coaster, pierEvery, moved }: Line, points: TrackPoint[]) {
  const piers = new Set<number>();
  for (let i = 0; i <= points.length - 5; i += pierEvery) piers.add(moved[i] ?? i);
  return new Set([...piers].filter(i => !coaster || !inTheWay(...points[i])));
}

function pier(k: Kit, [x, y, z]: TrackPoint, c: string) {
  const foot = k.surface(x, z);
  k.off(1.1, y - 0.64 - foot, 1.1, c, x, foot, z);
  k.off(2, 1.1, 2, ivory, x, foot, z);
  k.deco(1.36, 0.32, 1.36, gold, x, foot + 1.1, z);
}

/** Rails, sleepers and the bed under them, on piers. */
function permanentWay(k: Kit, line: Line, points: TrackPoint[]) {
  const { coaster, gauge, rail, sleeper, bed } = line;
  const n = points.length;
  const at = (i: number) => points[(i + n) % n];
  const edge = (i: number, s: number, y = 0) => side(at(i), at(i - 1), at(i + 1), s, y);
  const piers = pierPoints(line, points);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at(i);
    // Nest alternating lengths at each joint so their top and bottom faces don't shimmer.
    const joint = i % 2 ? 0.02 : 0;
    for (const s of both) beam(k, edge(i, s * gauge), edge(i + 1, s * gauge), 0.23 + joint, 0.26 + joint, rail);
    beam(k, edge(i, -gauge - 0.33, -0.22), edge(i, gauge + 0.33, -0.22), 0.34, 0.22, sleeper);
    // The outer edge of the wide bed needs 20 cm of overlap in the tightest turns.
    beam(k, edge(i, 0, -0.55), edge(i + 1, 0, -0.55), bed.w + joint, 0.56 + joint, bed.c, false, 0.23);
    if (coaster) beam(k, edge(i, 0, -0.86), edge(i + 1, 0, -0.86), 0.65, 0.29, cherry, true);
    if (i % 2 === 0) k.deco(0.42, 0.45, 0.42, gold, x, y - 1.18, z, glow);
    if (!piers.has(i)) continue;
    pier(k, at(i), line.pier);
    for (const s of both) beam(k, [x, y - 3, z], edge(i, s * gauge, -0.33), 0.38, 0.38, ivory);
  }
}

/** When a train gets to each point: faster the lower it is on the coaster, 10 m/s on the railway. */
function timesOf(points: TrackPoint[], step: number, coaster: boolean) {
  const times = [0];
  points.forEach(([, y], i) => {
    const speed = coaster ? Math.sqrt(70 + 15 * Math.max(0, 42 - y)) : 10;
    times.push(times[i] + step / speed);
  });
  return times;
}

type Box = (w: number, h: number, d: number, c: string, x: number, y: number, z?: number, glow?: boolean) => void;

function engine(box: Box) {
  box(2.85, 1.45, 1.8, cherry, 1.025, DECK);
  box(2.1, 2.65 - DECK, 2.5, mint, -1.45, DECK);
  box(2.6, 0.3, 3, cherry, -1.45, 2.65);
  box(0.63, 0.84, 0.63, navy, 1.5, 2.17);
  box(0.95, 0.4, 0.95, gold, 1.5, 3);
  box(0.16, 0.62, 0.62, ivory, 2.5, 1.3, 0, true);
  for (const s of both) box(1.22, 0.94, 0.1, '#a4f4ff', -1.45, 1.46, s * 1.25);
}

/** A coaster's car, or the railway's carriage with a roof on posts. */
function carriage(box: Box, { coaster, l, d }: Line, c: string) {
  box(l, 1.4 - DECK, d, c, 0, DECK);
  box(l + 0.05, 0.13, d + 0.06, gold, 0, 1.24, 0, true);
  for (const s of both) {
    box(0.46, 0.75, d * 0.35, navy, -l * 0.32, 1.4, s * d * 0.23);
    if (!coaster) {
      for (const t of both) box(0.16, 1.38, 0.16, ivory, t * 2.2, 1.4, s * 1.1);
    }
  }
  if (!coaster) box(5.18, 0.26, 2.9, c, 0, 2.75);
}

/** The nth car of a train that starts at x, y, z. */
function car(k: Kit, line: Line, [x, y, z]: TrackPoint, i: number) {
  const { coaster, gauge, l, d } = line;
  const leads = !coaster && !i;
  const box: Box = (w, h, depth, c, a, b, v = 0, lit = false) =>
    k.deco(w, h, depth, c, x + a, y + b, z + v, { glow: lit });
  // The body and chassis are flush. Meet at the deck without overlapping their side faces.
  box(l, DECK - 0.37, d, navy, 0, 0.37);
  for (const s of both) {
    for (const t of both) box(0.68, 0.6, 0.28, leads ? cherry : navy, s * l * 0.31, 0.1, t * gauge);
  }
  if (leads) engine(box);
  else carriage(box, line, colours[(i * 2) % 8]);
}

/** A circuit through `keys`, and the train that runs round it. It starts on a straight heading east. */
function railway(k: Kit, keys: TrackPoint[], line: Line) {
  const { coaster } = line;
  const { points, step } = curve(keys, line.spacing, true);
  permanentWay(k, line, points);
  const times = timesOf(points, step, coaster);
  const track: Track = { points, times, step, ...(coaster ? { coaster: true } : {}) };
  for (let i = 0; i < line.cars; i++) {
    const offset = i * line.apart;
    // The picture sees the train here too.
    const [x, y, z] = [keys[0][0] - offset, keys[0][1], keys[0][2]];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track, offset, lit: true }, () => car(k, line, [x, y, z], i));
  }
}

piece('Landmarks', 'ground', 'Island express', {}, k => {
  const points: TrackPoint[] = [];
  for (const s of [1, -1]) {
    for (const x of [0, 30, 60, 79]) points.push([x * s, 6.5, 85 * s]);
    for (const [x, z] of [
      [92, 81],
      [98, 70],
      [99, 52],
      [99, 26],
      [99, 0],
      [99, -26],
      [99, -52],
      [98, -70],
      [92, -81],
      [79, -85],
      [60, -85],
      [30, -85],
    ])
      points.push([x * s, 6.5, z * s]);
  }
  railway(k, points, RAILWAY);
});

piece('Landmarks', 'ground', 'Canyon coaster', {}, k => {
  railway(
    k,
    [
      [-45, 10, -23],
      [-27, 10, -23],
      [-7, 18, -27],
      [0, 29, -43],
      [-13, 42, -67],
      [-34, 35, -73],
      [-57, 17, -73],
      [-84, 20, -66],
      [-90, 14, -45],
      [-74, 10, -34],
      [-46, 15, -37],
      [-30, 16, -51],
      [-43, 10, -56],
      [-57, 10, -56],
      [-72, 10, -56],
      [-80, 19, -46],
      [-84, 29, -31],
      [-74, 20, -23],
      [-65, 10, -23],
      [-55, 10, -23],
    ],
    COASTER,
  );
});

// A bank of flumes coils around a splash pool. The last drop is a curtain of water into the pool.
piece('Landmarks', 'ground', 'Rainbow falls', {}, k => {
  // Keep the radius of the last bend above 6.8 m so the inner lane never folds back on itself.
  const keys: TrackPoint[] = [
    [-18, 27, -12],
    [0, 25, -12],
    [14, 22, -10],
    [20, 18, 1],
    [15, 15, 12],
    [4, 12, 18],
    [-4.5, 10.5, 18],
  ];
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI * i) / 8;
    keys.push([-8 - 9 * Math.sin(a), 9.5 - (4.7 * i) / 8, 9 + 9 * Math.cos(a)]);
  }
  keys.push([-4.5, 4.65, 0], [0, 4.5, 0]);
  const { points } = curve(keys, 1.35, false);
  const edge = (i: number, s: number, h = 0) =>
    side(points[i], points[Math.max(0, i - 1)], points[Math.min(i + 1, points.length - 1)], s, h);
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
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = -22 + s * 3.25;
      const z = -12 + t * 6.5;
      k.off(1.25, 28.8, 1.25, ivory, x, 3.2, z);
      for (let y = 6; y < 26; y += 5) beam(k, [x, y, z], [x - s * 6.5, y + 5, z], 0.55, 0.55, '#168eaa');
    }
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

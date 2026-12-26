// The cableway across the middle of Alpine Pass: its line, its pylons and its cabins.
import type { Kit } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { AT_STATION, FRONT, GRIP, type Point, SIGN, STEEL, STEEL2, WHEEL, beam, sheaves } from './cableway-parts.ts';
import { valleyStation } from './cableway-station.ts';
import { piece } from './piece.ts';
import { GILT, ICING } from './summit.ts';

const CONCRETE = '#c9c6bd';
const ROPE = '#27354c';
/** Half the lanes' spacing on the line, away from the stations. */
const LANE = 6;
/** How fast the cabins go out on the line and round a station's wheel, in metres a second. */
const FAST = 6;
const SLOW = 1.2;
/** Half a gateway pylon's span between its legs. */
const GATE = 9;
/** How far under its cable a cabin hangs, with 3 m to spare over the ground. */
const CLEARANCE = 6.5;
const CABINS = 4;

/** Where the cables rest: how far out either side of the middle they are, and whether on a plain pylon. */
type Rest = { x: number; y: number; lane: number; pylon?: true };

/**
 * A steel lattice leg from y0 to y1: a solid core, thin enough to hide nobody, with angles at its corners and a frame
 * every 3 m.
 */
function lattice(k: Kit, x: number, z: number, y0: number, y1: number, core: number) {
  k.off(core, y1 - y0, core, STEEL, x, y0, z);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1])
      k.deco(0.14, y1 - y0, 0.14, STEEL2, x + i * (core / 2 + 0.05), y0, z + j * (core / 2 + 0.05));
  }
  for (let y = y0 + 2.5; y < y1 - 1; y += 3) k.deco(core + 0.34, 0.1, core + 0.34, STEEL2, x, y, z);
}

/** The cabin hangs from its grip at x, y, z. */
function cabin(k: Kit, x: number, y: number, z: number, car: number) {
  const paint = ['#de402c', '#e69424', '#216e9f', '#1c9788'][car];
  k.deco(0.36, 0.26, 0.3, GRIP, x, y - 0.24, z);
  k.deco(0.14, 0.78, 0.14, GRIP, x, y - 1, z);
  k.deco(3.9, 0.3, 2.6, ICING, x, y - 1.3, z);
  k.deco(3.58, 0.16, 2.31, paint, x, y - 1, z);
  k.deco(3.5, 0.9, 2.3, paint, x, y - 3.45, z);
  k.deco(3.54, 0.12, 2.36, ICING, x, y - 2.74, z);
  k.deco(3.6, 0.1, 2.4, GRIP, x, y - 3.5, z);
  k.deco(3.41, 1.28, 0.18, '#30485d', x, y - 2.56, z);
  for (const dx of [-1.68, 0, 1.68]) k.deco(0.18, 1.25, 2.36, paint, x + dx, y - 2.55, z);
  for (const side of both) {
    // Panoramic end windows with brass grab rails.
    k.deco(0.13, 1.17, 2, '#31576c', x + side * 1.76, y - 2.51, z);
    k.deco(0.08, 0.11, 1.97, GILT, x + side * 1.84, y - 2.51, z);
    k.deco(0.06, 0.17, 1.89, '#80b3c7', x + side * 1.83, y - 1.71, z);
    const at = z + side * 1.19;
    k.deco(0.4, 0.4, 0.084, GILT, x, y - 3.28, at, { rz: Math.PI / 4 });
    k.deco(0.2, 0.2, 0.094, ICING, x, y - 3.18, at + side * 0.035, { rz: Math.PI / 4 });
    for (const seat of both) traveller(k, x, y, z, seat, side);
  }
}

/** One of the travellers in knitted caps in a cabin at x, y, z, on two opposite benches that fit under its roof. */
function traveller(k: Kit, x: number, y: number, z: number, seat: number, side: number) {
  const px = x + 0.84 * seat;
  const pz = z + 0.67 * side;
  const hat = seat > 0 ? '#e94c31' : GILT;
  k.deco(0.64, 0.41, 0.56, seat > 0 ? '#2a9984' : '#da4c31', px, y - 2.61, pz);
  k.deco(0.59, 0.54, 0.54, '#ffba80', px, y - 2.24, pz);
  k.deco(0.66, 0.15, 0.59, hat, px, y - 1.75, pz);
  k.deco(0.47, 0.16, 0.5, hat, px, y - 1.6, pz);
  k.deco(0.23, 0.17, 0.22, ICING, px, y - 1.47, pz);
  for (const a of both) k.deco(0.072, 0.095, 0.051, '#251f28', px + a * 0.128, y - 2, pz + 0.268 * side);
  k.deco(0.62, 0.115, 0.58, ICING, px, y - 2.31, pz);
  k.deco(0.19, 0.22, 0.23, hat, px + 0.37 * seat, y - 2.52, z + 0.97 * side);
}

/** Where the cable rests, from the west station to the east one, the lanes half as far apart at the stations. */
function restsOf(k: Kit, half: number, portal: number, h: number): Rest[] {
  const span = half - portal - 4.5;
  let n = 0;
  if (span >= 60) n = span >= 110 ? 2 : 1;
  // Out of a station the cables run level and close, over sheaves at the front of its roof, so that a cabin passes its
  // posts.
  const station = (s: number): Rest => ({ x: s * half, y: k.height(s * half, 0) + AT_STATION, lane: WHEEL });
  const front = (s: number): Rest => ({ ...station(s), x: s * (half - FRONT) });
  // Then they spread to LANE either side of the middle, no faster than a metre in ten.
  const lane = Math.min(LANE, WHEEL + (0.1 * (half - FRONT - portal)) / (n + 1));
  const legs = (s: number) =>
    Array.from({ length: n }, (_, i): Rest => {
      const f = (n - i) / (n + 1);
      return { x: s * (portal + (half - FRONT - portal) * f), y: h + (station(s).y - h) * f, lane, pylon: true };
    });
  return [
    station(-1),
    front(-1),
    ...legs(-1),
    { x: -portal, y: h, lane },
    { x: portal, y: h, lane },
    ...legs(1).reverse(),
    front(1),
    station(1),
  ];
}

/** How far a cabin between two rests wants lifting to clear the ground under both cables, and how far along. */
function shortfall(k: Kit, a: Rest, b: Rest, half: number) {
  const l = Math.abs(b.x - a.x);
  let worst = 0;
  let where = 0.5;
  for (let d = 1; d < l; d++) {
    const f = d / l;
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const lane = a.lane + (b.lane - a.lane) * f;
    if (Math.abs(Math.abs(x) - half) < 7) continue;
    let ground = -Infinity;
    for (const z of [-lane - 1.3, -lane, -lane + 1.3, lane - 1.3, lane, lane + 1.3])
      ground = Math.max(ground, k.height(x, z));
    if (ground + CLEARANCE - y > worst) {
      worst = ground + CLEARANCE - y;
      where = f;
    }
  }
  return { worst, where };
}

/** A pylon goes up until the cabins pass well over the ground under both cables, away from the stations. */
function raisePylons(k: Kit, rests: Rest[], half: number) {
  const raise = (rest: Rest, by: number) => {
    if (rest.pylon) rest.y = Math.min(k.height(rest.x, 0) + 40, rest.y + by);
  };
  for (let round = 0; round < 12; round++) {
    for (let i = 1; i < rests.length; i++) {
      const { worst, where } = shortfall(k, rests[i - 1], rests[i], half);
      if (worst <= 0.01) continue;
      raise(rests[i - 1], worst / Math.max(0.25, 1 - where) + 0.1);
      raise(rests[i], worst / Math.max(0.25, where) + 0.1);
    }
  }
}

/** Pylons straddle the line, so whatever runs under it runs between their legs: two slim ones just outside the cabins. */
function pylon(k: Kit, { x, y, lane }: Rest) {
  const out = lane + 2.4;
  for (const q of both) {
    const g = k.height(x, q * out);
    k.off(1.1, 0.8, 1.1, CONCRETE, x, g - 0.4, q * out);
    lattice(k, x, q * out, g + 0.4, y + 0.85, 0.45);
    sheaves(k, x, y, q * lane, y + 0.85);
    beam(k, [x, y - 2, q * out], [x, y + 0.85, q * (out - 2.2)], 0.14, 0.14, STEEL2);
  }
  k.off(0.5, 0.45, 2 * out + 0.6, STEEL, x, y + 0.85, 0);
}

/** The two at the gateway stand on stouter legs further out, under a deeper beam with a sign on it. */
function gatePylon(k: Kit, { x, y, lane }: Rest, paint: string) {
  for (const q of both) {
    const g = k.height(x, q * GATE);
    k.off(1.6, 0.9, 1.6, CONCRETE, x, g - 0.4, q * GATE);
    lattice(k, x, q * GATE, g + 0.5, y + 0.8, 0.6);
    sheaves(k, x, y, q * lane, y + 0.8);
    beam(k, [x, y - 2.4, q * GATE], [x, y + 0.8, q * 6.8], 0.2, 0.2, STEEL2);
  }
  k.off(1, 0.8, 19.6, STEEL, x, y + 0.8, 0);
  k.deco(1.06, 0.16, 19.66, SIGN, x, y + 1.6, 0);
  k.deco(1.12, 0.77, 19.5, paint, x, y + 0.8, 0);
  for (const s of both) {
    k.deco(0.87, 2.54, 0.84, paint, x, y - 1.7, GATE * s);
    for (let j = 0; j < 3; j++) {
      k.deco(1.14, 0.55, 0.43, ICING, x, y + 0.89, s * (8.71 - 0.93 * j), { rx: s * 0.42 });
      k.deco(0.91, 0.24, 0.9, ICING, x, y - 1.52 + j * 0.73, GATE * s);
    }
  }
  peaks(k, x, y);
  for (let z = -8; z <= 8; z += 4) beam(k, [x, y + 0.8, z - 2], [x, y + 1.6, z], 0.12, 0.12, STEEL2);
}

/** Painted peaks on both sides of the lintel, between the cables. */
function peaks(k: Kit, x: number, y: number) {
  k.deco(1.23, 1.73, 5.8, GRIP, x, y + 0.34, 0);
  k.deco(1.28, 1.44, 5.55, '#217c90', x, y + 0.48, 0);
  k.deco(1.36, 0.39, 0.39, GILT, x, y + 1.26, -1.71, { rx: Math.PI / 4 });
  for (let j = 0; j < 4; j++) {
    k.deco(1.37, 0.28, 2.53 - j * 0.68, ICING, x, y + 0.61 + 0.28 * j, -0.21);
    if (j < 3) k.deco(1.34, 0.28, 1.93 - j * 0.75, '#a4e1ed', x, y + 0.61 + 0.28 * j, 1.23);
  }
}

/**
 * The cabins' way round: east on the south cable, round the east wheel, west on the north one and round the west wheel.
 */
function wayRound(rests: Rest[], line: (q: number) => Point[], half: number) {
  const path: Point[] = [...line(1)];
  const round = (s: number, y: number) => {
    for (let i = 1; i < 24; i++) {
      const a = (i * Math.PI) / 24;
      path.push([s * (half + WHEEL * Math.sin(a)), y, s * WHEEL * Math.cos(a)]);
    }
  };
  round(1, rests[rests.length - 1].y);
  path.push(...line(-1).reverse());
  round(-1, rests[0].y);
  return path;
}

/** Points about a metre apart all round a loop, and how far apart exactly. */
function evenly(path: Point[]) {
  const lengths = [0];
  for (let i = 1; i <= path.length; i++) {
    const a = path[i - 1];
    const b = path[i % path.length];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const total = lengths.at(-1)!;
  const count = Math.round(total);
  const step = total / count;
  const pts: Point[] = [];
  for (let i = 0, j = 1; i < count; i++) {
    while (lengths[j] < i * step) j++;
    const a = path[j - 1];
    const b = path[j % path.length];
    const f = (i * step - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1);
    pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
  }
  return { points: pts, step };
}

/** Four cabins, spaced out round the loop, slow round the wheels and out past the decks. */
function cabins(k: Kit, path: Point[], half: number) {
  const { points: loop, step } = evenly(path);
  const count = loop.length;
  /** Up to speed over 25 m. */
  const pace = (x: number) => {
    const t = Math.max(0, Math.min(1, (half - Math.abs(x) - 3) / 25));
    return SLOW + (FAST - SLOW) * t * t * (3 - 2 * t);
  };
  const took = loop.map((p, i) => step / pace((p[0] + loop[(i + 1) % count][0]) / 2));
  for (let c = 0; c < CABINS; c++) {
    const from = Math.round((c * count) / CABINS);
    const points = [...loop.slice(from), ...loop.slice(0, from)];
    const times = [0];
    for (let i = 0; i < count; i++) times.push(times[i] + took[(i + from) % count]);
    const [x, y, z] = points[0];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track: { points, times, step }, offset: 0, upright: true }, () =>
      cabin(k, x, y, z, c),
    );
  }
}

/**
 * A cableway across the middle of the map along x, from a valley station at each end, `l` apart, over a gateway of a
 * pylon `portal` either side of the middle, where its cables are `h` above the piece's own ground, and over plain
 * pylons where the spans are long. Each station stands on whatever ground is at its end: a stone base 9 m along the
 * line and 10.4 m across with a deck 3.5 m up, climbed by stairs on its far side, under the roof over the bull wheel.
 * The east one is the west one turned half round. Four cabins go round on it, two to a cable, slowing round the wheels;
 * on the south cable they go east. Cabins and cables are decoration; the stations, the pylons' legs and arms are solid.
 */
piece(
  'Landmarks',
  'ground',
  'Cableway',
  {
    l: num(252, 120, 280, 2),
    portal: num(34, 10, 100, 1),
    h: num(16, 8, 30, 0.5),
    west: colour('#f0503c'),
    east: colour('#2f7de0'),
  },
  (k, { l, h, west, east, ...v }) => {
    const half = l / 2;
    const portal = Math.min(v.portal, half - 24);
    const rests = restsOf(k, half, portal, h);
    raisePylons(k, rests, half);
    const line = (q: number): Point[] => rests.map(r => [r.x, r.y, q * r.lane]);
    for (const q of both) {
      const points = line(q);
      for (let i = 1; i < points.length; i++) beam(k, points[i - 1], points[i], 0.09, 0.09, ROPE);
    }
    for (const rest of rests) {
      if (rest.pylon) pylon(k, rest);
      else if (Math.abs(rest.x) === portal) gatePylon(k, rest, rest.x < 0 ? west : east);
    }
    valleyStation(k, -1, -half, west, rests[2]);
    valleyStation(k, 1, half, east, rests[rests.length - 3]);
    cabins(k, wayRound(rests, line, half), half);
  },
);

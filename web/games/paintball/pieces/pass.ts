// What only Paintball's maps have, besides what engine/pieces/pass.ts has for any.
import { type Kit, hash } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { BED, FOAM, PEBBLE, POUR, SPRAY } from '../../../engine/pieces/pass.ts';
import { colour, num, points } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import { GILT, ICING } from './summit.ts';

/**
 * Unseen: a few snowflakes drift down through it and away east on the wind, by day and night. Stands on the ground, 8 m
 * tall.
 */
piece('Nature and rock', 'ground', 'Snow flurry', { w: num(10, 2, 60), d: num(10, 2, 60) }, (k, v) => {
  k.deco(v.w, 8, v.d, '#fff', 0, 0, 0, { hide: true, emit: 'snow' });
});

/** Where along a line of points a place is nearest: how far off it, how far along, and on which leg. */
function along(pts: [number, number][], x: number, z: number) {
  let bestOff = Infinity;
  let bestS = 0;
  let bestLeg = 0;
  for (let i = 1, s = 0; i < pts.length; i++) {
    const ax = pts[i - 1][0];
    const az = pts[i - 1][1];
    const dx = pts[i][0] - ax;
    const dz = pts[i][1] - az;
    const l2 = dx * dx + dz * dz;
    const l = l2 > 0 ? Math.sqrt(l2) : 1e-9;
    let t = ((x - ax) * dx + (z - az) * dz) / (l * l);
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const ex = x - ax - dx * t;
    const ez = z - az - dz * t;
    const off = Math.sqrt(ex * ex + ez * ez);
    if (off < bestOff - 1e-9) {
      bestOff = off;
      bestS = s + t * l;
      bestLeg = i - 1;
    }
    s += l;
  }
  return { off: bestOff, s: bestS, leg: bestLeg };
}

/**
 * A mountain stream that runs downhill from the first of its points to the last, over whatever land is there. Its water
 * is 0.3 m deep and
 * lies a little below the lower bank wherever it is; where the land drops it drops too, half a metre at most at a time,
 * over a cascade.
 * Each bank climbs from the water no steeper than can be walked, cut back into the hillside as far as it needs, so it
 * can be left anywhere.
 */
piece(
  'Terrain and water',
  'ground',
  'Beck',
  { course: points([-14, -4], [0, 0], [14, 6]), w: num(3, 2, 6, 1), bank: colour(PEBBLE) },
  (k, v) => {
    const pts = v.course;
    const half = v.w / 2;
    const DEEP = 0.3;
    if (pts.length < 2) return;
    const xs = pts.map(p => p[0]);
    const zs = pts.map(p => p[1]);
    const reach = half + 20;
    const x0 = Math.floor(Math.min(...xs) - reach);
    const x1 = Math.ceil(Math.max(...xs) + reach);
    const z0 = Math.floor(Math.min(...zs) - reach);
    const z1 = Math.ceil(Math.max(...zs) + reach);
    const W = x1 - x0;
    const at = (x: number, z: number) => (z - z0) * W + (x - x0);
    const inside = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1;
    type Cell = { x: number; z: number; s: number; leg: number; land: number; y: number };
    const wet = new Map<number, Cell>();
    const land = (x: number, z: number) => k.surface(x, z);
    for (let z = z0; z < z1; z++) {
      for (let x = x0; x < x1; x++) {
        const n = along(pts, x + 0.5, z + 0.5);
        if (n.off <= half) wet.set(at(x, z), { x, z, s: n.s, leg: n.leg, land: land(x, z), y: 0 });
      }
    }
    if (!wet.size) return;
    // The water lies below the lowest ground round each cell, and never higher than anywhere upstream of it.
    const lowest = new Map<number, number>();
    for (const c of wet.values()) {
      let y = Infinity;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) y = Math.min(y, wet.get(at(c.x + i, c.z + j))?.land ?? land(c.x + i, c.z + j));
      }
      const bin = Math.floor(c.s);
      lowest.set(bin, Math.min(lowest.get(bin) ?? Infinity, y - 0.2));
    }
    const bins = [...lowest.keys()].sort((a, b) => a - b);
    for (let i = 1; i < bins.length; i++) lowest.set(bins[i], Math.min(lowest.get(bins[i])!, lowest.get(bins[i - 1])!));
    for (const c of wet.values()) c.y = lowest.get(Math.floor(c.s))!;
    // No step in the bed too high to walk up: where the land falls faster, the stream cuts back into it upstream.
    for (let changed = true; changed;) {
      changed = false;
      for (const c of wet.values()) {
        for (const [i, j] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const n = wet.get(at(c.x + i, c.z + j));
          if (n && c.y > n.y + 0.5 + 1e-9) {
            c.y = n.y + 0.5;
            changed = true;
          }
        }
      }
    }
    // The banks: just above the water beside it, then up no more than half a metre a metre until they meet the land.
    const bank = new Map<number, number>();
    const queue: number[] = [];
    for (const c of wet.values()) {
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const x = c.x + i;
          const z = c.z + j;
          const key = at(x, z);
          if (wet.has(key) || !inside(x, z)) continue;
          let top = -Infinity;
          let bed = Infinity;
          for (let b = -1; b <= 1; b++) {
            for (let a = -1; a <= 1; a++) {
              const n = wet.get(at(x + a, z + b));
              if (n) {
                top = Math.max(top, n.y);
                bed = Math.min(bed, n.y - DEEP);
              }
            }
          }
          const y = Math.min(land(x, z), Math.max(top + 0.15, bed + 0.5));
          if (!bank.has(key)) {
            bank.set(key, y);
            queue.push(key);
          }
        }
      }
    }
    const rim = new Set(bank.keys());
    while (queue.length) {
      const key = queue.shift()!;
      const x = x0 + (key % W);
      const z = z0 + Math.floor(key / W);
      const y = bank.get(key)!;
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const a = x + i;
        const b = z + j;
        const n = at(a, b);
        if (!inside(a, b) || wet.has(n) || rim.has(n)) continue;
        const up = y + 0.5;
        if (up < land(a, b) - 1e-9 && up < (bank.get(n) ?? Infinity) - 1e-9) {
          bank.set(n, up);
          queue.push(n);
        }
      }
    }
    for (const [key, y] of bank) {
      const x = x0 + (key % W);
      const z = z0 + Math.floor(key / W);
      k.dig(x, z, x + 1, z + 1, y, rim.has(key) ? v.bank : undefined);
    }
    // Water in runs along x at one height on one leg, each flowing along its leg, with the lanes of the current lined
    // up from cell to cell.
    const legs = pts.slice(1).map((p, i) => {
      const dx = p[0] - pts[i][0];
      const dz = p[1] - pts[i][1];
      const l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l] as const;
    });
    const rows = [...wet.values()].sort((a, b) => a.z - b.z || a.x - b.x);
    for (let i = 0; i < rows.length;) {
      const c = rows[i];
      let j = i + 1;
      while (
        j < rows.length &&
        rows[j].z === c.z &&
        rows[j].x === rows[j - 1].x + 1 &&
        rows[j].y === c.y &&
        rows[j].leg === c.leg
      )
        j++;
      const ex = rows[j - 1].x + 1;
      const [dx, dz] = legs[c.leg];
      const [px, pz] = pts[c.leg];
      const mx = (c.x + ex) / 2;
      const mz = c.z + 0.5;
      k.water(c.x, c.z, ex, c.z + 1, c.y, [dx, dz, (mx - px) * dz - (mz - pz) * dx]);
      for (let x = c.x; x < ex; x++) k.dig(x, c.z, x + 1, c.z + 1, c.y - DEEP, BED);
      i = j;
    }
    // Water pouring over the face of every step, and a little froth, never the same twice, on the pool below it.
    for (const c of wet.values()) {
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = wet.get(at(c.x + i, c.z + j));
        if (!n || n.s <= c.s || c.y - n.y < 0.2) continue;
        const ex = c.x + 0.5 + i * 0.5;
        const ez = c.z + 0.5 + j * 0.5;
        const drop = c.y - n.y;
        const r = hash(c.x, c.z, i + 2 * j + 40);
        const l = 0.45 + 0.4 * r;
        const u = (r - 0.5) * (1 - l);
        k.deco(i ? 0.12 : 1, drop + 0.01, i ? 1 : 0.12, POUR, ex + i * 0.06, n.y - 0.02, ez + j * 0.06);
        const a = i ? 0 : u;
        const b = i ? u : 0;
        const out = 0.3 + 0.15 * r;
        k.deco(i ? 0.1 : l, drop * 0.7, i ? l : 0.1, FOAM, ex + i * 0.13 + a, n.y - 0.02, ez + j * 0.13 + b);
        k.deco(i ? 2 * out - 0.3 : l, 0.04, i ? l : 2 * out - 0.3, SPRAY, ex + i * out - a, n.y, ez + j * out - b);
      }
    }
  },
);

const LARCH = '#b8784d';
const LARCH2 = '#7a5236';
const STONE = '#d9d4c7';
const STONE2 = '#b9b4a8';
const SLATE = '#6c717c';
const PLASTER = '#f2ead8';
const STEEL = '#6d7280';
const STEEL2 = '#8d97a8';
const CONCRETE = '#c9c6bd';
const ROPE = '#27354c';
const GRIP = '#455065';
const SIGN = '#f6c51f';
/**
 * How high the cable is over a station's ground, the bull wheel's radius, which is half the lanes' spacing there, and
 * half their spacing elsewhere.
 */
const AT_STATION = 8.9;
const WHEEL = 3;
const LANE = 6;
/**
 * Half a station's depth across the line, and how far out its roof's posts stand, clear of a cabin going out on the
 * cable.
 */
const D = 5.2;
const POST = 5;
const FRONT = 4.35;
/** How fast the cabins go out on the line and round a station's wheel, in metres a second. */
const FAST = 6;
const SLOW = 1.2;
type Point = [x: number, y: number, z: number];

/** A beam from a to b, turned to lie along the line between them. Decoration. */
function beam(k: Kit, a: Point, b: Point, w: number, h: number, c: string) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  k.deco(Math.hypot(dx, dy, dz) + 0.04, h, w, c, a[0] + dx / 2, a[1] + (dy - h) / 2, a[2] + dz / 2, {
    ry: Math.atan2(-dz, dx),
    rz: Math.atan2(dy, Math.hypot(dx, dz)),
  });
}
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
/** The wheels the cable runs under where it passes a pylon, hung from the arm above at `y`, the cable's height. */
function sheaves(k: Kit, x: number, y: number, z: number, top: number) {
  k.deco(0.16, top - y - 0.3, 0.16, STEEL, x, y + 0.3, z);
  k.deco(2.4, 0.3, 0.34, '#3a3f4c', x, y + 0.06, z);
  for (const s of [-1, 1]) k.deco(0.2, 0.34, 0.38, SIGN, x + s * 1.25, y + 0.04, z);
}
/** The cabin hangs from its grip at x, y, z. Two opposite benches of
 * travellers in knitted caps fit under its original 3.9 by 2.6 roof. */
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
    for (const seat of both) {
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
  }
}

/**
 * A cableway across the middle of the map along x, from a valley station at each end, `l` apart, over a gateway of a
 * pylon `portal` either
 * side of the middle, where its cables are `h` above the piece's own ground, and over plain pylons where the spans are
 * long. Each station
 * stands on whatever ground is at its end: a stone base 9 m along the line and 10.4 m across with a deck 3.5 m up,
 * climbed by stairs on its far side, under the roof
 * over the bull wheel. The east one is the west one turned half round. Four cabins go round on it, two to a cable,
 * slowing round the wheels;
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
  (k, v) => {
    const half = v.l / 2;
    const portal = Math.min(v.portal, half - 24);
    const H = v.h;
    // Where the cable rests, from the west station to the east one, the lanes half as far apart at the stations.
    const at = (x: number) => k.height(x, 0);
    const span = half - portal - 4.5;
    const n = span >= 110 ? 2 : span >= 60 ? 1 : 0;
    type Rest = { x: number; y: number; lane: number; pylon?: true };
    // Out of a station the cables run level and close, over sheaves at the front of its roof, so that a cabin passes
    // its posts.
    const station = (s: number): Rest => ({ x: s * half, y: at(s * half) + AT_STATION, lane: WHEEL });
    const front = (s: number): Rest => ({ ...station(s), x: s * (half - FRONT) });
    // Then they spread to LANE either side of the middle, no faster than a metre in ten.
    const lane = Math.min(LANE, WHEEL + (0.1 * (half - FRONT - portal)) / (n + 1));
    const legs = (s: number) =>
      Array.from({ length: n }, (_, i): Rest => {
        const f = (n - i) / (n + 1);
        return { x: s * (portal + (half - FRONT - portal) * f), y: H + (station(s).y - H) * f, lane, pylon: true };
      });
    const rests: Rest[] = [
      station(-1),
      front(-1),
      ...legs(-1),
      { x: -portal, y: H, lane },
      { x: portal, y: H, lane },
      ...legs(1).reverse(),
      front(1),
      station(1),
    ];
    // A pylon goes up until the cabins pass at least 3 m over the ground under both cables, away from the stations.
    for (let round = 0; round < 12; round++) {
      for (let i = 1; i < rests.length; i++) {
        const a = rests[i - 1];
        const b = rests[i];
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
          if (ground + 6.5 - y > worst) {
            worst = ground + 6.5 - y;
            where = f;
          }
        }
        if (worst > 0.01) {
          for (const [r, f] of [
            [a, 1 - where],
            [b, where],
          ] as const) {
            if (r.pylon) r.y = Math.min(at(r.x) + 40, r.y + worst / Math.max(0.25, f) + 0.1);
          }
        }
      }
    }
    const line = (q: number): Point[] => rests.map(r => [r.x, r.y, q * r.lane]);
    for (const q of [-1, 1]) {
      const p = line(q);
      for (let i = 1; i < p.length; i++) beam(k, p[i - 1], p[i], 0.09, 0.09, ROPE);
    }

    // Pylons straddle the line, so whatever runs under it runs between their legs: plain ones on two slim legs just
    // outside the
    // cabins, and the two at the gateway on stouter ones further out, under a deeper beam with a sign on it.
    for (const r of rests) {
      if (r.pylon) {
        const out = r.lane + 2.4;
        for (const q of [-1, 1]) {
          const g = k.height(r.x, q * out);
          k.off(1.1, 0.8, 1.1, CONCRETE, r.x, g - 0.4, q * out);
          lattice(k, r.x, q * out, g + 0.4, r.y + 0.85, 0.45);
          sheaves(k, r.x, r.y, q * r.lane, r.y + 0.85);
          beam(k, [r.x, r.y - 2, q * out], [r.x, r.y + 0.85, q * (out - 2.2)], 0.14, 0.14, STEEL2);
        }
        k.off(0.5, 0.45, 2 * out + 0.6, STEEL, r.x, r.y + 0.85, 0);
      } else if (Math.abs(r.x) === portal) {
        for (const q of [-1, 1]) {
          const g = k.height(r.x, q * 9);
          k.off(1.6, 0.9, 1.6, CONCRETE, r.x, g - 0.4, q * 9);
          lattice(k, r.x, q * 9, g + 0.5, r.y + 0.8, 0.6);
          sheaves(k, r.x, r.y, q * r.lane, r.y + 0.8);
          beam(k, [r.x, r.y - 2.4, q * 9], [r.x, r.y + 0.8, q * 6.8], 0.2, 0.2, STEEL2);
        }
        k.off(1, 0.8, 19.6, STEEL, r.x, r.y + 0.8, 0);
        const paint = r.x < 0 ? v.west : v.east;
        k.deco(1.06, 0.16, 19.66, SIGN, r.x, r.y + 1.6, 0);
        k.deco(1.12, 0.77, 19.5, paint, r.x, r.y + 0.8, 0);
        for (const s of both) {
          k.deco(0.87, 2.54, 0.84, paint, r.x, r.y - 1.7, 9 * s);
          for (let j = 0; j < 3; j++) {
            k.deco(1.14, 0.55, 0.43, ICING, r.x, r.y + 0.89, s * (8.71 - 0.93 * j), { rx: s * 0.42 });
            k.deco(0.91, 0.24, 0.9, ICING, r.x, r.y - 1.52 + j * 0.73, 9 * s);
          }
        }
        // Painted peaks on both sides of the lintel stay between the cables.
        k.deco(1.23, 1.73, 5.8, GRIP, r.x, r.y + 0.34, 0);
        k.deco(1.28, 1.44, 5.55, '#217c90', r.x, r.y + 0.48, 0);
        k.deco(1.36, 0.39, 0.39, GILT, r.x, r.y + 1.26, -1.71, { rx: Math.PI / 4 });
        for (let j = 0; j < 4; j++) {
          k.deco(1.37, 0.28, 2.53 - j * 0.68, ICING, r.x, r.y + 0.61 + 0.28 * j, -0.21);
          if (j < 3) k.deco(1.34, 0.28, 1.93 - j * 0.75, '#a4e1ed', r.x, r.y + 0.61 + 0.28 * j, 1.23);
        }
        for (let z = -8; z <= 8; z += 4) beam(k, [r.x, r.y + 0.8, z - 2], [r.x, r.y + 1.6, z], 0.12, 0.12, STEEL2);
      }
    }

    // The valley stations, the east one the west one turned half round: u runs from the station towards the middle and
    // v across.
    const ends = [
      [-1, v.west],
      [1, v.east],
    ] as const;
    for (const [s, accent] of ends) {
      // The roof clears a cabin climbing out from under the front of it.
      const next = s < 0 ? rests[2] : rests.at(-3)!;
      const sx = s * half;
      const g = at(sx);
      const yc = g + AT_STATION;
      const deck = g + 3.5;
      const roof = yc + Math.max(0.9, (3.2 * (next.y - yc)) / Math.abs(next.x - sx + s * FRONT) + 0.1);
      const X = (u: number) => sx - s * u;
      const Z = (w: number) => -s * w;
      const box = (
        u0: number,
        y0: number,
        w0: number,
        u1: number,
        y1: number,
        w1: number,
        c: string,
        f: Parameters<Kit['deco']>[7] = {},
      ) =>
        k.span(
          Math.min(X(u0), X(u1)),
          y0,
          Math.min(Z(w0), Z(w1)),
          Math.max(X(u0), X(u1)),
          y1,
          Math.max(Z(w0), Z(w1)),
          c,
          f,
        );
      const deco = (
        u0: number,
        y0: number,
        w0: number,
        u1: number,
        y1: number,
        w1: number,
        c: string,
        f: Parameters<Kit['deco']>[7] = {},
      ) => box(u0, y0, w0, u1, y1, w1, c, { deco: true, ...f });
      const side = (u: number, w: number) =>
        (u ? (u * -s > 0 ? 'e' : 'w') : w * -s > 0 ? 's' : 'n') as 'n' | 's' | 'e' | 'w';
      let low = g;
      for (const [u, w] of [
        [-5.8, -D],
        [-5.8, D],
        [4.5, -D],
        [4.5, D],
      ])
        low = Math.min(low, k.height(X(u), Z(w)));
      // The base, its deck, and a low parapet round it with a gap at the head of the stairs.
      box(-4.5, low - 0.3, -D, 4.5, deck - 0.2, D, STONE);
      deco(-4.56, low - 0.3, -D - 0.06, 4.56, g + 0.6, D + 0.06, STONE2);
      deco(-4.56, deck - 0.75, -D - 0.06, 4.56, deck - 0.6, D + 0.06, STONE2);
      box(-4.5, deck - 0.2, -D, 4.5, deck, D, LARCH);
      // Its top is a hair beyond a jump from the deck, so nobody is meant to stand there.
      box(4.2, deck, -D, 4.5, deck + 1.2, D, STONE2, { off: true });
      for (const w of [-1, 1]) box(-4.5, deck, w * (D - 0.3), 4.2, deck + 1.2, w * D, STONE2, { off: true });
      box(-4.5, deck, -D, -4.2, deck + 1.2, -0.45, STONE2, { off: true });
      box(-4.5, deck, 1.05, -4.2, deck + 1.2, D, STONE2, { off: true });
      for (const [u0, w0, u1, w1] of [
        [4.15, -D - 0.05, 4.55, D + 0.05],
        [-4.55, -D - 0.05, 4.15, -D + 0.35],
        [-4.55, D - 0.35, 4.15, D + 0.05],
        [-4.55, -D - 0.05, -4.15, -0.45],
        [-4.55, 1.05, -4.15, D + 0.05],
      ])
        deco(u0, deck + 1.2, w0, u1, deck + 1.3, w1, LARCH);
      // Stairs up the far side, from the south corner as the west one stands.
      for (let i = 0; i < 7; i++)
        box(-5.8, low - 0.3, 3.9 - i * 0.6 - 0.3, -4.5, g + (i + 1) * 0.5, 3.9 - i * 0.6 + 0.3, STONE);
      deco(-5.86, g + 0.5, 4.2, -5.74, g + 1.5, 4.3, LARCH2);
      deco(-5.86, deck, 0, -5.74, deck + 1, 0.1, LARCH2);
      beam(k, [X(-5.8), g + 1.5, Z(4.25)], [X(-5.8), deck + 1, Z(0.05)], 0.1, 0.1, LARCH);
      // A door into the base, and the sign over it.
      deco(-1, g, -D - 0.06, 1, g + 2.4, -D, LARCH2);
      deco(-1.15, g + 2.4, -D - 0.08, 1.15, g + 2.6, -D, accent);
      // Two timber galleries below each departure platform, with a hanging
      // flower box and a painted fascia on the face toward the village.
      for (const side of both) {
        const edge = (by: number) => side * (D + by);
        for (const u of [-3, 3]) {
          deco(u - 0.97, g + 1.13, edge(0.01), u + 0.97, g + 2.41, edge(0.1), LARCH2);
          deco(u - 0.78, g + 1.29, edge(0.1), u + 0.78, g + 2.25, edge(0.17), '#34556b');
          deco(u - 0.06, g + 1.29, edge(0.17), u + 0.06, g + 2.25, edge(0.2), PLASTER);
          deco(u - 1, g + 1, edge(0.02), u + 1, g + 1.23, edge(0.26), accent);
          deco(u - 0.9, g + 1.23, edge(0.01), u + 0.9, g + 1.41, edge(0.24), '#568454');
          for (let j = -2; j <= 2; j++)
            deco(
              u + j * 0.35 - 0.1,
              g + 1.34,
              edge(0.12),
              u + j * 0.35 + 0.1,
              g + 1.53,
              edge(0.28),
              j % 2 ? '#eb4d36' : GILT,
            );
        }
        deco(-4.52, deck + 0.04, edge(0.02), 4.52, deck + 1.2, edge(0.1), accent);
        for (let i = -4; i <= 4; i++)
          k.deco(0.46, 0.46, 0.11, i % 2 ? ICING : GILT, X(i * 0.96), deck + 0.37, Z(edge(0.12)), { rz: Math.PI / 4 });
      }
      for (const u of [-4.39, 0, 4.39]) deco(4.51, g + 0.6, u - 0.12, 4.68, deck, u + 0.12, LARCH2);
      for (const w of [-3.4, -1.25, 1.25, 3.4]) {
        deco(4.51, g + 1.08, w - 0.81, 4.59, g + 2.43, w + 0.81, LARCH2);
        deco(4.58, g + 1.22, w - 0.68, 4.62, g + 2.3, w + 0.68, '#44637b');
        deco(4.62, g + 1.22, w - 0.06, 4.67, g + 2.3, w + 0.06, PLASTER);
      }
      // Posts carry the roof clear of the cabins' way in and out and round the wheel.
      for (const u of [-4.35, 4.35]) {
        for (const w of [-POST, POST]) {
          box(u - 0.15, deck, w - 0.15, u + 0.15, roof, w + 0.15, LARCH2, { off: true });
          beam(k, [X(u), roof - 1.1, Z(w)], [X(u * 0.75), roof, Z(w)], 0.16, 0.16, LARCH2);
        }
      }
      for (const w of [-POST, POST]) deco(-4.5, roof - 0.35, w - 0.17, 4.5, roof, w + 0.17, LARCH2);
      for (const w of [-WHEEL, WHEEL]) sheaves(k, X(FRONT), yc, Z(w), roof - 0.35);
      for (const u of [-4.35, 4.35]) deco(u - 0.17, roof - 0.35, -D, u + 0.17, roof, D, LARCH2);
      // A slate roof, gabled along the line, edged in the village's colour.
      const E = 5.4;
      const F = 5.8;
      for (let i = 0; i < 4; i++)
        box(-E, roof + i * 0.45, -F + i * 1.45, E, roof + (i + 1) * 0.45, F - i * 1.45, SLATE, { off: true });
      deco(-E - 0.06, roof + 1.8, -0.2, E + 0.06, roof + 2, 0.2, accent);
      for (const w of [-1, 1])
        deco(-E - 0.06, roof - 0.04, w * (F - 0.04), E + 0.06, roof + 0.3, w * (F + 0.06), accent);
      for (const u of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          deco(
            u * E,
            roof + i * 0.45 - 0.04,
            -F - 0.06 + i * 1.45,
            u * (E + 0.06),
            roof + i * 0.45 + 0.12,
            F + 0.06 - i * 1.45,
            accent,
          );
      }
      deco(E + 0.06, roof + 0.5, -1.4, E + 0.1, roof + 1.3, 1.4, PLASTER);
      deco(E + 0.08, roof + 0.6, -1.2, E + 0.12, roof + 1.2, 1.2, accent);
      for (let j = -1; j < 2; j++)
        k.deco(0.06, 0.25, 0.25, GILT, X(E + 0.14), roof + 0.77, Z(j * 0.6), { rx: Math.PI / 4 });
      // The bull wheel, level under the roof, its rim in the village's colour, turned by the gear house over it.
      deco(-0.18, yc + 0.2, -0.18, 0.18, roof, 0.18, STEEL);
      deco(-0.7, roof - 0.9, -0.7, 0.7, roof - 0.35, 0.7, GRIP);
      k.moving({ kind: 'carousel', x: X(0), y: yc, z: 0, yaw: 0, bob: 0 }, () => {
        const rim = (a: number): Point => [X(WHEEL * Math.sin(a)), yc + 0.12, Z(WHEEL * Math.cos(a))];
        for (let i = 0; i < 16; i++) beam(k, rim((i * Math.PI) / 8), rim(((i + 1) * Math.PI) / 8), 0.26, 0.34, accent);
        for (let i = 0; i < 4; i++)
          beam(k, rim((i * Math.PI) / 4 + 0.2), rim((i * Math.PI) / 4 + Math.PI + 0.2), 0.14, 0.14, STEEL2);
        k.deco(0.9, 0.5, 0.9, STEEL, X(0), yc - 0.1, 0);
      });
      // A lantern by the stairs' foot and one at the head of them, under the roof.
      k.post(X(-6.3), Z(4.4), side(0, 1), low);
      k.bracket(X(-4.35), deck + 2.3, Z(-POST - 0.15), side(0, -1));
    }

    // The cabins' way round: east on the south cable, round the east wheel, west on the north one and round the west
    // wheel.
    const path: Point[] = [...line(1)];
    for (let i = 1; i < 24; i++) {
      const a = (i * Math.PI) / 24;
      const r = rests.at(-1)!;
      path.push([half + WHEEL * Math.sin(a), r.y, WHEEL * Math.cos(a)]);
    }
    path.push(...line(-1).reverse());
    for (let i = 1; i < 24; i++) {
      const a = (i * Math.PI) / 24;
      const r = rests[0];
      path.push([-half - WHEEL * Math.sin(a), r.y, -WHEEL * Math.cos(a)]);
    }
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
    // Slow round the wheels and out past the decks, and up to speed over 25 m.
    const pace = (p: Point) => {
      const t = Math.max(0, Math.min(1, (half - Math.abs(p[0]) - 3) / 25));
      return SLOW + (FAST - SLOW) * t * t * (3 - 2 * t);
    };
    const dt = pts.map((p, i) => {
      const q = pts[(i + 1) % count];
      const mid: Point = [(p[0] + q[0]) / 2, 0, 0];
      return step / pace(mid);
    });
    for (let c = 0; c < 4; c++) {
      const from = Math.round((c * count) / 4);
      const points = [...pts.slice(from), ...pts.slice(0, from)];
      const times = [0];
      for (let i = 0; i < count; i++) times.push(times[i] + dt[(i + from) % count]);
      const [x, y, z] = points[0];
      k.moving({ kind: 'train', x, y, z, yaw: 0, track: { points, times, step }, offset: 0, upright: true }, () =>
        cabin(k, x, y, z, c),
      );
    }
  },
);

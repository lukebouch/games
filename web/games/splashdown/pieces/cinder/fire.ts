// What comes up from under Cinder Peak: lava, the tunnels it has run through and left, and hot breath out of the ground.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { data, num } from '../../../../engine/pieces/piece.ts';
import { type Column, type Key, SHEET, sheet, stalactite, toHalf, Way } from '../caves/way.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import { BASALT, both, EMBER, FLAME, MAGMA, pick, TAU } from './stone.ts';

type Point = readonly number[];

/** How far a spot is from a line of points, as a share of half how wide it is there, and how far along it. */
function across(line: readonly Point[], x: number, z: number) {
  let best = 99;
  let u = 0;
  let run = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az, aw] = line[i - 1];
    const [bx, bz, bw] = line[i];
    const dx = bx - ax;
    const dz = bz - az;
    const l = Math.hypot(dx, dz) || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (l * l)));
    const off = Math.hypot(x - ax - dx * t, z - az - dz * t) / ((aw + (bw - aw) * t) / 2);
    if (off < best) {
      best = off;
      u = run + t * l;
    }
    run += l;
  }
  return { off: best, u, long: run };
}

/** How bright it is: 3 in the middle, where it runs fastest, 1 by the banks, and 0 where it has a crust to walk on. */
function heat(x: number, z: number, off: number, u: number) {
  const plate = hash(Math.floor((x + 0.6 * z) / 2), Math.floor((z - 0.4 * x) / 2), 511);
  if (off > 0.35 && plate < 0.22) return 0;
  const n = off + 0.24 * Math.sin(u * 0.7 + x) + 0.2 * (hash(x, z, 512) - 0.5);
  return n < 0.42 ? 3 : n < 0.78 ? 2 : 1;
}
const HOT = ['#2a2229', MAGMA, '#ff7420', '#ffae2c'];

/**
 * Lava lying in a bed that has been dug for it, along `keys`: each an x, a z and how wide it is there. It has a skin
 * thick enough to run over, where it isn't glowing and where it is. It goes over drops in sheets.
 */
piece('Nature and rock', 'ground', 'Lava flow', { keys: data(), bed: data() }, function* (k, { keys, bed }) {
  const line = keys as unknown as Point[];
  if (line.length < 2) return;
  const xs = line.map(q => q[0]);
  const zs = line.map(q => q[1]);
  const pad = Math.max(...line.map(q => q[2])) / 2 + 1;
  const [x0, x1] = [Math.floor(Math.min(...xs) - pad), Math.ceil(Math.max(...xs) + pad)];
  const [z0, z1] = [Math.floor(Math.min(...zs) - pad), Math.ceil(Math.max(...zs) + pad)];
  const w = x1 - x0;
  const hot = new Int8Array(w * (z1 - z0)).fill(-1);
  const high = new Float32Array(hot.length);
  // Each run is [west, north, east), with the same integer corners as the terrain.
  for (const [a, z, b] of bed as unknown as Point[]) {
    const row = (z - z0) * w;
    hot.fill(0, row + a - x0, row + b - x0);
  }
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const c = (z - z0) * w + x - x0;
      if (bed.length && hot[c] < 0) continue;
      const { off, u, long } = across(line, x + 0.5, z + 0.5);
      if (!bed.length && (off > 1.02 || u > long - 0.5)) continue;
      hot[c] = heat(x, z, off, u);
      high[c] = k.surface(x, z);
    }
    // Finding what of it is lava takes nearly all of the time.
    if (z % 16 === 0) yield;
  }
  yield;
  const at = (x: number, z: number) => (x < x0 || z < z0 || x >= x1 || z >= z1 ? -1 : hot[(z - z0) * w + x - x0]);
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1;) {
      const c = (z - z0) * w + x - x0;
      const h = hot[c];
      let end = x + 1;
      if (h >= 0) {
        while (end < x1 && at(end, z) === h && high[c + end - x] === high[c]) end++;
        const rise = h ? 0.07 : 0.2;
        k.deco(end - x, rise, 1, HOT[h], (x + end) / 2, high[c], z + 0.5, h ? { glow: true } : {});
      }
      x = end;
    }
  }
  // Over every drop, and lit from below at night.
  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      const h = at(x, z);
      if (h < 0) continue;
      const y = high[(z - z0) * w + x - x0];
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (at(x + i, z + j) < 0) continue;
        const low = high[(z + j - z0) * w + x + i - x0];
        if (y - low < 0.4) continue;
        const c = HOT[Math.max(1, h)];
        k.deco(i ? 0.16 : 1, y - low + 0.07, j ? 0.16 : 1, c, x + 0.5 + i * 0.58, low, z + 0.5 + j * 0.58, {
          glow: true,
        });
      }
      if (hash(x, z, 513) < 0.012)
        k.deco(0.2, 0.1, 0.2, EMBER, x + 0.5, y + 0.2, z + 0.5, { glow: true, emit: 'embers' });
    }
  }
  const long = across(line, xs[0], zs[0]).long;
  let run = 0;
  let next = 5;
  for (let i = 1; i < line.length; i++) {
    run += Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
    if (run < next || run > long - 3) continue;
    next = run + 13;
    k.lamps.push({ x: xs[i], y: k.surface(xs[i], zs[i]) + 1.4, z: zs[i], i: 8, night: true, halo: '#ff7420' });
  }
  // Where it meets the sea.
  const [ex, ez] = line[line.length - 1];
  if (k.surface(ex, ez) < 0) {
    for (let i = 0; i < 3; i++)
      k.deco(0.6, 0.2, 0.6, '#fff', ex - 6 + i * 3, 0.4, ez - 4 + i * 4, { hide: true, emit: 'smoke' });
  }
});

/** A crack in black rock, still alight inside, `l` long along x. Low enough to step over. */
piece('Nature and rock', 'ground', 'Glowing crack', { l: num(8, 3, 20), seed: num(1, 0, 99, 1) }, (k, { l, seed }) => {
  const n = Math.round(l / 0.9);
  let z = 0;
  for (let i = 0; i < n; i++) {
    const r = (s: number) => hash(i, seed, s);
    const x = -l / 2 + ((i + 0.5) * l) / n;
    const was = z;
    z = Math.max(-1.3, Math.min(1.3, z + 1.3 * (r(521) - 0.5)));
    const g = k.surface(x, z, 'point');
    const wide = 0.24 + 0.5 * Math.sin((Math.PI * (i + 0.5)) / n) * (0.5 + r(522));
    k.deco(
      Math.hypot(l / n, z - was) + 0.2,
      i % 2 ? 0.06 : 0.08,
      wide,
      pick([MAGMA, '#ff7420', '#ffae2c'], r(523)),
      x,
      g,
      (z + was) / 2,
      {
        glow: true,
        ry: Math.atan2(was - z, l / n),
      },
    );
    for (const s of both) {
      if (r(524 + s) < 0.25) continue;
      const w = 0.5 + 0.7 * r(526 + s);
      const X = x + 0.3 * r(528 + s);
      const Z = z + s * (wide / 2 + 0.42);
      k.deco(w, 0.16 + 0.24 * r(530 + s), 0.6, BASALT[(i + 1 + s) % 4], X, k.surface(X, Z, 'point') - 0.04, Z, {
        ry: r(532) * 2,
        rx: s * 0.22,
      });
    }
  }
  k.lamps.push({ x: 0, y: k.surface(0, 0) + 0.7, z: 0, i: 5, night: true, halo: '#ff7420' });
});

/** Steam out of the ground through a crust of sulphur, 4 m across. */
piece('Nature and rock', 'ground', 'Fumarole', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU + hash(i, seed, 541);
    const far = 0.45 + 1.5 * hash(i, seed, 542);
    const x = far * Math.cos(a);
    const z = far * Math.sin(a);
    const s = 0.4 + 0.6 * hash(i, seed, 543);
    k.deco(
      s,
      0.1 + (0.5 - 0.2 * far) * 0.6,
      s * 0.8,
      pick(['#f0d24a', '#e0b93a', '#f7e78a', '#c98f3a'], hash(i, seed, 544)),
      x,
      k.surface(x, z, 'point') - 0.05,
      z,
      { ry: a },
    );
  }
  support(k, 1, 0.4, 0.9, '#c98f3a', 0.5, 0.3);
  support(k, 0.8, 0.7, 0.8, '#e0b93a', -0.4, -0.3);
  k.deco(0.5, 0.06, 0.5, INSIDE, 0.05, 0.42, 0.02);
  k.deco(0.4, 0.2, 0.4, '#fff', 0, 0.7, 0, { hide: true, emit: 'smoke' });
});
const INSIDE = '#3a2a1c';

// ---- What lava leaves when it runs out from under its own roof
class Tube extends Way {
  readonly seed: number;
  constructor(k: Kit, keys: readonly Key[], seed: number) {
    super(k, keys);
    this.seed = seed;
    for (const [x, z] of this.near()) this.find(x, z);
    this.tidyRoofs();
  }
  private find(x: number, z: number) {
    const { keys, run } = this;
    let off = 99;
    let u = 0;
    for (let i = 1; i < keys.length; i++) {
      const [ax, , az] = keys[i - 1];
      const [bx, , bz] = keys[i];
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x + 0.5 - ax) * dx + (z + 0.5 - az) * dz) / (dx * dx + dz * dz)));
      const far = Math.hypot(x + 0.5 - ax - dx * t, z + 0.5 - az - dz * t);
      if (far < off) {
        off = far;
        u = run[i - 1] + t * (run[i] - run[i - 1]);
      }
    }
    const [, y, , wide, tall] = this.along(u);
    // Smoother than anything water digs, and round overhead.
    const r = wide / 2 + 0.5 * this.wildness(u) * (hash(Math.floor(x / 3), Math.floor(z / 3), this.seed) - 0.4);
    if (off > r) return;
    const floor = toHalf(y);
    const to = floor + Math.max(2.5, toHalf(tall * Math.sqrt(Math.max(0.3, 1 - 0.7 * (off / r) ** 2))));
    const top = this.k.surface(x, z);
    if (top <= floor) return;
    this.add({ x, z, y: floor, to, off, r, u, roofed: top - to >= 0.6 });
  }
}
const BANDS = ['#4a3f4a', '#3f3843', '#5a4348', '#6d4640'];

function tubeWalls(tube: Tube) {
  const { k } = tube;
  const wallOf = (c: Column, i: number, j: number) => {
    if (tube.at(c.x + i, c.z + j)) return 0;
    const top = Math.min(c.roofed ? c.to : 99, k.surface(c.x, c.z), k.surface(c.x + i, c.z + j));
    return top > c.y + 0.4 ? c.y * 1000 + top : 0;
  };
  for (const wall of tube.walls(wallOf)) {
    const { c } = wall;
    const top = wall.wall - c.y * 1000;
    // The marks each time it stood at a level, one of them still hot in places.
    for (let y = c.y, n = 0; y < top - 0.05; y += 1, n++) {
      sheet(k, wall, y, Math.min(1, top - y), SHEET, BANDS[n % 4]);
      if (n === 0 && hash(c.x, c.z, tube.seed + 5) < 0.2) {
        const glowing = { ...wall, length: Math.min(3, wall.length) };
        const { i, j } = wall;
        const l = glowing.length * 0.8;
        k.deco(
          i ? 0.06 : l,
          0.1,
          i ? l : 0.06,
          '#ff7420',
          c.x + (i ? 0.5 + i * 0.4 : l / 2),
          Math.min(y + 0.55, top - 0.15),
          c.z + (j ? 0.5 + j * 0.4 : l / 2),
          { glow: true },
        );
      }
    }
  }
}

/** Pools of it still there along the walls, with a light over each, and teeth in the roof. */
function tubeLights(tube: Tube) {
  const { k } = tube;
  for (const c of tube.all()) {
    if (c.roofed && hash(c.x, c.z, 551) < 0.07)
      stalactite(k, c, ['#5a4348', '#6d4a44'], n => hash(c.x, c.z, n + tube.seed));
  }
  for (let u = 4, n = 0; u < tube.length - 3; u += 7, n++) {
    const [x, y, z, wide] = tube.along(u);
    if (!tube.under(x, z)?.roofed) continue;
    const side = n % 2 ? 1 : -1;
    const { dx, dz } = tube.heading(u, x, z);
    const [nx, nz] = [-dz * side, dx * side];
    const r = Math.max(0.6, tube.outToWall(x, z, nx, nz, wide) - 0.5);
    const [px, pz] = [x + nx * r, z + nz * r];
    const g = tube.under(px, pz)?.y ?? toHalf(y);
    k.deco(1.5, 0.05, 1.1, MAGMA, px, g, pz, { glow: true, ry: n });
    k.deco(0.9, 0.07, 0.7, '#ff9a2a', px, g, pz, { glow: true, ry: n + 0.7 });
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + n;
      const [sx, sz] = [px + 0.75 * Math.cos(a), pz + 0.62 * Math.sin(a)];
      k.deco(0.4, 0.2 + 0.2 * hash(i, n, 552), 0.36, BASALT[i % 4], sx, g, sz, { ry: a });
    }
    k.lamps.push({ x: px - nx * 0.6, y: g + 1, z: pz - nz * 0.6, i: 7, halo: '#ff8a3a' });
  }
}

/**
 * A tunnel lava has run out of, from mouth to mouth: each of `keys` an x, how high its floor is, a z, how wide it is
 * and how high. The widest of them is a hall with a lake of it still alight, to be run round.
 */
piece('Underground', 'underground', 'Lava tube', { keys: data(), seed: num(1, 0, 99, 1) }, (k, v) => {
  if (v.keys.length < 2) return;
  const tube = new Tube(k, v.keys as unknown as Key[], v.seed);
  for (const c of tube.all()) tube.dig(c, hash(c.x >> 1, c.z >> 1, 553) > 0.5 ? '#4d434a' : '#574a4d', '#3a323b');
  tubeWalls(tube);
  tubeLights(tube);
  const hall = [...tube.keys].sort((a, b) => b[3] - a[3])[0];
  if (hall[3] < 9) return;
  const [x, , z, wide, tall] = hall;
  const y = tube.under(x, z)?.y ?? toHalf(hall[1]);
  const r = wide * 0.2;
  // On an island of rock in the middle, a fountain of it that never stops.
  for (const [s, h, c] of [
    [1.25, 0.5, BASALT[1]],
    [1.05, 0.95, BASALT[2]],
  ] as const) {
    k.off(2 * r * s, h, 1.3 * r * s, c, x, y - 0.1, z);
    k.off(1.3 * r * s, h - 0.02, 2 * r * s, c, x, y - 0.1, z);
  }
  k.deco(1.7 * r, 0.06, 1 * r, MAGMA, x, y + 0.84, z, { glow: true });
  k.deco(1 * r, 0.07, 1.7 * r, '#ff7420', x, y + 0.84, z, { glow: true });
  k.deco(0.9 * r, 0.09, 0.9 * r, FLAME, x, y + 0.84, z, { glow: true, emit: 'embers' });
  k.deco(0.5, tall - 1.6, 0.5, '#ff9a2a', x, y + 0.9, z, { glow: true, breeze: 0.08 });
  k.deco(0.28, tall - 1.2, 0.28, FLAME, x + 0.14, y + 0.9, z + 0.1, { glow: true, breeze: 0.08 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    pillarBit(k, x + Math.cos(a) * r * 1.45, z + Math.sin(a) * r * 1.45, i);
  }
  k.lamps.push(
    { x: x + r * 1.3, y: y + 2.4, z, i: 12, halo: '#ff8a3a' },
    { x: x - r * 1.3, y: y + 2.4, z, i: 12, halo: '#ff8a3a' },
  );
});
function pillarBit(k: Kit, x: number, z: number, n: number) {
  const y = k.height(x, z);
  const h = 0.5 + 0.8 * hash(n, 3, 554);
  k.off(0.8, h, 0.7, BASALT[n % 4], x, y, z);
}

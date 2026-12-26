// Caves for a map whose land has hills: through the ice, behind a waterfall, along an old mine's workings. Each is a
// way from one place to another that shows only at its mouths.
import { hash } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { choice, data, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const LOOK = {
  rock: {
    floor: ['#8a8175', '#7d756b'],
    wall: ['#6d6a70', '#7b777c', '#5f5d66', '#87838a'],
    roof: '#5d5b63',
    stone: ['#8c8890', '#a19ca3', '#77737b'],
    glow: ['#59cfe5', '#5ce3c7', '#79acf9'],
  },
  ice: {
    floor: ['#d3e8f4', '#bfdcec'],
    wall: ['#9fd0ea', '#b9e0f3', '#86bfe0', '#d2eefa'],
    roof: '#a9d6ec',
    stone: ['#c6eafa', '#e2f6fd', '#a4d8f0'],
    glow: ['#7fe6ff', '#a9f2ff', '#8fb8ff'],
  },
  glow: {
    floor: ['#5d6a52', '#6a7a5a'],
    wall: ['#4f5a63', '#5b6770', '#46505a', '#667078'],
    roof: '#434c55',
    stone: ['#6f7a80', '#808a8f', '#5d676d'],
    glow: ['#59f0d0', '#c58bff', '#7fd6ff'],
  },
  mine: {
    floor: ['#9a7650', '#8c6a47'],
    wall: ['#a5623c', '#b87146', '#935433', '#c58354'],
    roof: '#8a5033',
    stone: ['#b87146', '#cd8c5c', '#a5623c'],
    glow: ['#ffd45c', '#ffe28a', '#ffc53d'],
  },
} as const;

/**
 * A cave from mouth to mouth. Each of `keys` is an x, how high the floor is there, a z, how wide it is and how high its
 * roof is over the floor. Where
 * the hill isn't thick enough to roof it, it is a cutting. One that `joins` opens into whatever was dug before it. What
 * stands along its walls is there to hide behind.
 */
piece(
  'Underground',
  'underground',
  'Cave',
  {
    keys: data(),
    look: choice('rock', 'rock', 'ice', 'glow', 'mine'),
    vines: num(0, 0, 2, 1),
    seed: num(1, 0, 99, 1),
    joins: num(0, 0, 1, 1),
  },
  (k, v) => {
    const keys = v.keys as [number, number, number, number, number][];
    const L = LOOK[v.look];
    if (keys.length < 2) return;
    const cells = new Map<
      string,
      { x: number; z: number; y: number; to: number; off: number; r: number; u: number; roofed: boolean }
    >();
    const at = (x: number, z: number) => cells.get(`${x},${z}`);
    // How far along each point is, and what it is like at any distance.
    const run = [0];
    for (let i = 1; i < keys.length; i++)
      run.push(run[i - 1] + Math.hypot(keys[i][0] - keys[i - 1][0], keys[i][2] - keys[i - 1][2]));
    const all = run[run.length - 1];
    const along = (u: number) => {
      let i = 1;
      while (i < keys.length - 1 && run[i] < u) i++;
      const t = Math.min(1, Math.max(0, (u - run[i - 1]) / (run[i] - run[i - 1])));
      return keys[i - 1].map((a, n) => a + (keys[i][n] - a) * t);
    };
    const xs = keys.map(q => q[0]);
    const zs = keys.map(q => q[2]);
    const most = Math.max(...keys.map(q => q[3])) / 2 + 1;
    for (let x = Math.floor(Math.min(...xs) - most); x < Math.max(...xs) + most; x++) {
      for (let z = Math.floor(Math.min(...zs) - most); z < Math.max(...zs) + most; z++) {
        let off = 99;
        let u = 0;
        const X = x + 0.5;
        const Z = z + 0.5;
        for (let i = 1; i < keys.length; i++) {
          const [ax, , az] = keys[i - 1];
          const [bx, , bz] = keys[i];
          const dx = bx - ax;
          const dz = bz - az;
          const t = Math.min(1, Math.max(0, ((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz)));
          const e = Math.hypot(X - ax - dx * t, Z - az - dz * t);
          if (e < off) {
            off = e;
            u = run[i - 1] + t * (run[i] - run[i - 1]);
          }
        }
        // Nothing dug by water has straight sides, but the mouths keep to theirs.
        const [, y, , w, h] = along(u);
        const wild = Math.min(1, Math.min(u, all - u) / 5);
        const r =
          w / 2 + wild * (v.look === 'mine' ? 0.4 : 1) * (hash(Math.floor(x / 2), Math.floor(z / 2), v.seed) - 0.35);
        if (off > r) continue;
        const floor = Math.round(y * 2) / 2;
        const to = floor + Math.max(2.5, Math.round(h * (1 - 0.32 * (off / r) ** 2) * 2) / 2);
        const top = k.surface(x, z);
        if (top <= floor || (v.joins && k.height(x, z) < floor + 1)) continue;
        cells.set(`${x},${z}`, { x, z, y: floor, to, off, r, u, roofed: top - to >= 0.6 });
      }
    }
    // No roof over a corner of a cutting, nor a slit of sky in a roof.
    for (const c of cells.values()) {
      const n = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .map(([a, b]) => at(c.x + a, c.z + b))
        .filter(q => q);
      if (n.length > 2 && n.every(q => q!.roofed !== c.roofed) && k.surface(c.x, c.z) - c.y > 3.1) c.roofed = !c.roofed;
    }
    for (const c of cells.values()) {
      k.sink(c.x, c.z, c.x + 1, c.z + 1, c.y, L.floor[hash(c.x >> 1, c.z >> 1, 7) > 0.5 ? 1 : 0]);
      if (c.roofed) k.roof(c.x, c.z, c.x + 1, c.z + 1, undefined, L.roof, Math.min(c.to, k.surface(c.x, c.z) - 0.6));
    }
    // Its walls, in bands, each sheet as long as the wall goes on alike.
    const T = 0.08;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      for (const c of cells.values()) {
        const face = (q = at(0.5, 0)) => {
          if (!q || at(q.x + a, q.z + b) || (v.joins && k.height(q.x + a, q.z + b) < q.y + 2)) return 0;
          const top = Math.min(q.roofed ? q.to : 99, k.surface(q.x, q.z), k.surface(q.x + a, q.z + b));
          return top > q.y + 0.4 ? q.y * 1000 + top : 0;
        };
        const f = face(c);
        const back = a ? at(c.x, c.z - 1) : at(c.x - 1, c.z);
        if (!f || (back && face(back) === f)) continue;
        let n = 1;
        while (face(at(c.x + (a ? 0 : n), c.z + (a ? n : 0))) === f) n++;
        const y = c.y;
        const top = f - y * 1000;
        for (let q = y; q < top - 0.05; q += 1) {
          const h = Math.min(1, top - q);
          const colour = L.wall[(Math.floor(q) + (hash(Math.floor(q), a + 2 * b, v.seed) > 0.7 ? 1 : 0)) & 3];
          k.deco(
            a ? T : n,
            h,
            a ? n : T,
            colour,
            a ? c.x + 0.5 + a * (0.5 - T / 2) : c.x + n / 2,
            q,
            a ? c.z + n / 2 : c.z + 0.5 + b * (0.5 - T / 2),
          );
        }
      }
    }
    // Vines over the mouths, to be walked through.
    for (const end of both) {
      if (v.vines === 2 || (v.vines === 1 && end < 0)) {
        const row = [...cells.values()].filter(c => c.roofed).sort((p, q) => end * (q.u - p.u))[0];
        if (!row) continue;
        for (const c of cells.values()) {
          if (c.roofed && Math.abs(c.u - row.u) < 0.8) {
            for (const s of both) {
              const l = (c.to - c.y) * (0.45 + 0.4 * hash(c.x, c.z, s + 5));
              k.veil(
                0.42,
                l,
                0.14,
                hash(c.x, c.z, s) > 0.5 ? '#4f8f3c' : '#6aa84a',
                c.x + 0.5 + s * 0.25,
                c.to - l,
                c.z + 0.5,
                { ry: Math.atan2(keys[1][2] - keys[0][2], keys[1][0] - keys[0][0]) + Math.PI / 2 },
              );
            }
          }
        }
      }
    }
    // What stands along the walls and hangs from the roof. The middle is always clear to walk.
    const inside = [...cells.values()].filter(c => c.roofed);
    const spot = (c: { x: number; z: number }, s: number) => hash(c.x, c.z, s + v.seed);
    for (const c of inside) {
      const edge = c.r - c.off;
      const wide = c.r > 3.2;
      const h = c.to - c.y;
      const X = c.x + 0.5;
      const Z = c.z + 0.5;
      if (v.look !== 'mine' && spot(c, 11) < 0.11 && edge > 0.6) {
        const l = Math.min(h - 2.2, 0.5 + 1.4 * spot(c, 12));
        if (l > 0.3) {
          k.deco(0.42, l * 0.45, 0.42, L.stone[0], X, c.to - l * 0.45, Z, { ry: spot(c, 13) });
          k.deco(0.26, l * 0.4, 0.26, L.stone[1], X, c.to - l * 0.8, Z, { ry: spot(c, 13) });
          k.deco(0.12, l * 0.3, 0.12, L.stone[1], X, c.to - l, Z);
        }
      }
      if (edge > 0.35 && edge < 1.5 && c.off > 1.35 && spot(c, 14) < (wide ? 0.13 : 0.05)) {
        const t = 0.7 + 0.5 * spot(c, 15);
        const up = wide ? 0.8 + 1.4 * spot(c, 16) : 0.7;
        k.off(t, up * 0.6, t, L.stone[2], X, c.y, Z);
        k.off(t * 0.62, up * 0.4, t * 0.62, L.stone[0], X, c.y + up * 0.6, Z);
      }
      // Pillars from floor to roof in the big chambers.
      if (
        wide &&
        c.off > 2 &&
        edge > 1.6 &&
        Math.abs(c.x) % 3 === 0 &&
        Math.abs(c.z) % 4 === 1 &&
        spot(c, 17) < 0.5 &&
        v.look !== 'mine'
      ) {
        k.off(1.1, h * 0.4, 1.1, L.stone[0], X, c.y, Z);
        k.off(0.75, h * 0.25, 0.75, L.stone[1], X, c.y + h * 0.4, Z);
        k.off(1.15, h * 0.35, 1.15, L.stone[0], X, c.y + h * 0.65, Z);
      }
    }
    // Light every few metres: crystals, mushrooms or lamps on the props.
    for (let u = 3, n = 0; u < all - 1.5; u += 5.5, n++) {
      const [x, y, z, w, h] = along(u);
      const [p, , q] = along(u + 0.5);
      const s = n % 2 ? 1 : -1;
      const l = Math.hypot(p - x, q - z) || 1;
      const nx = (-(q - z) / l) * s;
      const nz = ((p - x) / l) * s;
      const floor = Math.round(y * 2) / 2;
      const c = at(Math.floor(x), Math.floor(z));
      if (!c?.roofed) continue;
      let r = 0;
      while (r < w && at(Math.floor(x + nx * (r + 0.4)), Math.floor(z + nz * (r + 0.4)))) r += 0.2;
      r = Math.max(0.6, r - 0.45);
      const X = x + nx * r;
      const Z = z + nz * r;
      const base = at(Math.floor(X), Math.floor(Z))?.y ?? floor;
      if (v.look === 'mine') {
        // Props either side with a beam across, a lamp on it, and gold in the wall.
        const ax = Math.abs(p - x) > Math.abs(q - z);
        const t = w / 2 - 0.25;
        const top = Math.min(2.7, h - 0.2);
        for (const e of both) k.deco(0.3, top, 0.3, '#7a5233', ax ? x : x + e * t, floor, ax ? z + e * t : z);
        k.deco(ax ? 0.36 : w + 0.4, 0.32, ax ? w + 0.4 : 0.36, '#8f6240', x, floor + top - 0.1, z);
        k.deco(0.24, 0.3, 0.24, '#ffe28a', x, floor + top - 0.42, z, { glow: true });
        k.lamps.push({ x, y: floor + top - 0.6, z, i: 6 });
        for (let i = 0; i < 4; i++)
          k.deco(0.26, 0.2, 0.26, L.glow[i % 3], X + 0.35 * nx, base + 0.7 + 0.35 * i, Z + 0.35 * nz + (i % 2) * 0.3, {
            ry: i,
            rz: i,
          });
      } else if (v.look === 'glow') {
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + n;
          const m = i ? 0.55 : 1;
          const px = X + 0.45 * Math.cos(a) * (i ? 1 : 0);
          const pz = Z + 0.45 * Math.sin(a) * (i ? 1 : 0);
          const col = L.glow[(n + (i > 1 ? 1 : 0)) % 3];
          k.deco(0.18 * m, 1.1 * m, 0.18 * m, '#e8e4d6', px, base, pz);
          k.deco(0.95 * m, 0.24 * m, 0.95 * m, col, px, base + 1.05 * m, pz, { glow: true });
          k.deco(0.6 * m, 0.18 * m, 0.6 * m, col, px, base + 1.28 * m, pz, { glow: true });
        }
        k.lamps.push({ x: X - nx * 0.4, y: base + 0.9, z: Z - nz * 0.4, i: 6, halo: L.glow[n % 3] });
      } else {
        for (let i = 0; i < 4; i++) {
          const a = i * 1.7 + n;
          const g = i ? 0.35 + 0.4 * hash(n, i, 23) : 1.15;
          k.deco(
            0.26,
            g,
            0.26,
            L.glow[(n + i) % 3],
            X + 0.3 * Math.cos(a) * (i ? 1 : 0),
            base,
            Z + 0.3 * Math.sin(a) * (i ? 1 : 0),
            { rx: 0.3 * Math.cos(a) * (i ? 1 : 0), rz: -0.3 * Math.sin(a) * (i ? 1 : 0), glow: true },
          );
        }
        k.lamps.push({ x: X - nx * 0.5, y: base + 0.8, z: Z - nz * 0.5, i: 6, halo: L.glow[n % 3] });
      }
    }
    if (v.look === 'mine') {
      for (const s of both) {
        for (let u = 0.6; u < all - 0.6; u += 1) {
          const [x, y, z] = along(u);
          const [p, , q] = along(u + 0.5);
          const l = Math.hypot(p - x, q - z) || 1;
          const dx = (p - x) / l;
          const dz = (q - z) / l;
          const f = at(Math.floor(x), Math.floor(z))?.y ?? Math.round(y * 2) / 2;
          k.deco(1.04, 0.1, 0.1, '#6d7280', x - dz * s * 0.55, f + 0.06, z + dx * s * 0.55, {
            ry: -Math.atan2(dz, dx),
          });
          if (s > 0) k.deco(0.22, 0.07, 1.6, '#6f4c30', x, f, z, { ry: -Math.atan2(dz, dx) });
        }
      }
    }
  },
);

// Caves for a map whose land has hills: through the ice, behind a waterfall, along an old mine's workings. Each is a
// way from one place to another that shows only at its mouths.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { choice, data, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { type Column, type Key, SHEET, sheet, stalactite, toHalf, Way } from './way.ts';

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

type Look = keyof typeof LOOK;
type Options = { look: Look; seed: number; joins: number };

const PROP = '#7a5233';
const BEAM = '#8f6240';
const LAMP = '#ffe28a';

class Cave extends Way {
  readonly look: Look;
  readonly seed: number;
  /** It opens into whatever was dug before it. */
  readonly joins: boolean;

  constructor(k: Kit, keys: readonly Key[], { look, seed, joins }: Options) {
    super(k, keys);
    this.look = look;
    this.seed = seed;
    this.joins = !!joins;
    for (const [x, z] of this.near()) this.find(x, z);
    this.tidyRoofs();
  }

  get colours() {
    return LOOK[this.look];
  }

  /** How far a point is from the middle of the way, and how far along it that is. */
  private nearest(x: number, z: number) {
    const { keys, run } = this;
    let off = 99;
    let u = 0;
    for (let i = 1; i < keys.length; i++) {
      const [ax, , az] = keys[i - 1];
      const [bx, , bz] = keys[i];
      const dx = bx - ax;
      const dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const far = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (far < off) {
        off = far;
        u = run[i - 1] + t * (run[i] - run[i - 1]);
      }
    }
    return { off, u };
  }

  /** Digs out a column, if it is in the cave. */
  private find(x: number, z: number) {
    const { k } = this;
    const { off, u } = this.nearest(x + 0.5, z + 0.5);
    const [, y, , wide, high] = this.along(u);
    // Nothing dug by water has straight sides.
    const rough = this.look === 'mine' ? 0.4 : 1;
    const r = wide / 2 + this.wildness(u) * rough * (hash(Math.floor(x / 2), Math.floor(z / 2), this.seed) - 0.35);
    if (off > r) return;
    const floor = toHalf(y);
    const to = floor + Math.max(2.5, toHalf(high * (1 - 0.32 * (off / r) ** 2)));
    const top = k.surface(x, z);
    if (top <= floor || (this.joins && k.height(x, z) < floor + 1)) return;
    this.add({ x, z, y: floor, to, off, r, u, roofed: top - to >= 0.6 });
  }
}

function dig(cave: Cave) {
  const { floor, roof } = cave.colours;
  for (const c of cave.all()) cave.dig(c, floor[hash(c.x >> 1, c.z >> 1, 7) > 0.5 ? 1 : 0], roof);
}

/** Its walls, in bands. */
function walls(cave: Cave) {
  const { k } = cave;
  const colours = cave.colours.wall;
  // The floor and the top of a wall, in one number.
  const wallOf = (c: Column, i: number, j: number) => {
    if (cave.at(c.x + i, c.z + j)) return 0;
    if (cave.joins && k.height(c.x + i, c.z + j) < c.y + 2) return 0;
    const top = Math.min(c.roofed ? c.to : 99, k.surface(c.x, c.z), k.surface(c.x + i, c.z + j));
    return top > c.y + 0.4 ? c.y * 1000 + top : 0;
  };
  for (const wall of cave.walls(wallOf)) {
    const { c, i, j } = wall;
    const top = wall.wall - c.y * 1000;
    for (let y = c.y; y < top - 0.05; y += 1) {
      const odd = hash(Math.floor(y), i + 2 * j, cave.seed) > 0.7 ? 1 : 0;
      sheet(k, wall, y, Math.min(1, top - y), SHEET, colours[(Math.floor(y) + odd) & 3]);
    }
  }
}

/** Vines over a mouth, the first of it with `end` -1 and the last with 1, to be walked through. */
function vines(cave: Cave, end: number) {
  const { k, keys } = cave;
  const across = Math.atan2(keys[1][2] - keys[0][2], keys[1][0] - keys[0][0]) + Math.PI / 2;
  for (const c of cave.mouth(end, 0.8)) {
    for (const side of both) {
      const l = (c.to - c.y) * (0.45 + 0.4 * hash(c.x, c.z, side + 5));
      const colour = hash(c.x, c.z, side) > 0.5 ? '#4f8f3c' : '#6aa84a';
      k.veil(0.42, l, 0.14, colour, c.x + 0.5 + side * 0.25, c.to - l, c.z + 0.5, { ry: across });
    }
  }
}

/** What stands along the walls and hangs from the roof. The middle is always clear to walk. */
function stones(cave: Cave) {
  const { k } = cave;
  const { stone } = cave.colours;
  const natural = cave.look !== 'mine';
  for (const c of cave.all()) {
    if (!c.roofed) continue;
    const chance = (n: number) => hash(c.x, c.z, n + cave.seed);
    const edge = c.r - c.off;
    const chamber = c.r > 3.2;
    const h = c.to - c.y;
    const x = c.x + 0.5;
    const z = c.z + 0.5;
    if (natural && chance(11) < 0.11) stalactite(k, c, stone, chance);
    if (edge > 0.35 && edge < 1.5 && c.off > 1.35 && chance(14) < (chamber ? 0.13 : 0.05)) {
      const w = 0.7 + 0.5 * chance(15);
      const up = chamber ? 0.8 + 1.4 * chance(16) : 0.7;
      k.off(w, up * 0.6, w, stone[2], x, c.y, z);
      k.off(w * 0.62, up * 0.4, w * 0.62, stone[0], x, c.y + up * 0.6, z);
    }
    // Pillars from floor to roof in the big chambers.
    const onGrid = Math.abs(c.x) % 3 === 0 && Math.abs(c.z) % 4 === 1;
    if (natural && chamber && c.off > 2 && edge > 1.6 && onGrid && chance(17) < 0.5) {
      k.off(1.1, h * 0.4, 1.1, stone[0], x, c.y, z);
      k.off(0.75, h * 0.25, 0.75, stone[1], x, c.y + h * 0.4, z);
      k.off(1.15, h * 0.35, 1.15, stone[0], x, c.y + h * 0.65, z);
    }
  }
}

/** Somewhere to put a light: the `n`th, by the wall at `x`, `z`, with `nx`, `nz` the way to that wall. */
type Spot = { n: number; x: number; z: number; floor: number; nx: number; nz: number };

/** Light every few metres: crystals, mushrooms or lamps on the props. */
function lights(cave: Cave) {
  for (let u = 3, n = 0; u < cave.length - 1.5; u += 5.5, n++) {
    const [x, y, z, wide, high] = cave.along(u);
    if (!cave.under(x, z)?.roofed) continue;
    const floor = toHalf(y);
    const side = n % 2 ? 1 : -1;
    const { dx, dz, alongX } = cave.heading(u, x, z);
    const nx = -dz * side;
    const nz = dx * side;
    const r = Math.max(0.6, cave.outToWall(x, z, nx, nz, wide) - 0.45);
    const [atX, atZ] = [x + nx * r, z + nz * r];
    const spot = { n, x: atX, z: atZ, floor: cave.under(atX, atZ)?.y ?? floor, nx, nz };
    if (cave.look === 'mine') {
      prop(cave, { x, z, floor, wide, top: Math.min(2.7, high - 0.2), alongX });
      gold(cave, spot);
    } else if (cave.look === 'glow') mushrooms(cave, spot);
    else crystals(cave, spot);
  }
}

type Prop = { x: number; z: number; floor: number; wide: number; top: number; alongX: boolean };
/** Props either side with a beam across, and a lamp on it. */
function prop({ k }: Cave, { x, z, floor, wide, top, alongX }: Prop) {
  const out = wide / 2 - 0.25;
  for (const e of both) k.deco(0.3, top, 0.3, PROP, alongX ? x : x + e * out, floor, alongX ? z + e * out : z);
  k.deco(alongX ? 0.36 : wide + 0.4, 0.32, alongX ? wide + 0.4 : 0.36, BEAM, x, floor + top - 0.1, z);
  k.deco(0.24, 0.3, 0.24, LAMP, x, floor + top - 0.39, z, { glow: true });
  k.lamps.push({ x, y: floor + top - 0.6, z, i: 6 });
}

/** Gold in the wall. */
function gold(cave: Cave, { x, z, nx, nz }: Spot) {
  // Follow the normal to the last open cell. The rock face runs along its edge, even on a bend.
  let c = cave.under(x, z);
  for (let d = 0.1; d <= 1; d += 0.1) {
    const next = cave.under(x + nx * d, z + nz * d);
    if (!next) break;
    c = next;
  }
  if (!c) return;
  for (const [i, j] of [
    [Math.sign(nx), 0],
    [0, Math.sign(nz)],
  ]) {
    if (cave.at(c.x + i, c.z + j)) continue;
    for (let n = 0; n < 4; n++) {
      const u = n % 2 ? 0.15 : -0.15;
      const X = c.x + 0.5 + i * (0.5 - SHEET) + j * u;
      const Z = c.z + 0.5 + j * (0.5 - SHEET) + i * u;
      cave.k.deco(0.26, 0.2, 0.26, cave.colours.glow[n % 3], X, c.y + 0.7 + 0.35 * n, Z, { ry: n, rz: n });
    }
    return;
  }
}

function mushrooms(cave: Cave, { n, x, z, floor, nx, nz }: Spot) {
  const {
    k,
    colours: { glow },
  } = cave;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + n;
    const size = i ? 0.55 : 1;
    const px = x + 0.45 * Math.cos(a) * (i ? 1 : 0);
    const pz = z + 0.45 * Math.sin(a) * (i ? 1 : 0);
    const base = cave.under(px, pz)?.y ?? floor;
    const colour = glow[(n + (i > 1 ? 1 : 0)) % 3];
    k.deco(0.18 * size, 1.1 * size, 0.18 * size, '#e8e4d6', px, base, pz);
    k.deco(0.95 * size, 0.24 * size, 0.95 * size, colour, px, base + 1.05 * size, pz, { glow: true });
    k.deco(0.6 * size, 0.18 * size, 0.6 * size, colour, px, base + 1.28 * size, pz, { glow: true });
  }
  k.lamps.push({ x: x - nx * 0.4, y: floor + 0.9, z: z - nz * 0.4, i: 6, halo: glow[n % 3] });
}

function crystals({ k, colours: { glow } }: Cave, { n, x, z, floor, nx, nz }: Spot) {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + n;
    const h = i ? 0.35 + 0.4 * hash(n, i, 23) : 1.15;
    const out = i ? 1 : 0;
    k.deco(0.26, h, 0.26, glow[(n + i) % 3], x + 0.3 * Math.cos(a) * out, floor, z + 0.3 * Math.sin(a) * out, {
      rx: 0.3 * Math.cos(a) * out,
      rz: -0.3 * Math.sin(a) * out,
      glow: true,
    });
  }
  k.lamps.push({ x: x - nx * 0.5, y: floor + 0.8, z: z - nz * 0.5, i: 6, halo: glow[n % 3] });
}

/** Rails down a mine, for its carts. */
function rails(cave: Cave) {
  for (const side of both) {
    for (let u = 0.6; u < cave.length - 0.6; u += 1) {
      const [x, y, z] = cave.along(u);
      const { dx, dz } = cave.heading(u, x, z);
      const floor = cave.under(x, z)?.y ?? toHalf(y);
      const turn = { ry: -Math.atan2(dz, dx) };
      cave.k.deco(1.04, 0.1, 0.1, '#6d7280', x - dz * side * 0.55, floor + 0.06, z + dx * side * 0.55, turn);
      if (side > 0) cave.k.deco(0.22, 0.07, 1.6, '#6f4c30', x, floor, z, turn);
    }
  }
}

/**
 * A cave from mouth to mouth. Where the hill isn't thick enough to roof it, it is a cutting. One that `joins` opens into
 * whatever was dug before it. What stands along its walls is there to hide behind. `vines` are over how many of its
 * mouths, the first of them first.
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
    if (v.keys.length < 2) return;
    const cave = new Cave(k, v.keys as unknown as Key[], v);
    dig(cave);
    walls(cave);
    if (v.vines === 2 || v.vines === 1) vines(cave, -1);
    if (v.vines === 2) vines(cave, 1);
    stones(cave);
    lights(cave);
    if (cave.look === 'mine') rails(cave);
  },
);

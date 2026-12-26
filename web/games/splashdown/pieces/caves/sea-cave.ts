// A cave under water, dug into the land or the bed of the sea.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { data, num } from '../../../../engine/pieces/piece.ts';
import { home } from '../homes.ts';
import { piece } from '../piece.ts';
import { anemone, LOOKS, lump, pick, type Place, shell, starfish, tubes, tuft, urchin } from '../reef.ts';
import { type Column, type Key, SHEET, sheet, stalactite, toHalf, Way } from './way.ts';

const FLOOR = ['#7f9299', '#8d9d9f'];
const WALL = ['#4b6673', '#587583', '#405a67', '#648290'];
const DRY = ['#6d7d86', '#7a8a92', '#606f79', '#87969d'];
const ROOF = '#3c5561';
const STONE = ['#6b8592', '#7d97a3', '#597380'];
const GLOW = ['#5cf2ff', '#7dffc6', '#ff7ae4', '#ffd36b'];
const SALT = '#d5ebe6';
/** The edge of a beach, and its sand above the water and under it. */
const BEACH_EDGE = '#bfae84';
const DRY_SAND = '#e8d8a6';
const WET_SAND = '#cfc190';
/** How much of a chamber a place has to be for there to be air in it. */
const AIRY = 0.45;

/** `airy` where there is air over the water, and `beach` where there is somewhere to climb out. */
type Cell = Column & { airy: boolean; beach: boolean };
type Rectangle = [x0: number, z0: number, x1: number, z1: number];

class SeaCave extends Way<Cell> {
  readonly sea: number;
  readonly seed: number;
  /** How high its beaches are where they are dry. */
  readonly shore: number;
  /** Which side of the way they are on. */
  readonly beachSide: number;

  constructor(k: Kit, keys: readonly Key[], sea: number, seed: number) {
    super(k, keys);
    this.sea = sea;
    this.seed = seed;
    this.shore = Math.ceil((sea + 0.25) * 2) / 2;
    this.beachSide = hash(seed, 3, 271) < 0.5 ? 1 : -1;
    for (const [x, z] of this.near()) this.find(x, z);
    this.tidyRoofs();
  }

  chance(c: { x: number; z: number }, n: number) {
    return hash(c.x, c.z, n + this.seed);
  }

  /** How far a point is from the middle of the way, how far along it that is, and how far to the beach's side. */
  private nearest(x: number, z: number) {
    const { keys, run } = this;
    let off = 99;
    let u = 0;
    let across = 0;
    for (let i = 1; i < keys.length; i++) {
      const [ax, , az] = keys[i - 1];
      const [bx, , bz] = keys[i];
      const dx = bx - ax;
      const dz = bz - az;
      const l = Math.hypot(dx, dz) || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (l * l)));
      const far = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (far < off) {
        off = far;
        u = run[i - 1] + t * l;
        across = (((x - ax) * dz - (z - az) * dx) / l) * this.beachSide;
      }
    }
    return { off, u, across };
  }

  /** Digs out a column, if it is in the cave. */
  private find(x: number, z: number) {
    const { sea, shore } = this;
    const { off, u, across } = this.nearest(x + 0.5, z + 0.5);
    const [, y, , wide, high, air] = this.along(u);
    const r = wide / 2 + this.wildness(u) * (hash(Math.floor(x / 2), Math.floor(z / 2), this.seed) - 0.35);
    if (off > r) return;
    const top = this.k.surface(x, z);
    const airy = air > AIRY;
    let floor = toHalf(y);
    let beach = false;
    // The beach shelves up out of the water to the wall on one side. The middle and the other side are left deep, to
    // swim by.
    if (airy) {
      const up = shore - Math.max(0, Math.round(wide / 2 - 1.6 - across)) * 0.5;
      beach = up > floor && up > sea - 1.3 && across > 1.1;
      if (beach) floor = up;
    }
    if (top <= floor) return;
    let to = floor + Math.max(2.5, toHalf(high * (1 - 0.32 * (off / r) ** 2)));
    if (airy)
      to = Math.max(to, shore + 2.3, Math.min(top - 0.6, shore + 2.5 + Math.round(3.2 * (1 - (off / r) ** 2)) / 2));
    this.add({ x, z, y: floor, to, off, r, u, roofed: top - to > 0.59, airy, beach });
  }
}

/** The smallest rectangle round some columns. */
function round(cells: readonly Cell[]): Rectangle {
  const xs = cells.map(c => c.x);
  const zs = cells.map(c => c.z);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs) + 1, Math.max(...zs) + 1];
}

/** Those columns in rows from west to east, each as long as it goes on. */
function rows(cells: readonly Cell[]) {
  const has = (x: number, z: number) => cells.some(c => c.x === x && c.z === z);
  return cells
    .filter(c => !has(c.x - 1, c.z))
    .map((c): Rectangle => {
      let n = 1;
      while (has(c.x + n, c.z)) n++;
      return [c.x, c.z, c.x + n, c.z + 1];
    });
}

/**
 * Under the bed the sea is over it already. Under the land it needs water of its own, in a rectangle for each stretch,
 * so long as nobody else's cellar would be flooded by it.
 */
function pour(cave: SeaCave) {
  const { k, sea } = cave;
  const underLand = (x: number, z: number) => k.surface(x, z) > sea;
  const wouldFlood = ([x0, z0, x1, z1]: Rectangle) => {
    for (let x = x0; x < x1; x++) {
      for (let z = z0; z < z1; z++) {
        if (!cave.at(x, z) && underLand(x, z) && k.height(x, z) < sea) return true;
      }
    }
    return false;
  };
  const stretches = new Map<number, Cell[]>();
  for (const c of cave.all()) {
    if (c.y >= sea || !underLand(c.x, c.z)) continue;
    const n = Math.floor(c.u / 11);
    const stretch = stretches.get(n);
    if (stretch) stretch.push(c);
    else stretches.set(n, [c]);
  }
  const pours = [...stretches.values()].flatMap(cells => {
    const whole = round(cells);
    return wouldFlood(whole) ? rows(cells) : [whole];
  });
  for (const [x0, z0, x1, z1] of pours) k.water(x0, z0, x1, z1, sea);
}

function floorColour({ sea }: SeaCave, c: Cell) {
  if (c.beach) return c.y > sea - 0.6 ? DRY_SAND : WET_SAND;
  return FLOOR[hash(c.x >> 1, c.z >> 1, 7) > 0.5 ? 1 : 0];
}

/** Its walls, in bands, paler where they are dry and with a line of salt where the water stands. */
function walls(cave: SeaCave) {
  const { k, sea, seed } = cave;
  // The floor and the top of a wall, in one number. Both may be below 0, though the whole of it may not.
  const wallOf = (c: Cell, i: number, j: number) => {
    const next = cave.at(c.x + i, c.z + j);
    if (next && next.y <= c.y) return 0;
    const top = next ? next.y : Math.min(c.roofed ? c.to : 99, k.surface(c.x, c.z), k.surface(c.x + i, c.z + j));
    return top > c.y + 0.4 ? (c.y + 500) * 1000 + top + 100 : 0;
  };
  for (const wall of cave.walls(wallOf)) {
    const { c, i, j } = wall;
    const top = wall.wall - (c.y + 500) * 1000 - 100;
    const step = cave.at(c.x + i, c.z + j)?.beach;
    for (let y = c.y; y < top - 0.05; y += 1) {
      const course = Math.floor(y);
      const odd = hash(course, i + 2 * j, seed) > 0.7 ? 1 : 0;
      const stone = (c.airy && y > sea ? DRY : WALL)[(((course + odd) % 4) + 4) % 4];
      sheet(k, wall, y, Math.min(1, top - y), SHEET, step && top - y < 1 ? BEACH_EDGE : stone);
    }
    if (c.airy && c.y < sea - 0.2 && top > sea + 0.3) sheet(k, wall, sea - 0.02, 0.12, SHEET + 0.03, SALT);
  }
}

/** Weed over a mouth, to be swum through. */
function weedOver(cave: SeaCave, end: number) {
  for (const c of cave.mouth(end, 0.9)) {
    for (const side of both) {
      const l = (c.to - c.y) * (0.25 + 0.4 * hash(c.x, c.z, side + 5));
      const colour = hash(c.x, c.z, side) > 0.5 ? '#3f9a62' : '#7fb04a';
      cave.k.veil(0.36, l, 0.1, colour, c.x + 0.5 + side * 0.25, cave.underRoof(c) - l, c.z + 0.5, {
        ry: cave.chance(c, side) * 3,
        breeze: [0.9, 0],
      });
    }
  }
}

/** Threads of light hanging over the water in a chamber, as glow-worms do. */
function glowWorms(cave: SeaCave, c: Cell) {
  for (let i = 0; i < 2; i++) {
    const l = 0.15 + 0.6 * cave.chance(c, 19 + i);
    const x = c.x + 0.5 + 0.8 * (cave.chance(c, 21 + i) - 0.5);
    const z = c.z + 0.5 + 0.8 * (cave.chance(c, 23 + i) - 0.5);
    cave.k.deco(0.025, l, 0.025, '#9fd8e6', x, c.to - l, z);
    cave.k.deco(0.07, 0.07, 0.07, i ? '#a8fff0' : '#7fe6ff', x, c.to - l - 0.05, z, { glow: true });
  }
}

/** Whatever grows on the floor there, if anything does. */
function growth(cave: SeaCave, c: Cell) {
  const { k } = cave;
  const place: Place = {
    x: c.x + 0.5,
    z: c.z + 0.5,
    g: c.y,
    s: 0.55 + 0.35 * cave.chance(c, 15),
    c: pick(LOOKS.deep.coral, cave.chance(c, 16)),
    r: n => cave.chance(c, 100 + n),
  };
  const what = cave.chance(c, 14);
  if (c.off > 1.35 && c.r - c.off > 0.35 && what < 0.07) {
    const size = 0.9 * place.s + 0.3;
    const crust = LOOKS.deep.crust[Math.floor(what * 40) % 3];
    lump(k, size, 0.9, size, place.x, c.y - 0.1, place.z, STONE[2], crust);
  } else if (what < 0.13) anemone(k, place, { glow: true });
  else if (what < 0.18) tubes(k, { ...place, s: 0.8 }, { glow: true }, 4);
  else if (what < 0.24) tuft(k, place, LOOKS.deep.weed);
  else if (what < 0.27) urchin(k, place, '#5a4bb0');
  else if (what < 0.3) starfish(k, place.x, c.y, place.z, 0.6, place.c, what * 90);
}

/** Something to see by every few metres, on one side and then the other, brightest in the chambers. */
function lights(cave: SeaCave) {
  const { k, seed } = cave;
  for (let u = 2.4, n = 0; u < cave.length - 1; u += 4.6, n++) {
    const [x, , z, wide, , air] = cave.along(u);
    const c = cave.under(x, z);
    if (!c?.roofed) continue;
    const chamber = air > AIRY;
    // In a chamber, across the water from the beach.
    const turn = n % 2 ? 1 : -1;
    const side = chamber ? cave.beachSide * -1 : turn;
    const { dx, dz } = cave.heading(u, x, z);
    const nx = -dz * side;
    const nz = dx * side;
    const r = Math.max(0.6, cave.outToWall(x, z, nx, nz, wide) - 0.5);
    const atX = x + nx * r;
    const atZ = z + nz * r;
    const base = cave.under(atX, atZ)?.y ?? c.y;
    const tint = GLOW[(n + seed) % 4];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.7 + n;
      const h = i ? 0.35 + 0.5 * hash(n, i, 23) : 1.3;
      const out = i ? 0.34 : 0;
      const gx = atX + out * Math.cos(a);
      const gz = atZ + out * Math.sin(a);
      const foot = (cave.under(gx, gz)?.y ?? base) - 0.05;
      k.deco(0.26, h, 0.26, i % 2 ? tint : GLOW[(n + seed + 1) % 4], gx, foot, gz, {
        rx: out * Math.cos(a),
        rz: -out * Math.sin(a),
        glow: true,
      });
    }
    k.lamps.push({ x: atX - nx * 0.6, y: base + 1, z: atZ - nz * 0.6, i: chamber ? 10 : 7, halo: tint });
    if (chamber) k.lamps.push({ x, y: cave.shore + 2.4, z, i: 8, halo: '#9ff2ff' });
    if (n % 2) home(k, 'cave', Math.max(2, wide - 1.5), 2.4, Math.max(2, wide - 1.5), x, c.y, z);
  }
}

/** On the beaches: driftwood, shells and what the tide left. */
function tideline(cave: SeaCave) {
  const { k } = cave;
  const dry = [...cave.all()].filter(c => c.roofed && c.beach && c.y >= cave.shore);
  dry.forEach((c, i) => {
    const what = cave.chance(c, 31);
    const place: Place = {
      x: c.x + 0.5,
      z: c.z + 0.5,
      g: c.y,
      s: 0.8,
      c: pick(LOOKS.bright.coral, cave.chance(c, 32)),
      r: n => cave.chance(c, 130 + n),
    };
    if (what < 0.12) shell(k, place, place.c);
    else if (what < 0.18) starfish(k, place.x, place.g, place.z, 0.6, place.c, what * 50);
    else if (i === Math.floor(dry.length / 2)) {
      k.deco(1.9, 0.2, 0.24, '#a98f6d', place.x, place.g, place.z, { ry: 0.5, rz: 0.03 });
      k.deco(0.9, 0.14, 0.16, '#947a5a', place.x + 0.3, place.g + 0.12, place.z + 0.1, { ry: 1.5, rz: 0.2 });
    }
  });
}

/**
 * A cave under water from mouth to mouth. Any of its `keys` with a 1 after the rest is a chamber whose roof is raised
 * clear of the water, so there is air from `sea` up, with a beach along one side to climb out on. `sea` is how high the
 * sea stands, by the same measure as the keys. It brings its own water.
 */
piece(
  'Underground',
  'underground',
  'Sea cave',
  { keys: data(), sea: num(-0.6, -20, 20), seed: num(1, 0, 99, 1) },
  (k, { keys: given, sea, seed }) => {
    const keys = (given as unknown as Key[]).map((q): Key => [q[0], q[1], q[2], q[3], q[4], q[5] ? 1 : 0]);
    if (keys.length < 2) return;
    const cave = new SeaCave(k, keys, sea, seed);
    pour(cave);
    for (const c of cave.all()) cave.dig(c, floorColour(cave, c), ROOF);
    walls(cave);
    for (const end of both) weedOver(cave, end);
    for (const c of cave.all()) {
      if (!c.roofed) continue;
      if (cave.chance(c, 11) < 0.12) stalactite(k, c, STONE, n => cave.chance(c, n));
      if (c.airy && cave.chance(c, 18) < 0.55) glowWorms(cave, c);
      if (!c.beach && c.r - c.off <= 1.6) growth(cave, c);
    }
    lights(cave);
    tideline(cave);
  },
);

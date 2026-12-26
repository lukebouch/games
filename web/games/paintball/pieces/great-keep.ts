// The great keep of Castle Creek: an undercroft, a hall over it, a roof walk, and two towers.
import {
  type Axis,
  C,
  FACING,
  type Flags,
  type Kit,
  OUT,
  type Opening,
  type Rect,
  type Side,
  cut,
} from '../../../engine/kit.ts';
import {
  BLAZE,
  BOARD,
  BRONZE,
  CLOTH,
  FLAME,
  FLOOR,
  GILT,
  GOLD,
  GREEN,
  INK,
  IRON,
  OAK,
  STONE,
  STONE2,
  TRIM,
  VELVET,
  carvedDuck,
  feast,
} from '../../../engine/pieces/court.ts';
import { barrel, both, glow } from '../../../engine/pieces/parts.ts';
import { colour } from '../../../engine/pieces/piece.ts';
import { JADE, JADE_LIGHT, banner, duck } from './heraldry.ts';
import { piece } from './piece.ts';

/** The floors of the hall, the roof walk and the tower's crown, and the top of the belfry's walls. */
const HALL = 4.3;
const WALK = 9.4;
const CROWN = 12.4;
const BELFRY = 16;
/** The height of the undercroft's walls. */
const STOREY = HALL - 0.35;
const BODY: Rect = [-9, -6, 9, 6];
/** The bell tower's square, on the northeast corner. The twin tower is its half turn. */
const TOWER: Rect = [6.3, -8.7, 11.7, -3.3];
/**
 * The great stair's opening in the hall floor, by the east door. The bottom tread stops short of the wall so there is
 * room to turn.
 */
const STAIR: Rect = [3.6, 1.4, 6.6, 3];
const [STAIR_HEAD, STAIR_NORTH, STAIR_EDGE, STAIR_SOUTH] = STAIR;
/** Where the treads start climbing. */
const STAIR_FOOT = STAIR_EDGE + 0.25;
const STAIR_MIDDLE = (STAIR_NORTH + STAIR_SOUTH) / 2;
/** Every stair climbs in eighths of the undercroft. */
const RISE = HALL / 8;
const IVY = '#527346';
const STEEL = '#c9ced6';

const flip = ([a, b, c, d]: Rect, s: number): Rect => (s > 0 ? [a, b, c, d] : [-c, -d, -a, -b]);
const slit = (at: number): Opening => [at, 0.6, 1.3, 2.9];
const tall = (at: number, w = 1.3): Opening => [at, w, 1, 3.9];
const gate = (at: number, w = 2.4): Opening => [at, w, 0, 3];

/** A stretch of a face: the axis it runs along, how far across that it lies, and where it starts and ends. */
type Run = readonly [ax: Axis, at: number, from: number, to: number];
type Face = readonly [...Run, out: number];

/**
 * Teeth spaced evenly along a wall, about `every` apart with one at each end, so that a half turn puts them where they
 * were.
 */
function teeth(k: Kit, ax: Axis, x: number, z: number, l: number, y: number, c: string, h = 1, every = 1.9) {
  const n = Math.max(1, Math.round((l - 1) / every));
  k.merlons(ax, x, z, l, y, c, [], 0.4, 1, (l - 1) / n, h);
}
/**
 * One side of a half turn: the northeast half as it is, the southwest turned. Solids are the same in both, and
 * decoration tells them apart.
 */
class Half {
  readonly k: Kit;
  /** 1 for the half with the bell tower, -1 for the other. */
  readonly s: number;
  readonly walls: string;
  constructor(k: Kit, s: number, walls: string) {
    this.k = k;
    this.s = s;
    this.walls = walls;
  }
  get bell() {
    return this.s > 0;
  }
  /** Where a place along x or z in the northeast half is in this one. */
  at(n: number) {
    return this.s * n;
  }
  side(d: Side): Side {
    return this.bell ? d : FACING[d];
  }

  /**
   * A wall whose openings are placed along the axis from 0. The tall ones get round heads; windows that tall are glazed
   * at the top, lit from within, above everybody's head.
   */
  wall([ax, at, from, to]: Run, y: number, h: number, openings: Opening[], t = 0.6) {
    const { k, walls } = this;
    const v = this.at(at);
    const a = this.at(from);
    const b = this.at(to);
    const middle = (a + b) / 2;
    const turned = openings.map(([o, w, y0, y1]): Opening => [this.at(o), w, y0, y1]);
    const put = (u: number, w: number, y0: number, height: number, d: number, c: string, f: Flags = {}) =>
      ax === 'x' ? k.deco(w, height, d, c, u, y0, v, f) : k.deco(d, height, w, c, v, y0, u, f);
    k.wall(
      ax,
      ax === 'x' ? middle : v,
      ax === 'x' ? v : middle,
      Math.abs(b - a),
      h,
      turned.map(([o, w, y0, y1]): Opening => [o - middle, w, y0, y1]),
      walls,
      y,
      t,
      TRIM,
    );
    const slant: Flags = ax === 'x' ? { rz: Math.PI / 4 } : { rx: Math.PI / 4 };
    for (const [o, w, y0, y1] of turned) {
      if (y1 - y0 <= 1.6) continue;
      for (const e of both) put(o + (e * w) / 2, 0.5, y + y1 - 0.25, 0.5, t - 0.04, walls, slant);
      if (!y0) continue;
      put(o, w, y + y1 - 0.9, 0.1, t - 0.1, TRIM);
      put(o, w, y + y1 - 0.8, 0.8, 0.06, '#ffd98a', glow);
    }
  }

  /** A band along a face, `d` deep. It looks `out`, and runs on round the corners if it does. */
  band([ax, at, from, to]: Run, out: number, y: number, h: number, d: number, c: string) {
    const v = this.at(at);
    const a = this.at(from);
    const b = this.at(to);
    const middle = (a + b) / 2;
    const l = Math.abs(b - a) + (out ? 2 * d : 0);
    const across = v + (this.s * out * d) / 2;
    if (ax === 'x') this.k.deco(l, h, d, c, middle, y, across);
    else this.k.deco(d, h, l, c, across, y, middle);
  }
}

/** The long side and the end of the body, and the tower round its corner, which opens into both floors. */
function walls(half: Half) {
  const { k } = half;
  const X = (n: number) => half.at(n);
  for (const [y, h] of [
    [0, STOREY],
    [HALL, WALK - HALL - 0.35],
  ]) {
    const up = y > 0;
    half.wall(
      ['x', -5.7, -9, 6.8],
      y,
      h,
      up ? [tall(-7), tall(-4.4), tall(4.4)] : [gate(-4, 2.2), slit(-7), slit(3.6)],
    );
    half.wall(['z', 8.7, -3.3, 5.4], y, h, up ? [gate(0), tall(3.2)] : [gate(0)]);
    half.wall(['x', -8.45, 6.3, 11.7], y, h, up ? [tall(9, 1.1)] : [], 0.5);
    half.wall(['z', 11.45, -8.2, -3.3], y, h, up ? [tall(-5.8, 1.1)] : [], 0.5);
    half.wall(['z', 6.55, -8.2, -6], y, h, [], 0.5);
    half.wall(['x', -3.55, 8.4, 11.2], y, h, up ? [tall(9.8, 1)] : [], 0.5);
  }
  // Arrow slits in the tower's foot, drawn only.
  k.deco(0.3, 1.4, 0.04, INK, X(9), 1.4, X(-8.72));
  k.deco(0.04, 1.4, 0.3, INK, X(11.72), 1.4, X(-5.8));
  k.deco(0.3, 1.4, 0.04, INK, X(9.8), 1.4, X(-3.28));
  // The tower's lookout over the roof walk, with a door onto it from each side.
  const h = CROWN - WALK;
  half.wall(['x', -8.45, 6.3, 11.7], WALK, h, [[9, 1.4, 0.9, 2.3]], 0.5);
  half.wall(['z', 11.45, -8.2, -3.3], WALK, h, [[-6, 1.4, 0.9, 2.3]], 0.5);
  half.wall(['z', 6.55, -8.2, -3.8], WALK, h, [[-4.9, 1.3, 0, 2.3]], 0.5);
  half.wall(['x', -3.55, 6.3, 11.2], WALK, h, [[7.6, 1.3, 0, 2.3]], 0.5);
}

/** Up the tower: stairs along its far wall to the hall, then a ladder to the lookout. */
function towerStairs(half: Half) {
  const { k } = half;
  const X = (n: number) => half.at(n);
  const S = (d: Side) => half.side(d);
  // Turn on a square landing. A straight flight here leaves the first tread against the wall.
  k.stairs(X(10.5), 0, X(-5.8), 1.4, 3, S('n'), STONE2, RISE, 0.4);
  k.box(3, 4 * RISE, 1.4, STONE2, X(9.7), 0, X(-7.5));
  k.stairs(X(9.6), 4 * RISE, X(-7.5), 1.4, 4, S('w'), STONE2, RISE, 0.4);
  // Pale nosings pick out the turn in the shadow of the landing.
  for (let i = 0; i < 4; i++) k.deco(1.4, 0.06, 0.08, TRIM, X(10.5), (i + 1) * RISE - 0.05, X(-5.62 - i * 0.4));
  for (let i = 0; i < 4; i++) k.deco(0.08, 0.06, 1.4, TRIM, X(9.78 - i * 0.4), (i + 5) * RISE - 0.05, X(-7.5));
  k.rail('x', X(9.7), HALL, X(-6.72), 3, [], 0.8, GREEN);
  k.deco(3, 0.08, 0.22, GOLD, X(9.7), HALL + 0.8, X(-6.72));
  k.ladder(X(9.8), X(-5), HALL, WALK, S('s'));
  k.bracket(X(11.2), 3.2, X(-5.1), S('w'));
  k.bracket(X(11.2), WALK + 2, X(-7.4), S('w'));
  k.bracket(X(11.2), HALL + 2.6, X(-4.6), S('w'));
}

/**
 * The great stair: broad steps from beside the door up into the hall, with a green runner rodded in gold. The hall
 * floor is the eighth tread. Leave a turning space by the door and keep every rise on its own half-metre navigation
 * cell.
 */
function greatStair(half: Half) {
  const { k } = half;
  const X = (n: number) => half.at(n);
  const run = (STAIR_FOOT - STAIR_HEAD) / 7;
  const w = STAIR_SOUTH - STAIR_NORTH;
  const z = X(STAIR_MIDDLE);
  k.stairs(X(STAIR_FOOT - run / 2), 0, z, w, 7, half.side('w'), STONE2, RISE, run);
  k.deco(0.1, RISE, w, STONE2, X(STAIR_HEAD - 0.05), HALL - RISE, z);
  for (let n = 0; n < 7; n++) {
    const u = STAIR_FOOT - (n + 0.5) * run;
    const h = (n + 1) * RISE;
    k.deco(run, 0.03, 1.1, GREEN, X(u), h, z);
    k.deco(0.03, RISE, 1.1, GREEN, X(u + run / 2 + 0.015), h - RISE, z);
    k.deco(0.05, 0.05, 1.24, GOLD, X(u + run / 2 + 0.04), h - RISE, z);
    // From the fourth step a balustrade you can see and shoot through, so the first steps are open to come at from the
    // door.
    if (n >= 3) {
      k.barrier(run, 1, 0.1, X(u), h, X(STAIR_NORTH + 0.05));
      k.deco(0.1, 0.9, 0.1, TRIM, X(u), h, X(STAIR_NORTH + 0.05));
    }
  }
  k.deco(0.03, RISE, 1.1, GREEN, X(STAIR_HEAD + 0.015), HALL - RISE, z);
  k.deco(0.05, 0.05, 1.24, GOLD, X(STAIR_HEAD + 0.04), HALL - RISE, z);
  handrail(half, run);
  stairhead(half);
}

/** The great stair's oak handrail slopes as the stair does, from a newel capped in gold. */
function handrail({ k, s, walls }: Half, run: number) {
  const X = (n: number) => s * n;
  const foot = STAIR_FOOT - 3 * run;
  const head = STAIR_HEAD + 0.4;
  const low = 4 * RISE + 0.95;
  const l = foot - STAIR_HEAD - 0.4;
  const slope = (HALL + 0.95 - low) / l;
  k.deco(
    Math.hypot(l, l * slope),
    0.1,
    0.12,
    OAK,
    X((head + foot) / 2),
    (low + HALL + 0.95) / 2 - 0.05,
    X(STAIR_NORTH + 0.05),
    { rz: -s * Math.atan(slope) },
  );
  k.off(0.44, low + 0.1, 0.44, walls, X(foot + 0.2), 0, X(STAIR_NORTH - 0.14));
  k.deco(0.54, 0.1, 0.54, TRIM, X(foot + 0.2), low + 0.1, X(STAIR_NORTH - 0.14));
  k.deco(0.24, 0.24, 0.24, GOLD, X(foot + 0.2), low + 0.2, X(STAIR_NORTH - 0.14));
}

/** Round the great stair's top, a parapet to fight from, newels capped in gold, and a lantern to light the way up. */
function stairhead(half: Half) {
  const { k, walls } = half;
  const X = (n: number) => half.at(n);
  const l = STAIR_EDGE - STAIR_HEAD;
  const middle = (STAIR_HEAD + STAIR_EDGE) / 2;
  const sides = [STAIR_NORTH - 0.125, STAIR_SOUTH + 0.125];
  for (const v of sides) {
    k.off(l, 0.95, 0.25, walls, X(middle), HALL, X(v));
    k.deco(l, 0.08, 0.33, TRIM, X(middle), HALL + 0.95, X(v));
  }
  k.off(0.25, 0.95, STAIR_SOUTH - STAIR_NORTH + 0.5, walls, X(STAIR_EDGE + 0.125), HALL, X(STAIR_MIDDLE));
  k.deco(0.33, 0.08, STAIR_SOUTH - STAIR_NORTH + 0.5, TRIM, X(STAIR_EDGE + 0.125), HALL + 0.95, X(STAIR_MIDDLE));
  for (const v of sides) {
    k.off(0.4, 1.25, 0.4, walls, X(STAIR_HEAD + 0.2), HALL, X(v));
    k.deco(0.5, 0.1, 0.5, TRIM, X(STAIR_HEAD + 0.2), HALL + 1.25, X(v));
    k.deco(0.22, 0.22, 0.22, GOLD, X(STAIR_HEAD + 0.2), HALL + 1.35, X(v));
  }
  k.lantern(X(STAIR_HEAD + 0.2), HALL + 1.77, X(STAIR_NORTH - 0.125), 4);
  k.bracket(X(8.4), 3.1, X(STAIR_SOUTH - 0.4), half.side('w'));
}

/** Beams under each floor, framing the stair's opening, and stout pillars holding up the hall. */
function beams({ k, s, walls }: Half) {
  const X = (n: number) => s * n;
  k.deco(0.36, 0.4, 10.8, OAK, X(3.2), STOREY - 0.4, 0);
  for (const [a, b] of [
    [-5.4, STAIR_NORTH],
    [STAIR_SOUTH, 5.4],
  ])
    k.deco(0.36, 0.4, b - a, OAK, X(6.6), STOREY - 0.4, X((a + b) / 2));
  for (const v of [STAIR_NORTH - 0.18, STAIR_SOUTH + 0.18])
    k.deco(STAIR_EDGE - 3.02, 0.4, 0.36, OAK, X((STAIR_EDGE + 3.38) / 2), STOREY - 0.4, X(v));
  k.deco(0.36, 0.4, STAIR_SOUTH - STAIR_NORTH + 0.72, OAK, X(STAIR_EDGE + 0.18), STOREY - 0.4, X(STAIR_MIDDLE));
  for (const x of [3.2, 6.6]) k.deco(0.36, 0.45, 10.8, OAK, X(x), WALK - 0.8, 0);
  k.off(0.9, STOREY, 0.9, walls, X(3.2), 0, X(-2.9));
  k.deco(1.2, 0.3, 1.2, TRIM, X(3.2), STOREY - 0.7, X(-2.9));
  k.deco(1.2, 0.3, 1.2, STONE2, X(3.2), 0, X(-2.9));
}

/** A green dado round the hall, railed in gold. */
function dado(half: Half) {
  for (const run of [
    ['x', -5.38, -8.4, 6.3],
    ['z', 8.38, -3.8, -1.2],
    ['z', 8.38, 1.2, 5.4],
  ] as const) {
    half.band(run, 0, HALL, 0.9, 0.05, GREEN);
    half.band(run, 0, HALL + 0.9, 0.08, 0.08, GOLD);
  }
}

/** Battlements round this half of the roof walk, and the causeway from the hall to the wall walk. */
function causeway({ k, s, walls }: Half) {
  const X = (n: number) => s * n;
  teeth(k, 'x', X(-0.85), X(-5.8), 14.3, WALK, walls);
  teeth(k, 'z', X(8.8), X(0.85), 8.3, WALK, walls);
  const middle = X((9 + 29.1) / 2);
  const l = 29.1 - 9;
  k.box(l, 0.45, 3.8, STONE2, middle, HALL - 0.45, 0);
  for (const e of both) {
    k.off(l, 0.6, 0.4, walls, middle, HALL, e * 1.7);
    k.deco(l, 0.08, 0.5, TRIM, middle, HALL + 0.6, e * 1.7);
    teeth(k, 'x', middle, e * 1.7, l, HALL + 0.6, walls, 0.8, 3.2);
    k.deco(l, 0.3, 0.04, GREEN, middle, HALL - 0.42, e * 1.92);
    k.deco(l, 0.07, 0.05, GOLD, middle, HALL - 0.12, e * 1.92);
    for (const x of [15.5, 22.5]) {
      k.off(1.2, HALL - 0.45, 0.7, walls, X(x), 0, e * 1.55);
      k.deco(2.4, 0.45, 0.7, walls, X(x), HALL - 0.9, e * 1.55);
    }
  }
  k.hang(X(19), HALL - 0.45, 0, 0.6);
}

/** A slim turret on the other corner, roofed in jade. */
function turret({ k, s, walls }: Half) {
  const x = s * 9.7;
  const z = s * 6.7;
  k.off(3.4, WALK + 2, 3.4, walls, x, 0, z);
  k.deco(3.7, 0.35, 3.7, TRIM, x, WALK + 1.65, z);
  k.off(4.2, 0.3, 4.2, JADE, x, WALK + 2, z);
  k.deco(4.26, 0.16, 4.26, GOLD, x, WALK + 1.96, z);
  for (let n = 0; n < 7; n++)
    k.off(3.6 - n * 0.5, 0.7, 3.6 - n * 0.5, n % 2 ? JADE_LIGHT : JADE, x, WALK + 2.3 + n * 0.7, z);
  k.deco(0.32, 0.32, 0.32, GOLD, x, WALK + 7.2, z);
  k.deco(0.08, 0.7, 0.08, GOLD, x, WALK + 7.5, z);
  for (const y of [2.2, 6.4, 9.6]) {
    k.deco(0.06, 1, 0.24, INK, s * 11.42, y, z);
    k.deco(0.24, 1, 0.06, INK, x, y, s * 8.42);
  }
}

const BODY_FACES: Face[] = [
  ['x', -6, -8, 6.3, -1],
  ['z', 9, -3.3, 5, 1],
];
const TOWER_FACES: Face[] = [
  ['x', -8.7, 6.3, 11.7, -1],
  ['z', 11.7, -8.7, -3.3, 1],
  ['z', 6.3, -8.7, -6, -1],
  ['x', -3.3, 9, 11.7, 1],
];
/**
 * Outside: a plinth, a string course at the hall floor, a stepped cornice under the battlements, and the tower's own
 * courses.
 */
function courses(half: Half) {
  for (const [ax, at, from, to, out] of [...BODY_FACES, ...TOWER_FACES]) {
    half.band([ax, at, from, to], out, 0, 0.5, 0.14, STONE2);
    half.band([ax, at, from, to], out, HALL - 0.12, 0.24, 0.12, TRIM);
  }
  for (const [ax, at, from, to, out] of BODY_FACES) {
    half.band([ax, at, from, to], out, WALK - 0.3, 0.3, 0.2, TRIM);
    half.band([ax, at, from, to], out, WALK - 0.55, 0.25, 0.1, STONE2);
  }
  for (const [ax, at, from, to, out] of TOWER_FACES) {
    half.band([ax, at, from, to], out, WALK - 0.12, 0.24, 0.12, TRIM);
    half.band([ax, at, from, to], out, CROWN - 0.3, 0.3, 0.2, TRIM);
  }
}

function flowerBox(k: Kit, x: number, y: number, z: number, out: Side) {
  const [i, j] = OUT[out];
  const put = (u: number, v: number, w: number, h: number, d: number, c: string) =>
    k.deco(i ? d : w, h, i ? w : d, c, x + j * u + i * 0.2, y + v, z - i * u + j * 0.2);
  put(0, 0, 1.4, 0.24, 0.32, OAK);
  put(0, 0.24, 1.3, 0.14, 0.26, C.leaf2);
  for (const u of [-0.35, 0.35]) put(u, 0.34, 0.22, 0.14, 0.18, u < 0 ? GOLD : CLOTH);
}

/** Banners, flower boxes under the hall's windows, ivy, and lanterns by the doors. */
function finery(half: Half) {
  const { k } = half;
  const X = (n: number) => half.at(n);
  const north = half.side('n');
  banner(k, 0, WALK - 0.75, X(-6), 3.8, north, JADE, 2.1);
  banner(k, X(7.4), CROWN - 0.4, X(-8.7), 3.4, north);
  for (const at of [-7, -4.4, 4.4]) flowerBox(k, X(at), HALL + 0.72, X(-6), north);
  for (const [u, h] of [
    [-7.9, 3.1],
    [-7.4, 2.2],
    [-6.9, 3.6],
    [-6.3, 1.4],
  ] as const)
    k.deco(0.5, h, 0.12, h > 3 ? C.leaf : IVY, X(u), 0, X(-6.06));
  for (const [u, h] of [
    [3.9, 2.6],
    [4.4, 3.4],
    [4.9, 1.8],
  ] as const)
    k.deco(0.12, h, 0.5, h > 3 ? C.leaf : IVY, X(9.06), 0, X(u));
  for (const e of both) k.bracket(X(-4 + e * 1.6), 2.6, X(-6), north);
}

/** They stand open against the inside of the walls. */
function doors({ k, s }: Half) {
  const X = (n: number) => s * n;
  for (const e of both) {
    k.deco(1.05, 2.9, 0.1, OAK, X(-4 + e * 1.65), 0, X(-5.33));
    k.deco(1.05, 0.12, 0.12, IRON, X(-4 + e * 1.65), 2.2, X(-5.3));
  }
  for (const e of both) {
    k.deco(0.1, 2.9, 1.15, OAK, X(8.33), 0, e * 1.8);
    k.deco(0.12, 0.12, 1.15, IRON, X(8.3), 2.2, e * 1.8);
  }
}

/**
 * The undercroft: a guard hall in the east and the kitchen in the west, each with a board to fight round, a dresser or
 * a range in the corner, and barrels.
 */
function undercroft({ k, s, walls, bell }: Half) {
  const X = (n: number) => s * n;
  k.off(2.4, 0.95, 1, OAK, X(5.9), 0, X(-2.7));
  k.off(2, 1.9, 1.1, bell ? OAK : walls, X(7.2), 0, X(4.75));
  barrel(k, X(4.2), X(-4.7), 0);
  barrel(k, X(5.1), X(-4.85), 0);
  k.lamp(X(5.4), STOREY - 0.2, 0, 7);
  if (bell) guards(k);
  else kitchen(k, walls);
}

/**
 * The great hall: a dais against the long wall with something on it under a hood, a table either side of the way in,
 * and a chandelier over each.
 */
function greatHall({ k, s, walls, bell }: Half) {
  const X = (n: number) => s * n;
  k.box(6, 0.3, 1.8, OAK, 0, HALL, X(-4.5));
  k.deco(6.04, 0.07, 0.06, GOLD, 0, HALL + 0.24, X(-3.6));
  k.off(1.1, 1, 0.9, walls, 0, HALL + 0.3, X(-4.7));
  k.off(2.8, 1.25, 1.3, bell ? GREEN : walls, 0, WALK - 2.6, X(-4.75));
  k.lamps.push({ x: 0, y: HALL + 1.7, z: X(-4.7), i: 6 });
  feast(k, X(5.9), HALL, X(4.38), 3.6);
  feast(k, X(5.4), HALL, X(-2.5), 2.8);
  chandelier(k, X(5.6), WALK - 1.8, 0);
  if (bell) plinth(k);
  else hearth(k, walls);
}

function chandelier(k: Kit, x: number, y: number, z: number) {
  k.deco(0.06, WALK - 0.35 - y, 0.06, IRON, x, y, z);
  k.deco(1.6, 0.1, 0.08, IRON, x, y, z);
  for (const e of both) {
    k.deco(1.8, 0.1, 0.1, IRON, x, y, z + e * 0.85);
    k.deco(0.1, 0.1, 1.6, IRON, x + e * 0.85, y, z);
  }
  for (const [a, b] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    k.deco(0.08, 0.22, 0.08, CLOTH, x + a * 0.85, y + 0.1, z + b * 0.85);
    k.deco(0.06, 0.1, 0.06, BLAZE, x + a * 0.85, y + 0.32, z + b * 0.85, glow);
  }
  k.lamps.push({ x, y: y + 0.4, z, i: 7 });
}

/**
 * The Golden Duck's place on the dais, empty this morning: her cushion, one golden feather, and the cloth of state
 * above.
 */
function plinth(k: Kit) {
  const z = -4.7;
  const y = HALL + 1.3;
  for (const h of [HALL + 0.3, y - 0.12]) k.deco(1.2, 0.12, 1, GOLD, 0, h, z);
  k.deco(0.84, 0.2, 0.74, VELVET, 0, y, z);
  k.deco(0.6, 0.06, 0.5, '#a63d62', 0, y + 0.2, z);
  for (const i of both) {
    for (const j of both) k.deco(0.08, 0.14, 0.08, GOLD, i * 0.42, y - 0.06, z + j * 0.37);
  }
  k.deco(0.04, 0.6, 0.03, GILT, 0.1, y + 0.16, z, { rz: -0.9 });
  k.deco(0.16, 0.4, 0.025, BLAZE, 0.16, y + 0.24, z, { rz: -0.9, glow: true });
  k.deco(0.1, 0.12, 0.025, BLAZE, 0.33, y + 0.36, z, { rz: -0.9, glow: true });
  for (const i of both) {
    k.deco(0.1, 1.5, 0.1, IRON, i * 1.3, HALL + 0.3, z);
    k.deco(0.12, 0.26, 0.12, CLOTH, i * 1.3, HALL + 1.8, z);
    k.deco(0.08, 0.12, 0.08, BLAZE, i * 1.3, HALL + 2.06, z, glow);
  }
  k.deco(2.9, 0.22, 0.06, GOLD, 0, WALK - 2.62, -4.08);
  duck(k, 0, WALK - 2.3, -4.1, 0.85, 's');
  k.deco(2.2, 2.2, 0.06, GREEN, 0, HALL + 0.3, -5.37);
  k.deco(2.3, 0.08, 0.08, GOLD, 0, HALL + 2.5, -5.35);
}

function hearth(k: Kit, walls: string) {
  const z = 4.7;
  const y = HALL + 1.3;
  k.deco(1.16, 0.14, 0.96, STONE2, 0, y - 0.12, z);
  k.deco(0.95, 0.04, 0.7, INK, 0, y, z);
  for (const x of [-0.2, 0.2]) k.deco(0.18, 0.16, 0.7, '#673c2c', x, y, z, { ry: x });
  k.deco(0.3, 0.5, 0.3, FLAME, -0.15, y + 0.1, z, { glow: true, emit: 'embers' });
  k.deco(0.26, 0.7, 0.26, FLAME, 0.15, y + 0.1, z + 0.1, glow);
  k.deco(0.18, 0.4, 0.18, BLAZE, 0, y + 0.1, z - 0.1, glow);
  // The hood narrows up into the chimney, sooted where the smoke goes.
  k.deco(2.9, 0.18, 1.36, TRIM, 0, WALK - 2.6, 4.75);
  k.deco(2, 1, 0.9, walls, 0, WALK - 1.35, 4.95);
  k.deco(0.8, 1.2, 0.8, walls, 0, WALK + 1, 5.8);
  k.deco(1, 0.16, 1, TRIM, 0, WALK + 2.2, 5.8);
  k.deco(0.5, 0.04, 0.5, INK, 0, WALK + 2.36, 5.8, { emit: 'smoke' });
  k.deco(2.4, 1.6, 0.06, INK, 0, HALL + 0.3, 5.37);
  k.deco(2.7, 0.14, 0.12, TRIM, 0, HALL + 1.9, 5.34);
}
function guards(k: Kit) {
  // Spears in the rack, shields on the wall, and dice by the guard's tankard.
  for (let i = 0; i < 5; i++) {
    k.deco(0.06, 1.7, 0.06, BOARD, 6.4 + i * 0.4, 1.9, 4.75);
    k.deco(0.1, 0.26, 0.04, STEEL, 6.4 + i * 0.4, 3.6, 4.75);
  }
  k.deco(2.1, 0.1, 1.2, '#5e3f28', 7.2, 1.9, 4.75);
  k.deco(1, 1, 0.05, GOLD, 1.8, 1.55, -5.38);
  k.deco(0.84, 0.84, 0.06, GREEN, 1.8, 1.63, -5.37);
  duck(k, 1.77, 1.8, -5.37, 0.62, 's');
  k.deco(0.05, 1, 1, GOLD, 8.38, 1.55, -2.8);
  k.deco(0.06, 0.84, 0.84, GREEN, 8.37, 1.63, -2.8);
  duck(k, 8.37, 1.8, -2.77, 0.62, 'w');
  k.deco(0.13, 0.2, 0.13, '#aeb4bd', 5.5, 0.95, -2.8);
  k.deco(0.1, 0.1, 0.1, CLOTH, 6.1, 0.95, -2.6);
  k.deco(0.1, 0.1, 0.1, CLOTH, 6.3, 0.95, -2.85);
  k.deco(0.4, 0.28, 0.36, IRON, 6.6, 0.95, -2.9);
  k.deco(0.5, 0.06, 0.46, IRON, 6.6, 0.95, -2.9);
}
function kitchen(k: Kit, walls: string) {
  // The range with its fire and cauldron, a chopping board, and hams and onions from the beams.
  k.deco(1.2, 0.7, 0.06, INK, -7.2, 0.3, -4.17);
  k.deco(0.9, 0.4, 0.06, FLAME, -7.2, 0.35, -4.16, { glow: true, emit: 'embers' });
  k.deco(0.8, 0.5, 0.8, IRON, -7.4, 1.9, -4.75);
  k.deco(0.9, 0.08, 0.9, INK, -7.4, 2.4, -4.75);
  k.deco(1.4, STOREY - 2.6, 0.9, walls, -7.2, 2.6, -4.95);
  k.deco(1.8, 0.08, 0.7, BOARD, -5.9, 0.95, 2.7);
  for (const [x, c] of [
    [-6.7, '#e8863c'],
    [-6.4, '#e8863c'],
    [-5.7, C.leaf3],
    [-5.2, STEEL],
  ] as const)
    k.deco(0.2, 0.14, 0.2, c, x, 1.03, 2.75);
  for (const x of [-7, -6, -5]) {
    k.deco(0.04, 0.6, 0.04, INK, x, STOREY - 0.6, 2.7);
    k.deco(0.3, 0.42, 0.24, x === -6 ? '#f2e6c4' : '#a85f3c', x, STOREY - 1.02, 2.7);
  }
  k.deco(3.6, 0.2, 0.2, OAK, -6, STOREY - 0.2, 2.7);
}

/** The bell above the lookout rings when hit. A gilded duck turns above its jade roof. */
function belfry(k: Kit, walls: string) {
  const x = 9;
  const z = -6;
  const w = 5.4;
  k.off(w + 0.2, 0.4, w + 0.2, walls, x, CROWN, z);
  for (const i of both) {
    for (const j of both) k.off(1.1, BELFRY - CROWN - 0.4, 1.1, walls, x + i * 2.15, CROWN + 0.4, z + j * 2.15);
  }
  for (const e of both) {
    k.off(w, 0.8, 0.6, walls, x, BELFRY - 0.8, z + e * 2.4);
    k.off(0.6, 0.8, w - 1.2, walls, x + e * 2.4, BELFRY - 0.8, z);
    for (const d of both) {
      k.deco(0.4, 0.3, 0.62, walls, x + d * 1.4, BELFRY - 1.1, z + e * 2.4);
      k.deco(0.62, 0.3, 0.4, walls, x + e * 2.4, BELFRY - 1.1, z + d * 1.4);
    }
  }
  // Hung as high as it goes, to show through the arches from the yard below.
  k.deco(w - 1.2, 0.3, 0.3, OAK, x, BELFRY - 0.8, z);
  k.off(1.3, 1.1, 1.3, BRONZE, x, BELFRY - 2.1, z, { voice: 'bell' });
  k.deco(1.56, 0.2, 1.56, BRONZE, x, BELFRY - 2.18, z);
  k.deco(1.36, 0.1, 1.36, GILT, x, BELFRY - 1.6, z);
  k.deco(0.7, 0.2, 0.7, BRONZE, x, BELFRY - 1, z);
  k.deco(0.16, 0.3, 0.16, INK, x, BELFRY - 2.42, z);
  k.hang(x + 1.4, BELFRY - 0.8, z, 0.9);
  k.off(w + 1, 0.35, w + 1, JADE, x, BELFRY, z);
  k.deco(w + 1.1, 0.18, w + 1.1, GOLD, x, BELFRY - 0.05, z);
  for (let n = 0; n < 10; n++)
    k.off(5.6 - n * 0.55, 0.65, 5.6 - n * 0.55, n % 2 ? JADE_LIGHT : JADE, x, BELFRY + 0.35 + n * 0.65, z);
  const top = BELFRY + 6.85;
  k.deco(0.8, 0.45, 0.8, GOLD, x, top, z);
  k.deco(0.21, 1.5, 0.21, IRON, x, top + 0.4, z);
  k.deco(2, 0.13, 0.13, IRON, x, top + 0.9, z);
  k.deco(0.13, 0.13, 2, IRON, x, top + 0.9, z);
  k.moving({ kind: 'rock', x, y: top + 1.8, z, yaw: 0, axis: 'up', swing: 0.71, rate: 0.46 }, () => {
    carvedDuck(k, x, top + 1.85, z, 1);
    k.deco(4.2, 0.16, 0.18, GILT, x - 0.15, top + 1.7, z);
    k.deco(0.16, 0.51, 0.54, GILT, x - 2.18, top + 1.53, z);
  });
}

/** The twin tower's open crown, where the castle's standard flies. */
function crown(k: Kit, walls: string) {
  const x = -9;
  const z = 6;
  for (const e of both) {
    teeth(k, 'x', x, z + e * 2.5, 5.4, CROWN, walls);
    teeth(k, 'z', x + e * 2.5, z, 4.6, CROWN, walls);
  }
  k.flag(x, WALK, z, GREEN);
  // The belfry's lantern, matched here by one on a gallows over the crown.
  k.deco(0.1, 2.2, 0.1, IRON, -11.45, CROWN + 1, z);
  k.deco(1.2, 0.1, 0.1, IRON, -10.9, BELFRY - 0.9, z);
  k.hang(-10.4, BELFRY - 0.8, z, 0.9);
}

/** Floors over the undercroft and the hall, each with the way up through it. */
function floors(k: Kit) {
  const towers = [flip(TOWER, 1), flip(TOWER, -1)].flatMap(t => cut(t, [BODY]));
  const floor = (y: number, holes: Rect[], c: string) => {
    for (const r of [BODY, ...towers]) k.slab(r, y, c, holes, 0.35);
  };
  const stairs = both.flatMap(s => [flip([8.2, -8.2, 11.2, -6.8], s), flip(STAIR, s)]);
  const ladders = both.map(s => flip([9.2, -5, 10.4, -3.8], s));
  floor(HALL, stairs, FLOOR);
  floor(WALK, ladders, STONE2);
  // Flagstones in the undercroft, open over the stairwell down to the cellars.
  const inside: Rect = [-8.4, -5.4, 8.4, 5.4];
  for (const r of [inside, ...both.flatMap(s => cut(flip([6.8, -8.2, 11.2, -3.8], s), [inside]))]) {
    for (const [a, b, c, d] of cut(r, [[-2.1, -1.1, 2.1, 1.1]])) k.span(a, 0, b, c, 0.04, d, STONE2, { deco: true });
  }
}

piece('Landmarks', 'ground', 'Great keep', { walls: colour(STONE) }, (k, v) => {
  for (const s of both) {
    const half = new Half(k, s, v.walls);
    walls(half);
    towerStairs(half);
    greatStair(half);
    beams(half);
    dado(half);
    causeway(half);
    turret(half);
    courses(half);
    finery(half);
    doors(half);
    undercroft(half);
    greatHall(half);
    if (half.bell) belfry(k, v.walls);
    else crown(k, v.walls);
  }
  floors(k);
  // The rug down the hall.
  k.deco(16.8, 0.035, 2.4, GREEN, 0, HALL, 0);
  for (const e of both) k.deco(16.8, 0.045, 0.14, GOLD, 0, HALL, e * 1.05);
});

// The Grand Hotel: a whole map indoors, 96 by 44 metres. Over a lobby, restaurant and gym, a floor of guest rooms, a floor of suites, a spa and a library, and a floor with a ballroom, meeting rooms and a games room, round an atrium open to the roof, with a garage under it.
// Built as its west half and the same again mirrored to the east, so both sides have the same way to everything. Red's wing is the west.
import { type Axis, type Kit, type Opening, type Rect, type Side } from '../kit.ts';
import { piece } from './piece.ts';

/** Floors people stand on, from the garage up, and the roof. */
const GARAGE = -3, LEVELS = [0, 3, 6, 9], ROOF = 12;
const CEIL = '#f4efe6', TRIM = '#5b3a26', GOLD = '#c9a24a', BRASS = '#b8913a', MARBLE = ['#ece8df', '#d9d2c4'], CONCRETE = '#9a9ca1', STEEL = '#8d929b';
/** Hallway carpet and wall colours, by floor: each floor its own, to tell them apart. */
const CARPET = ['#c9bfa9', '#8e2f3c', '#2f6b55', '#2c3f6e'], WALL = ['#efe4cc', '#eadcc0', '#dce4da', '#e6dbe4'];
const ROOM_FLOOR = ['#cbb593', '#bfae94', '#c6b7a2'], BEDDING = ['#f2f0ea', '#e8d9b5', '#d7e3ea', '#ecd5d5'], THROW = ['#8e2f3c', '#2f6b55', '#2c3f6e', '#c08a2a'];
const TEAM = ['#e0453a', '#2f7de0'];

type Flags = { deco?: boolean; off?: boolean; glow?: boolean; hide?: boolean; see?: boolean };

/** Puts the west half down as it is (sx -1 keeps x as given, and every x given is 0 or less), or mirrored to the east (sx 1). */
class Half {
  readonly k: Kit; readonly sx: 1 | -1;
  constructor(k: Kit, sx: 1 | -1) { this.k = k; this.sx = sx; }
  /** x as given for the west half, wherever this half is. */
  x = (x: number) => -this.sx * x;
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string, f: Flags = { off: true }) {
    const a = this.x(x0), b = this.x(x1);
    this.k.span(Math.min(a, b), y0, Math.min(z0, z1), Math.max(a, b), y1, Math.max(z0, z1), c, f);
  }
  deco(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: string, glow = false) { this.box(x0, y0, z0, x1, y1, z1, c, glow ? { deco: true, glow } : { deco: true }); }
  /** A floor finish on top of what is there. */
  finish(x0: number, z0: number, x1: number, z1: number, y: number, c: string) { this.deco(x0, y, z0, x1, y + 0.02, z1, c); }
  /** A wall along x at z, with doorways as their middle and width (and height, 2.3 if left out). */
  wallX(z: number, xa: number, xb: number, y: number, ops: [number, number, number?][] = [], c = WALL[0], h = 3, t = 0.3) {
    const m = (xa + xb) / 2;
    this.k.wall('x', this.x(m), z, Math.abs(xb - xa), h, ops.map(([x, w, hh = 2.3]): Opening => [this.x(x) - this.x(m), w, 0, hh]), c, y, t, TRIM);
  }
  wallZ(x: number, za: number, zb: number, y: number, ops: [number, number, number?][] = [], c = WALL[0], h = 3, t = 0.3) {
    const m = (za + zb) / 2;
    this.k.wall('z', this.x(x), m, Math.abs(zb - za), h, ops.map(([z, w, hh = 2.3]): Opening => [z - m, w, 0, hh]), c, y, t, TRIM);
  }
  slab(x0: number, z0: number, x1: number, z1: number, y: number, c: string, holes: Rect[] = []) {
    const r = (q: Rect): Rect => [Math.min(this.x(q[0]), this.x(q[2])), q[1], Math.max(this.x(q[0]), this.x(q[2])), q[3]];
    this.k.slab(r([x0, z0, x1, z1]), y, c, holes.map(r));
  }
  side = (s: Side): Side => (s === 'e' ? (this.sx < 0 ? 'e' : 'w') : s === 'w' ? (this.sx < 0 ? 'w' : 'e') : s);
  stairs(x: number, y: number, z: number, w: number, n: number, dir: Side, c: string) { this.k.stairs(this.x(x), y, z, w, n, this.side(dir), c); }
  rail(ax: Axis, x: number, y: number, z: number, l: number, gaps: [number, number][] = [], h = 1, c = BRASS) {
    // Gaps are given as where along it they are, as x for one along x.
    this.k.rail(ax, this.x(x), y, z, l, ax === 'x' ? gaps.map(([at, w]) => [this.x(at) - this.x(x), w]) : gaps.map(([at, w]) => [at - z, w]), h, c, 0.12);
  }
  lamp(x: number, y: number, z: number, i = 6) { this.k.lamp(this.x(x), y, z, i); }
  /** A lantern on a wall facing `out`, lit only at night: the hotel's night lights. */
  sconce(x: number, y: number, z: number, out: Side) { this.k.bracket(this.x(x), y, z, this.side(out)); }
  lift(x0: number, z0: number, x1: number, z1: number, stops: number[]) { const a = this.x(x0), b = this.x(x1); this.k.lift(Math.min(a, b), z0, Math.max(a, b), z1, stops); }
  /** Digs, on whole metres. */
  dig(x0: number, z0: number, x1: number, z1: number) { const a = this.x(x0), b = this.x(x1); this.k.room(Math.min(a, b), z0, Math.max(a, b), z1, { depth: 3, c: CONCRETE, lining: '#d9d6cc', lamp: false }); }
  unroof(x0: number, z0: number, x1: number, z1: number) { const a = this.x(x0), b = this.x(x1); this.k.unroof(Math.min(a, b), z0, Math.max(a, b), z1); }
}

/** A room, with its door in the wall at z `door` and its back wall at z `back`, from x0 to x1. `u` is how far in from the door wall. */
function inRoom(h: Half, x0: number, x1: number, door: number, back: number, y: number) {
  const s = Math.sign(back - door), z = (u: number) => door + s * u, d = Math.abs(back - door);
  return {
    d, s, z,
    box: (xa: number, ua: number, xb: number, ub: number, ya: number, yb: number, c: string, f?: Flags) => h.box(xa, y + ya, z(ua), xb, y + yb, z(ub), c, f),
    deco: (xa: number, ua: number, xb: number, ub: number, ya: number, yb: number, c: string, glow = false) => h.deco(xa, y + ya, z(ua), xb, y + yb, z(ub), c, glow),
    x0, x1,
  };
}

type Room = ReturnType<typeof inRoom>;
/** Beds side by side at xs, from u0 to u1 with their heads at u1. */
function bed(r: Room, xs: number[], bw: number, u0: number, u1: number, n: number, f: number) {
  for (const bc of xs) {
    r.box(bc - bw / 2, u0, bc + bw / 2, u1, 0, 0.45, '#6b4a33');
    r.deco(bc - bw / 2 + 0.05, u0 + 0.05, bc + bw / 2 - 0.05, u1 - 0.1, 0.45, 0.62, BEDDING[n % 4]);
    r.deco(bc - bw / 2 + 0.03, u0 + 0.03, bc + bw / 2 - 0.03, u0 + 0.9, 0.45, 0.66, THROW[(n + f) % 4]);
    r.deco(bc - bw / 2 + 0.15, u1 - 0.6, bc + bw / 2 - 0.15, u1 - 0.2, 0.62, 0.78, '#ffffff');
    r.box(bc - bw / 2 - 0.05, u1 - 0.08, bc + bw / 2 + 0.05, u1, 0, 1.3, TRIM);
  }
}
function nightstand(r: Room, x: number, u1: number) {
  r.box(x - 0.25, u1 - 0.5, x + 0.25, u1, 0, 0.55, '#7a5236');
  r.deco(x - 0.08, u1 - 0.33, x + 0.08, u1 - 0.17, 0.55, 0.85, '#ffe7a8', true);
}
/** A room's door, open into it, and a gold number plate beside it outside. The doorway is 1.1 in from x0. */
function doorway(r: Room, x0: number) {
  r.deco(x0 + 0.5 - 0.05, 0.15, x0 + 0.5, 1.25, 0, 2.25, '#6b4a33');
  r.deco(x0 + 1.85, -0.04, x0 + 2.05, -0.02, 1.4, 1.55, GOLD);
}

/** A bedroom: a bathroom by the door, a wardrobe, a bed against the back wall, a desk and a chair. Its door is in the wall at `door`, 1.1 in from x0. */
function bedroom(h: Half, x0: number, x1: number, door: number, back: number, y: number, f: number, n: number, twin = false) {
  n = Math.abs(n);
  const r = inRoom(h, x0, x1, door, back, y), w = x1 - x0, wall = WALL[f], suite = w > 7;
  h.finish(x0 + 0.15, r.z(0.15), x1 - 0.15, r.z(r.d - 0.15), y, ROOM_FLOOR[n % 3]);
  // The bathroom: a wall along the room with a door, and one across.
  const bx = x1 - 2.6, mid = (u0: number, u1: number) => r.z((u0 + u1) / 2);
  h.wallZ(bx, r.z(0.15), r.z(3), y, [[mid(1, 2.2), 1]], wall, 2.8, 0.15);
  h.wallX(r.z(3), bx - 0.075, x1 - 0.15, y, [], wall, 2.8, 0.15);
  h.finish(bx + 0.08, r.z(0.15), x1 - 0.15, r.z(2.92), y + 0.02, '#e6eef0');
  r.box(x1 - 0.95, 0.3, x1 - 0.2, 2.0, 0, 0.55, '#f7f7f4');
  r.deco(x1 - 0.85, 0.4, x1 - 0.3, 1.9, 0.5, 0.56, '#9fc4d6');
  r.box(bx + 0.25, 2.3, bx + 0.75, 2.85, 0, 0.45, '#f7f7f4');
  r.box(bx + 0.15, 0.2, bx + 0.6, 1.0, 0, 0.85, '#e9e3d6');
  r.deco(bx + 0.16, 0.3, bx + 0.2, 0.9, 1.2, 1.9, '#cfe4ee');
  // The wardrobe, by the way in.
  r.box(x0 + 0.15, 1.9, x0 + 0.8, 3.0, 0, 2.1, '#7a5236');
  r.deco(x0 + 0.8, 2.0, x0 + 0.82, 2.9, 0.1, 2.0, '#8c6242');
  // The bed, or two narrow ones, their heads to the back wall.
  const bw = suite ? 2 : 1.7, bc = x0 + 0.8 + (bx - 0.8 - x0) / 2 + (suite ? 1 : 0.5), u1 = r.d - 0.15, u0 = u1 - 2.1;
  bed(r, twin ? [bc - 0.75, bc + 0.75] : [bc], twin ? 1 : bw, u0, u1, n, f);
  for (const nx of twin ? [bc] : [bc - bw / 2 - 0.35, bc + bw / 2 + 0.35]) nightstand(r, nx, u1);
  // A desk and chair on the wardrobe's side, and a picture over the bed.
  r.box(x0 + 0.15, 4.0, x0 + 0.75, 5.4, 0, 0.76, '#7a5236');
  r.deco(x0 + 0.16, 4.3, x0 + 0.2, 5.1, 1.1, 1.65, '#22252b');
  r.box(x0 + 0.9, 4.45, x0 + 1.35, 4.95, 0, 0.9, '#3d2b22');
  r.deco(bc - 0.7, u1 - 0.03, bc + 0.7, u1 - 0.01, 1.5, 2.3, ['#5c8fa8', '#c97b4b', '#6f9a5a', '#a46aa0'][n % 4]);
  // An armchair in the far corner on the bathroom's side.
  r.box(x1 - 1.05, u0 - 2.6, x1 - 0.2, u0 - 1.75, 0, 0.8, THROW[(n + 1) % 4]);
  if (suite) {
    // A sofa and a low table.
    r.box(x0 + 1.1, 3.6, x0 + 1.95, 5.6, 0, 0.75, '#5a4a6e');
    r.box(x0 + 2.4, 4.1, x0 + 3.4, 5.1, 0, 0.4, '#7a5236');
  }
  r.deco(x0 + 1.4, 3.4, bx - 0.3, u0 - 0.2, 0.02, 0.05, ['#a65d4e', '#5d7da6', '#6f8f5a'][n % 3]);
  h.lamp((x0 + bx) / 2 + 0.3, y + 2.6, r.z(r.d * 0.6), 5);
  doorway(r, x0);
}

/** A lift shaft with a door on its south side at each stop, and a lamp at its ceiling. The shaft is inside x0..x1, z0..z1, and its walls are the caller's. */
function frame(h: Half, x: number, z: number, y: number) {
  // A steel surround and a light above each door, on the side it opens to.
  h.deco(x - 0.85, y, z, x - 0.7, y + 2.5, z + 0.04, STEEL); h.deco(x + 0.7, y, z, x + 0.85, y + 2.5, z + 0.04, STEEL);
  h.deco(x - 0.85, y + 2.35, z, x + 0.85, y + 2.5, z + 0.04, STEEL);
  h.deco(x - 0.2, y + 2.6, z, x + 0.2, y + 2.75, z + 0.04, '#ffd36a', true);
}

/** A side table against a hallway wall, at z0 to z1, with a vase on it. */
function sideTable(h: Half, x: number, y: number, z0: number, z1: number, c: string) {
  h.box(x - 0.6, y, z0, x + 0.6, y + 0.8, z1, TRIM);
  h.deco(x - 0.12, y + 0.8, (z0 + z1) / 2 - 0.08, x + 0.12, y + 1.2, (z0 + z1) / 2 + 0.08, c);
}
/** Chairs round a table at x, z: two along each side that is `along` long. */
function seats(h: Half, x: number, y: number, z: number, along: number, c = '#3d2b22') {
  for (const i of [-1, 1]) for (const j of along > 1.6 ? [-along / 4, along / 4] : [0]) h.box(x + j - 0.22, y, z + i * 0.95 - 0.22, x + j + 0.22, y + 0.9, z + i * 0.95 + 0.22, c);
}
/** A table with a cloth, and chairs round it. */
function table(h: Half, x: number, y: number, z: number, w: number, d: number, c: string, cloth?: string) {
  h.box(x - w / 2, y, z - d / 2, x + w / 2, y + 0.76, z + d / 2, c);
  if (cloth) h.deco(x - w / 2 - 0.05, y + 0.6, z - d / 2 - 0.05, x + w / 2 + 0.05, y + 0.77, z + d / 2 + 0.05, cloth);
  seats(h, x, y, z, w);
}
const BOOKS = ['#8e2f3c', '#2f6b55', '#2c3f6e', '#c08a2a', '#5a4a6e', '#e8d9b5'];

/** A suite of two rooms, 9 wide: a sitting room by the door and a bedroom with its own bathroom behind. */
function suite(h: Half, x0: number, x1: number, door0: number, back: number, y: number, f: number, n: number) {
  const r = inRoom(h, x0, x1, door0, back, y), wall = WALL[f], split = 4.6, c = (x0 + x1) / 2;
  h.finish(x0 + 0.15, r.z(0.15), x1 - 0.15, r.z(r.d - 0.15), y, ROOM_FLOOR[n % 3]);
  h.wallX(r.z(split), x0 + 0.15, x1 - 0.15, y, [[x1 - 3.3, 1.2]], wall, 2.8, 0.15);
  // The sitting room: a sofa, a low table, an armchair and a television.
  r.box(x1 - 1.0, 0.9, x1 - 0.2, 3.5, 0, 0.75, '#5a4a6e');
  r.box(x1 - 2.4, 1.4, x1 - 1.5, 3.0, 0, 0.4, '#7a5236');
  r.box(x0 + 1.2, 3.3, x0 + 2.05, 4.15, 0, 0.8, THROW[n % 4]);
  r.box(x0 + 0.15, 1.9, x0 + 0.55, 3.6, 0, 0.6, TRIM); r.deco(x0 + 0.55, 2.1, x0 + 0.58, 3.4, 0.9, 1.6, '#22252b');
  r.deco(x0 + 1.4, 1.1, x1 - 1.3, 3.8, 0.02, 0.05, ['#a65d4e', '#5d7da6', '#6f8f5a'][n % 3]);
  h.lamp(c, y + 2.6, r.z(2.3), 5);
  // The bedroom: the bed to the back wall, a wardrobe, and the bathroom in the corner.
  const u1 = r.d - 0.15, u0 = u1 - 2.1, bc = c - 0.5;
  bed(r, [bc], 2, u0, u1, n, f);
  for (const nx of [bc - 1.35, bc + 1.35]) nightstand(r, nx, u1);
  r.box(x0 + 0.15, split + 0.4, x0 + 0.8, split + 2.2, 0, 2.1, '#7a5236');
  r.deco(bc - 0.7, u1 - 0.03, bc + 0.7, u1 - 0.01, 1.5, 2.3, ['#5c8fa8', '#c97b4b', '#6f9a5a', '#a46aa0'][n % 4]);
  const bx = x1 - 2.4;
  h.wallZ(bx, r.z(split + 0.075), r.z(r.d - 0.15), y, [[r.z(split + 1.4), 1]], wall, 2.8, 0.15);
  h.finish(bx + 0.08, r.z(split + 0.1), x1 - 0.15, r.z(r.d - 0.15), y + 0.02, '#e6eef0');
  r.box(x1 - 0.95, r.d - 2.1, x1 - 0.2, r.d - 0.2, 0, 0.55, '#f7f7f4'); r.deco(x1 - 0.85, r.d - 2.0, x1 - 0.3, r.d - 0.3, 0.5, 0.56, '#9fc4d6');
  r.box(x1 - 0.65, split + 0.3, x1 - 0.2, split + 0.8, 0, 0.45, '#f7f7f4');
  h.lamp(bc, y + 2.6, r.z((split + r.d) / 2), 5);
  doorway(r, x0);
}

/** The first floor: guest rooms, nine to a side north and south, and eight more back to back in the middle of the wing. */
function guestFloor(h: Half, y: number) {
  const f = 1, wall = WALL[f];
  const xs = [-47.6, -40, -35, -30, -25, -20, -15, -10, -5, 0];
  for (const [d, back] of [[-12, -21.8], [12, 21.8]]) {
    h.wallX(d, -47.6, 0, y, xs.slice(0, -1).map((x): [number, number] => [x + 1.1, 1.2]), wall);
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1];
      bedroom(h, a, b, d, back, y, f, i + 3 + (d > 0 ? 7 : 0));
      // Every other pair of rooms has a door between.
      if (i >= 1 && i < xs.length - 2) h.wallZ(b, d, back, y, i % 2 === 1 ? [[(d + back) / 2 + Math.sign(back) * 2, 1]] : [], wall);
    }
    h.wallZ(-40, d, back, y, [], wall);
  }
  h.wallZ(-45, -9, 9, y, [], wall);
  for (const [xa, xb] of [[-45, -39], [-39, -33], [-27, -20], [-20, -14]]) {
    bedroom(h, xa, xb, -9, 0, y, f, xa + f);
    bedroom(h, xa, xb, 9, 0, y, f, xa + f + 5);
  }
  h.wallX(-9, -45, -33, y, [[-43.9, 1.2], [-37.9, 1.2]], wall); h.wallX(9, -45, -33, y, [[-43.9, 1.2], [-37.9, 1.2]], wall);
  h.wallX(-9, -27, -14, y, [[-25.9, 1.2], [-18.9, 1.2]], wall); h.wallX(9, -27, -14, y, [[-25.9, 1.2], [-18.9, 1.2]], wall);
  for (const x of [-39, -20, -14]) h.wallZ(x, -9, 9, y, [], wall);
  h.wallX(0, -45, -39, y, [], wall); h.wallX(0, -39, -33, y, [], wall); h.wallX(0, -27, -20, y, [], wall); h.wallX(0, -20, -14, y, [], wall);
  for (const x of [-35.5, -23]) { sideTable(h, x, y, -9.43, -9.15, '#c8312c'); sideTable(h, x, y, 9.15, 9.43, '#c8312c'); }
}

/** The second floor: suites and a library to the north, a spa with a pool in the middle of the wing, and family rooms to the south. */
function spaFloor(h: Half, y: number) {
  const f = 2, wall = WALL[f];
  // North: the corner suite, three suites of two rooms, and the library, which runs across the middle to the other side's.
  h.wallX(-12, -47.6, 0, y, [[-46.5, 1.2], [-38.9, 1.2], [-29.9, 1.2], [-20.9, 1.2], [-12.2, 1.6], [-3, 1.6]], wall);
  bedroom(h, -47.6, -40, -12, -21.8, y, f, 1);
  for (const [i, [a, b]] of [[-40, -31], [-31, -22], [-22, -14]].entries()) suite(h, a, b, -12, -21.8, y, f, i + 2);
  for (const x of [-40, -31, -22, -14]) h.wallZ(x, -12, -21.8, y, [], wall);
  h.finish(-13.85, -21.6, 0, -12.15, y, '#6b4a33');
  for (const [i, x] of [-12.6, -10.1, -7.6, -5.1].entries()) {
    // Leave a passage behind the shelves, with a reading nook at the back.
    h.box(x - 0.3, y, -19.5, x + 0.3, y + 2.2, -17.2, TRIM);
    for (const [j, yy] of [0.15, 0.65, 1.15, 1.65].entries()) for (const e of [-1, 1]) h.deco(x + e * 0.3, y + yy, -19.35, x + e * 0.33, y + yy + 0.35, -17.35, BOOKS[(i + j * 2 + (e > 0 ? 3 : 0)) % BOOKS.length]);
  }
  h.box(-10.5, y, -21.55, -7.5, y + 0.8, -20.55, TRIM);
  h.deco(-10.3, y + 0.8, -21.2, -10, y + 1.25, -20.9, '#ffe7a8', true);
  for (const [i, c] of BOOKS.slice(0, 3).entries()) h.deco(-8.3, y + 0.8 + i * 0.1, -21.3, -7.7, y + 0.9 + i * 0.1, -20.9, c);
  h.lamp(-10, y + 1.45, -20.85, 4);
  table(h, -9.5, y, -14.8, 3, 1.1, '#7a5236');
  for (const x of [-11, -8]) h.deco(x - 0.12, y + 0.76, -14.9, x + 0.12, y + 1.2, -14.7, '#2f6b55', true);
  for (const x of [-4.6, -2.2]) h.box(x - 0.45, y, -15.6, x + 0.45, y + 0.8, -14.7, '#2f6b55');
  h.box(-3.8, y, -14.2, -3.0, y + 0.45, -13.4, '#7a5236');
  h.deco(-3.5, y, -20.5, 0, y + 0.04, -16, '#8e2f3c');
  // A fireplace in the middle of the back wall.
  h.box(-1.4, y, -21.6, 0, y + 1.4, -21.0, '#d9d2c4'); h.deco(-0.9, y + 0.1, -21.02, 0, y + 0.7, -20.98, '#ff8a3c', true);
  h.deco(-1.6, y + 1.4, -21.6, 0, y + 1.5, -20.9, TRIM);
  for (const [x, z] of [[-11, -19], [-6.3, -19], [-9.5, -14.5], [-2.5, -18]]) h.lamp(x, y + 2.6, z, 5);
  // South: family rooms, wider than the first floor's, some with two beds.
  const xs = [-47.6, -41, -34.5, -28, -21.5, -15, -7.5, 0];
  h.wallX(12, -47.6, 0, y, xs.slice(0, -1).map((x): [number, number] => [x + 1.1, 1.2]), wall);
  for (let i = 0; i < xs.length - 1; i++) {
    bedroom(h, xs[i], xs[i + 1], 12, 21.8, y, f, i + 5, i % 2 === 0);
    if (i < xs.length - 2) h.wallZ(xs[i + 1], 12, 21.8, y, [], wall);
  }
  // The spa, in the middle of the wing: a sauna and a massage room to the north, the changing room to the south, its door from the cross hallway.
  h.wallZ(-45, -9, 9, y, [[4.5, 1.4]], wall);
  h.wallX(-9, -45, -33, y, [[-42, 1.2], [-36, 1.2]], wall); h.wallX(0, -45, -33, y, [], wall); h.wallZ(-39, -9, 0, y, [], wall);
  h.wallX(9, -45, -33, y, [[-36, 1.4]], wall);
  h.finish(-44.85, -8.85, -39.15, -0.15, y, '#b07a44');
  h.box(-44.85, y, -2.2, -39.15, y + 0.45, -1.2, '#c9955a'); h.box(-44.85, y, -1.2, -39.15, y + 0.9, -0.15, '#c9955a');
  h.box(-44.85, y, -6, -44.0, y + 0.45, -2.2, '#c9955a');
  h.box(-40.2, y, -7.4, -39.3, y + 0.8, -6.5, '#3d4048'); h.deco(-40.1, y + 0.8, -7.3, -39.4, y + 0.95, -6.6, '#ff8a3c', true);
  h.lamp(-42, y + 2.4, -4.5, 4);
  h.finish(-38.85, -8.85, -33.15, -0.15, y, '#d8cbb5');
  for (const x of [-37.4, -34.8]) { h.box(x - 0.4, y, -5.8, x + 0.4, y + 0.75, -3.8, '#f2efe8'); h.deco(x - 0.35, y + 0.75, -5.75, x + 0.35, y + 0.8, -5.2, '#9fc4d6'); }
  h.box(-38.85, y, -1.0, -36.5, y + 1.6, -0.15, '#7a5236'); h.box(-33.85, y, -1.2, -33.15, y + 1.2, -0.4, '#3f9148');
  h.lamp(-36, y + 2.6, -4.5, 5);
  h.finish(-44.85, 0.15, -33.15, 8.85, y, '#c9d6d3');
  for (let x = -43.5; x <= -34.5; x += 1) { h.box(x - 0.48, y, 0.15, x + 0.48, y + 1.9, 0.7, '#6d9a8c'); h.deco(x - 0.1, y + 1.0, 0.7, x + 0.1, y + 1.1, 0.73, BRASS); }
  for (const x of [-41.5, -37]) h.box(x - 1.2, y, 3.8, x + 1.2, y + 0.45, 4.3, '#a96f38');
  for (const z of [6.5, 8]) h.deco(-34, y + 1.9, z - 0.3, -33.2, y + 2.1, z + 0.3, '#c0c4cc');
  for (const x of [-42, -36]) h.lamp(x, y + 2.6, 4.5, 5);
  // The pool hall: tiles, a pool with a low edge, and loungers, open to the gallery.
  h.wallX(-9, -27, -14, y, [[-24.5, 1.6], [-16.5, 1.6]], wall); h.wallX(9, -27, -14, y, [[-24.5, 1.6], [-16.5, 1.6]], wall);
  h.wallZ(-14, -9, 9, y, [[-5.5, 2.4, 2.6], [5.5, 2.4, 2.6]], wall);
  h.finish(-26.85, -8.85, -14.15, 8.85, y, '#e6eef0');
  h.box(-24, y, -6, -17, y + 0.3, -5.7, '#f4f4f0'); h.box(-24, y, 5.7, -17, y + 0.3, 6, '#f4f4f0');
  h.box(-24, y, -5.7, -23.7, y + 0.3, 5.7, '#f4f4f0'); h.box(-17.3, y, -5.7, -17, y + 0.3, 5.7, '#f4f4f0');
  h.deco(-23.7, y + 0.02, -5.7, -17.3, y + 0.24, 5.7, '#3fa7d6');
  for (const x of [-21.8, -19.2]) h.deco(x - 0.05, y + 0.24, -5.5, x + 0.05, y + 0.25, 5.5, '#e6eef0');
  for (const z of [-6.8, -3.6, 3.6, 6.8]) { h.box(-26.6, y, z - 0.4, -24.9, y + 0.35, z + 0.4, '#f4f4f0'); h.box(-26.6, y + 0.35, z - 0.4, -26.2, y + 0.8, z + 0.4, '#f4f4f0'); }
  for (const z of [-7.6, 7.6]) h.box(-15.2, y, z - 0.5, -14.3, y + 1.4, z + 0.5, '#3f9148');
  h.box(-15.0, y, -1.5, -14.3, y + 1.0, 1.5, '#cfe4ee');
  for (const [x, z] of [[-20.5, -3], [-20.5, 3], [-25.5, 0], [-20.5, -7.5], [-20.5, 7.5]]) h.lamp(x, y + 2.6, z, 5);
}

/** The third floor: a ballroom and a cocktail bar to the north, meeting rooms and an open foyer in the middle of the wing, and conference rooms and a games room to the south. */
function eventFloor(h: Half, y: number) {
  const f = 3, wall = WALL[f];
  // North: a store room in the corner, the ballroom, and the cocktail bar across the middle.
  h.wallX(-12, -47.6, 0, y, [[-46.5, 1.2], [-36, 2], [-27, 2], [-18, 2], [-12, 1.8], [-4, 1.8]], wall);
  for (const x of [-40, -14]) h.wallZ(x, -12, -21.8, y, [], wall);
  h.finish(-47.45, -21.6, -40.15, -12.15, y, '#9a9ca1');
  h.box(-47.45, y, -21.45, -46.6, y + 2, -14.5, STEEL);
  for (const yy of [0.5, 1.2]) for (let z = -21; z < -15; z += 1.2) h.deco(-46.6, y + yy, z, -46.55, y + yy + 0.4, z + 0.8, ['#e8d9b5', '#f2f0ea', '#c9b48a'][Math.abs(Math.round(z)) % 3]);
  for (const x of [-44.5, -42.5]) h.box(x - 0.55, y, -19.4, x + 0.55, y + 1.0, -18.2, '#c0c4cc');
  for (let i = 0; i < 4; i++) h.box(-41.6, y + i * 0.45, -16, -40.6, y + i * 0.45 + 0.4, -15, '#c9a24a');
  h.lamp(-44, y + 2.6, -17, 4);
  h.finish(-39.85, -21.6, -14.15, -12.15, y, '#9a6b3f');
  h.deco(-30, y + 0.02, -20.5, -23.5, y + 0.04, -14, '#d6b77a');
  for (let x = -30; x < -23.5; x += 1.3) for (let z = -20.5; z < -14; z += 1.3) if ((Math.round((x + 30) / 1.3) + Math.round((z + 20.5) / 1.3)) % 2) h.deco(x, y + 0.04, z, x + 1.3, y + 0.05, z + 1.3, '#b8913a');
  // The stage at the west end, a curtain behind it and a piano on it.
  h.box(-39.85, y, -21.45, -37.2, y + 0.5, -13.8, '#5b3a26');
  h.deco(-39.85, y + 0.5, -21.2, -39.8, y + 2.9, -14, '#8e2f3c');
  h.box(-39.5, y + 0.5, -20.6, -38.2, y + 1.5, -19.0, '#22252b');
  for (const [x, z] of [[-33.5, -19.5], [-33.5, -15.5], [-20.2, -19.5], [-20.2, -15.5], [-16.8, -19.5], [-16.8, -15.5]]) table(h, x, y, z, 1.3, 1.3, '#7a5236', '#f4ecd6');
  for (const [x, z] of [[-34, -17], [-26.75, -17.3], [-19, -17]]) { h.lamp(x, y + 2.6, z, 6); h.deco(x - 0.6, y + 2.75, z - 0.6, x + 0.6, y + 2.8, z + 0.6, GOLD); }
  h.finish(-13.85, -21.6, 0, -12.15, y, '#2d3142');
  h.box(-5, y, -19, 0, y + 1.1, -18.3, '#5b3a26'); h.box(-5.7, y, -20.4, -5, y + 1.1, -18.3, '#5b3a26'); h.deco(-5.8, y + 1.1, -20.5, 0, y + 1.16, -18.2, MARBLE[1]);
  for (const yy of [1.2, 1.7]) h.deco(-4.5, y + yy, -21.6, 0, y + yy + 0.05, -21.25, '#ffd36a', true);
  for (let x = -4.2; x < 0; x += 0.45) h.deco(x - 0.08, y + 1.25, -21.5, x + 0.08, y + 1.55, -21.3, ['#2f6b55', '#c8312c', '#e8c547', '#5a4a6e'][Math.round(-x / 0.45) % 4]);
  for (let x = -4.4; x < 0; x += 1.1) h.box(x - 0.2, y, -17.9, x + 0.2, y + 0.75, -17.5, '#c9a24a');
  for (const z of [-20.2, -16.4]) { h.box(-13.85, y, z - 1, -13.2, y + 1.0, z + 1, '#6e2b33'); h.box(-12.9, y, z - 0.5, -12.1, y + 0.76, z + 0.5, '#5b3a26'); }
  for (const z of [-20, -15.2]) { h.box(-9.3, y, z - 0.35, -8.6, y + 1.1, z + 0.35, '#5b3a26'); }
  for (const [x, z] of [[-11, -18], [-3, -15], [-3, -20.5], [-8, -14]]) h.lamp(x, y + 2.6, z, 5);
  // The middle of the wing: two meeting rooms by the cross hallway, then an open foyer from hallway to hallway.
  h.wallZ(-45, -9, 9, y, [], wall);
  h.wallX(-9, -45, -33, y, [[-39, 1.4]], wall); h.wallX(0, -45, -33, y, [], wall); h.wallX(9, -45, -33, y, [[-39, 1.4]], wall);
  for (const s of [-1, 1]) {
    h.finish(-44.85, s * 0.15, -33.15, s * 8.85, y, '#5d6b7a');
    table(h, -39, y, s * 4.5, 6, 1.2, '#7a5236');
    h.deco(-44.85, y + 0.9, s * 2.5, -44.8, y + 2.2, s * 6.5, '#22252b');
    h.lamp(-39, y + 2.6, s * 4.5, 6);
  }
  h.wallZ(-14, -9, 9, y, [[-4, 3, 2.6], [4, 3, 2.6]], wall);
  h.finish(-26.85, -9, -14.15, 9, y, carpet3);
  h.deco(-24, y + 0.02, -5, -17, y + 0.04, 5, '#c9a24a');
  for (const x of [-23.5, -17.5]) for (const z of [-5.5, 5.5]) h.box(x - 0.35, y, z - 0.35, x + 0.35, y + 3, z + 0.35, '#d8cfbf');
  for (const z of [-1.7, 1.7]) h.box(-22, y, z - 0.45, -19, y + 0.75, z + 0.45, '#2c3f6e');
  h.box(-21, y, -0.6, -20, y + 0.4, 0.6, '#7a5236');
  h.box(-26.85, y, -6, -26.1, y + 1.1, -2, '#5b3a26'); h.deco(-26.9, y + 1.1, -6.05, -26.05, y + 1.15, -1.95, MARBLE[1]);
  for (const z of [-8.2, 8.2]) h.box(-15, y, z - 0.45, -14.3, y + 1.4, z + 0.45, '#3f9148');
  for (const [x, z] of [[-20.5, -6], [-20.5, 0], [-20.5, 6], [-25, 4]]) h.lamp(x, y + 2.6, z, 6);
  // South: three conference rooms and a games room across the middle.
  h.wallX(12, -47.6, 0, y, [[-46.2, 1.4], [-34.6, 1.4], [-23.6, 1.4], [-12, 1.8], [-4, 1.8]], wall);
  for (const x of [-36, -25, -14]) h.wallZ(x, 12, 21.8, y, [], wall);
  for (const [a, b] of [[-47.6, -36], [-36, -25], [-25, -14]]) {
    const c = (a + b) / 2;
    h.finish(a + 0.15, 12.15, b - 0.15, 21.6, y, '#4f5b78');
    table(h, c, y, 17.2, b - a - 4.5, 1.4, '#5b3a26');
    h.deco(c - 2, y + 0.9, 21.55, c + 2, y + 2.2, 21.6, '#f4f4f0');
    h.box(b - 1.0, y, 13.5, b - 0.2, y + 1.0, 14.5, '#e9edf0');
    for (const x of [c - 2, c + 2]) h.lamp(x, y + 2.6, 17.2, 5);
  }
  h.finish(-13.85, 12.15, 0, 21.6, y, '#3b414c');
  for (const x of [-10, -4]) {
    h.box(x - 1.3, y, 15.8, x + 1.3, y + 0.8, 17.2, '#5b3a26'); h.deco(x - 1.15, y + 0.8, 15.95, x + 1.15, y + 0.83, 17.05, '#2f6b55');
    h.lamp(x, y + 2.6, 16.5, 5);
  }
  for (let x = -13.2; x < -5; x += 1.3) { h.box(x - 0.5, y, 20.8, x + 0.5, y + 1.8, 21.45, '#22252b'); h.deco(x - 0.35, y + 1.1, 20.76, x + 0.35, y + 1.55, 20.8, ['#7cd0f0', '#ff5a3c', '#e8c547', '#8bd35a'][Math.round(-x / 1.3) % 4], true); }
  h.box(-2.6, y, 19.8, 0, y + 0.76, 21.2, '#2f7de0'); h.deco(-2.6, y + 0.76, 20.46, 0, y + 0.9, 20.54, '#f4f4f0');
  h.box(-13.85, y, 13.5, -13.1, y + 0.8, 15.5, '#5a4a6e');
  h.lamp(-9, y + 2.6, 20, 5);
}

const carpet3 = '#3a4a6e';
const FLOORS = [guestFloor, spaFloor, eventFloor];

function half(k: Kit, sx: 1 | -1, team: 0 | 1) {
  const h = new Half(k, sx), T = TEAM[team];

  // ---- The garage, under the middle, and the ways down to it.
  h.dig(-33, -9, 0, 9);
  // The first flight up from it, and the lift shafts, go through its roof.
  h.unroof(-33, -7, -31, -3);
  h.unroof(-33, 1, -27, 4);
  h.finish(-33, -9, 0, 9, GARAGE, '#8a8c90');
  for (let x = -24; x <= -6; x += 6) for (const z of [-7.5, 7.5]) {
    // Parking bays, and a car in some.
    h.deco(x - 0.06, GARAGE, z - 1.5, x + 0.06, GARAGE + 0.03, z + 1.5, '#f2f2ee');
    if ((x / 6 + (z > 0 ? 1 : 0) + team) % 2) {
      const c = ['#c8312c', '#2f6b8f', '#e8e4dc', '#2d3142', '#c79a3b'][(x / 6 + 8 + (z > 0 ? 2 : 0)) % 5];
      h.box(x + 0.7, GARAGE, z - 1.05, x + 5.3, GARAGE + 0.85, z + 1.05, c);
      h.box(x + 1.7, GARAGE + 0.85, z - 0.95, x + 4.2, GARAGE + 1.45, z + 0.95, c);
      h.deco(x + 1.65, GARAGE + 0.95, z - 0.96, x + 4.25, GARAGE + 1.35, z + 0.96, '#33404f');
    }
  }
  for (const x of [-21, -9]) for (const z of [-4, 4]) { h.box(x - 0.4, GARAGE, z - 0.4, x + 0.4, 0, z + 0.4, '#b9b6ae'); h.deco(x - 0.42, GARAGE + 0.3, z - 0.42, x + 0.42, GARAGE + 1.1, z + 0.42, '#f2c200'); }
  h.deco(-26, GARAGE, -0.1, 0, GARAGE + 0.03, 0.1, '#f2c200');
  for (let x = -24; x <= -3; x += 7) for (const z of [-4.5, 4.5]) h.lamp(x, -0.6, z, 7);
  h.box(-26.8, GARAGE, 4.2, -25.2, GARAGE + 1.2, 5, '#b07a44');
  // Stairwell and shafts down there: their walls, a door from the stairs, and the lifts open to the garage.
  h.wallX(-9, -33, -27, GARAGE, [], CONCRETE);
  h.wallZ(-27, -9, 1, GARAGE, [[-8, 1.6]], CONCRETE);
  h.wallX(1, -33, -27, GARAGE, [], CONCRETE);
  h.wallX(4, -33, -27, GARAGE, [[-31.5, 1.4], [-28.5, 1.4]], CONCRETE);
  h.wallZ(-30, 1, 4, GARAGE, [], CONCRETE);
  h.wallZ(-27, 1, 4, GARAGE, [], CONCRETE);

  // ---- Every floor's outside walls, and the stairwell and lift shafts in the wing.
  for (const [f, y] of LEVELS.entries()) {
    const wall = WALL[f];
    h.wallZ(-47.8, -22, 22, y, [], wall, 3, 0.4);
    h.wallX(-21.8, -47.6, 0, y, [], wall, 3, 0.4);
    h.wallX(21.8, -47.6, 0, y, [], wall, 3, 0.4);
    // The stairwell: a door from the north hallway onto its landing.
    h.wallX(-9, -33, -27, y, [[-30, 1.6]], wall);
    h.wallZ(-33, -9, 1, y, [], wall); h.wallZ(-27, -9, 1, y, [], wall);
    h.wallX(1, -33, -27, y, [], wall);
    h.deco(-30.3, y + 2.45, -9.2, -29.7, y + 2.7, -9.16, '#2fbf5a', true);
    h.finish(-33, -9, -27, 1, y, '#b9b6ae');
    // Two lifts, their doors to a little lobby open to the south hallway.
    h.wallX(4, -33, -27, y, [[-31.5, 1.4], [-28.5, 1.4]], wall);
    h.wallZ(-30, 1, 4, y, [], wall);
    h.wallZ(-33, 1, 9, y, [], wall); h.wallZ(-27, 1, 9, y, [], wall);
    for (const x of [-31.5, -28.5]) frame(h, x, 4.15, y);
    h.finish(-33, 4, -27, 9, y, MARBLE[1]);
    h.lamp(-30, y + 2.6, 6.5, 5);
  }
  for (const x of [-31.5, -28.5]) h.lift(x - 1.35, 1.15, x + 1.35, 3.85, [GARAGE, ...LEVELS]);
  // Each storey's flight, alternating sides of the stairwell: the west side climbing north, the east climbing south.
  for (const [f, y] of [GARAGE, ...LEVELS.slice(0, 3)].entries()) {
    const west = f % 2 === 0, top = y + 3;
    if (west) h.stairs(-31.95, y, -3.7, 1.7, 6, 'n', '#a9a59b');
    else h.stairs(-28.05, y, -6.3, 1.7, 6, 's', '#a9a59b');
    // Railings round the hole above the flight, but not where it comes up.
    h.rail('z', west ? -30.94 : -29.06, top, -5, 4, [], 1, '#3d4048');
    h.rail('x', west ? -32 : -28, top, west ? -2.94 : -7.06, 2, [], 1, '#3d4048');
  }
  h.lamp(-30, -0.6, -4, 5);
  for (const y of LEVELS) h.lamp(-30, y + 2.6, -4, 5);

  // ---- The ground floor.
  const G = 0;
  // Hallways round the wing, the cross hallway at its end, and the spawn room in its middle.
  h.finish(-47.6, -12, -14, -9, G, CARPET[0]); h.finish(-47.6, 9, -14, 12, G, CARPET[0]); h.finish(-47.6, -9, -45, 9, G, CARPET[0]);
  h.wallX(-12, -47.6, 0, G, [[-42, 1.6], [-32, 2], [-20, 1.6], [-10, 2.4, 2.6]]);
  h.wallX(12, -47.6, 0, G, [[-42, 1.6], [-32, 2], [-20, 1.6], [-10, 2.4, 2.6]]);
  h.wallX(-9, -45, -33, G, [[-41.5, 1.8]]); h.wallX(9, -45, -33, G, [[-41.5, 1.8]]);
  h.wallX(-9, -27, -14, G, [[-20, 2]]); h.wallX(9, -27, -14, G, [[-20, 2]]);
  h.wallZ(-45, -9, 9, G, [[0, 1.8]]);
  // The spawn room: lockers, benches, and the team's colour.
  h.finish(-45, -9, -33, 9, G, '#b9b2a2');
  k.bases.push({ side: team, x0: Math.min(h.x(-45), h.x(-33)), x1: Math.max(h.x(-45), h.x(-33)), z0: -9, z1: 9, y0: G, y1: 3 });
  for (const z of [-6.5, -3, 3, 6.5]) { h.box(-44.85, G, z - 1.2, -44.35, G + 1.9, z + 1.2, '#6d7280'); h.deco(-44.36, G + 0.15, z - 1.1, -44.32, G + 1.75, z + 1.1, T); }
  for (const z of [-4.5, 0, 4.5]) h.box(-35.2, G, z - 1, -34.6, G + 0.45, z + 1, '#a96f38');
  for (const z of [-8.84, 8.8]) h.deco(-44.8, G + 1, z, -33.2, G + 1.4, z + 0.04, T);
  h.deco(-33.2, G + 0.9, -3, -33.16, G + 2.2, 3, T);
  for (const z of [-5, 0, 5]) h.lamp(-39, G + 2.6, z, 6);
  // The lounge, between the wing and the lobby: a bar, sofas, and the team's flag.
  h.finish(-27, -9, -14, 9, G, '#6e2b33');
  h.wallZ(-14, -9, 9, G, [[-5, 2.4, 2.6], [5, 2.4, 2.6]]);
  h.box(-26.85, G, -6, -26.3, G + 2.2, 6, '#4a3326'); for (const yy of [0.9, 1.4, 1.9]) h.deco(-26.32, G + yy, -5.8, -26.2, G + yy + 0.05, 5.8, BRASS);
  for (let z = -5.5; z <= 5.5; z += 0.5) h.deco(-26.3, G + 1.45, z - 0.06, -26.24, G + 1.75, z + 0.06, ['#2f6b55', '#c8312c', '#e8c547', '#6b4a33'][Math.abs(Math.round(z * 2)) % 4]);
  h.box(-25, G, -4.5, -24.2, G + 1.1, 4.5, '#5b3a26'); h.deco(-25.1, G + 1.1, -4.6, -24.1, G + 1.16, 4.6, '#3a2a22');
  for (let z = -4; z <= 4; z += 1.3) h.deco(-23.8, G, z - 0.2, -23.4, G + 0.75, z + 0.2, BRASS);
  for (const z of [-5.5, 5.5]) { h.box(-19.5, G, z - 1.6, -18.7, G + 0.8, z + 1.6, '#5a4a6e'); h.box(-17.5, G, z - 0.6, -16.5, G + 0.45, z + 0.6, '#7a5236'); }
  for (const z of [-7.6, 7.6]) h.box(-15.3, G, z - 0.6, -14.5, G + 0.8, z + 0.6, '#5a4a6e');
  h.deco(-21.5, G, -2.5, -17.5, G + 0.04, 2.5, '#a68a52');
  for (const z of [-5, 0, 5]) h.lamp(-20.5, G + 2.6, z, 6);
  // North of the wing: offices, laundry and the kitchen behind the restaurant. South: a conference room and the gym's locker room.
  h.wallZ(-37, -21.6, -12, G); h.wallZ(-27, -21.6, -12, G); h.wallZ(-14, -21.6, -12, G, [[-17, 1.6]]);
  h.wallZ(-27, 12, 21.6, G); h.wallZ(-14, 12, 21.6, G, [[17, 1.6]]);
  h.finish(-47.6, -21.6, -37, -12, G, '#8f8a7c'); h.finish(-37, -21.6, -27, -12, G, '#c9ced3'); h.finish(-27, -21.6, -14, -12, G, '#d9dde0');
  h.finish(-47.6, 12, -27, 21.6, G, '#4f5b78'); h.finish(-27, 12, -14, 21.6, G, '#b8c2c9');
  for (const [x, z] of [[-45, -18.5], [-41, -18.5], [-45, -15], [-41, -15]]) { h.box(x - 0.8, G, z - 0.45, x + 0.8, G + 0.76, z + 0.45, '#7a5236'); h.deco(x - 0.25, G + 0.76, z - 0.2, x + 0.25, G + 1.1, z + 0.2, '#22252b'); h.box(x - 0.25, G, z + 0.6, x + 0.25, G + 0.9, z + 1.05, '#3d2b22'); }
  h.box(-38.5, G, -21.45, -37.15, G + 2, -16, '#7a5236');
  for (let x = -35.6; x <= -28.5; x += 1.15) { h.box(x - 0.5, G, -21.45, x + 0.5, G + 1, -20.5, '#e9edf0'); h.deco(x - 0.25, G + 0.35, -20.49, x + 0.25, G + 0.85, -20.46, '#5a6470'); }
  for (const x of [-34, -30]) h.box(x - 0.9, G, -16.8, x + 0.9, G + 0.95, -15.2, '#c4c9ce');
  h.box(-26.85, G, -21.45, -14.15, G + 0.95, -20.6, '#b9bfc6'); h.deco(-26.85, G + 0.95, -21.45, -14.15, G + 1, -20.55, '#7b828b');
  for (const x of [-24.5, -20.5]) { h.box(x - 1.2, G, -17.4, x + 1.2, G + 0.95, -15.6, '#c4c9ce'); h.deco(x - 0.8, G + 0.95, -17.1, x - 0.2, G + 0.98, -16.5, '#2d3142'); h.deco(x + 0.2, G + 0.95, -16.5, x + 0.8, G + 0.98, -15.9, '#2d3142'); }
  h.box(-26.85, G, -15, -26, G + 2, -13, '#e9edf0');
  h.box(-44, G, 15.5, -30, G + 0.76, 18, '#5b3a26');
  for (let x = -43; x <= -31; x += 1.5) for (const z of [14.8, 18.7]) h.box(x - 0.25, G, z - 0.25, x + 0.25, G + 0.9, z + 0.25, '#2d3142');
  h.deco(-47.55, G + 0.9, 15, -47.5, G + 2.2, 18.5, '#f4f4f0');
  for (const x of [-26, -24.4, -22.8, -21.2, -19.6]) { h.box(x - 0.72, G, 20.9, x + 0.72, G + 1.9, 21.45, '#6d7280'); h.deco(x - 0.7, G + 0.15, 20.86, x - 0.02, G + 1.75, 20.9, '#8d97a8'); h.deco(x + 0.02, G + 0.15, 20.86, x + 0.7, G + 1.75, 20.9, '#2f7de0'); }
  for (const x of [-24, -18.5]) h.box(x - 1, G, 16.7, x + 1, G + 0.45, 17.3, '#a96f38');
  for (const [x, z] of [[-42, -17], [-32, -17], [-20, -17], [-37, 17], [-20, 17]]) h.lamp(x, G + 2.6, z, 6);
  // The restaurant, north of the lobby: tables, booths along the back and a pass to the kitchen.
  h.finish(-14, -21.6, 0, -12, G, '#8a5a36');
  for (const x of [-11.5, -7.5, -3.5]) for (const z of [-17, -14.3]) {
    h.box(x - 0.6, G, z - 0.6, x + 0.6, G + 0.76, z + 0.6, '#f4ecd6');
    for (const [i, j] of [[-1, 0], [1, 0]]) h.box(x + i * 0.95 - 0.22, G, z + j - 0.22, x + i * 0.95 + 0.22, G + 0.9, z + j + 0.22, '#5b3a26');
    h.deco(x - 0.1, G + 0.76, z - 0.1, x + 0.1, G + 1, z + 0.1, '#c8312c');
  }
  for (const x of [-12, -8, -4]) { h.box(x - 1.3, G, -21.45, x + 1.3, G + 1.1, -21, '#6e2b33'); h.box(x - 0.7, G, -20.95, x + 0.7, G + 0.76, -20.1, '#5b3a26'); }
  for (const [x, z] of [[-10, -19], [-4, -19], [-10, -14.5], [-4, -14.5]]) h.lamp(x, G + 2.6, z, 6);
  // The gym, south of the lobby: running machines, weights, benches and mats.
  h.finish(-14, 12, 0, 21.6, G, '#3b414c');
  for (const x of [-12.5, -10.5, -8.5, -6.5]) { h.box(x - 0.45, G, 19.3, x + 0.45, G + 0.3, 21.3, '#2d3142'); h.box(x - 0.45, G + 0.3, 21.0, x + 0.45, G + 1.4, 21.3, '#6d7280'); h.deco(x - 0.3, G + 1.25, 20.9, x + 0.3, G + 1.45, 21.0, '#7cd0f0', true); }
  h.box(-3.5, G, 21.0, -0.5, G + 1.5, 21.45, '#3d4048'); for (let x = -3.2; x < -0.6; x += 0.5) h.deco(x - 0.15, G + 0.2, 20.7, x + 0.15, G + 0.5, 21.0, '#22252b');
  for (const z of [14.5, 17]) { h.box(-5, G, z - 0.3, -3.2, G + 0.5, z + 0.3, '#2d3142'); h.box(-2.5, G, z - 0.6, -0.5, G + 1.6, z + 0.6, '#6d7280'); }
  h.deco(-13.5, G, 13, -9, G + 0.04, 17, '#2f6b8f');
  h.deco(-13.85, G + 0.3, 13, -13.82, G + 2.4, 20, '#cfe4ee');
  for (const [x, z] of [[-10, 15], [-4, 15], [-10, 19.5], [-4, 19.5]]) h.lamp(x, G + 2.6, z, 6);
  // The lobby: marble, a desk under each gallery, sofas, pillars up to the roof, and the grand stairs.
  for (let x = -14; x < 0; x += 2) for (let z = -12; z < 12; z += 2) h.finish(x, z, x + 2, z + 2, G, MARBLE[((x + z) / 2 + 100) % 2]);
  h.deco(-3, G, -3, 0, G + 0.04, 3, '#6e2b33'); h.deco(-2.4, G, -2.4, 0, G + 0.05, 2.4, GOLD);
  h.box(-4, G, -11.6, 0, G + 1.1, -10.7, '#5b3a26'); h.deco(-4.1, G + 1.1, -11.7, 0, G + 1.16, -10.6, MARBLE[1]);
  h.deco(-3.5, G + 0.9, -11.85, 0, G + 2.6, -11.83, '#7a5236'); h.deco(-2, G + 1.6, -11.83, 0, G + 2.3, -11.8, GOLD);
  h.box(-3, G, 10.7, 0, G + 1.1, 11.6, '#5b3a26'); h.deco(-3.1, G + 1.1, 10.6, 0, G + 1.16, 11.7, MARBLE[1]);
  for (const z of [-9, 9]) { h.box(-11.4, G, z - 0.4, -10.6, ROOF - 0.2, z + 0.4, '#d8cfbf'); h.deco(-11.55, G, z - 0.55, -10.45, G + 0.4, z + 0.55, GOLD); }
  for (const z of [-7.6, 7.6]) h.box(-13.85, G, z - 1.2, -13.1, G + 0.85, z + 1.2, '#2f6b55');
  for (const z of [-3.6, 3.6]) { h.box(-5.4, G, z - 0.5, -4.4, G + 1.2, z + 0.5, '#7a5236'); h.box(-5.3, G + 1.2, z - 0.4, -4.5, G + 1.9, z + 0.4, '#3f9148'); }
  for (const z of [-4.5, 4.5]) h.box(-9.8, G, z - 1.1, -8.4, G + 0.9, z + 1.1, '#6e2b33');
  h.box(-13.8, G, -1.2, -13, G + 1.0, 1.2, '#7a5236');
  for (const s of [-1, 1]) {
    // Grand stairs up from the lobby to the gallery, north and south.
    h.stairs(-6.5, G, s * 5.7, 3, 6, s < 0 ? 'n' : 's', MARBLE[0]);
    h.deco(-8.05, G, s * 5.4 - 0.1, -7.95, G + 1.2, s * 5.4 + 0.1, BRASS); h.deco(-5.05, G, s * 5.4 - 0.1, -4.95, G + 1.2, s * 5.4 + 0.1, BRASS);
    h.deco(-8, G + 0.3, s * 6, -5, G + 0.32, s * 8.4, '#8e2f3c');
  }
  for (const [x, z] of [[-12.5, -10.5], [-12.5, 10.5], [-6, -10.5], [-6, 10.5], [-12.5, 0]]) h.lamp(x, G + 2.6, z, 6);
  for (const x of [-37, -25]) { h.sconce(x, G + 2, -11.85, 's'); h.sconce(x, G + 2, 11.85, 'n'); }
  for (const z of [-12, 12]) h.sconce(-7.5, G + 2, z + (z < 0 ? 0.15 : -0.15), z < 0 ? 's' : 'n');

  // ---- The upper floors: on each the same hallways round the wing, the stairs and lifts, and galleries round the atrium; the rooms off them are each floor's own.
  for (const f of [1, 2, 3]) {
    const y = LEVELS[f], carpet = CARPET[f];
    // The floor, open over the atrium, the lifts, and the flight up to it.
    const flight: Rect = f % 2 === 1 ? [-29, -7, -27, -3] : [-33, -7, -31, -3];
    h.slab(-48, -22, 0, 22, y, CEIL, [[-11, -9, 0, 9], [-33, 1, -27, 4], flight]);
    h.finish(-47.6, -12, 0, -9, y, carpet); h.finish(-47.6, 9, 0, 12, y, carpet); h.finish(-47.6, -9, -45, 9, y, carpet); h.finish(-14, -9, -11, 9, y, carpet);
    for (const z of [-11.95, 11.85]) h.deco(-47.6, y + 0.02, z, 0, y + 0.03, z + 0.1, GOLD);
    FLOORS[f - 1](h, y);
    // The atrium's edge: a brass railing, open where the grand stairs come up on the first floor and at the glass lift.
    const up = f === 1 ? [[-6.5, 3]] as [number, number][] : [];
    h.rail('x', -5.5, y, -9.06, 11, up); h.rail('x', -5.5, y, 9.06, 11, up);
    h.rail('z', -11.06, y, 0, 18, [[0, 3]]);
    // Hallway lamps, a fire extinguisher by the stairs, and night lights.
    for (let x = -45; x <= -3; x += 6) for (const z of [-10.5, 10.5]) h.lamp(x, y + 2.6, z, 5);
    for (const z of [-6, 0, 6]) { h.lamp(-46.3, y + 2.6, z, 5); h.lamp(-12.5, y + 2.6, z, 5); }
    h.box(-33.6, y, -9.3, -33.25, y + 0.7, -9.15, '#c8312c');
    for (const x of [-37.5, -22.5]) { h.sconce(x, y + 2, -11.85, 's'); h.sconce(x, y + 2, 11.85, 'n'); }
    h.sconce(-47.6, y + 2, 3, 'e');
  }

  // ---- The glass lift in the atrium: posts at its corners, panes nobody can pass, and a door to the west at each floor.
  h.lift(-10.9, -1.4, -8.1, 1.4, LEVELS);
  for (const z of [-1.45, 1.45]) for (const x of [-10.95, -8.05]) h.box(x - 0.08, G, z - 0.08, x + 0.08, ROOF - 0.2, z + 0.08, '#c0c4cc');
  for (const y of [...LEVELS, ROOF - 0.4]) {
    for (const z of [-1.45, 1.45]) h.deco(-10.95, y + 2.45, z - 0.05, -8.05, y + 2.55, z + 0.05, '#c0c4cc');
    h.deco(-8.1, y + 2.45, -1.45, -8.0, y + 2.55, 1.45, '#c0c4cc');
    h.deco(-10.9, y + 0.9, -1.4, -8.1, y + 1.0, -1.35, '#c0c4cc'); h.deco(-10.9, y + 0.9, 1.35, -8.1, y + 1.0, 1.4, '#c0c4cc'); h.deco(-8.15, y + 0.9, -1.4, -8.1, y + 1.0, 1.4, '#c0c4cc');
  }
  for (const z of [-1.47, 1.47]) h.box(-10.95, G, z - 0.03, -8.05, ROOF - 0.2, z + 0.03, '#fff', { off: true, hide: true, see: true });
  h.box(-8.08, G, -1.45, -8.02, ROOF - 0.2, 1.45, '#fff', { off: true, hide: true, see: true });
  for (const [i, y] of LEVELS.entries()) h.box(-11, y + 2.4, -1.45, -10.9, (LEVELS[i + 1] ?? ROOF - 0.2), 1.45, '#fff', { off: true, hide: true, see: true });
  h.deco(-10.9, ROOF - 0.7, -1.4, -8.1, ROOF - 0.2, 1.4, '#3d4048');
  h.lamp(-9.5, ROOF - 0.8, 0, 6);

  // ---- The roof: a parapet, the skylight over the atrium, and machinery.
  h.box(-48, ROOF - 0.2, -22, 0, ROOF + 0.2, 22, '#b9b4aa');
  h.box(-11, ROOF - 0.21, -9, 0, ROOF + 0.21, 9, '#cfe9f5', { off: true, glow: true });
  for (let x = -11; x < 0; x += 2.75) h.deco(x - 0.06, ROOF + 0.21, -9, x + 0.06, ROOF + 0.35, 9, '#c0c4cc');
  h.box(-48, ROOF + 0.2, -22, -47.6, ROOF + 1, 22, '#d9c9a8'); h.box(-47.6, ROOF + 0.2, -22, 0, ROOF + 1, -21.6, '#d9c9a8'); h.box(-47.6, ROOF + 0.2, 21.6, 0, ROOF + 1, 22, '#d9c9a8');
  for (const [x, z] of [[-40, -15], [-34, -15], [-40, 15]]) { h.box(x - 1.5, ROOF + 0.2, z - 1.2, x + 1.5, ROOF + 1.8, z + 1.2, '#9aa0a8'); h.deco(x - 0.9, ROOF + 1.8, z - 0.9, x + 0.9, ROOF + 1.9, z + 0.9, '#3d4048'); }
  h.box(-31.5, ROOF + 0.2, 0.5, -27.5, ROOF + 2.4, 4.5, '#cfc6b4');
  h.box(-22, ROOF + 0.2, -16, -18, ROOF + 0.9, -12, '#3d4048');
  // The outside: a stone face with a band at each floor, and the front doors to the south.
  for (const y of LEVELS) h.deco(-48.3, y + 2.85, -22.3, -48.25, y + 3.1, 22.3, '#c9b48a');
  h.deco(-48.25, -0.3, -22.25, -48, ROOF + 1, 22.25, '#d9c9a8');
  h.deco(-48, -0.3, -22.25, 0, ROOF + 1, -22, '#d9c9a8'); h.deco(-48, -0.3, 22, 0, ROOF + 1, 22.25, '#d9c9a8');
  for (const y of LEVELS) for (const z of [-22.27, 22.25]) h.deco(-48, y + 2.85, z, 0, y + 3.1, z + 0.02, '#c9b48a');
  // Painted windows, outside only, for how it looks from the street.
  for (const y of LEVELS.slice(1)) {
    for (let x = -46.5; x < -1; x += 5) for (const z of [-22.3, 22.26]) { h.deco(x, y + 0.9, z, x + 1.5, y + 2.3, z + 0.04, '#2a3550'); h.deco(x - 0.1, y + 0.8, z, x + 1.6, y + 0.9, z + 0.06, '#efe4cc'); }
    for (let z = -19; z < 20; z += 5) { h.deco(-48.3, y + 0.9, z, -48.26, y + 2.3, z + 1.5, '#2a3550'); h.deco(-48.32, y + 0.8, z - 0.1, -48.26, y + 0.9, z + 1.6, '#efe4cc'); }
  }
  h.deco(-6, -0.3, 22.25, 0, 3.2, 23.5, '#3d4048'); h.deco(-6.4, 3.2, 22.25, 0, 3.5, 25, '#8e2f3c');
  h.deco(-5.5, 0, 22.3, -0.5, 2.6, 22.34, '#5f7f99');
  h.deco(-6.2, 3.5, 24.85, 0, 3.6, 25, GOLD);
}

/** What stands on x 0 itself: walls between the middle rooms, where they are bedrooms, and the chandelier. Built once. */
function middle(k: Kit) {
  for (const [f, bands] of [[1, [-1, 1]], [2, [1]]] as const) for (const s of bands) k.wall('z', 0, s * 16.9, 9.4, 3, [], WALL[f], LEVELS[f], 0.3, TRIM);
  // A chandelier down the atrium, its lights at each floor.
  k.deco(0.06, ROOF - 4.4, 0.06, '#3d4048', 0, 4.4, 0);
  for (const [y, r] of [[8.4, 1.6], [6.2, 1.1], [4.4, 0.7]] as const) {
    k.deco(r * 2, 0.12, r * 2, GOLD, 0, y, 0);
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) k.deco(0.22, 0.3, 0.22, '#fff3c4', i * r, y + 0.12, j * r, { glow: true });
    k.lamps.push({ x: 0, y: y - 0.3, z: 0, i: 10 });
  }
  // HOTEL on the roof, in lit letters facing the street.
  const glyphs: Record<string, string[]> = {
    H: ['1001', '1001', '1111', '1001', '1001'], O: ['0110', '1001', '1001', '1001', '0110'], T: ['1111', '0110', '0110', '0110', '0110'], E: ['1111', '1000', '1110', '1000', '1111'], L: ['1000', '1000', '1000', '1000', '1111'],
  };
  const px = 0.55, word = 'HOTEL', wide = word.length * 4 * px + (word.length - 1) * px;
  [...word].forEach((ch, n) => glyphs[ch].forEach((row, r) => [...row].forEach((on, c) => {
    if (on === '1') k.deco(px, px, 0.3, '#ff5a3c', -wide / 2 + n * 5 * px + c * px + px / 2, ROOF + 1 + (4 - r) * px, 18.5, { glow: true });
  })));
  k.deco(wide + 1, 0.3, 0.6, '#3d4048', 0, ROOF + 0.2, 18.5);
  for (const x of [-wide / 2, wide / 2]) k.deco(0.15, 1, 0.15, '#3d4048', x, ROOF + 0.2, 18.8);
}

piece('Connectors', 'both', 'Grand hotel', {}, k => {
  half(k, -1, 0);
  half(k, 1, 1);
  middle(k);
});

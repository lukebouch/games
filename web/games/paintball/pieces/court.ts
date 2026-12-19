// Castle Creek's castle, dressed for the Duck Fair: the great keep, and the banners, well, tables and braziers of its yard and walls.
import { C, FACING, OUT, cut, type Axis, type Kit, type Opening, type Rect, type Side } from '../kit.ts';
import { barrel, both } from './parts.ts';
import { colour, num, piece } from './piece.ts';

type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
/** The castle's livery, a gold duck on green: neither team's. */
export const GREEN = '#2f6b46', GOLD = '#ffca29';
export const JADE = '#116760', JADE_LIGHT = '#1d8876';
const GILT = '#d9a01a', BILL = '#f0892a', INK = '#2d2a2e', STONE = '#e6d9bc', STONE2 = '#cdbd9b', TRIM = '#f6eedb';
const IRON = '#55595f', OAK = '#8a5a36', BOARD = '#b98352', BRONZE = '#d9a441', VELVET = '#8e2f4f', FLAME = '#ff7a2b', BLAZE = '#ffc94a', FLOOR = '#c19a6b', CLOTH = '#f7f0de';
const lit = { glow: true };

/** The gold duck of the castle's arms, about `s` long, facing right as you look at a face that looks `out`. x, y, z is its foot on the face; `lift` how far it stands off. */
export function duck(k: Kit, x: number, y: number, z: number, s: number, out: Side, f: Flags = {}, lift = 0.02, c = GOLD) {
  const [i, j] = OUT[out];
  // Along the face to the viewer's right is (j, -i). Details are thicker, so they show on both sides of a vane.
  const part = (u: number, v: number, w: number, h: number, colour: string, t = 0.04) =>
    k.deco(i ? t : w * s, h * s, i ? w * s : t, colour, x + j * u * s + i * lift, y + v * s, z - i * u * s + j * lift, f);
  part(-0.04, 0.1, 0.66, 0.28, c); part(0.02, 0.03, 0.46, 0.1, c); part(-0.4, 0.3, 0.14, 0.14, c);
  part(0.2, 0.36, 0.16, 0.14, c); part(0.25, 0.46, 0.3, 0.24, c); part(0.46, 0.52, 0.2, 0.08, BILL, 0.06);
  part(0.3, 0.6, 0.06, 0.06, INK, 0.08); part(-0.1, 0.19, 0.34, 0.12, GILT, 0.08);
}

/** A swallow-tailed banner with the duck, `l` long, hung from a gold bar at y against a face that looks `out`. */
export function banner(k: Kit, x: number, y: number, z: number, l: number, out: Side, c = GREEN, width = 1) {
  const [i, j] = OUT[out], sway = { breeze: 0.12 };
  const put = (u: number, v: number, w: number, h: number, colour: string, lift: number, f: Flags = {}) => k.deco(i ? 0.05 : w * width, h, i ? w * width : 0.05, colour, x + j * u * width + i * lift, v, z - i * u * width + j * lift, f);
  k.deco(i ? 0.14 : 1.5 * width, 0.1, i ? 1.5 * width : 0.14, GOLD, x + i * 0.06, y - 0.1, z + j * 0.06);
  put(0, y - l + 0.35, 1.2, l - 0.45, c, 0.06, sway);
  for (const e of both) {
    put(e * 0.55, y - l + 0.35, 0.1, l - 0.45, GOLD, 0.075, sway);
    put(e * 0.33, y - l, 0.54, 0.36, c, 0.06, { breeze: 0.3 });
  }
  duck(k, x, y - l / 2 - 0.3 * width, z, 0.85 * width, out, sway, 0.1);
}

/** A trestle table along x laid for the fair, with a bench each side: waist-high cover. Its food is only drawn. */
export function feast(k: Kit, x: number, y: number, z: number, l: number) {
  k.off(l, 0.1, 1, BOARD, x, y + 0.78, z);
  // Boards under the top stop paint low down, and nobody wedges in.
  k.off(l - 0.5, 0.78, 0.5, OAK, x, y, z);
  k.deco(l + 0.04, 0.02, 1.04, CLOTH, x, y + 0.88, z);
  k.deco(l - 0.2, 0.02, 0.38, GREEN, x, y + 0.9, z);
  for (const e of both) {
    k.box(l - 0.3, 0.45, 0.35, OAK, x, y, z + e * 0.85);
    k.deco(0.12, 0.78, 0.9, OAK, x + e * (l / 2 - 0.35), y, z);
    k.deco(l + 0.04, 0.3, 0.03, CLOTH, x, y + 0.6, z + e * 0.52);
    k.deco(l - 0.2, 0.022, 0.04, GOLD, x, y + 0.9, z + e * 0.19);
  }
  const n = Math.max(2, Math.round((l - 0.4) / 1.1)), t = y + 0.92;
  for (let i = 0; i < n; i++) {
    const u = x + (i - (n - 1) / 2) * (l - 1) / (n - 1), d = (i % 2 ? 1 : -1) * 0.32;
    // Something for every place: tankards by the edge, and down the runner a loaf, a pie, the roast, fruit and cheese.
    k.deco(0.12, 0.2, 0.12, '#aeb4bd', u + 0.3, t - 0.02, z - d);
    if (i % 5 === 0) { k.deco(0.38, 0.15, 0.22, '#d39a52', u, t, z); k.deco(0.3, 0.06, 0.15, '#b97a3a', u, t + 0.15, z); }
    else if (i % 5 === 1) { k.deco(0.44, 0.09, 0.44, '#e2ad5f', u, t, z); k.deco(0.3, 0.03, 0.3, '#a33a55', u, t + 0.09, z); k.deco(0.06, 0.04, 0.3, '#e2ad5f', u, t + 0.1, z); }
    else if (i % 5 === 2) { k.deco(0.64, 0.03, 0.42, '#c9ced6', u, t, z); k.deco(0.42, 0.22, 0.28, '#9a4c28', u, t + 0.03, z); k.deco(0.1, 0.08, 0.08, CLOTH, u + 0.26, t + 0.12, z); }
    else if (i % 5 === 3) { k.deco(0.42, 0.08, 0.42, OAK, u, t, z); k.deco(0.13, 0.13, 0.13, '#d83a3a', u - 0.08, t + 0.08, z - 0.06); k.deco(0.13, 0.13, 0.13, '#f2cf3a', u + 0.08, t + 0.08, z + 0.05); k.deco(0.12, 0.12, 0.12, '#7cc24a', u, t + 0.19, z); }
    else { k.deco(0.32, 0.17, 0.24, '#f3cf55', u, t, z); k.deco(0.1, 0.06, 0.1, '#e8b53e', u - 0.08, t + 0.08, z + 0.13); }
  }
}

/** Teeth spaced evenly along a wall, about `every` apart with one at each end, so that a half turn puts them where they were. */
function teeth(k: Kit, ax: Axis, x: number, z: number, l: number, y: number, c: string, h = 1, every = 1.9) {
  const n = Math.max(1, Math.round((l - 1) / every));
  k.merlons(ax, x, z, l, y, c, [], 0.4, 1, (l - 1) / n, h);
}
/** A wall from a to b along an axis at v across it. Its openings are placed from 0, and the tall ones get round heads; windows that tall are glazed at the top, lit from within, above everybody's head. */
function along(k: Kit, ax: Axis, v: number, a: number, b: number, y: number, h: number, ops: Opening[], c: string, t: number) {
  const m = (a + b) / 2, put = (u: number, w: number, y0: number, q: number, d: number, colour: string, f: Flags = {}) => ax === 'x' ? k.deco(w, q, d, colour, u, y0, v, f) : k.deco(d, q, w, colour, v, y0, u, f);
  k.wall(ax, ax === 'x' ? m : v, ax === 'x' ? v : m, Math.abs(b - a), h, ops.map(([at, w, y0, y1]): Opening => [at - m, w, y0, y1]), c, y, t, TRIM);
  for (const [at, w, y0, y1] of ops) if (y1 - y0 > 1.6) {
    for (const e of both) put(at + e * w / 2, 0.5, y + y1 - 0.25, 0.5, t - 0.04, c, ax === 'x' ? { rz: Math.PI / 4 } : { rx: Math.PI / 4 });
    if (y0) { put(at, w, y + y1 - 0.9, 0.1, t - 0.1, TRIM); put(at, w, y + y1 - 0.8, 0.8, 0.06, '#ffd98a', lit); }
  }
}
/** A band round the outside of a face that looks `out`, from a to b along it. */
function band(k: Kit, ax: Axis, v: number, a: number, b: number, out: number, y: number, h: number, d: number, c: string, wrap = true) {
  const m = (a + b) / 2, l = Math.abs(b - a) + (wrap ? 2 * d : 0), q = v + out * d / 2;
  if (ax === 'x') k.deco(l, h, d, c, m, y, q); else k.deco(d, h, l, c, q, y, m);
}
function flowers(k: Kit, x: number, y: number, z: number, out: Side) {
  const [i, j] = OUT[out], put = (u: number, v: number, w: number, h: number, d: number, c: string) => k.deco(i ? d : w, h, i ? w : d, c, x + j * u + i * 0.2, y + v, z - i * u + j * 0.2);
  put(0, 0, 1.4, 0.24, 0.32, OAK); put(0, 0.24, 1.3, 0.14, 0.26, C.leaf2);
  for (const u of [-0.35, 0.35]) put(u, 0.34, 0.22, 0.14, 0.18, u < 0 ? GOLD : CLOTH);
}

const HALL = 4.3, WALK = 9.4, CROWN = 12.4, BELFRY = 16, STOREY = HALL - 0.35;
const BODY: Rect = [-9, -6, 9, 6];
/** The bell tower's square, on the northeast corner. The twin tower is its half turn. */
const TOWER: Rect = [6.3, -8.7, 11.7, -3.3];
/** The great stair's opening in the hall floor, by the east door. The bottom tread stops short of the wall so there is room to turn. */
const STAIR: Rect = [3.6, 1.4, 6.6, 3];
const flip = ([a, b, c, d]: Rect, s: number): Rect => s > 0 ? [a, b, c, d] : [-c, -d, -a, -b];
const slit = (at: number): Opening => [at, 0.6, 1.3, 2.9];
const tall = (at: number, w = 1.3): Opening => [at, w, 1, 3.9];
const gate = (at: number, w = 2.4): Opening => [at, w, 0, 3];

/** Everything on one side of a half turn: the northeast half as it is, the southwest turned. Solids are the same in both, and decoration tells them apart. */
function half(k: Kit, s: number, walls: string) {
  const bell = s > 0, X = (n: number) => s * n, S = (d: Side): Side => bell ? d : FACING[d];
  const W = (ax: Axis, v: number, a: number, b: number, y: number, h: number, ops: Opening[], t = 0.6) => along(k, ax, s * v, s * a, s * b, y, h, ops.map(([at, w, y0, y1]): Opening => [s * at, w, y0, y1]), walls, t);
  const B = (ax: Axis, v: number, a: number, b: number, out: number, y: number, h: number, d: number, c: string, wrap = true) => band(k, ax, s * v, s * a, s * b, s * out, y, h, d, c, wrap);

  // Walls: the long side and the end of the body, and the tower round its corner, which opens into both floors.
  for (const y of [0, HALL]) {
    const up = y > 0, h = up ? WALK - HALL - 0.35 : STOREY;
    W('x', -5.7, -9, 6.8, y, h, up ? [tall(-7), tall(-4.4), tall(4.4)] : [gate(-4, 2.2), slit(-7), slit(3.6)]);
    W('z', 8.7, -3.3, 5.4, y, h, up ? [gate(0), tall(3.2)] : [gate(0)]);
    W('x', -8.45, 6.3, 11.7, y, h, up ? [tall(9, 1.1)] : [], 0.5);
    W('z', 11.45, -8.2, -3.3, y, h, up ? [tall(-5.8, 1.1)] : [], 0.5);
    W('z', 6.55, -8.2, -6, y, h, [], 0.5);
    W('x', -3.55, 8.4, 11.2, y, h, up ? [tall(9.8, 1)] : [], 0.5);
  }
  // Arrow slits in the tower's foot, drawn only.
  k.deco(0.3, 1.4, 0.04, INK, X(9), 1.4, X(-8.72)); k.deco(0.04, 1.4, 0.3, INK, X(11.72), 1.4, X(-5.8)); k.deco(0.3, 1.4, 0.04, INK, X(9.8), 1.4, X(-3.28));
  // The tower's lookout over the roof walk, with a door onto it from each side.
  W('x', -8.45, 6.3, 11.7, WALK, CROWN - WALK, [[9, 1.4, 0.9, 2.3]], 0.5);
  W('z', 11.45, -8.2, -3.3, WALK, CROWN - WALK, [[-6, 1.4, 0.9, 2.3]], 0.5);
  W('z', 6.55, -8.2, -3.8, WALK, CROWN - WALK, [[-4.9, 1.3, 0, 2.3]], 0.5);
  W('x', -3.55, 6.3, 11.2, WALK, CROWN - WALK, [[7.6, 1.3, 0, 2.3]], 0.5);

  // Up the tower: stairs along its far wall to the hall, then a ladder to the lookout.
  // Turn on a square landing. A straight flight here leaves the first tread against the wall.
  const rise = HALL / 8;
  k.stairs(X(10.5), 0, X(-5.8), 1.4, 3, S('n'), STONE2, rise, 0.4);
  k.box(3, 4 * rise, 1.4, STONE2, X(9.7), 0, X(-7.5));
  k.stairs(X(9.6), 4 * rise, X(-7.5), 1.4, 4, S('w'), STONE2, rise, 0.4);
  // Pale nosings pick out the turn in the shadow of the landing.
  for (let i = 0; i < 4; i++) k.deco(1.4, 0.06, 0.08, TRIM, X(10.5), (i + 1) * rise - 0.05, X(-5.62 - i * 0.4));
  for (let i = 0; i < 4; i++) k.deco(0.08, 0.06, 1.4, TRIM, X(9.78 - i * 0.4), (i + 5) * rise - 0.05, X(-7.5));
  k.rail('x', X(9.7), HALL, X(-6.72), 3, [], 0.8, GREEN);
  k.deco(3, 0.08, 0.22, GOLD, X(9.7), HALL + 0.8, X(-6.72));
  k.ladder(X(9.8), X(-5), HALL, WALK, S('s'));
  k.bracket(X(11.2), 3.2, X(-5.1), S('w'));
  k.bracket(X(11.2), WALK + 2, X(-7.4), S('w'));
  k.bracket(X(11.2), HALL + 2.6, X(-4.6), S('w'));

  // The great stair: broad steps from beside the door up into the hall, with a green runner rodded in gold.
  // The hall floor is the eighth tread. Leave a turning space by the door and
  // keep every rise on its own half-metre navigation cell.
  const [x0, z0, edge, z1] = STAIR, x1 = edge + 0.25, run = (x1 - x0) / 7, sz = (z0 + z1) / 2, rail = (x0 + edge) / 2;
  k.stairs(X(x1 - run / 2), 0, X(sz), z1 - z0, 7, S('w'), STONE2, rise, run);
  k.deco(0.1, rise, z1 - z0, STONE2, X(x0 - 0.05), HALL - rise, X(sz));
  for (let n = 0; n < 7; n++) {
    const u = x1 - (n + 0.5) * run, h = (n + 1) * rise;
    k.deco(run, 0.03, 1.1, GREEN, X(u), h, X(sz)); k.deco(0.03, rise, 1.1, GREEN, X(u + run / 2 + 0.015), h - rise, X(sz));
    k.deco(0.05, 0.05, 1.24, GOLD, X(u + run / 2 + 0.04), h - rise, X(sz));
    // From the fourth step a balustrade you can see and shoot through, so the first steps are open to come at from the door.
    if (n >= 3) { k.barrier(run, 1, 0.1, X(u), h, X(z0 + 0.05)); k.deco(0.1, 0.9, 0.1, TRIM, X(u), h, X(z0 + 0.05)); }
  }
  k.deco(0.03, rise, 1.1, GREEN, X(x0 + 0.015), HALL - rise, X(sz));
  k.deco(0.05, 0.05, 1.24, GOLD, X(x0 + 0.04), HALL - rise, X(sz));
  // Its oak handrail slopes as the stair does, from a newel capped in gold.
  const nx = x1 - 3 * run, ny = 4 * rise + 0.95, slope = (HALL + 0.95 - ny) / (nx - x0 - 0.4), tilt = -s * Math.atan(slope), sloped = (l: number) => Math.hypot(l, l * slope);
  k.deco(sloped(nx - x0 - 0.4), 0.1, 0.12, OAK, X((x0 + 0.4 + nx) / 2), (ny + HALL + 0.95) / 2 - 0.05, X(z0 + 0.05), { rz: tilt });
  k.off(0.44, ny + 0.1, 0.44, walls, X(nx + 0.2), 0, X(z0 - 0.14)); k.deco(0.54, 0.1, 0.54, TRIM, X(nx + 0.2), ny + 0.1, X(z0 - 0.14)); k.deco(0.24, 0.24, 0.24, GOLD, X(nx + 0.2), ny + 0.2, X(z0 - 0.14));
  // Round the top, a parapet to fight from, newels capped in gold, and a lantern to light the way up.
  for (const v of [z0 - 0.125, z1 + 0.125]) { k.off(edge - x0, 0.95, 0.25, walls, X(rail), HALL, X(v)); k.deco(edge - x0, 0.08, 0.33, TRIM, X(rail), HALL + 0.95, X(v)); }
  k.off(0.25, 0.95, z1 - z0 + 0.5, walls, X(edge + 0.125), HALL, X(sz)); k.deco(0.33, 0.08, z1 - z0 + 0.5, TRIM, X(edge + 0.125), HALL + 0.95, X(sz));
  for (const v of [z0 - 0.125, z1 + 0.125]) { k.off(0.4, 1.25, 0.4, walls, X(x0 + 0.2), HALL, X(v)); k.deco(0.5, 0.1, 0.5, TRIM, X(x0 + 0.2), HALL + 1.25, X(v)); k.deco(0.22, 0.22, 0.22, GOLD, X(x0 + 0.2), HALL + 1.35, X(v)); }
  k.lantern(X(x0 + 0.2), HALL + 1.77, X(z0 - 0.125), 4);
  k.bracket(X(8.4), 3.1, X(z1 - 0.4), S('w'));
  // Beams under each floor, framing the stair's opening, and stout pillars holding up the hall.
  k.deco(0.36, 0.4, 10.8, OAK, X(3.2), STOREY - 0.4, 0);
  for (const [a, b] of [[-5.4, z0], [z1, 5.4]]) k.deco(0.36, 0.4, b - a, OAK, X(6.6), STOREY - 0.4, X((a + b) / 2));
  for (const v of [z0 - 0.18, z1 + 0.18]) k.deco(edge - 3.02, 0.4, 0.36, OAK, X((edge + 3.38) / 2), STOREY - 0.4, X(v));
  k.deco(0.36, 0.4, z1 - z0 + 0.72, OAK, X(edge + 0.18), STOREY - 0.4, X(sz));
  for (const x of [3.2, 6.6]) k.deco(0.36, 0.45, 10.8, OAK, X(x), WALK - 0.8, 0);
  k.off(0.9, STOREY, 0.9, walls, X(3.2), 0, X(-2.9)); k.deco(1.2, 0.3, 1.2, TRIM, X(3.2), STOREY - 0.7, X(-2.9)); k.deco(1.2, 0.3, 1.2, STONE2, X(3.2), 0, X(-2.9));
  // A green dado round the hall, railed in gold.
  for (const [ax, v, a, b] of [['x', -5.38, -8.4, 6.3], ['z', 8.38, -3.8, -1.2], ['z', 8.38, 1.2, 5.4]] as const) { B(ax, v, a, b, 0, HALL, 0.9, 0.05, GREEN, false); B(ax, v, a, b, 0, HALL + 0.9, 0.08, 0.08, GOLD, false); }

  // Battlements round this half of the roof walk, and the causeway from the hall to the wall walk.
  teeth(k, 'x', X(-0.85), X(-5.8), 14.3, WALK, walls);
  teeth(k, 'z', X(8.8), X(0.85), 8.3, WALK, walls);
  const mid = (9 + 29.1) / 2, cl = 29.1 - 9;
  k.box(cl, 0.45, 3.8, STONE2, X(mid), HALL - 0.45, 0);
  for (const e of both) {
    k.off(cl, 0.6, 0.4, walls, X(mid), HALL, e * 1.7); k.deco(cl, 0.08, 0.5, TRIM, X(mid), HALL + 0.6, e * 1.7);
    teeth(k, 'x', X(mid), e * 1.7, cl, HALL + 0.6, walls, 0.8, 3.2);
    k.deco(cl, 0.3, 0.04, GREEN, X(mid), HALL - 0.42, e * 1.92); k.deco(cl, 0.07, 0.05, GOLD, X(mid), HALL - 0.12, e * 1.92);
    for (const x of [15.5, 22.5]) {
      k.off(1.2, HALL - 0.45, 0.7, walls, X(x), 0, e * 1.55);
      k.deco(2.4, 0.45, 0.7, walls, X(x), HALL - 0.9, e * 1.55);
    }
  }
  k.hang(X(19), HALL - 0.45, 0, 0.6);

  // A slim turret on the other corner, roofed in slate.
  const tx = X(9.7), tz = X(6.7);
  k.off(3.4, WALK + 2, 3.4, walls, tx, 0, tz); k.deco(3.7, 0.35, 3.7, TRIM, tx, WALK + 1.65, tz);
  k.off(4.2, 0.3, 4.2, JADE, tx, WALK + 2, tz);
  k.deco(4.26, 0.16, 4.26, GOLD, tx, WALK + 1.96, tz);
  for (let n = 0; n < 7; n++) k.off(3.6 - n * 0.5, 0.7, 3.6 - n * 0.5, n % 2 ? JADE_LIGHT : JADE, tx, WALK + 2.3 + n * 0.7, tz);
  k.deco(0.32, 0.32, 0.32, GOLD, tx, WALK + 7.2, tz); k.deco(0.08, 0.7, 0.08, GOLD, tx, WALK + 7.5, tz);
  for (const y of [2.2, 6.4, 9.6]) { k.deco(0.06, 1, 0.24, INK, X(11.42), y, tz); k.deco(0.24, 1, 0.06, INK, tx, y, X(8.42)); }

  // Outside: a plinth, a string course at the hall floor, a stepped cornice under the battlements, and the tower's own courses.
  const faces: [Axis, number, number, number, number][] = [['x', -6, -8, 6.3, -1], ['z', 9, -3.3, 5, 1]];
  const tower: [Axis, number, number, number, number][] = [['x', -8.7, 6.3, 11.7, -1], ['z', 11.7, -8.7, -3.3, 1], ['z', 6.3, -8.7, -6, -1], ['x', -3.3, 9, 11.7, 1]];
  for (const [ax, v, a, b, o] of [...faces, ...tower]) { B(ax, v, a, b, o, 0, 0.5, 0.14, STONE2); B(ax, v, a, b, o, HALL - 0.12, 0.24, 0.12, TRIM); }
  for (const [ax, v, a, b, o] of faces) { B(ax, v, a, b, o, WALK - 0.3, 0.3, 0.2, TRIM); B(ax, v, a, b, o, WALK - 0.55, 0.25, 0.1, STONE2); }
  for (const [ax, v, a, b, o] of tower) { B(ax, v, a, b, o, WALK - 0.12, 0.24, 0.12, TRIM); B(ax, v, a, b, o, CROWN - 0.3, 0.3, 0.2, TRIM); }

  // Banners, flower boxes under the hall's windows, ivy, and lanterns by the doors.
  banner(k, 0, WALK - 0.75, X(-6), 3.8, S('n'), JADE, 2.1);
  banner(k, X(7.4), CROWN - 0.4, X(-8.7), 3.4, S('n'));
  for (const at of [-7, -4.4, 4.4]) flowers(k, X(at), HALL + 0.72, X(-6), S('n'));
  for (const [u, h] of [[-7.9, 3.1], [-7.4, 2.2], [-6.9, 3.6], [-6.3, 1.4]] as const) k.deco(0.5, h, 0.12, h > 3 ? C.leaf : '#527346', X(u), 0, X(-6.06));
  for (const [u, h] of [[3.9, 2.6], [4.4, 3.4], [4.9, 1.8]] as const) k.deco(0.12, h, 0.5, h > 3 ? C.leaf : '#527346', X(9.06), 0, X(u));
  for (const e of both) k.bracket(X(-4 + e * 1.6), 2.6, X(-6), S('n'));

  // Doors stand open against the inside of the walls.
  for (const e of both) { k.deco(1.05, 2.9, 0.1, OAK, X(-4 + e * 1.65), 0, X(-5.33)); k.deco(1.05, 0.12, 0.12, IRON, X(-4 + e * 1.65), 2.2, X(-5.3)); }
  for (const e of both) { k.deco(0.1, 2.9, 1.15, OAK, X(8.33), 0, e * 1.8); k.deco(0.12, 0.12, 1.15, IRON, X(8.3), 2.2, e * 1.8); }

  // The guard hall in the east of the undercroft, the kitchen in the west: a board to fight round, a dresser or a range in the corner, and barrels.
  k.off(2.4, 0.95, 1, OAK, X(5.9), 0, X(-2.7));
  k.off(2, 1.9, 1.1, bell ? OAK : walls, X(7.2), 0, X(4.75));
  barrel(k, X(4.2), X(-4.7), 0); barrel(k, X(5.1), X(-4.85), 0);
  k.lamp(X(5.4), STOREY - 0.2, 0, 7);
  if (bell) guards(k); else kitchen(k, walls);

  // The great hall: a dais against the long wall with something on it under a hood, a table either side of the way in, and a chandelier over each.
  k.box(6, 0.3, 1.8, OAK, 0, HALL, X(-4.5));
  k.deco(6.04, 0.07, 0.06, GOLD, 0, HALL + 0.24, X(-3.6));
  k.off(1.1, 1, 0.9, walls, 0, HALL + 0.3, X(-4.7));
  k.off(2.8, 1.25, 1.3, bell ? GREEN : walls, 0, WALK - 2.6, X(-4.75));
  k.lamps.push({ x: 0, y: HALL + 1.7, z: X(-4.7), i: 6 });
  feast(k, X(5.9), HALL, X(4.38), 3.6); feast(k, X(5.4), HALL, X(-2.5), 2.8);
  chandelier(k, X(5.6), WALK - 1.8, 0);
  if (bell) { plinth(k); belfry(k, walls); } else { hearth(k, walls); crown(k, walls); }
}

function chandelier(k: Kit, x: number, y: number, z: number) {
  k.deco(0.06, WALK - 0.35 - y, 0.06, IRON, x, y, z);
  k.deco(1.6, 0.1, 0.08, IRON, x, y, z);
  for (const e of both) { k.deco(1.8, 0.1, 0.1, IRON, x, y, z + e * 0.85); k.deco(0.1, 0.1, 1.6, IRON, x + e * 0.85, y, z); }
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { k.deco(0.08, 0.22, 0.08, CLOTH, x + a * 0.85, y + 0.1, z + b * 0.85); k.deco(0.06, 0.1, 0.06, BLAZE, x + a * 0.85, y + 0.32, z + b * 0.85, lit); }
  k.lamps.push({ x, y: y + 0.4, z, i: 7 });
}

/** The Golden Duck's place on the dais, empty this morning: her cushion, one golden feather, and the cloth of state above. */
function plinth(k: Kit) {
  const z = -4.7, y = HALL + 1.3;
  for (const h of [HALL + 0.3, y - 0.12]) k.deco(1.2, 0.12, 1, GOLD, 0, h, z);
  k.deco(0.84, 0.2, 0.74, VELVET, 0, y, z); k.deco(0.6, 0.06, 0.5, '#a63d62', 0, y + 0.2, z);
  for (const i of both) for (const j of both) k.deco(0.08, 0.14, 0.08, GOLD, i * 0.42, y - 0.06, z + j * 0.37);
  k.deco(0.04, 0.6, 0.03, GILT, 0.1, y + 0.16, z, { rz: -0.9 }); k.deco(0.16, 0.4, 0.025, BLAZE, 0.16, y + 0.24, z, { rz: -0.9, glow: true }); k.deco(0.1, 0.12, 0.025, BLAZE, 0.33, y + 0.36, z, { rz: -0.9, glow: true });
  for (const i of both) { k.deco(0.1, 1.5, 0.1, IRON, i * 1.3, HALL + 0.3, z); k.deco(0.12, 0.26, 0.12, CLOTH, i * 1.3, HALL + 1.8, z); k.deco(0.08, 0.12, 0.08, BLAZE, i * 1.3, HALL + 2.06, z, lit); }
  k.deco(2.9, 0.22, 0.06, GOLD, 0, WALK - 2.62, -4.08); duck(k, 0, WALK - 2.3, -4.1, 0.85, 's');
  k.deco(2.2, 2.2, 0.06, GREEN, 0, HALL + 0.3, -5.37); k.deco(2.3, 0.08, 0.08, GOLD, 0, HALL + 2.5, -5.35);
}

function hearth(k: Kit, walls: string) {
  const z = 4.7, y = HALL + 1.3;
  k.deco(1.16, 0.14, 0.96, STONE2, 0, y - 0.12, z); k.deco(0.95, 0.04, 0.7, INK, 0, y, z);
  for (const x of [-0.2, 0.2]) k.deco(0.18, 0.16, 0.7, '#673c2c', x, y, z, { ry: x });
  k.deco(0.3, 0.5, 0.3, FLAME, -0.15, y + 0.1, z, { glow: true, emit: 'embers' }); k.deco(0.26, 0.7, 0.26, FLAME, 0.15, y + 0.1, z + 0.1, lit); k.deco(0.18, 0.4, 0.18, BLAZE, 0, y + 0.1, z - 0.1, lit);
  // The hood narrows up into the chimney, sooted where the smoke goes.
  k.deco(2.9, 0.18, 1.36, TRIM, 0, WALK - 2.6, 4.75); k.deco(2, 1, 0.9, walls, 0, WALK - 1.35, 4.95);
  k.deco(0.8, 1.2, 0.8, walls, 0, WALK + 1, 5.8); k.deco(1, 0.16, 1, TRIM, 0, WALK + 2.2, 5.8); k.deco(0.5, 0.04, 0.5, INK, 0, WALK + 2.36, 5.8, { emit: 'smoke' });
  k.deco(2.4, 1.6, 0.06, INK, 0, HALL + 0.3, 5.37); k.deco(2.7, 0.14, 0.12, TRIM, 0, HALL + 1.9, 5.34);
}

function guards(k: Kit) {
  // Spears in the rack, shields on the wall, and dice by the guard's tankard.
  for (let i = 0; i < 5; i++) { k.deco(0.06, 1.7, 0.06, BOARD, 6.4 + i * 0.4, 1.9, 4.75); k.deco(0.1, 0.26, 0.04, '#c9ced6', 6.4 + i * 0.4, 3.6, 4.75); }
  k.deco(2.1, 0.1, 1.2, '#5e3f28', 7.2, 1.9, 4.75);
  k.deco(1, 1, 0.05, GOLD, 1.8, 1.55, -5.38); k.deco(0.84, 0.84, 0.06, GREEN, 1.8, 1.63, -5.37); duck(k, 1.77, 1.8, -5.37, 0.62, 's');
  k.deco(0.05, 1, 1, GOLD, 8.38, 1.55, -2.8); k.deco(0.06, 0.84, 0.84, GREEN, 8.37, 1.63, -2.8); duck(k, 8.37, 1.8, -2.77, 0.62, 'w');
  k.deco(0.13, 0.2, 0.13, '#aeb4bd', 5.5, 0.95, -2.8); k.deco(0.1, 0.1, 0.1, CLOTH, 6.1, 0.95, -2.6); k.deco(0.1, 0.1, 0.1, CLOTH, 6.3, 0.95, -2.85);
  k.deco(0.4, 0.28, 0.36, IRON, 6.6, 0.95, -2.9); k.deco(0.5, 0.06, 0.46, IRON, 6.6, 0.95, -2.9);
}

function kitchen(k: Kit, walls: string) {
  // The range with its fire and cauldron, a chopping board, and hams and onions from the beams.
  k.deco(1.2, 0.7, 0.06, INK, -7.2, 0.3, -4.17); k.deco(0.9, 0.4, 0.06, FLAME, -7.2, 0.35, -4.16, { glow: true, emit: 'embers' });
  k.deco(0.8, 0.5, 0.8, IRON, -7.4, 1.9, -4.75); k.deco(0.9, 0.08, 0.9, INK, -7.4, 2.4, -4.75);
  k.deco(1.4, STOREY - 2.6, 0.9, walls, -7.2, 2.6, -4.95);
  k.deco(1.8, 0.08, 0.7, BOARD, -5.9, 0.95, 2.7);
  for (const [x, c] of [[-6.7, '#e8863c'], [-6.4, '#e8863c'], [-5.7, C.leaf3], [-5.2, '#c9ced6']] as const) k.deco(0.2, 0.14, 0.2, c, x, 1.03, 2.75);
  for (const x of [-7, -6, -5]) { k.deco(0.04, 0.6, 0.04, INK, x, STOREY - 0.6, 2.7); k.deco(0.3, 0.42, 0.24, x === -6 ? '#f2e6c4' : '#a85f3c', x, STOREY - 1.02, 2.7); }
  k.deco(3.6, 0.2, 0.2, OAK, -6, STOREY - 0.2, 2.7);
}

// The same carved bird on the high weather vane and the little roofs over the wells.
function carvedDuck(k: Kit, x: number, y: number, z: number, scale: number) {
  const part = (w: number, h: number, d: number, c: string, u: number, v: number, side = 0, rz = 0) =>
    k.deco(w * scale, h * scale, d * scale, c, x + u * scale, y + v * scale, z + side * scale, { rz });
  part(1.72, 0.29, 1.06, GILT, -0.22, 0);
  part(2.23, 0.94, 1.42, GOLD, -0.2, 0.24);
  part(0.66, 0.48, 0.91, GOLD, -1.32, 0.8, 0, -0.45);
  part(1.22, 1.17, 1.26, GOLD, 0.65, 1.1);
  part(0.75, 0.31, 0.94, BILL, 1.56, 1.29);
  for (const s of both) {
    part(0.27, 0.28, 0.1, INK, 0.88, 1.77, 0.65 * s);
    part(0.09, 0.09, 0.05, TRIM, 0.94, 1.91, 0.71 * s);
    part(1.11, 0.51, 0.2, GILT, -0.39, 0.47, 0.76 * s, -0.18);
  }
}

/** The bell above the lookout rings when hit. A gilded duck turns above its jade roof. */
function belfry(k: Kit, walls: string) {
  const x = 9, z = -6, w = 5.4;
  k.off(w + 0.2, 0.4, w + 0.2, walls, x, CROWN, z);
  for (const i of both) for (const j of both) k.off(1.1, BELFRY - CROWN - 0.4, 1.1, walls, x + i * 2.15, CROWN + 0.4, z + j * 2.15);
  for (const e of both) {
    k.off(w, 0.8, 0.6, walls, x, BELFRY - 0.8, z + e * 2.4); k.off(0.6, 0.8, w - 1.2, walls, x + e * 2.4, BELFRY - 0.8, z);
    for (const d of both) { k.deco(0.4, 0.3, 0.62, walls, x + d * 1.4, BELFRY - 1.1, z + e * 2.4); k.deco(0.62, 0.3, 0.4, walls, x + e * 2.4, BELFRY - 1.1, z + d * 1.4); }
  }
  // Hung as high as it goes, to show through the arches from the yard below.
  k.deco(w - 1.2, 0.3, 0.3, OAK, x, BELFRY - 0.8, z);
  k.off(1.3, 1.1, 1.3, BRONZE, x, BELFRY - 2.1, z, { voice: 'bell' });
  k.deco(1.56, 0.2, 1.56, BRONZE, x, BELFRY - 2.18, z); k.deco(1.36, 0.1, 1.36, GILT, x, BELFRY - 1.6, z); k.deco(0.7, 0.2, 0.7, BRONZE, x, BELFRY - 1, z); k.deco(0.16, 0.3, 0.16, INK, x, BELFRY - 2.42, z);
  k.hang(x + 1.4, BELFRY - 0.8, z, 0.9);
  k.off(w + 1, 0.35, w + 1, JADE, x, BELFRY, z);
  k.deco(w + 1.1, 0.18, w + 1.1, GOLD, x, BELFRY - 0.05, z);
  for (let n = 0; n < 10; n++) k.off(5.6 - n * 0.55, 0.65, 5.6 - n * 0.55, n % 2 ? JADE_LIGHT : JADE, x, BELFRY + 0.35 + n * 0.65, z);
  const top = BELFRY + 6.85;
  k.deco(0.8, 0.45, 0.8, GOLD, x, top, z); k.deco(0.21, 1.5, 0.21, IRON, x, top + 0.4, z);
  k.deco(2, 0.13, 0.13, IRON, x, top + 0.9, z); k.deco(0.13, 0.13, 2, IRON, x, top + 0.9, z);
  k.moving({ kind: 'rock', x, y: top + 1.8, z, yaw: 0, axis: 'up', swing: 0.71, rate: 0.46 }, () => {
    carvedDuck(k, x, top + 1.85, z, 1);
    k.deco(4.2, 0.16, 0.18, GILT, x - 0.15, top + 1.7, z);
    k.deco(0.16, 0.51, 0.54, GILT, x - 2.18, top + 1.53, z);
  });
}

/** The twin tower's open crown, where the castle's standard flies. */
function crown(k: Kit, walls: string) {
  const x = -9, z = 6;
  for (const e of both) { teeth(k, 'x', x, z + e * 2.5, 5.4, CROWN, walls); teeth(k, 'z', x + e * 2.5, z, 4.6, CROWN, walls); }
  k.flag(x, WALK, z, GREEN);
  // The belfry's lantern, matched here by one on a gallows over the crown.
  k.deco(0.1, 2.2, 0.1, IRON, -11.45, CROWN + 1, z); k.deco(1.2, 0.1, 0.1, IRON, -10.9, BELFRY - 0.9, z);
  k.hang(-10.4, BELFRY - 0.8, z, 0.9);
}

piece('Landmarks', 'ground', 'Great keep', { walls: colour(STONE) }, (k, v) => {
  for (const s of both) half(k, s, v.walls);
  // Floors over the undercroft and the hall, each with the way up through it.
  const towers = [flip(TOWER, 1), flip(TOWER, -1)].flatMap(t => cut(t, [BODY]));
  const floor = (y: number, holes: Rect[], c: string) => { for (const r of [BODY, ...towers]) k.slab(r, y, c, holes, 0.35); };
  floor(HALL, both.flatMap(s => [flip([8.2, -8.2, 11.2, -6.8], s), flip(STAIR, s)]), FLOOR);
  floor(WALK, both.map(s => flip([9.2, -5, 10.4, -3.8], s)), STONE2);
  // Flagstones in the undercroft, open over the stairwell down to the cellars, and the rug down the hall.
  const inside: Rect = [-8.4, -5.4, 8.4, 5.4];
  for (const r of [inside, ...both.flatMap(s => cut(flip([6.8, -8.2, 11.2, -3.8], s), [inside]))]) for (const [a, b, c, d] of cut(r, [[-2.1, -1.1, 2.1, 1.1]])) k.span(a, 0, b, c, 0.04, d, STONE2, { deco: true });
  k.deco(16.8, 0.035, 2.4, GREEN, 0, HALL, 0);
  for (const e of both) k.deco(16.8, 0.045, 0.14, GOLD, 0, HALL, e * 1.05);
});

/** A banner for a wall face: its back is to the north, and it hangs from the gold bar at its height. */
piece('Building parts', 'ground', 'Duck banner', { c: colour(GREEN), l: num(3, 2, 5) }, (k, v) => banner(k, 0, 0, 0, v.l, 's', v.c), 3.9);

piece('Furniture', 'ground', 'Feast table', { l: num(4, 2.5, 8) }, (k, v) => feast(k, 0, 0, 0, v.l));

/** The spring the golden duck led the settlers to: a stone kerb round the water to crouch behind, and a bucket swinging under a little roof. */
piece('Landmarks', 'ground', 'Castle well', {}, k => {
  for (const e of both) { k.off(2.2, 1, 0.35, STONE, 0, 0, e * 0.925, { hide: true }); k.off(0.35, 1, 1.5, STONE, e * 0.925, 0, 0, { hide: true }); }
  k.barrier(1.5, 2.4, 1.5, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 4, c = Math.cos(a), s = Math.sin(a);
    k.deco(0.34, i % 2 ? 0.9 : 0.92, 0.94, i % 2 ? STONE : STONE2, c * 0.94, 0, s * 0.94, { ry: -a });
    k.deco(0.44, 0.12, 0.99, TRIM, c * 0.96, 0.9, s * 0.96, { ry: -a });
  }
  k.deco(1.45, 0.04, 1.45, '#4fc3d6', 0, 0.62, 0); k.deco(1.45, 0.04, 1.45, '#4fc3d6', 0, 0.62, 0, { ry: Math.PI / 4 }); k.deco(0.3, 0.02, 0.12, '#c8f6ff', 0.2, 0.66, -0.2);
  for (const e of both) k.off(0.2, 1.6, 0.2, OAK, e * 0.95, 1, 0);
  k.deco(1.7, 0.2, 0.2, BOARD, 0, 1.7, 0); k.deco(0.3, 0.08, 0.08, IRON, 0.98, 1.76, 0);
  k.deco(0.06, 0.34, 0.06, IRON, 1.12, 1.6, 0); k.deco(0.06, 0.06, 0.24, IRON, 1.12, 1.56, 0.12);
  k.off(2.7, 0.18, 2, GREEN, 0, 2.6, 0); k.off(2.7, 0.2, 1.3, '#3d7f55', 0, 2.78, 0); k.off(2.7, 0.2, 0.6, GREEN, 0, 2.98, 0);
  for (const e of both) k.deco(2.8, 0.08, 0.08, GOLD, 0, 2.58, e * 1.02);
  carvedDuck(k, 0, 3.18, 0, 0.24);
  k.moving({ kind: 'rock', x: 0, y: 1.8, z: 0, yaw: 0, axis: 'across', swing: 0.12, rate: 1.3 }, () => {
    k.deco(0.03, 0.6, 0.03, '#cbb98e', 0.25, 1.2, 0);
    k.deco(0.3, 0.28, 0.3, OAK, 0.25, 0.92, 0); k.deco(0.32, 0.05, 0.32, IRON, 0.25, 1.1, 0);
  });
});

/** An iron fire basket on a stone foot, for beacon hills and wall tops: embers by day, and at night a bright warm light. */
piece('Lights', 'ground', 'Brazier', {}, k => {
  k.off(0.6, 0.8, 0.6, STONE2, 0, 0, 0); k.deco(0.8, 0.16, 0.8, STONE, 0, 0, 0); k.deco(0.74, 0.1, 0.74, STONE, 0, 0.72, 0);
  k.off(0.9, 0.34, 0.9, IRON, 0, 0.82, 0); k.deco(1.02, 0.08, 1.02, INK, 0, 1.12, 0);
  for (const i of both) for (const j of both) k.deco(0.07, 0.36, 0.07, INK, i * 0.48, 1.14, j * 0.48);
  k.deco(0.76, 0.08, 0.76, '#ff5a1f', 0, 1.14, 0, lit);
  k.deco(0.3, 0.5, 0.3, FLAME, -0.15, 1.2, 0.1, { glow: true, emit: 'embers' }); k.deco(0.26, 0.66, 0.26, FLAME, 0.16, 1.2, -0.1, lit); k.deco(0.16, 0.36, 0.16, BLAZE, 0, 1.2, 0, lit);
  k.lamps.push({ x: 0, y: 1.9, z: 0, i: 10, night: true });
});

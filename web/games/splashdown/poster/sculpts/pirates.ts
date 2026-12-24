// The pirate camp (visitors/models/pirates.ts), all of it in the camp's own metres: the sawn off ship with its duck, the gun, the pool, the hole, Bones and his soup, the barrels and the palms.
import type { Clay, P3, Sculpt } from '../sculpt.ts';

type Pt = readonly [number, number];
const { PI, sin, cos, min, max, atan2 } = Math, sides = [-1, 1] as const;
const HULL = '#7a4a2c', HULL2 = '#8f5a36', TRIM = '#e0b23f', GOLD = '#ffc53d', RED = '#e2483d', CREAM = '#fff3dc', TIMBER = '#7a5232', DARK = '#5e3f28', PLANK = '#c08e58', STRAW = '#e3c46a', STEEL = '#8d97a8', INK = '#2d3142', WHITE = '#f7f1e3', PINK = '#f58fa6', SKY = '#4a8fe0', TEAL = '#1f9e9a', BONE = '#efe6cd', EARTH = '#a87a4c', SAND = '#d9b878';

/** A straight thing with flat ends from one point to another, `a` and `b` in radius, for what is too thin to need more. */
export function stick(c: Clay, p: P3, q: P3, a: number, b: number, colour: string, sides = 7) {
  const [x, y, z] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(x, y, z); return c.can(a, b, l, colour, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, [atan2(z, y), 0, -Math.asin(x / l)], sides);
}
/** A barrel standing up, `r` out at its belly. */
export function barrel(c: Clay, x: number, y: number, z: number, r: number, h: number, wood = '#a96f38', hoop = DARK) {
  const out = (v: number) => r * (0.82 + 0.18 * sin(v * PI)), hoops = [0.2, 0.8];
  c.lathe([...[0, 0.25, 0.5, 0.75, 1].map((v): Pt => [out(v), v * h]), [out(1) - 0.05, h], [out(1) - 0.06, h - 0.05], [0, h - 0.05]], wood, x, y, z, { sides: 14 });
  for (const v of hoops) c.lathe([[out(v) - 0.02, v * h - 0.06], [out(v) + 0.025, v * h - 0.055], [out(v) + 0.025, v * h + 0.055], [out(v) - 0.02, v * h + 0.06]], hoop, x, y, z, { sides: 14 });
}
/** A spoked wheel by its middle. Its axle goes along z until it is turned. */
export function wheel(c: Clay, at: P3, turn: P3, r: number, rim: string, hub: string, wide = 0.16, spokes = 4) {
  c.placed(at, turn, () => {
    c.placed([0, 0, 0], [PI / 2, 0, 0], () => { c.lathe([[r * 0.74, -wide / 2], [r, -wide / 2], [r, wide / 2], [r * 0.74, wide / 2], [r * 0.74, -wide / 2]], rim, 0, 0, 0, { sides: 18 }); c.can(r * 0.24, r * 0.24, wide * 1.4, hub, 0, 0, 0, undefined, 8); });
    for (let i = 0; i < spokes; i++) c.box(r * 1.6, r * 0.14, wide * 0.5, hub, 0, 0, 0, [0, 0, i * PI / spokes]);
  });
}

// ---- The ship. Its middle line, where it is sawn off, its deck, its mast and the nest are where the model has them.
const Z = -4.4, STERN = -9.6, DECK = 2.7, MX = -3, NEST = 7.4, WIDEST = -2, POW = 2.2;
/** How far forward its sides meet, and half how wide it is, at each height: fuller and further out the higher. */
const tip = (y: number) => 6.75 + 0.35 * min(1, y / 3.5), half = (y: number) => 2.98 + 0.5 * sin(min(1, y / 3) * PI / 2);
/** How much the lines of its planks rise toward the bow. */
const rise = (x: number, y: number) => 0.3 * max(0, (x - 1) / 6) ** 2 * y / 3.5;
/** A place on its side: `u` is metres along it as far as where it begins to narrow, and from there 0 to 1 of the way round to the bow. */
type Along = { x: number } | { u: number };
const along: Along[] = [-9.6, -8, -6.4, -4.8, -3.4, -2.2].map((x): Along => ({ x }));
const at = (x: number) => ({ u: Math.asin(((x - WIDEST) / (tip(1.5) - WIDEST)) ** (POW / 2)) / (PI / 2) });
const DOOR = [at(-1.6), at(0.8)] as const; for (const x of [-1.6, -0.8, 0, 0.8]) along.push(at(x)); for (let i = 1; i <= 12; i++) along.push({ u: DOOR[1].u + (1 - DOOR[1].u) * i / 12 });
const SIDE = along.length, doorway = (i: number) => i >= 6 && i < 9;
function side(a: Along, s: number, y: number, inset = 0): P3 {
  if ('x' in a) return [a.x, y, Z + s * (half(y) - inset)];
  const x = WIDEST + (tip(y) - inset - WIDEST) * sin(a.u * PI / 2) ** (2 / POW); return [x, y + rise(x, y), Z + s * (half(y) - inset) * cos(a.u * PI / 2)];
}
/** From the stern along the south side, round the bow, and back along the north. */
const line = (y: number, inset = 0): P3[] => [...along.map(a => side(a, 1, y, inset)), ...along.slice(0, -1).reverse().map(a => side(a, -1, y, inset))];
const back = (r: P3[]) => r.slice().reverse(), doorIn = (i: number) => doorway(2 * SIDE - 3 - i);
/** A place on it at x, and the way it faces there. */
function spot(x: number, s: number, y: number, inset = 0): { p: P3; turn: number } { const a: Along = x < WIDEST ? { x } : at(x), b: Along = x < WIDEST ? { x: x + 0.01 } : at(x + 0.01), p = side(a, s, y, inset), q = side(b, s, y, inset); return { p, turn: atan2(p[2] - q[2], q[0] - p[0]) + (s > 0 ? 0 : PI) }; }

function hull(c: Clay) {
  // Planks that lap over each other, the lowest the darkest, each with a dark lip under it. The way in is cut out of the south side.
  const planks: [number, number, string, number][] = [[0, 0.64, HULL, 0.05], [0.64, 1.27, HULL2, 0.05], [1.27, 1.9, HULL2, 0.05], [1.9, 2.52, HULL2, 0.05], [2.98, 3.52, HULL, 0]];
  for (const [y0, y1, col, lap] of planks) {
    const skip = (k: string) => (i: number) => y1 < 2.6 && doorway(i) ? null : k;
    c.loft([line(y0, -lap), line(y1)], skip(col)); if (lap && y0) c.loft([line(y0, -lap), line(y0 + 0.055, -lap - 0.004)], skip(DARK));
  }
  // The gold round its middle, and along the top of it.
  c.loft([[2.5, 0.02], [2.5, -0.08], [2.56, -0.11], [2.94, -0.11], [3, 0.02]].map(([y, o]) => line(y, o)), TRIM);
  c.loft([[3.48, 0], [3.5, -0.14], [3.61, -0.14], [3.66, -0.1], [3.66, 0.3], [3.6, 0.34], [3.48, 0.28]].map(([y, o]) => line(y, o)), TRIM);
  c.board(line(0, 0.2).map(([x, , z]): Pt => [x, z]), 0.04, '#6b4630', [0, 0.015, 0], [PI / 2, 0, 0]);
  // Within: below the deck, and the bulwark above it.
  c.loft([back(line(0, 0.27)), back(line(2.5, 0.27))], i => doorIn(i) ? null : HULL2); c.loft([back(line(2.5, 0.27)), back(line(3.5, 0.27))], HULL2);
  // A gold frame to the way in, and how thick the side is there.
  const post = (a: Along): P3[] => [0.08, 0.6, 1.2, 1.8, 2.4].map(y => side(a, 1, y, -0.05)), [w, e] = DOOR;
  c.tube([...post(w), ...[-0.8, 0].map(x => side(at(x), 1, 2.44, -0.05)), ...post(e).reverse()], Array(12).fill(0.1), TRIM, { sides: 6, steps: 1 });
  for (const a of DOOR) c.loft([0, 1.25, 2.5].map(y => [side(a, 1, y, 0.27), side(a, 1, y)]), DARK, { both: true }); c.loft([0.27, 0].map(o => [-1.6, -0.8, 0, 0.8].map(x => side(at(x), 1, 2.5, o))), DARK, { both: true });
  // The stem, up over the bow into a curl that the bowsprit goes through.
  c.tube([[tip(0) - 0.02, 0.1, Z], [tip(1.2), 1.2, Z], [tip(2.4) + 0.02, 2.5, Z], [tip(3.5) + 0.05, 3.7, Z], [tip(3.5) - 0.02, 4.2, Z]], [[0.13, 0.13], [0.14, 0.14], [0.16, 0.16], [0.18, 0.18], [0.24, 0.2]], DARK, { sides: 10, steps: 3 });
  stick(c, [5.3, 3.5, Z], [10, 5.33, Z], 0.2, 0.11, TIMBER); c.ball(0.36, 0.36, 0.36, GOLD, 10.02, 5.34, Z, undefined, 12); for (const x of [7.7, 8.5]) c.placed([x, 3.5 + (x - 5.3) * 0.39, Z], [0, 0, 0.37 - PI / 2], () => c.can(0.19, 0.18, 0.12, GOLD, 0, 0, 0, undefined, 14));
  // Portholes, each with curtains.
  for (const x of [-7.6, -4.4, 1.4, 3]) for (const s of sides) { const { p, turn } = spot(x, s, 1.62); c.placed(p, [0, turn, 0], () => { c.can(0.4, 0.4, 0.06, INK, 0, 0, 0.05, [PI / 2, 0, 0], 16); c.placed([0, 0, 0], [PI / 2, 0, 0], () => c.lathe([[0.5, 0], [0.49, 0.1], [0.42, 0.15], [0.36, 0.1]], TRIM, 0, 0, 0, { sides: 18 })); for (const q of sides) c.board([[q * 0.05, 0.36], [q * 0.12, 0.12], [q * 0.3, -0.06], [q * 0.34, -0.2], [q * 0.39, 0], [q * 0.28, 0.27]], 0.04, PINK, [0, 0, 0.1]); }); }
  // Sawn off: a wall across it, open in the middle, its edge the colour of new wood. The saw has been left in.
  const ys = [0, 0.6, 1.2, 1.8, 2.4, 3, 3.5], edge = (k: number): Pt[] => ys.map((y): Pt => [half(y) - k, y]), arch: Pt[] = [[1.4, 0], [1.4, 1.95], [1.25, 2.25], [1, 2.42]], west = [0, -PI / 2, 0] as const, mirror = (l: Pt[]): Pt[] => l.map(([x, y]): Pt => [-x, y]).reverse();
  c.board([...edge(0.02), ...mirror(edge(0.02)), ...arch.map(([x, y]): Pt => [-x, y]), ...arch.slice().reverse()], 0.28, HULL2, [STERN, 0, Z], west);
  c.board([...edge(0), ...mirror(edge(0)), ...edge(0.2).map(([x, y]): Pt => [-x, min(y, 3.3)]), ...edge(0.2).reverse().map(([x, y]): Pt => [x, min(y, 3.3)])], 0.06, STRAW, [STERN - 0.17, 0, Z], west);
  for (const y of [0.62, 1.25, 1.88]) for (const s of sides) c.box(0.03, 0.045, half(y) - 1.62, DARK, STERN - 0.15, y, Z + s * (half(y) + 1.2) / 2); c.box(0.03, 0.05, 6.2, DARK, STERN - 0.15, 2.72, Z);
  const teeth = Array.from({ length: 13 }, (_, i): Pt => [-1.05 + i * 0.16, i % 2 ? -0.2 : -0.12]);
  c.placed([STERN - 0.24, 3.42, Z + 2.2], [0.16, 0, 0], () => { c.board([[-1.05, 0.02], ...teeth, [1.05, -0.2], [1.05, 0.24]], 0.04, STEEL, [0, 0, 0], west); c.board([[0.98, -0.26], [1.36, -0.34], [1.52, -0.27], [1.58, -0.06], [1.62, 0.16], [1.55, 0.29], [1.4, 0.33], [0.98, 0.3]], 0.12, RED, [0, 0, 0], west, [[[1.13, -0.08], [1.2, -0.15], [1.36, -0.17], [1.42, 0], [1.42, 0.12], [1.35, 0.17], [1.2, 0.17], [1.13, 0.1]]]); });
}
function deck(c: Clay) {
  const down = [PI / 2, 0, 0] as const, y = 2.5, rim = line(y, 0.22).map(([a, , b]): Pt => [a, b]), hatch: Pt[] = [[-6.4, Z - 0.9], [-4.8, Z - 0.9], [-4.8, Z + 0.4], [-6.4, Z + 0.4]];
  c.board(rim, 0.2, PLANK, [0, DECK - 0.1, 0], down, [hatch]);
  // Where one plank meets the next, as far forward as each goes, and a frame round the hatch.
  for (let i = -5; i <= 5; i++) { const z = i * 0.56 + (i < 0 ? 0.03 : 0), k = min(1, Math.abs(z) / half(y)), to = WIDEST + (tip(y) - 0.3 - WIDEST) * max(0, 1 - k * k) ** (1 / POW), cut = z > -0.9 && z < 0.4; for (const [a, b] of cut ? [[STERN, -6.4], [-4.8, to]] : [[STERN, to]]) c.box(b - a, 0.012, 0.035, DARK, (a + b) / 2, DECK + 0.006, Z + z); }
  for (const s of sides) { c.box(1.76, 0.05, 0.09, TRIM, -5.6, DECK + 0.02, Z - 0.25 + s * 0.68); c.box(0.09, 0.05, 1.4, TRIM, -5.6 + s * 0.84, DECK + 0.02, Z - 0.25); }
  for (const x of [-8.4, -7, -4.2, -1.9, 1.1, 2.6, 4.1]) { const w = x < WIDEST ? half(2.4) : half(2.4) * (1 - ((x - WIDEST) / (tip(2.4) - WIDEST)) ** POW) ** 0.5; c.box(0.2, 0.18, 2 * w - 0.5, DARK, x, 2.42, Z); }
  // Hammocks.
  for (const [x, col] of [[-8.6, RED], [2.4, SKY]] as const) {
    const ends = 1.35; c.loft(Array.from({ length: 9 }, (_, j) => { const v = j / 4 - 1, w = 0.42 - 0.24 * v ** 4; return [-1, -0.5, 0, 0.5, 1].map((q): P3 => [x + q * w, 1.02 + 0.6 * v * v + 0.16 * q * q, Z + v * ends]); }), (_, j) => j % 2 ? col : CREAM, { both: true });
    for (const s of sides) for (const q of sides) stick(c, [x + q * 0.17, 1.76, Z + s * ends], [x, 2.2, Z + s * 2.1], 0.025, 0.025, CREAM);
  }
  for (const x of [-7.4, 0.8]) { c.can(0.02, 0.02, 0.4, INK, x, 2.3, Z, undefined, 6); c.can(0.13, 0.05, 0.1, INK, x, 2.14, Z, undefined, 10); c.can(0.1, 0.13, 0.06, INK, x, 1.81, Z, undefined, 10); }
}
/** In gold, on the bow, as far forward as it can lean. */
function duck(c: Clay) {
  c.placed([7.45, 2.5, Z], [0, 0, 0.12], () => {
    c.tube([[-0.5, -0.75, 0], [-0.1, -0.45, 0], [0.12, -0.1, 0]], [0.1, 0.16, 0.24], TRIM, { sides: 10 });
    c.ball(1.2, 0.78, 0.86, GOLD, 0.05, 0.3, 0, [0, 0, 0.12], 14); c.tube([[-0.35, 0.45, 0], [-0.55, 0.62, 0], [-0.62, 0.82, 0]], [0.24, 0.16, 0.04], GOLD, { sides: 10 });
    c.ball(0.68, 0.66, 0.66, GOLD, 0.42, 0.88, 0, undefined, 14); c.ball(0.42, 0.12, 0.4, '#ff8a3c', 0.76, 0.86, 0, [0, 0, 0.12], 10); c.ball(0.34, 0.09, 0.32, '#ff8a3c', 0.72, 0.77, 0, [0, 0, -0.1], 10);
    for (const s of sides) { c.ball(0.62, 0.42, 0.16, TRIM, -0.08, 0.38, s * 0.4, [0, s * 0.12, 0.3], 10); c.ball(0.13, 0.17, 0.08, INK, 0.63, 1, s * 0.22, [0, -s * 0.8, 0], 7); }
  });
}
function mast(c: Clay) {
  c.can(0.33, 0.33, DECK - 0.2, TIMBER, MX, (DECK - 0.2) / 2, Z, undefined, 16); c.lathe([[0.46, 0], [0.46, 0.14], [0.36, 0.22], [0.34, 0.24], [0.27, 4.6]], TIMBER, MX, DECK, Z, { sides: 18 }); for (const y of [4.1, 5.6]) c.can(0.335, 0.33, 0.14, TRIM, MX, y, Z, undefined, 18);
  // The nest: a barrel, as square as its floor asks, on four struts.
  const N = 32, out = (r: number, y: number) => Array.from({ length: N }, (_, i): P3 => { const a = -i / N * 2 * PI, k = (Math.abs(cos(a)) ** 5 + Math.abs(sin(a)) ** 5) ** -0.2 * r; return [MX + cos(a) * k, y, Z + sin(a) * k]; }), y = NEST - 0.2, hoop = (h: number, o: number) => c.loft([[1.2, h - 0.08], [o, h - 0.07], [o, h + 0.07], [1.2, h + 0.08]].map(([r, q]) => out(r, q)), TRIM, { closed: true });
  c.loft([out(1.13, y - 0.06), out(1.2, y + 0.3), out(1.23, y + 0.6), out(1.2, y + 1.12)], i => i % 4 ? HULL2 : HULL, { closed: true }); c.loft([back(out(1.1, NEST)), back(out(1.1, y + 1.12))], HULL2, { closed: true }); hoop(y + 0.18, 1.26);
  c.loft([out(1.18, y + 1.02), out(1.28, y + 1.04), out(1.28, y + 1.13), out(1.24, y + 1.17), out(1.1, y + 1.17), out(1.06, y + 1.12)], TRIM, { closed: true });
  c.board(out(1.12, 0).map(([a, , b]): Pt => [a, b]), 0.2, PLANK, [0, NEST - 0.1, 0], [PI / 2, 0, 0], [[[MX + 0.35, Z - 0.5], [MX + 1.07, Z - 0.5], [MX + 1.07, Z + 0.5], [MX + 0.35, Z + 0.5]]]);
  for (const s of sides) for (const e of sides) stick(c, [MX + s * 0.16, y - 1, Z + e * 0.16], [MX + s * 0.9, y, Z + e * 0.9], 0.08, 0.08, TIMBER);
  stick(c, [MX - 0.6, NEST, Z], [MX - 0.6, NEST + 2.95, Z], 0.08, 0.06, TIMBER); c.ball(0.24, 0.24, 0.24, GOLD, MX - 0.6, NEST + 3, Z, undefined, 12);
  // Two halves of a sail, full of wind, with room between them to climb.
  stick(c, [MX + 0.5, 6.98, Z - 3.4], [MX + 0.5, 6.98, Z + 3.4], 0.12, 0.12, TIMBER); stick(c, [MX + 0.4, 3.98, Z - 3.1], [MX + 0.4, 3.98, Z + 3.1], 0.09, 0.09, TIMBER);
  const sail = (s: number, v: number, w: number, k = 0): P3 => [MX + 0.52 + k + (1.05 * sin(PI * (0.06 + 0.9 * v)) ** 0.8) * (0.25 + 0.75 * sin(PI * w)), 4.02 + v * 2.92 + (1 - v) * 0.28 * sin(PI * w), Z + s * (0.7 + w * (2.55 - 0.2 * v) + 0.14 * sin(PI * v) * (1 - 2 * w) * -1)];
  for (const s of sides) c.loft(Array.from({ length: 13 }, (_, j) => Array.from({ length: 8 }, (_, i) => sail(s, j / 12, i / 7))), (_, j) => Math.floor(j / 2) % 2 ? RED : CREAM, { both: true });
  c.loft([0.28, 0.36, 0.44, 0.52].map(v => [0.42, 0.52, 0.62, 0.72].map(w => sail(1, v + (w - 0.57) * 0.25, w, 0.03))), SKY, { both: true });
}
const GX = 8.4, GZ = 4.4;
function gun(c: Clay) {
  // Along itself from its middle, upright, then tipped over to where it points.
  c.placed([GX, 1.12, GZ], [0, 0, 0.35 - PI / 2], () => {
    c.lathe([[0.01, -1.42], [0.13, -1.38], [0.17, -1.27], [0.1, -1.14], [0.12, -1.08], [0.36, -1], [0.47, -0.82], [0.49, -0.5], [0.45, 0], [0.38, 0.6], [0.34, 1.25], [0.34, 1.4], [0.45, 1.62], [0.47, 1.76], [0.42, 1.84], [0.28, 1.84], [0.26, 1.5], [0.01, 1.45]], (_, j) => j < 4 || j > 11 && j < 15 ? GOLD : INK, 0, 0, 0, { sides: 22 });
    for (const [y, r] of [[-0.62, 0.52], [0.18, 0.47], [0.95, 0.41]]) c.can(r, r - 0.015, 0.13, GOLD, 0, y, 0, undefined, 22);
  });
  const cheek: Pt[] = [[-1.32, 0.3], [0.7, 0.3], [0.72, 0.95], [0.5, 1.12], [0.22, 1.02], [0.1, 0.84], [-0.28, 0.84], [-0.36, 0.66], [-0.76, 0.64], [-0.84, 0.48], [-1.3, 0.46]];
  for (const s of sides) { c.board(cheek, 0.14, RED, [GX, 0, GZ + s * 0.47]); for (const x of [-0.9, 0.4]) wheel(c, [GX + x, 0.36, GZ + s * 0.65], [0, 0, 0], 0.36, DARK, GOLD); } c.box(1.9, 0.14, 0.82, RED, GX - 0.3, 0.42, GZ);
  for (const [i, j, y] of [[0, 0, 0], [0.52, 0, 0], [0.26, 0.45, 0], [0.26, 0.15, 0.41]]) c.ball(0.52, 0.52, 0.52, INK, GX - 2.4 + i, 0.26 + y, GZ - 0.8 + j, undefined, 11);
}
const PX = 1.8, PZ = 5.6;
function pool(c: Clay) {
  // Blown up, in twelve segments, each fuller in its middle.
  const N = 48, M = 8; c.loft(Array.from({ length: M + 1 }, (_, j) => Array.from({ length: N }, (_, i): P3 => { const a = i / N * 2 * PI, b = j / M * 2 * PI, k = 0.23 + 0.04 * Math.abs(sin(a * 6)) ** 0.5, q = 2.13 + cos(b) * (k + 0.03); return [PX + cos(-a) * q, 0.26 + sin(b) * k, PZ + sin(-a) * q]; })), i => Math.floor(i / 4) % 2 ? RED : WHITE, { closed: true });
  c.lathe([[2.1, 0.28], [1.5, 0.29], [0, 0.3]], '#38b6f2', PX, 0, PZ, { sides: 28 }); for (const r of [0.75, 1.5]) c.lathe([[r + 0.05, 0.305], [r, 0.31], [r - 0.04, 0.305]], '#9fe6ff', PX, 0, PZ, { sides: 28 });
  c.placed([PX + 0.62, 0.36, PZ - 1.45], [0.15, 0.5, 0.1], () => { c.ring(0.24, 0.17, GOLD, 0, 0, 0, undefined, 16); });
}
/** Heaped sand about a hole in it, lumpier one way than another. */
function diggings(c: Clay) {
  const N = 36, x = -7.2, z = 5.6, lump = (a: number) => 1 + 0.22 * sin(a * 3 + 1) + 0.13 * sin(a * 7);
  const ring = (r: number, y: number) => Array.from({ length: N }, (_, i): P3 => { const a = -i / N * 2 * PI, l = lump(a); return [x + cos(a) * r * (1 + (l - 1) * 0.15), y * l, z + sin(a) * r * (1 + (l - 1) * 0.15)]; });
  c.loft([ring(2, 0), ring(1.85, 0.12), ring(1.6, 0.26), ring(1.36, 0.33), ring(1.15, 0.27), ring(0.98, 0.12), ring(0.92, 0.02)], (_, j) => j < 4 ? SAND : EARTH, { closed: true }); c.can(0.95, 0.95, 0.02, DARK, x, 0.015, z, undefined, 28);
  // What they were after.
  const lid = Array.from({ length: 9 }, (_, i): Pt => [cos(i / 8 * PI) * 0.4, 0.06 + sin(i / 8 * PI) * 0.32]);
  c.box(1.1, 0.5, 0.75, TIMBER, x, 0.27, 5.4); c.placed([x, 0.52, 5.02], [-1.15, 0, 0], () => { c.placed([0, 0, 0.38], [0, PI / 2, 0], () => { c.board(lid, 1.1, TIMBER, [0, 0, 0]); for (const e of [-0.38, 0.38]) c.board(lid.map(([a, b]): Pt => [a * 1.06, 0.03 + b * 1.05]), 0.12, GOLD, [0, 0, e]); }); });
  for (const e of [-0.38, 0.38]) c.box(0.12, 0.5, 0.8, GOLD, x + e, 0.28, 5.4); c.box(1.15, 0.08, 0.8, GOLD, x, 0.5, 5.4); c.can(0.1, 0.1, 0.05, GOLD, x, 0.38, 5.8, [PI / 2, 0, 0], 10);
  c.ball(0.95, 0.4, 0.6, GOLD, x, 0.52, 5.4, undefined, 12); for (let i = 0; i < 9; i++) c.can(0.1, 0.1, 0.04, i % 3 ? GOLD : TRIM, x - 0.36 + i * 0.09, 0.69 + 0.05 * sin(i * 2.6), 5.42 + 0.17 * sin(i * 1.9), [0.5 * sin(i * 3), 0, 0.6 * cos(i * 2)], 7);
  stick(c, [-6.05, 0.3, 6.78], [-5.5, 1.62, 7], 0.045, 0.045, PLANK); stick(c, [-5.67, 1.67, 6.92], [-5.33, 1.57, 7.08], 0.055, 0.055, RED); c.board([[-0.19, 0.24], [-0.2, -0.05], [-0.1, -0.24], [0, -0.32], [0.1, -0.24], [0.2, -0.05], [0.19, 0.24]], 0.06, STEEL, [-6.14, 0.36, 6.75], [0, -0.35, -0.38]);
  // And where else they have looked.
  for (const [a, b] of [[-9.8, 8.8], [-3.8, 8.9], [-4.4, 1.6], [9.6, 9.4], [5.6, 9.8]]) { c.lathe([[0.74, 0], [0.62, 0.07], [0.52, 0.02]], SAND, a, 0, b, { sides: 20 }); c.can(0.55, 0.55, 0.02, DARK, a, 0.012, b, undefined, 20); c.ball(0.8, 0.44, 0.58, SAND, a + 0.8, 0.18, b, [0, 0.4, 0], 10); c.ball(0.5, 0.3, 0.44, SAND, a + 0.62, 0.11, b + 0.36, undefined, 8); }
}
const FX = -2.6, FZ = 5;
function fire(c: Clay) {
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI, k = 0.9 + 0.25 * sin(i * 2.3); c.ball(0.42 * k, 0.32 * k, 0.32, '#8f8a80', FX + cos(a) * 0.82, 0.14, FZ + sin(a) * 0.82, [0, -a + 1.4, 0], 6); }
  for (const a of [0.4, 1.5, 2.6]) stick(c, [FX - cos(a) * 0.55, 0.1, FZ + sin(a) * 0.55], [FX + cos(a) * 0.55, 0.2, FZ - sin(a) * 0.55], 0.09, 0.08, DARK);
  for (const a of [0, 2.1, 4.2]) stick(c, [FX + cos(a) * 1, 0, FZ + sin(a) * 1], [FX - cos(a) * 0.1, 2, FZ - sin(a) * 0.1], 0.055, 0.045, TIMBER); c.ball(0.22, 0.16, 0.22, CREAM, FX, 1.86, FZ, undefined, 10);
  c.tube([[FX - 1.9, 0.22, FZ - 0.72], [FX - 1.9, 0.22, FZ + 0.72]], [[0.3, 0.22], [0.3, 0.22]], TIMBER, { steps: 1 }); for (const s of sides) c.ball(0.44, 0.32, 0.06, STRAW, FX - 1.9, 0.22, FZ + s * 0.9, undefined, 12);
  c.can(0.02, 0.02, 0.42, INK, FX, 1.66, FZ, undefined, 6); c.placed([FX, 1.2, FZ], [PI / 2, 0, 0.4], () => c.lathe([[0.34, -0.025], [0.38, 0], [0.34, 0.025], [0.34, -0.025]], INK, 0, 0, 0, { sides: 18 }));
  c.lathe([[0.05, 0.62], [0.3, 0.68], [0.44, 0.86], [0.46, 1.02], [0.38, 1.18], [0.43, 1.26], [0.36, 1.26], [0.34, 1.18]], INK, FX, 0, FZ, { sides: 20 }); c.can(0.35, 0.35, 0.02, '#8bc34f', FX, 1.19, FZ, undefined, 18);
}
/** Bones, on his crate, looking west into the pot. */
function bones(c: Clay) {
  const x = FX + 1.9, z = FZ + 0.5, bone = (p: P3, q: P3, r = 0.045) => { stick(c, p, q, r, r, BONE, 6); for (const o of [p, q]) c.ball(r * 3.2, r * 2.8, r * 3.2, BONE, ...o, undefined, 6); };
  c.ball(0.42, 0.22, 0.44, BONE, x, 0.7, z, undefined, 9); for (const s of sides) { bone([x - 0.08, 0.7, z + s * 0.15], [x - 0.6, 0.7, z + s * 0.17]); bone([x - 0.6, 0.66, z + s * 0.17], [x - 0.6, 0.1, z + s * 0.17]); c.ball(0.36, 0.13, 0.17, BONE, x - 0.7, 0.07, z + s * 0.18, undefined, 7); }
  c.tube([[x, 0.72, z], [x + 0.06, 1, z], [x + 0.02, 1.42, z]], [0.055, 0.05, 0.05], BONE, { sides: 6, steps: 2 });
  // Ribs, his shoulders, and one hand on his knee with the other holding out a spoon.
  for (let i = 0; i < 4; i++) { const w = 0.29 - i * 0.03; c.placed([x - 0.04, 1.27 - i * 0.125, z], [0, 0, 0.18], () => c.lathe([[w * 0.8, -0.03], [w * 0.88, -0.02], [w * 0.88, 0.02], [w * 0.8, 0.03], [w * 0.8, -0.03]], BONE, 0, 0, 0, { sides: 14 })); }
  bone([x, 1.36, z - 0.31], [x, 1.36, z + 0.31]); bone([x, 1.34, z - 0.33], [x - 0.08, 0.98, z - 0.42], 0.038); bone([x - 0.08, 0.98, z - 0.42], [x - 0.46, 0.8, z - 0.22], 0.036);
  bone([x, 1.34, z + 0.33], [x - 0.2, 1.05, z + 0.42], 0.038); bone([x - 0.2, 1.05, z + 0.42], [x - 0.58, 1.16, z + 0.3], 0.036); stick(c, [x - 0.55, 1.08, z + 0.3], [x - 0.86, 1.4, z + 0.27], 0.022, 0.022, TIMBER); c.ball(0.2, 0.09, 0.16, TIMBER, x - 0.92, 1.45, z + 0.27, [0, 0, -0.6], 10);
  // His head, under a scarf.
  c.ball(0.56, 0.52, 0.52, BONE, x - 0.02, 1.76, z, undefined, 14); c.tube([[x - 0.2, 1.56, z - 0.1], [x - 0.24, 1.5, z], [x - 0.2, 1.56, z + 0.1]], [0.1, 0.11, 0.1], BONE, { sides: 7, steps: 2 });
  c.ball(0.09, 0.16, 0.15, INK, x - 0.265, 1.77, z - 0.115, [0, 0.4, 0], 7); c.ball(0.1, 0.19, 0.19, INK, x - 0.265, 1.77, z + 0.115, [0, -0.4, 0], 7); c.ball(0.05, 0.07, 0.05, INK, x - 0.3, 1.65, z, undefined, 8); for (const i of [-1, 0, 1]) c.box(0.02, 0.09, 0.016, INK, x - 0.345 + Math.abs(i) * 0.02, 1.5, z + i * 0.055);
  c.lathe([[0.285, 0.0], [0.295, 0.06], [0.24, 0.2], [0.12, 0.27], [0, 0.28]], RED, x, 1.83, z, { sides: 20 }); c.ball(0.16, 0.16, 0.16, RED, x + 0.31, 1.86, z + 0.05, undefined, 10); for (const s of sides) c.tube([[x + 0.32, 1.84, z + 0.05], [x + 0.46, 1.74, z + 0.05 + s * 0.08], [x + 0.5, 1.56, z + 0.05 + s * 0.13]], [[0.05, 0.03], [0.07, 0.025], [0.03, 0.02]], RED, { sides: 5, steps: 2 });
}
function palm(c: Clay, x: number, z: number, turn: number) {
  c.lathe([[0.3, 0], [0.37, 0.48], [0.42, 0.5], [0.42, 0.62], [0.34, 0.62], [0.33, 0.55], [0, 0.55]], (_, j) => j > 4 ? EARTH : TEAL, x, 0, z, { sides: 20 });
  // Its trunk leans east, in rings that each sit in the one below.
  const n = 9, bend = (v: number) => 0.4 * v ** 1.3; for (let i = 0; i < n; i++) { const v = i / n; c.placed([x + bend(v), 0.5 + v * 3.6, z], [0, 0, -0.11], () => c.can(0.14 - v * 0.02, 0.2 - v * 0.04, 0.44, i % 2 ? '#a8794a' : '#96683c', 0, 0.21, 0, undefined, 9)); }
  const X = x + 0.4, Y = 4.05;
  for (let i = 0; i < 8; i++) {
    const a = turn + i / 8 * 2 * PI, up = i % 2 ? 0.5 : 0.25, l = i % 2 ? 1.35 : 1.5, rows = Array.from({ length: 9 }, (_, j) => { const v = j / 8, r = v * l, y = Y + up * sin(min(1, v * 1.7) * PI / 2) - 1.15 * v ** 2.2, w = 0.34 * sin(PI * (0.12 + 0.86 * v)) ** 0.7 * (j % 2 ? 1 : 0.68); return [-1, 0, 1].map((q): P3 => [X + cos(a) * r - sin(a) * w * q, y - Math.abs(q) * w * 0.45, z + sin(a) * r + cos(a) * w * q]); });
    c.loft(rows, i % 2 ? '#4fa552' : '#5fb95c', { both: true });
  }
  for (const a of [0.6, 2.6, 4.6]) c.ball(0.3, 0.32, 0.3, DARK, X + cos(a) * 0.21, Y - 0.12, z + sin(a) * 0.21, undefined, 8);
}

export const pirates: Record<string, Sculpt> = {
  pirates(c) {
    hull(c); deck(c); duck(c); mast(c); gun(c); pool(c); diggings(c); fire(c); bones(c);
    for (const [x, z, y] of [[5.4, 0.2, 0], [6.3, 0.4, 0], [5.8, -0.5, 0], [5.85, 0.1, 0.95]]) barrel(c, x, y, z, 0.44, 0.95);
    palm(c, 9.8, -8.6, 0.2); palm(c, -10, 1.4, 0.5);
  },
  // Lanterns below deck.
  'pirates-lamps'(c) { for (const x of [-7.4, 0.8]) c.ball(0.24, 0.28, 0.24, '#ffcf6a', x, 1.97, Z, undefined, 12); },
};

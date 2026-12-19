// The arenas, as data. physics.ts asks them what the ground is like; scene.ts draws them from the same numbers.
// Same world as car.ts: metres, x east, y north, z up. Every arena is centred on 0, 0.

export type Pt = readonly [x: number, y: number];
/** A wall cars bounce off, as a line through its points. `loop` joins the last point back to the first. */
export type Wall = { kind: 'concrete' | 'tyres' | 'fence'; points: Pt[]; loop: boolean };
/** Something round and solid. `island` is a big one with grass on it, like the middle of a loop. */
export type Post = { x: number; y: number; r: number; kind: 'tyres' | 'pole' | 'island' };
/** An ellipse of ground, turned `a` radians. Mud is deeper (slower, slipperier) the more `deep`, 0 to 1. */
export type Patch = { x: number; y: number; rx: number; ry: number; a: number; deep: number };
/** A wedge that rises from nothing to `high` metres over `len`, running the way `a` points, then drops away sharply. */
export type Ramp = { x: number; y: number; a: number; len: number; wide: number; high: number };
/** The ground falls away beyond a circle that shrinks from `from` to `to` metres across the match. */
export type Crumble = { from: number; to: number };
export type Theme = 'dusk' | 'day' | 'night' | 'quarry';
export type Arena = {
  name: string; about: string; theme: Theme;
  /** Where cars can be, with room to spare: the camera and minimap fit this. */
  w: number; h: number;
  /** How muddy the whole floor is before any patches, 0 to 1. */
  mud: number;
  /** The floor tips up toward the walls: `rise` metres higher at radius `r` than at `from` and inside it. */
  bowl?: { from: number; r: number; rise: number };
  walls: Wall[]; posts: Post[]; patches: Patch[]; oil: Patch[]; ramps: Ramp[];
  /** Where round hay bales stand at the start. */
  bales: Pt[];
  /** Where cars start, facing `h`, at least eight of them. */
  spawns: { x: number; y: number; h: number }[];
  crumble?: Crumble;
};

const TAU = Math.PI * 2;
/** Points round an arc, from angle `a0` to `a1`. */
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Pt; });
const ring = (r: number, n = 48, cx = 0, cy = 0) => arc(cx, cy, r, 0, TAU, n).slice(0, n);
/** Spread round a circle, each facing the middle, or across it. */
const round = (n: number, r: number, turn = 0): Arena['spawns'] =>
  Array.from({ length: n }, (_, i) => { const a = turn + TAU * i / n; return { x: Math.cos(a) * r, y: Math.sin(a) * r, h: a + Math.PI }; });

/** A round bowl of mud, walled with tyres. Deepest in the middle, where nobody wants to get stuck. */
const bowl: Arena = {
  name: 'Mud Bowl', theme: 'dusk', about: 'A round bowl of mud under the floodlights. The middle is deep.',
  w: 76, h: 76, mud: 0.35,
  bowl: { from: 24, r: 34, rise: 2.2 },
  walls: [{ kind: 'tyres', points: ring(34, 56), loop: true }],
  posts: [],
  patches: [
    { x: 0, y: 0, rx: 11, ry: 8, a: 0.4, deep: 1 },
    { x: -17, y: 12, rx: 6, ry: 4, a: -0.6, deep: 0.7 },
    { x: 15, y: -14, rx: 7, ry: 4.5, a: 0.9, deep: 0.7 },
    { x: 19, y: 11, rx: 4, ry: 3, a: 0, deep: 0.5 },
  ],
  oil: [], ramps: [],
  bales: [[-8, -18], [-6, -19.5], [9, 18], [11, 17], [-22, -4], [23, 2]],
  spawns: round(8, 27, Math.PI / 8),
};

/** A dirt plateau over a pit. The edge crumbles in as the match goes on; whatever goes over is gone. */
const crumble: Arena = {
  name: 'The Crumble', theme: 'quarry', about: 'A dirt plateau in a quarry. Its edge falls into the pit as the match goes on, and so does anyone pushed off.',
  w: 72, h: 72, mud: 0.1,
  walls: [],
  posts: [{ x: 0, y: 0, r: 1.2, kind: 'tyres' }],
  patches: [{ x: -10, y: 8, rx: 5, ry: 3.5, a: 0.3, deep: 0.5 }, { x: 11, y: -6, rx: 4.5, ry: 3, a: -0.5, deep: 0.5 }],
  oil: [], ramps: [],
  bales: [[-14, -14], [14, 14], [16, -12], [-15, 13]],
  spawns: round(8, 22, Math.PI / 8),
  crumble: { from: 32, to: 10 },
};

/** Two loops that cross in the middle: everyone meets at the crossing, side on. */
const EIGHT_C = 17, EIGHT_OUT = 18, EIGHT_IN = 7;
const eightWall = (): Pt[] => {
  // Where the two outer circles meet, at the waist.
  const meet = Math.acos(EIGHT_C / EIGHT_OUT);
  return [...arc(EIGHT_C, 0, EIGHT_OUT, Math.PI + meet, Math.PI * 3 - meet, 40), ...arc(-EIGHT_C, 0, EIGHT_OUT, meet, TAU - meet, 40)];
};
const eight: Arena = {
  name: 'Figure Eight', theme: 'night', about: 'Two loops that cross in the middle, under the lights. Everyone meets at the crossing, side on.',
  w: 76, h: 40, mud: 0.2,
  walls: [{ kind: 'concrete', points: eightWall(), loop: true }],
  posts: [{ x: EIGHT_C, y: 0, r: EIGHT_IN, kind: 'island' }, { x: -EIGHT_C, y: 0, r: EIGHT_IN, kind: 'island' }],
  patches: [{ x: 0, y: 0, rx: 4, ry: 3, a: 0, deep: 0.5 }],
  oil: [{ x: 17, y: 12.5, rx: 3, ry: 1.6, a: 0, deep: 1 }, { x: -17, y: -12.5, rx: 3, ry: 1.6, a: 0, deep: 1 }],
  ramps: [],
  bales: [[30, 6], [30, -6], [-30, 6], [-30, -6]],
  spawns: [
    ...[0, 1, 2, 3].map(i => { const a = Math.PI / 4 + i * Math.PI / 2; return { x: EIGHT_C + Math.cos(a) * 12.5, y: Math.sin(a) * 12.5, h: a + Math.PI / 2 }; }),
    ...[0, 1, 2, 3].map(i => { const a = Math.PI / 4 + i * Math.PI / 2; return { x: -EIGHT_C + Math.cos(a) * 12.5, y: Math.sin(a) * 12.5, h: a - Math.PI / 2 }; }),
  ],
};

/** A fairground pen with ramps, oil and hay. */
const FAIR_W = 36, FAIR_H = 24;
const fair: Arena = {
  name: 'County Fair', theme: 'day', about: 'A fairground pen in the afternoon sun, with two ramps, oil slicks and plenty of hay.',
  w: FAIR_W * 2 + 4, h: FAIR_H * 2 + 4, mud: 0.25,
  walls: [{ kind: 'concrete', points: [[-FAIR_W, -FAIR_H], [FAIR_W, -FAIR_H], [FAIR_W, FAIR_H], [-FAIR_W, FAIR_H]], loop: true }],
  posts: [{ x: -FAIR_W + 1.2, y: -FAIR_H + 1.2, r: 1.2, kind: 'tyres' }, { x: FAIR_W - 1.2, y: -FAIR_H + 1.2, r: 1.2, kind: 'tyres' }, { x: FAIR_W - 1.2, y: FAIR_H - 1.2, r: 1.2, kind: 'tyres' }, { x: -FAIR_W + 1.2, y: FAIR_H - 1.2, r: 1.2, kind: 'tyres' }, { x: 0, y: 0, r: 1.4, kind: 'tyres' }],
  patches: [{ x: -20, y: 10, rx: 6, ry: 4, a: 0.2, deep: 0.7 }, { x: 21, y: -9, rx: 6, ry: 4, a: -0.3, deep: 0.7 }],
  oil: [{ x: 0, y: 11, rx: 3.5, ry: 2, a: 0, deep: 1 }, { x: 0, y: -11, rx: 3.5, ry: 2, a: 0, deep: 1 }, { x: -9, y: 0, rx: 2, ry: 2.6, a: 0, deep: 1 }],
  ramps: [{ x: -14, y: -6, a: 0, len: 6, wide: 4, high: 1.3 }, { x: 14, y: 6, a: Math.PI, len: 6, wide: 4, high: 1.3 }],
  bales: [[-30, 0], [-28, -2.2], [30, 0], [28, 2.2], [-10, 18], [10, -18], [-10, -18], [10, 18], [20, 16], [-20, -16]],
  spawns: [[-30, -18, 0.6], [30, 18, Math.PI + 0.6], [30, -18, Math.PI - 0.6], [-30, 18, -0.6], [0, -20, Math.PI / 2], [0, 20, -Math.PI / 2], [-31, 8, 0], [31, -8, Math.PI]].map(([x, y, h]) => ({ x, y, h })),
};

export const arenas: readonly Arena[] = [bowl, crumble, eight, fair];

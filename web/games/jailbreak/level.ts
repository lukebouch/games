// The prison: one floor of rooms, and the way around it. In metres: x across, y down the map, the way out in the top
// wall.
// Both halves use this, so it holds no luck and no clock.
//
//  +--------+-----------------------+------------------------------+
//  | Room 3 kc3   No Escape Zone    |        Warden's room       EXIT
//  |  (kc3) |       | red line      |                              |
//  +--kc2---+-------+---------------+------------------------------+
//  | No Guards room kc1   Chill room           Smelter room         |
//  |   (kc2)        |  (kc1, Angry Man)    |    (furnaces)         |
//  +----------------+---------  -----------+--------  -------------+
//  |   Hall (spawn, |        Farm          |        Mine            |
//  |    Trader)                            |                        |
//  +----------------+----------------------+------------------------+

export type Kind =
  | 'wall'
  | 'low'
  | 'bed'
  | 'table'
  | 'bench'
  | 'couch'
  | 'crate'
  | 'pillar'
  | 'furnace'
  | 'ore'
  | 'fence'
  | 'house'
  | 'car';
/** Something standing on the floor that nobody walks through. */
export type Box = { x0: number; y0: number; x1: number; y1: number; h: number; k: Kind };
export type Spot = { x: number; y: number };

export const W = 60;
export const H = 50;
export const WALL = 3.2;
const T = 0.6;
/** Past the way out, a short road runs north (to negative y) into the town, which reaches as far as TOP. */
export const TOP = -62;
/** Where the town starts, past its fence. */
export const TOWN = -10;
/**
 * The town's buildings: the three shops with their keepers out front, and two houses. `name` goes on a sign over the
 * door.
 */
export const BUILDINGS: readonly { x0: number; y0: number; x1: number; y1: number; name: string; color: string }[] = [
  { x0: 8, y0: -24, x1: 18, y1: -16, name: 'CLOTHES', color: '#3f6a8a' },
  { x0: 24, y0: -22, x1: 30, y1: -18, name: 'BURGERS', color: '#c8553d' },
  { x0: 40, y0: -46, x1: 52, y1: -36, name: 'GARAGE', color: '#5a6068' },
  { x0: 10, y0: -50, x1: 18, y1: -42, name: '', color: '#8a7a5a' },
  { x0: 24, y0: -54, x1: 32, y1: -46, name: '', color: '#6a8a5a' },
];
/** Streets in town, as left, top, right and bottom. */
export const STREETS = [
  [4.4, -15, 57.6, -11],
  [22, TOP + 0.4, 26, -15],
  [33, TOP + 0.4, 37, -15],
  [4.4, -34, 57.6, -30],
  [4.4, TOP + 0.4, 57.6, -58],
] as const;
/** The getaway car, parked by the highway out of town. */
export const CAR = { x0: 9.5, y0: -57.2, x1: 14.5, y1: -54.8 };
/** Police walk these rounds in town. */
export const COP_ROUTES: readonly (readonly Spot[])[] = [
  [
    { x: 24, y: -13 },
    { x: 56, y: -13 },
  ],
  [
    { x: 36, y: -28 },
    { x: 55, y: -28 },
    { x: 55, y: -58 },
    { x: 36, y: -58 },
  ],
  [
    { x: 6, y: -30 },
    { x: 21, y: -30 },
    { x: 21, y: -59 },
    { x: 6, y: -59 },
  ],
];
const box = (x0: number, y0: number, x1: number, y1: number, h: number, k: Kind): Box => ({ x0, y0, x1, y1, h, k });

/** Doors that need a keycard: level 1, 2, 3, and 4 for the escape key. */
export const DOORS: readonly { level: number; box: Box; name: string }[] = [
  { level: 1, box: box(20, 24, 20.6, 27, WALL, 'wall'), name: 'Keycard 1 door' },
  { level: 2, box: box(5, 18, 8, 18.6, WALL, 'wall'), name: 'Keycard 2 door' },
  { level: 3, box: box(14, 8, 14.6, 11, WALL, 'wall'), name: 'Keycard 3 door' },
  { level: 4, box: box(49, 0, 52, T, WALL, 'wall'), name: 'The way out' },
];
export const OUT: Spot = { x: 50.5, y: 0.4 };
export const SPAWN: Spot = { x: 10, y: 44 };
/** Past this line in the No Escape Zone, the guards come for you. */
export const RED_LINE = 20;

function build(): Box[] {
  const s: Box[] = [
    box(0, 0, T, H, WALL, 'wall'),
    box(W - T, 0, W, H, WALL, 'wall'),
    box(0, H - T, W, H, 0.8, 'low'),
    box(0, 0, 49, T, WALL, 'wall'),
    box(52, 0, W, T, WALL, 'wall'),
    // Between the bottom row and the middle one: through to the chill room from the farm, and to the smelter from the
    // mine.
    box(T, 34, 28, 34.6, WALL, 'wall'),
    box(32, 34, 48, 34.6, WALL, 'wall'),
    box(52, 34, W - T, 34.6, WALL, 'wall'),
    // Between the middle row and the top: only the keycard 2 door.
    box(T, 18, 5, 18.6, WALL, 'wall'),
    box(8, 18, W - T, 18.6, WALL, 'wall'),
    // Hall | farm | mine.
    box(20, 34.6, 20.6, 40, WALL, 'wall'),
    box(20, 44, 20.6, H - T, WALL, 'wall'),
    box(40, 34.6, 40.6, 40, WALL, 'wall'),
    box(40, 44, 40.6, H - T, WALL, 'wall'),
    // No guards | chill | smelter.
    box(20, 18.6, 20.6, 24, WALL, 'wall'),
    box(20, 27, 20.6, 34, WALL, 'wall'),
    box(40, 18.6, 40.6, 24, WALL, 'wall'),
    box(40, 28, 40.6, 34, WALL, 'wall'),
    // Room 3 | No Escape Zone | Warden's room, open to it.
    box(14, T, 14.6, 8, WALL, 'wall'),
    box(14, 11, 14.6, 18, WALL, 'wall'),
    box(32, T, 32.6, 7, WALL, 'wall'),
    box(32, 12, 32.6, 18, WALL, 'wall'),
  ];
  // The hall: beds along the bottom, where everyone wakes up.
  for (let x = 2; x < 19; x += 3.4) s.push(box(x, 47.3, x + 1.2, H - T, 0.5, 'bed'));
  // The chill room: couches and a table.
  s.push(box(24, 30, 30, 31, 0.6, 'couch'), box(33, 30, 39, 31, 0.6, 'couch'), box(29, 26, 33, 27.2, 0.8, 'table'));
  // Furnaces along the smelter room's top wall.
  for (const x of FURNACES) s.push(box(x - 0.7, 18.6, x + 0.7, 19.9, 1.5, 'furnace'));
  // The No Guards room: crates.
  s.push(box(3, 28, 5, 30, 1.2, 'crate'), box(15, 29, 17, 31, 1.2, 'crate'));
  // The Warden's room: pillars.
  for (const [x, y] of [
    [38, 5],
    [54, 5],
    [38, 13],
    [54, 13],
  ])
    s.push(box(x - 0.6, y - 0.6, x + 0.6, y + 0.6, WALL, 'pillar'));
  // Outside: fences either side of the road up to the town, and a fence round the town with a gap for the road.
  s.push(box(47.6, TOWN, 48, 0, 1.6, 'fence'), box(53, TOWN, 53.4, 0, 1.6, 'fence'));
  s.push(box(4, TOWN - 0.4, 48, TOWN, 1.6, 'fence'), box(53, TOWN - 0.4, 58, TOWN, 1.6, 'fence'));
  s.push(
    box(4, TOP, 4.4, TOWN, 1.6, 'fence'),
    box(57.6, TOP, 58, TOWN, 1.6, 'fence'),
    box(4, TOP, 58, TOP + 0.4, 1.6, 'fence'),
  );
  for (const q of BUILDINGS) s.push(box(q.x0, q.y0, q.x1, q.y1, 3.2, 'house'));
  s.push(box(CAR.x0, CAR.y0, CAR.x1, CAR.y1, 1.4, 'car'));
  // Ore blocks stay solid: a mined one is plain stone until the ore grows back.
  for (const o of ORES) s.push(box(o.x - ORE / 2, o.y - ORE / 2, o.x + ORE / 2, o.y + ORE / 2, ORE, 'ore'));
  return s;
}
export const FURNACES = [44, 48, 52, 56];

// ---- what can be used ----
/** Each crop tile in the farm: where it is. */
export const CROPS: readonly Spot[] = (() => {
  const c: Spot[] = [];
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 8; i++) c.push({ x: 23.5 + i * 1.9, y: 37 + j * 1.9 });
  }
  return c;
})();
export const CROP = 1.5;
/** Ore blocks in the mine, against its walls: every third is iron. */
export const ORES: readonly (Spot & { iron: boolean })[] = (() => {
  const o: (Spot & { iron: boolean })[] = [];
  for (let y = 36; y < 48.5; y += 1.6) o.push({ x: 58.7, y, iron: o.length % 3 === 2 });
  for (let x = 42; x < 57.5; x += 1.6) o.push({ x, y: 48.7, iron: o.length % 3 === 2 });
  for (let x = 54; x < 57.5; x += 1.6) o.push({ x, y: 35.3, iron: o.length % 3 === 2 });
  return o;
})();
export const ORE = 1.2;
export const BOXES: readonly Box[] = build();
/** Who stands where: the shops. */
export const NPCS = [
  { id: 'trader', name: 'Trader', x: 10, y: 36 },
  { id: 'kc1', name: 'Keycard Kev', x: 25, y: 21 },
  { id: 'angry', name: 'Angry Man', x: 36, y: 21 },
  { id: 'kc2', name: 'Keycard Kyle', x: 10, y: 21 },
  { id: 'kc3', name: 'Keycard Karl', x: 7, y: 3.5 },
  { id: 'clothes', name: 'Clothes Carla', x: 13, y: -14.8 },
  { id: 'food', name: 'Burger Bob', x: 27, y: -16.8 },
  { id: 'garage', name: 'Mechanic Mo', x: 46, y: -34.8 },
] as const;
export type NpcId = (typeof NPCS)[number]['id'];
/** Guards standing just past the red line, and the Warden in his room. */
export const GUARD_POSTS: readonly Spot[] = [
  { x: 24, y: 4 },
  { x: 24, y: 14 },
  { x: 28, y: 7 },
  { x: 28, y: 11 },
];
export const WARDEN_AT: Spot = { x: 47, y: 9 };

export type Room =
  | 'Hall'
  | 'Farm'
  | 'Mine'
  | 'No Guards room'
  | 'Chill room'
  | 'Smelter room'
  | 'Room 3'
  | 'No Escape Zone'
  | 'Warden’s room'
  | 'The road'
  | 'Town';
/** Out of the prison, where the police patrol. */
export const outside = (p: Spot) => p.y < 0;
export function roomAt(p: Spot): Room {
  if (p.y < TOWN) return 'Town';
  if (p.y < 0) return 'The road';
  if (p.y > 34.3) return across(p, 20.3, 40.3, ['Hall', 'Farm', 'Mine']);
  if (p.y > 18.3) return across(p, 20.3, 40.3, ['No Guards room', 'Chill room', 'Smelter room']);
  return across(p, 14.3, 32.3, ['Room 3', 'No Escape Zone', 'Warden’s room']);
}
/** Which of three rooms side by side a spot is in, with walls at `first` and `second`. */
function across(p: Spot, first: number, second: number, [left, middle, right]: [Room, Room, Room]) {
  if (p.x < first) return left;
  return p.x < second ? middle : right;
}
/** Past the red line, where the guards attack. */
export const pastLine = (p: Spot) => p.y < 18.3 && p.x > RED_LINE && p.x < 32.3;
export const inArena = (p: Spot) => p.y < 18.3 && p.x > 32.3;

/** Everything in the way of someone with keycards up to `level`. */
const byLevel = new Map<number, Box[]>();
export function blocks(level: number) {
  let s = byLevel.get(level);
  if (!s) byLevel.set(level, (s = [...BOXES, ...NPC_BOXES, ...DOORS.filter(d => d.level > level).map(d => d.box)]));
  return s;
}
/** What the NPCs take up, so nobody walks through them. */
export const NPC_BOXES: readonly Box[] = NPCS.map(n =>
  box(n.x - 0.35, n.y - 0.35, n.x + 0.35, n.y + 0.35, 1.9, 'crate'),
);

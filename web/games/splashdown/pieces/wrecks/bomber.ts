// An old bomber on the bed off the island, to swim into. It stands at 0 on level sand.
import { hash, type Kit, type Opening, type Rect } from '../../../../engine/kit.ts';
import { both, word } from '../../../../engine/pieces/parts.ts';
import { type At, barnacles, beam, coral, drift, drum, hanging, log, pane, round, RUST, TAU, weed } from '../growth.ts';
import { piece } from '../piece.ts';
import { boards, INK, IRON, LAMP } from './materials.ts';

const OLIVE = ['#93a274', '#82925f', '#a3b183'];
const BELLY = '#cfd6cf';
const ZINC = '#c3cf8e';
const INNER = '#a9b878';
const TYRE = '#3a3f4a';

/** Draws something that faces south, or north, and turns it to face east, or west. Only for what stands square. */
function sideways(k: Kit, draw: () => void) {
  const n = k.boxes.length;
  draw();
  for (const b of k.boxes.slice(n)) {
    const { x0, x1, z0, z1 } = b;
    b.x0 = z0;
    b.x1 = z1;
    b.z0 = -x1;
    b.z1 = -x0;
  }
}

/** An aeroplane's engine that points south, its front at `z`, with the blades of its propeller bent back. */
function engine(k: Kit, x: number, y: number, z: number, l: number, spin: number, lost = -1) {
  log(k, [x, y, z - l], [x, y, z - 0.5], 1.4, OLIVE[1], true, OLIVE[0]);
  drum(k, [x, y, z - 0.75], [x, y, z], 1.8, OLIVE[2], true);
  drum(k, [x, y, z - 0.2], [x, y, z + 0.03], 1.86, '#ffcf3f');
  drum(k, [x, y, z - 0.1], [x, y, z + 0.07], 1.5, INK);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.3;
    k.deco(0.26, 0.34, 0.16, i % 2 ? IRON : RUST[1], x + 0.42 * Math.cos(a), y + 0.42 * Math.sin(a) - 0.17, z + 0.12, {
      rz: a,
    });
  }
  log(k, [x, y, z], [x, y, z + 0.5], 0.42, IRON, false, '#8d97a8');
  log(k, [x, y, z + 0.4], [x, y, z + 0.66], 0.26, '#ffcf3f', false);
  for (let i = 0; i < 3; i++) {
    if (i === lost) continue;
    const a = spin + (i * TAU) / 3;
    const p = (r: number, back: number): At => [x + r * Math.cos(a), y + r * Math.sin(a), z + 0.36 - back];
    beam(k, p(0.1, 0), p(0.95, 0), 0.1, 0.32, TYRE);
    beam(k, p(0.88, 0), p(1.45, 0.42), 0.09, 0.32, TYRE);
    beam(k, p(1.4, 0.38), p(1.58, 0.66), 0.09, 0.3, '#ffcf3f');
  }
  for (const side of both) k.deco(0.12, 0.2, 1, RUST[0], x + side * 0.72, y - 0.3, z - 1.4);
}

const BODY_HEIGHT = 2.3;
const COCKPIT = 2.5;
const BAY = 2.3;
const RADIO_ROOM = 2.05;
const WAIST = 1.8;
const FRAME = '#dfe5d3';
const CANOPY = COCKPIT + BODY_HEIGHT + 0.2;

/** One length of the body: walls, floor and roof, with its corners taken off outside and frames inside. */
function bodyPart(
  k: Kit,
  z0: number,
  z1: number,
  level: number,
  east: Opening[],
  west: Opening[],
  floor: Rect[] = [],
  roof: Rect[] = [],
) {
  const middle = (z0 + z1) / 2;
  const length = z1 - z0;
  const open = (o: Opening[], u: number, y: number) =>
    o.some(([at, wide, a, b]) => Math.abs(u - middle - at) < wide / 2 + 0.75 && y > level + a - 0.8 && y < level + b);
  k.slab([-1.5, z0, 1.5, z1], level, INNER, floor, 0.25);
  k.slab([-1.1, z0, 1.1, z1], level + BODY_HEIGHT + 0.2, OLIVE[0], roof, 0.2);
  for (const side of both) {
    const openings = side > 0 ? east : west;
    const ends = [z0, ...openings.flatMap(([at, wide]) => [middle + at - wide / 2, middle + at + wide / 2]), z1];
    // The side leans in towards the top, in two walls and a skin over them.
    k.wall(
      'z',
      side * 1.4,
      middle,
      length,
      BODY_HEIGHT - 0.5,
      openings.map(([at, wide, a, b]): Opening => [at, wide, a, Math.min(b, BODY_HEIGHT - 0.5)]),
      OLIVE[0],
      level,
      0.2,
      ZINC,
    );
    k.wall(
      'z',
      side * 1.23,
      middle,
      length,
      0.5,
      openings.map(([at, wide, , b]): Opening => [at, wide, 0, b - BODY_HEIGHT + 0.5]),
      OLIVE[0],
      level + BODY_HEIGHT - 0.5,
      0.2,
      ZINC,
    );
    for (let i = 0; i < ends.length; i += 2)
      k.deco(
        0.12,
        0.58,
        ends[i + 1] - ends[i],
        OLIVE[0],
        side * 1.38,
        level + BODY_HEIGHT - 0.56,
        (ends[i] + ends[i + 1]) / 2,
        {
          rz: side * 0.3,
        },
      );
    if (roof.length)
      k.deco(0.42, 0.12, length, OLIVE[0], side * 1.17, level + BODY_HEIGHT + 0.04, middle, { rz: -side * 0.6 });
    else k.deco(0.7, 0.12, length, OLIVE[0], side * 1.06, level + BODY_HEIGHT + 0.12, middle, { rz: -side * 0.7 });
    k.deco(0.68, 0.12, length, BELLY, side * 1.25, level - 0.44, middle, { rz: side * 0.57 });
    boards(k, side > 0 ? 'e' : 'w', 1.51, {
      from: z0,
      to: z1,
      bottom: level + 0.4,
      top: level + BODY_HEIGHT - 0.5,
      seed: Math.round(z0 * 3 + 60 + side),
      colours: [OLIVE[0], OLIVE[2], OLIVE[1], OLIVE[0], RUST[2], OLIVE[2]],
      skip: (u, y) => open(openings, u, y),
      length: 1.5,
      height: 0.62,
    });
    if (!openings.length) k.deco(0.08, 0.5, length, BELLY, side * 1.5, level - 0.2, middle);
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 0.95) {
      if (!open(openings, z, level + 1)) {
        k.deco(0.07, BODY_HEIGHT - 0.5, 0.12, ZINC, side * 1.27, level, z);
        k.deco(0.07, 0.5, 0.12, ZINC, side * 1.1, level + BODY_HEIGHT - 0.5, z);
      }
    }
  }
  if (!roof.length) {
    k.off(1.66, 0.24, length, OLIVE[1], 0, level + BODY_HEIGHT + 0.2, middle);
    for (let z = z0 + 0.6; z < z1 - 0.3; z += 0.95) k.deco(2.2, 0.07, 0.12, ZINC, 0, level + BODY_HEIGHT - 0.07, z);
  }
  if (!floor.length) k.off(1.9, 0.3, length, BELLY, 0, level - 0.55, middle);
}

/** A wing, or what is left of one, from `a` at its root to `b`. */
function wing(k: Kit, a: At, b: At, colour = OLIVE[0], ribColour = OLIVE[1]) {
  const shifted = (p: At, v: number, up = 0): At => [p[0], p[1] + up, p[2] + v];
  beam(k, shifted(a, 0.95), shifted(b, 0.5), 2.1, 0.5, colour, true);
  beam(k, shifted(a, -0.95, 0.02), shifted(b, -0.4, 0.02), 2.1, 0.42, colour, true);
  for (const along of [0.25, 0.5, 0.75]) {
    const rib = a.map((v, i) => v + (b[i] - v) * along);
    k.deco(0.08, 0.5, 3.6 - 0.6 * along, ribColour, rib[0], rib[1] - 0.23, rib[2], {
      rz: Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0])) * Math.sign(b[0] - a[0]),
    });
  }
  beam(k, shifted(a, 2, 0), shifted(b, 1.52, 0), 0.4, 0.3, OLIVE[1]);
}

/** The body, a length at a time, and the ways through between them. */
function bomberBody(k: Kit) {
  const BAY_DOORS: Rect = [-1, 1, 1, 3.9];
  const CANOPY_HOLE: Rect = [-0.97, 4.55, 0.97, 6.5];
  bodyPart(k, 4.4, 7.4, COCKPIT, [], [], [], [CANOPY_HOLE]);
  bodyPart(k, 0.2, 4.4, BAY, [], [], [BAY_DOORS]);
  bodyPart(k, -3.2, 0.2, RADIO_ROOM, [], []);
  bodyPart(k, -6.8, -3.2, WAIST, [[-0.1, 2, 0.1, 2]], [[-0.1, 2, 0.1, 2]]);
  for (const [z, a, b] of [
    [4.4, BAY, COCKPIT],
    [0.2, RADIO_ROOM, BAY],
    [-3.2, WAIST, RADIO_ROOM],
  ]) {
    k.off(2.2, b - a, 0.2, INNER, 0, a + BODY_HEIGHT, z);
    k.wall('x', 0, z, 2.7, BODY_HEIGHT + 0.25, [[0, 2, b - a + 0.25, BODY_HEIGHT + 0.25]], INNER, a - 0.25, 0.2, ZINC);
  }
}

/** The nose, ribs and glass. The pane to the west has gone. */
function nose(k: Kit) {
  const NOSE_BACK = 7.4;
  const NOSE_FRONT = 9.4;
  k.slab([-1.5, NOSE_BACK, 1.5, NOSE_FRONT], COCKPIT, INNER, [], 0.25);
  k.off(1.9, 0.3, 2, BELLY, 0, COCKPIT - 0.55, 8.4);
  for (const side of both) k.deco(0.68, 0.12, 2, BELLY, side * 1.25, COCKPIT - 0.44, 8.4, { rz: side * 0.57 });
  for (const [u, v] of [
    [NOSE_BACK + 0.08, 0.16],
    [8.4, 0.1],
    [NOSE_FRONT - 0.02, 0.12],
  ]) {
    for (const side of both) {
      if (side < 0 && u === 8.4) continue;
      k.deco(0.14, BODY_HEIGHT - 0.2, v, FRAME, side * 1.43, COCKPIT, u);
    }
    for (const side of both)
      k.deco(0.8, 0.14, v, FRAME, side * 1.2, COCKPIT + BODY_HEIGHT - 0.05, u, { rz: -side * 0.62 });
    k.deco(1.9, 0.14, v, FRAME, 0, COCKPIT + BODY_HEIGHT + 0.14, u);
  }
  for (const x of [-0.9, 0, 0.9]) k.deco(0.1, 0.12, 2, FRAME, x, COCKPIT + BODY_HEIGHT + 0.13, 8.4);
  for (const side of both) {
    k.deco(0.12, 0.12, 2, FRAME, side * 1.43, COCKPIT + BODY_HEIGHT - 0.24, 8.4);
    k.deco(0.16, 0.14, 2, OLIVE[1], side * 1.43, COCKPIT, 8.4);
  }
  k.deco(0.12, 0.1, 2, FRAME, 1.43, COCKPIT + 1.05, 8.4);
  pane(k, 'z', 1.42, COCKPIT, 8.4, 2, BODY_HEIGHT, 1);
  pane(k, 'z', 1.42, COCKPIT, 8.9, 1, BODY_HEIGHT, 2);
  k.barrier(2.9, 0.2, 2, 0, COCKPIT + BODY_HEIGHT, 8.4);
  for (let i = 0; i < 3; i++)
    k.deco(0.1, 0.12 + 0.12 * i, 0.12, '#e9fbff', -1.43, COCKPIT + 0.14, 7.62 + 0.7 * i, { rx: 0.7 });
}

/** In to the point of the nose, with a gun through it. */
function noseTip(k: Kit) {
  k.off(2.2, 0.35, 0.7, OLIVE[1], 0, COCKPIT - 0.1, 9.75);
  k.deco(1.7, 0.5, 0.8, BELLY, 0, COCKPIT - 0.45, 9.5, { rx: -0.4 });
  for (const side of both) {
    for (const q of [0, 1])
      beam(
        k,
        [side * 1.43, COCKPIT + (q ? BODY_HEIGHT - 0.2 : 0.15), 9.4],
        [side * 0.9, COCKPIT + (q ? 1.75 : 0.3), 10],
        0.12,
        0.12,
        FRAME,
      );
  }
  for (const [u, v] of [
    [0, 1.75],
    [0, 1],
    [0, 0.25],
  ])
    k.deco(1.9, 0.1, 0.1, FRAME, u, COCKPIT + v, 10);
  for (const x of [-0.9, 0, 0.9]) k.deco(0.1, 1.55, 0.1, FRAME, x, COCKPIT + 0.25, 10);
  for (const side of both) pane(k, 'z', side * 1.02, COCKPIT + 0.25, 9.7, 0.6, 1.6, 3, 0.12, false);
  pane(k, 'x', 0, COCKPIT + 0.25, 9.97, 2, 1.6, 4, 0.14);
  for (const side of both) k.barrier(0.5, BODY_HEIGHT, 0.12, side * 1.2, COCKPIT, 9.44);
  k.barrier(2.9, 0.4, 0.6, 0, COCKPIT + 1.8, 9.7);
  log(k, [0.45, COCKPIT + 0.62, 9.3], [0.62, COCKPIT + 0.5, 10.7], 0.14, TYRE, false);
}

/** The cockpit: two seats, a wheel to each, and dials that still light up. The canopy over it is open at the back. */
function cockpit(k: Kit) {
  for (const side of both) {
    k.off(0.62, 0.42, 0.6, '#8a5a3c', side * 0.97, COCKPIT, 6.8);
    k.deco(0.6, 0.8, 0.16, '#a06a44', side * 0.97, COCKPIT + 0.42, 6.55, { rx: -0.14 });
    k.deco(0.4, 0.2, 0.18, '#a06a44', side * 0.97, COCKPIT + 1.2, 6.45);
    k.off(0.72, 0.5, 0.24, TYRE, side * 0.92, COCKPIT + 0.75, 7.28);
    k.deco(0.5, 0.06, 0.06, INK, side * 0.94, COCKPIT + 0.85, 7.02);
    k.deco(0.06, 0.22, 0.06, INK, side * 0.72, COCKPIT + 0.85, 7.02);
    k.deco(0.06, 0.22, 0.06, INK, side * 1.16, COCKPIT + 0.85, 7.02);
    k.deco(0.07, 0.6, 0.07, IRON, side * 0.94, COCKPIT + 0.3, 7.08, { rx: 0.2 });
    for (let i = 0; i < 6; i++)
      k.deco(
        0.15,
        0.15,
        0.04,
        ['#ffd98a', '#7ff5e0', '#ffb45c'][(i + (side > 0 ? 1 : 0)) % 3],
        side * (0.68 + 0.23 * (i % 3)),
        COCKPIT + 0.86 + 0.2 * Math.floor(i / 3),
        7.15,
        { glow: true },
      );
  }
  k.lamps.push({ x: 0, y: COCKPIT + 1.5, z: 6.7, i: 4.5 });
  for (const side of both) {
    k.deco(0.12, 0.62, 0.12, FRAME, side * 1.02, CANOPY, 6.62);
    beam(k, [side * 1.02, CANOPY + 0.62, 6.62], [side * 0.96, CANOPY + 0.05, 7.4], 0.1, 0.1, FRAME);
    k.deco(0.1, 0.1, 0.3, FRAME, side * 1.02, CANOPY + 0.56, 6.55);
    k.off(0.16, 0.16, 2, OLIVE[1], side * 1.07, CANOPY, 5.55);
    pane(k, 'z', side * 1.03, CANOPY, 6.85, 0.6, 0.66, 5, 0.12, false);
  }
  for (const x of [-0.34, 0.34]) beam(k, [x, CANOPY + 0.62, 6.62], [x, CANOPY + 0.05, 7.4], 0.08, 0.08, FRAME);
  k.deco(2.14, 0.1, 0.12, FRAME, 0, CANOPY + 0.58, 6.62);
  k.barrier(2, 0.6, 0.14, 0, CANOPY, 7.1);
  k.barrier(2.1, 0.1, 0.6, 0, CANOPY + 0.6, 6.85);
  k.deco(2.2, 0.1, 0.12, OLIVE[1], 0, CANOPY, 7.42);
  for (let i = 0; i < 2; i++) k.deco(0.05, 0.4, 0.04, '#e9fbff', -0.5 + i * 0.7, CANOPY + 0.14, 7.06, { rz: -0.7 });
}

/** What slid back of the canopy: frames over the bay's roof. */
function slidCanopy(k: Kit) {
  for (const u of [2.6, 3.5, 4.35]) {
    for (const side of both) k.deco(0.1, 0.56, 0.1, FRAME, side * 0.98, CANOPY - 0.05, u);
    k.deco(2.06, 0.1, 0.1, FRAME, 0, CANOPY + 0.5, u);
  }
  for (const x of [-0.98, 0, 0.98]) k.deco(0.1, 0.1, 1.85, FRAME, x, CANOPY + 0.5, 3.48);
  k.barrier(2, 0.5, 1.8, 0, CANOPY + 0.1, 3.48);
}

/** The bay: its doors, hanging, and paint bombs on their racks. One got away. */
function bombBay(k: Kit) {
  for (const side of both) {
    k.off(0.12, 1.1, 2.9, BELLY, side * 1.12, BAY - 1.33, 2.45);
    k.deco(0.18, 0.12, 2.9, IRON, side * 1.1, BAY - 0.3, 2.45);
    for (const u of [1.6, 3.3]) k.deco(0.06, 1.1, 0.12, ZINC, side * 1.04, BAY - 1.33, u);
    for (let i = 0; i < 2; i++) {
      const c = ['#f0503c', '#2f7de0', '#ffcf3f', '#4faa52'][i * 2 + (side > 0 ? 1 : 0)];
      const u = 1.75 + i * 1.4;
      log(k, [side * 1.1, 3.55, u - 0.5], [side * 1.1, 3.55, u + 0.35], 0.36, c, false);
      k.deco(0.22, 0.22, 0.16, c, side * 1.1, 3.44, u + 0.44);
      k.deco(0.42, 0.06, 0.24, IRON, side * 1.1, 3.52, u - 0.62);
      k.deco(0.06, 0.42, 0.24, IRON, side * 1.1, 3.34, u - 0.62);
      k.deco(0.4, 0.4, 0.1, '#f7f1e3', side * 1.1, 3.35, u - 0.05);
    }
  }
  log(k, [-1.9, 0.75, -0.6], [-1.7, 0.1, 0.2], 0.5, '#f0503c');
  k.deco(0.6, 0.6, 0.08, IRON, -1.94, 0.55, -0.72, { rx: 0.6 });
  for (let i = 0; i < 6; i++)
    k.deco(
      0.5 + 0.6 * hash(i, 1, 281),
      0.03,
      0.4 + 0.5 * hash(i, 2, 281),
      '#f0503c',
      -1.7 + 1.8 * (hash(i, 3, 281) - 0.5),
      0.01 + i * 0.004,
      0.4 + 1.6 * (hash(i, 4, 281) - 0.5),
      { ry: i },
    );
}

/** The radio room, its set still humming. */
function radioRoom(k: Kit) {
  k.off(0.36, 0.84, 1.5, '#7d8a5e', 1.13, RADIO_ROOM, -1.5);
  k.off(0.3, 0.6, 1.1, IRON, 1.16, RADIO_ROOM + 0.84, -1.5);
  for (let i = 0; i < 5; i++)
    k.deco(0.05, 0.14, 0.14, i % 2 ? '#7ff5e0' : LAMP, 1, RADIO_ROOM + 1 + 0.2 * (i % 2), -1.95 + i * 0.22, {
      glow: true,
    });
  k.deco(0.4, 0.36, 0.36, '#8a5a3c', 0.5, RADIO_ROOM, -2.4, { ry: 0.4 });
  k.deco(0.05, 0.7, 1, '#f3ecd8', -1.27, RADIO_ROOM + 0.9, -1.4);
  for (let i = 0; i < 4; i++)
    k.deco(0.03, 0.05, 0.2, i % 2 ? '#f0503c' : '#2f7de0', -1.23, RADIO_ROOM + 1 + i * 0.13, -1.7 + i * 0.2, {
      rx: 0.4,
    });
  k.lamps.push({ x: 0.4, y: RADIO_ROOM + 1.7, z: -1.6, i: 3.6 });
}

/** The waist, with a gun at each window. */
function waist(k: Kit) {
  for (const side of both) {
    log(k, [side * 0.95, WAIST + 0.95, -5.85], [side * 2.7, WAIST + 0.75, -6.05], 0.16, TYRE, false);
    k.deco(0.6, 0.26, 0.24, IRON, side * 1.05, WAIST + 0.82, -5.86);
  }
  k.off(0.34, 0.5, 0.6, '#7d8a5e', -1.12, WAIST, -3.7);
  for (let i = 0; i < 7; i++)
    k.deco(0.1, 0.07, 0.26, '#d9a441', -0.86 + 0.12 * i, WAIST + 0.44 - 0.07 * i, -3.7 + 0.04 * (i % 2));
  k.deco(1.9, 1.7, 0.1, ZINC, 0, WAIST + 0.2, -6.77);
  k.deco(1.6, 1.4, 0.14, INNER, 0, WAIST + 0.35, -6.77);
  k.deco(0.16, 0.3, 0.2, INK, 0.6, WAIST + 0.9, -6.72);
  for (const x of [-1, -0.7]) log(k, [x, WAIST + 0.05, -6.4], [x, WAIST + 0.8, -6.4], 0.24, '#ffcf3f', false);
}

/** Turrets, on its back and under its belly. */
function turrets(k: Kit) {
  const u = -1.5;
  const h = RADIO_ROOM + BODY_HEIGHT + 0.4;
  round(k, 0, h, u, 0.24, 1.5, OLIVE[1], OLIVE[0]);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    beam(
      k,
      [0.66 * Math.cos(a), h + 0.2, u + 0.66 * Math.sin(a)],
      [0.36 * Math.cos(a), h + 0.82, u + 0.36 * Math.sin(a)],
      0.07,
      0.07,
      FRAME,
    );
  }
  k.deco(0.8, 0.1, 0.8, FRAME, 0, h + 0.8, u);
  k.barrier(1.1, 0.7, 1.1, 0, h + 0.2, u);
  for (const side of both)
    log(k, [side * 0.24, h + 0.45, u - 0.2], [side * 0.24, h + 0.85, u - 1.7], 0.13, TYRE, false);

  k.off(1.1, 0.96, 1.1, BELLY, 0, 0.5, -1.5);
  for (const [a, b] of [
    [0.785, 0],
    [0, 0.785],
  ])
    k.deco(0.98, 0.9, 0.98, FRAME, 0, 0.52, -1.5, { rx: a, rz: b });
  k.deco(0.5, 0.5, 0.1, '#28465a', 0, 0.72, -0.92);
  for (const side of both) log(k, [side * 0.36, 0.9, -1.1], [side * 0.36, 0.6, -0.1], 0.12, TYRE, false);
}

/** The tail: in to its end, a fin, and a tailplane that is short of one half. */
function tail(k: Kit) {
  k.off(2.4, 2.1, 1.7, OLIVE[0], 0, 1.6, -7.65);
  k.off(1.6, 1.5, 1.6, OLIVE[0], 0, 1.9, -9.2);
  beam(k, [0, 4.25, -6.7], [0, 3.4, -10], 1.7, 0.16, OLIVE[1]);
  beam(k, [0, 1.25, -6.7], [0, 1.9, -10], 1.7, 0.16, BELLY);
  for (const side of both) {
    k.deco(0.16, 1.75, 3.4, OLIVE[side > 0 ? 2 : 0], side * 1.14, 1.9, -8.35, { ry: side * 0.19 });
    beam(k, [side * 1.2, 4, -6.75], [side * 0.72, 3.25, -10], 0.75, 0.12, OLIVE[1], false, { rx: 0 });
  }
  round(k, 0, 1.9, -10, 1.1, 0.9, FRAME, '#28465a');
  log(k, [0, 2.4, -10], [0, 2.3, -10.4], 0.14, TYRE, false);
  k.off(0.3, 2.1, 1.6, OLIVE[0], 0, 3.4, -9.1);
  beam(k, [0, 3.9, -6.4], [0, 5.6, -8.5], 0.3, 0.3, OLIVE[1]);
  beam(k, [0, 3.7, -7], [0, 5, -8.6], 0.28, 0.9, OLIVE[0]);
  k.deco(0.26, 0.4, 1.3, OLIVE[2], 0, 5.45, -9.1);
  for (let i = 0; i < 4; i++)
    k.deco(0.34, 0.52, 0.5, i % 2 ? '#f0503c' : '#ffcf3f', 0, 3.5 + i * 0.53, -9.95 + 0.02 * i);
  beam(k, [0.5, 2.95, -9], [4.3, 3.1, -9.3], 1.5, 0.26, OLIVE[0], true);
  beam(k, [0.5, 2.95, -9.8], [4.2, 3.1, -9.9], 0.4, 0.14, '#ffcf3f', false, { rx: 0.3 });
  beam(k, [-0.5, 2.95, -9], [-2, 3, -9.1], 1.5, 0.26, OLIVE[0], true);
  for (let i = 0; i < 4; i++)
    k.deco(0.5, 0.08, 0.14, i % 2 ? IRON : RUST[0], -2.2, 2.9 + 0.05 * i, -9.6 + i * 0.35, { rz: 0.2 * i - 0.3 });
  beam(k, [-3.2, 0.15, -8.4], [-5.1, 0.35, -9.2], 1.4, 0.22, OLIVE[2], true);
  beam(k, [0, 1.8, -8.7], [0, 0.6, -9], 0.2, 0.2, IRON);
  drum(k, [-0.14, 0.4, -9], [0.14, 0.4, -9], 0.8, TYRE);
}

/** The east wing, which is whole. */
function eastWing(k: Kit) {
  const root: At = [1.4, 3.2, 1.95];
  const tip: At = [11.7, 3.75, 1.9];
  const stub: At = [-5.5, 3.42, 1.95];
  wing(k, root, tip);
  k.deco(0.6, 0.3, 2.4, OLIVE[1], 11.75, 3.62, 1.95, { ry: 0.12 });
  beam(k, [1.6, 3.12 - 0.1, -0.25], [6.2, 3.3, -0.05], 0.7, 0.12, OLIVE[2], false, { rx: -0.35 });
  beam(k, [6.5, 3.42, 0.05], [11.2, 3.68, 0.35], 0.6, 0.14, '#ffcf3f');
  k.deco(0.24, 0.2, 0.2, '#6ff0a0', 11.9, 3.7, 2.9, { glow: true });
  return stub;
}

/** The west wing: it is off beyond the first engine, and what came off lies in the sand. */
function westWing(k: Kit, stub: At) {
  wing(k, [-1.4, 3.2, 1.95], stub);
  beam(k, [-1.6, 3.05, -0.25], [-5.3, 3.25, -0.1], 0.7, 0.12, OLIVE[0], false, { rx: -0.35 });
  for (let i = 0; i < 9; i++)
    beam(
      k,
      [-5.3, 3.42 + 0.1 * ((i % 3) - 1), 0.3 + i * 0.42],
      [
        -5.8 - 0.8 * hash(i, 1, 282),
        3.3 + 0.5 * (hash(i, 2, 282) - 0.5),
        0.3 + i * 0.42 + 0.3 * (hash(i, 3, 282) - 0.5),
      ],
      i % 2 ? 0.34 : 0.14,
      i % 2 ? 0.05 : 0.14,
      i % 2 ? OLIVE[i % 3] : i % 4 ? IRON : RUST[0],
    );
  wing(k, [-7, 0.75, 0.2], [-11.6, 0.2, -1.6]);
  for (let i = 0; i < 7; i++)
    beam(
      k,
      [-7.1, 0.72, -1 + i * 0.42],
      [-6.4 + 0.5 * hash(i, 4, 282), 0.95 + 0.5 * (hash(i, 5, 282) - 0.3), -0.9 + i * 0.42],
      i % 2 ? 0.3 : 0.12,
      i % 2 ? 0.05 : 0.12,
      i % 2 ? OLIVE[i % 3] : IRON,
    );
  k.deco(0.2, 0.2, 0.2, '#f0503c', -11.5, 0.5, -0.4);
}

/** Paint: a splash on each wing for a badge, and on the nose a shark's grin and a lucky duck. */
function noseArt(k: Kit) {
  for (const [x, h, u, s] of [
    [10, 3.94, 1.9, 1.9],
    [-9.7, 0.7, -0.7, 1.7],
  ]) {
    const t = x > 0 ? 0.05 : 0.12;
    for (const a of [0, 0.785]) k.deco(s, 0.05, s, '#f7f1e3', x, h, u, { ry: a, rz: t });
    for (const a of [0.4, 1.18]) k.deco(s * 0.56, 0.06, s * 0.56, '#f0503c', x, h + 0.02, u, { ry: a, rz: t });
  }
  sideways(k, () => {
    for (const side of both) {
      const face = side * 1.56;
      const across = (u: number) => -u;
      for (let i = 0; i < 5; i++)
        k.deco(0.6, 0.36 + 0.12 * i, 0.07, '#d8392f', across(4.75 + i * 0.52), COCKPIT - 0.1 - 0.06 * i, face);
      for (let i = 0; i < 5; i++) {
        k.deco(0.24, 0.24, 0.1, '#f7f1e3', across(4.75 + i * 0.52), COCKPIT + 0.18 + 0.05 * i, face, { rz: 0.785 });
        if (i > 1)
          k.deco(0.22, 0.22, 0.1, '#f7f1e3', across(4.6 + i * 0.52), COCKPIT - 0.14 - 0.05 * i, face, { rz: 0.785 });
      }
      k.deco(0.5, 0.42, 0.07, '#f7f1e3', across(6.75), COCKPIT + 0.85, face);
      k.deco(0.2, 0.24, 0.1, INK, across(6.85), COCKPIT + 0.9, face);
      k.deco(0.6, 0.1, 0.1, INK, across(6.75), COCKPIT + 1.27, face, { rz: side * 0.22 });
      const duck = across(5.35);
      k.deco(0.56, 0.34, 0.08, '#ffd23f', duck, COCKPIT + 0.95, face);
      k.deco(0.32, 0.32, 0.09, '#ffd23f', duck - 0.3, COCKPIT + 1.2, face);
      k.deco(0.2, 0.12, 0.1, '#ff8a2b', duck - 0.54, COCKPIT + 1.28, face);
      k.deco(0.07, 0.07, 0.12, INK, duck - 0.34, COCKPIT + 1.38, face);
      k.deco(0.3, 0.16, 0.1, '#f2b52a', duck + 0.08, COCKPIT + 1.06, face, { rz: 0.2 });
      word(k, 'LUCKY DUCK', across(5.75), COCKPIT + 1.88, face, 0.052, '#f7f1e3', side);
    }
  });
}

/** Wheels, one leg of them bowed. */
function wheels(k: Kit) {
  for (const side of both) {
    const x = side * 4.3;
    beam(k, [x, 2.6, 3.6], [x + (side < 0 ? 0.3 : 0), 0.7, 3.8], 0.22, 0.22, IRON);
    beam(k, [x, 2.5, 2.4], [x + (side < 0 ? 0.3 : 0), 0.8, 3.7], 0.14, 0.14, IRON);
    const foot = x + (side < 0 ? 0.3 : 0);
    drum(k, [foot - 0.2, 0.62, 3.8], [foot + 0.2, 0.62, 3.8], 1.4, TYRE, true);
    drum(k, [foot - 0.24, 0.62, 3.8], [foot + 0.24, 0.62, 3.8], 0.62, '#d5cbb4');
  }
}

/** Sand and growth. */
function bomberGrowth(k: Kit) {
  drift(k, 0.6, -8.6, 4.4, 2.6, 1.1, 1);
  drift(k, -9.6, -2.9, 4.4, 1.6, 0.6, 2);
  for (const [x, u, h] of [
    [-3, -8, 2.2],
    [2.9, -6.8, 1.8],
    [6.8, 0.6, 1.4],
    [-10.8, 1.4, 1.8],
    [-6.2, 4.6, 1.5],
    [3, 6.4, 1.1],
    [10.6, 3.6, 1.6],
    [-2.6, 2.4, 0.9],
  ])
    weed(k, x, 0, u, h, Math.round(x * 3 + 80));
  for (const [x, h, u, s] of [
    [-8, 0, -3.4, 1],
    [4.6, 0, -7.4, 0.9],
    [2.6, 3.42, 1, 0.6],
    [6.4, 3.66, 1.4, 0.7],
    [-3, 3.5, 1.4, 0.7],
    [0.4, 4.7, -4.6, 0.8],
    [-11.4, 0, 3, 0.9],
    [7.4, 0, 5.8, 0.7],
    [1.4, 0, 8.8, 0.8],
    [-10.4, 0.6, -1.4, 0.6],
  ])
    coral(k, x, h, u, s, Math.round(x * 5 + u * 3 + 110));
  hanging(k, 'n', 0.2, 8.6, 3.4, 3.4, 1.4, 51);
  hanging(k, 's', 3.9, 6.4, 1.6, 3.4, 1, 52);
  hanging(k, 'n', 0, -3.4, 2, 3.1, 1.1, 53);
  hanging(k, 'e', 1.5, -4.2, 1, 4, 1, 54);
  hanging(k, 'n', 9.4, 2.6, 2, 3, 1.2, 55);
  barnacles(k, 'e', 1.52, -1.4, 2.6, 0.8, 9, 56);
  barnacles(k, 'w', 1.52, 2, 2.7, 0.7, 8, 57);
  barnacles(k, 'w', 1.2, -7.6, 2.6, 0.6, 7, 58);
  barnacles(k, 's', 5.2, 4.4, 2.6, 0.5, 4, 59);
}

/**
 * An old bomber standing on its wheels, 24 m by 20, its nose to the south and its tail in the sand. Come up through the
 * bomb bay, whose doors hang open, and go forward to the cockpit, where the canopy has slid back, and past the seats to
 * the glass nose, which has lost a pane. Aft are the radio room and the two gunners' windows. Its west wing has
 * snapped, and the rest of it lies by.
 */
piece('Landmarks', 'ground', 'Sunken bomber', {}, k => {
  bomberBody(k);
  nose(k);
  noseTip(k);
  cockpit(k);
  slidCanopy(k);
  bombBay(k);
  radioRoom(k);
  waist(k);
  turrets(k);
  tail(k);
  const stub = eastWing(k);
  westWing(k, stub);
  engine(k, 4.4, 3.1, 5.2, 2.9, 0.5);
  engine(k, 8.3, 3.3, 4.7, 2.8, 1.3);
  engine(k, -4.2, 3.1, 5.2, 2.9, 2, 1);
  engine(k, -9, 0.62, 4.6, 2.2, 0.3, 2);
  noseArt(k);
  wheels(k);
  bomberGrowth(k);
  k.mark('loot', 0, COCKPIT, 8.4);
  k.mark('loot', -0.5, RADIO_ROOM, -1.5);
  k.mark('loot', -6.1, 0, -1.2);
});

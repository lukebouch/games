import { C, type Kit, door, win, type Rect } from '../../../engine/kit.ts';
import { piece } from './piece.ts';

const STONE = '#d4c6ad';
const ASH = '#847c83';
const TRIM = '#fff1d1';
const GOLD = '#ffbf37';
const INDIGO = '#29458a';
const INK = '#192c54';
const VELVET = '#ae3454';
const HALL = 4.3;
const GALLERY = 8.3;
const ROOF = 12.3;
const floors = [0, HALL, GALLERY, ROOF];
const well: Rect = [-5, -4, 5, 4];

/** Each corner room opens off the keep. Alternate corners have a spire or an open crown. */
function tower(k: Kit, x: number, z: number) {
  const east = x > 0;
  const spire = x * z > 0;
  // The tower projects a metre beyond the end of the adjoining hall wall.
  k.off(0.5, ROOF, 1, STONE, x + (east ? -2.25 : 2.25), 0, z + Math.sign(z) * 2);
  for (let i = 0; i < 3; i++) {
    const y = floors[i];
    const top = floors[i + 1];
    const h = top - y - 0.35;
    for (const s of [-1, 1]) {
      const entry = i === 0 && s * z < 0;
      const banner = i === 2 && s * z > 0;
      k.wall('x', x, z + s * 2.25, 5, h, banner ? [] : [entry ? door(0, 2, 2.8) : win(0, 1)], STONE, y, 0.5, TRIM);
    }
    k.wall('z', x + (east ? 2.25 : -2.25), z, 4, h, [win(0, 0.9)], STONE, y, 0.5, TRIM);
    // A ladder in the little room bypasses the stairs from the hall to the gallery.
    const holes: Rect[] = [];
    if (i === 1) {
      holes.push([x - 0.75, z - 0.7, x + 0.75, z + 0.7]);
      k.ladder(x, z - 0.7, y, top, 's');
    }
    k.slab([x - 2.5, z - 2.5, x + 2.5, z + 2.5], top, ASH, holes, 0.35);
    k.hang(x + 1.45, top - 0.35, z - 1.4);
  }
  k.deco(5.6, 0.3, 5.6, TRIM, x, ROOF - 0.35, z);
  if (spire) {
    k.off(5.4, 0.45, 5.4, GOLD, x, ROOF, z);
    for (let i = 0; i < 8; i++)
      k.off(6 - i * 0.75, 0.85, 6 - i * 0.75, i % 2 ? INDIGO : '#385fb4', x, ROOF + 0.45 + i * 0.85, z);
    k.deco(0.45, 0.8, 0.45, GOLD, x, ROOF + 7.25, z);
    k.deco(0.94, 0.34, 0.94, GOLD, x, ROOF + 7.25, z);
    k.flag(x, ROOF + 8.05, z, C.yellow);
  } else {
    for (const s of [-1, 1]) k.merlons('x', x, z + s * 2.3, 5, ROOF, STONE, [], 0.45, 1, 2);
    k.merlons('z', x + (east ? 2.3 : -2.3), z, 3.6, ROOF, STONE);
    k.flag(x, ROOF, z, '#354780');
  }
}

/** From the wall walk to the great hall, leaving the way through the gate clear underneath. */
function causeway(k: Kit, s: number) {
  const mid = (11 + 29.1) / 2;
  k.box(18.1, 0.45, 3.6, ASH, s * mid, HALL - 0.45, 0);
  for (const side of [-1, 1]) {
    const z = side * 1.6;
    k.merlons('x', s * mid, z, 17, HALL, STONE, [], 0.4, 1.2, 2.6);
    for (const x of [17, 24]) {
      k.off(1, 3.85, 0.65, STONE, s * x, 0, z);
      k.off(2.2, 0.55, 0.75, TRIM, s * x, 2.9, z);
      k.off(3.6, 0.4, 0.8, STONE, s * x, 3.45, z);
    }
  }
  k.hang(s * mid, 3.85, 0, 0.7);
}

function throne(k: Kit, s: number) {
  // A velvet canopy against the back wall, tucked between the stair landings.
  k.deco(3.24, 3.48, 0.1, INDIGO, 0, HALL + 0.1, s * 8.36);
  k.deco(3.5, 0.2, 0.42, GOLD, 0, HALL + 3.43, s * 8.2);
  for (const edge of [-1, 1]) {
    k.deco(0.43, 3.36, 0.26, VELVET, edge * 1.46, HALL + 0.07, s * 8.21);
    k.deco(0.47, 0.15, 0.3, GOLD, edge * 1.46, HALL + 1.12, s * 8.21);
  }
  k.off(2, 0.65, 1.6, C.trunk, 0, HALL, s * 7.3);
  k.off(1.6, 0.22, 1.4, VELVET, 0, HALL + 0.65, s * 7.25);
  k.off(2, 2.2, 0.3, GOLD, 0, HALL + 0.65, s * 8);
  k.deco(1.65, 1.7, 0.12, VELVET, 0, HALL + 0.85, s * 7.84);
  for (const a of [-1, 1]) {
    k.off(0.25, 0.6, 1.4, GOLD, a * 0.88, HALL + 0.65, s * 7.2);
    k.deco(0.25, 0.35, 0.25, GOLD, a * 0.87, HALL + 2.85, s * 8);
  }
  k.deco(0.5, 0.45, 0.3, GOLD, 0, HALL + 2.85, s * 8);
  k.deco(0.24, 0.24, 0.1, '#56d4ce', 0, HALL + 2.86, s * 7.83, { glow: true });
}

/** Opposite faces of one clock. One second advances the dial by a minute. */
function royalClock(k: Kit, s: number) {
  const y = 7;
  const yaw = s > 0 ? 0 : Math.PI;
  // The pendulum hangs in the recess between the gateway lintel and the dial.
  k.deco(1.7, 2, 0.2, INK, 0, 3.75, s * 9.09);
  k.deco(4, 0.23, 0.38, GOLD, 0, 3.52, s * 9.18);
  for (const side of [-1, 1]) k.deco(0.13, 1.88, 0.26, GOLD, side * 0.85, 3.75, s * 9.12);
  k.moving({ kind: 'rock', axis: 'across', x: 0, y: 5.46, z: s * 9.32, yaw, swing: 0.34, rate: 2.9 }, () => {
    k.deco(0.12, 1.2, 0.1, GOLD, 0, 4.26, s * 9.32);
    k.deco(0.48, 0.48, 0.15, GOLD, 0, 4.02, s * 9.32, { rz: Math.PI / 4 });
    k.deco(0.18, 0.18, 0.08, TRIM, 0, 4.17, s * 9.42);
  });
  k.deco(2.8, 2.8, 0.23, GOLD, 0, y - 1.4, s * 9.11, { rz: Math.PI / 4 });
  k.deco(3.34, 3.34, 0.26, INDIGO, 0, y - 1.67, s * 9.27);
  k.deco(2.92, 2.92, 0.13, GOLD, 0, y - 1.46, s * 9.43);
  k.deco(2.62, 2.62, 0.1, TRIM, 0, y - 1.31, s * 9.53);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const w = i % 3 ? 0.12 : 0.19;
    const h = i % 3 ? 0.2 : 0.32;
    k.deco(w, h, 0.07, INK, Math.sin(a) * 1.08, y + Math.cos(a) * 1.08 - h / 2, s * 9.6, { rz: -a });
  }
  // Set both faces to 10:08 at rest, including in the static map pictures.
  for (const [period, length, width, depth, c] of [
    [720, 0.7, 0.2, 9.67, INK],
    [60, 0.97, 0.12, 9.78, VELVET],
  ] as const) {
    const a = (s * (10 * 60 + 8) * Math.PI * 2) / period;
    const z = s * depth;
    k.moving({ kind: 'clock', period, x: 0, y, z, yaw }, () => {
      k.deco(width, length, 0.1, c, (Math.sin(a) * length) / 2, y + ((Math.cos(a) - 1) * length) / 2, z, { rz: -a });
    });
  }
  k.deco(0.29, 0.29, 0.34, GOLD, 0, y - 0.145, s * 9.72, { rz: Math.PI / 4 });
}

/** A tabletop model of the fort in the corner room. */
function mapTable(k: Kit, x: number, z: number) {
  k.off(2.4, 0.9, 1.7, C.trunk, x, 0, z);
  k.deco(2.5, 0.11, 1.8, C.wood, x, 0.9, z);
  k.deco(2.2, 0.04, 1.6, C.leaf2, x, 1.01, z);
  k.deco(0.8, 0.42, 0.6, STONE, x, 1.05, z);
  k.deco(0.16, 0.22, 0.04, C.trunk, x, 1.05, z - 0.3);
  for (const s of [-1, 1]) {
    k.deco(1.8, 0.15, 0.1, ASH, x, 1.05, z + s * 0.6);
    k.deco(0.1, 0.15, 1.2, ASH, x + s * 0.85, 1.05, z);
    for (let i = 0; i < 3; i++)
      k.deco(0.24 - i * 0.08, 0.09, 0.24 - i * 0.08, INDIGO, x + s * 0.32, 1.47 + i * 0.09, z + s * 0.22);
    k.deco(0.1, 0.17, 0.04, INDIGO, x + s * 0.2, 1.23, z - 0.3);
    for (const a of [-1, 1]) k.deco(0.2, 0.28, 0.2, TRIM, x + a * 0.85, 1.05, z + s * 0.6);
  }
}

/** A royal blue standard with a gold crown on the outward face. */
function standard(k: Kit, x: number, z: number, y: number) {
  const s = Math.sign(z);
  k.deco(2.4, 0.16, 0.25, GOLD, x, y + 4, z);
  k.deco(1.9, 4, 0.12, INDIGO, x, y, z);
  k.deco(1.9, 0.18, 0.14, GOLD, x, y + 0.25, z);
  k.deco(1.2, 0.4, 0.08, GOLD, x, y + 1.8, z + s * 0.08);
  for (const i of [-1, 0, 1]) k.deco(0.26, i ? 0.35 : 0.6, 0.08, GOLD, x + i * 0.47, y + 2.2, z + s * 0.08);
}

/** The walls of a floor on both sides `s` of the keep, their openings by floor. */
function hallWalls(k: Kit, floor: number, s: number, h: number) {
  const y = floors[floor];
  const front = [[door(0, 3.6, 3.3)], [], [win(0, 2.4)]][floor];
  k.wall('x', 0, s * 8.7, 22, h, [win(-8), win(-4.8), ...front, win(4.8), win(8)], STONE, y, 0.6, TRIM);
  const side = floor === 2 ? win(0, 2) : door(0, 3.2, 3.2);
  const holes = [door(-6.9, 2, 2.8), win(-3.5), side, win(3.5), door(6.9, 2, 2.8)];
  k.wall('z', s * 10.7, 0, 16.8, h, holes, STONE, y, 0.6, TRIM);
}

/** One of a floor's paired staircases. Returns the hole it needs in the floor above. */
function staircase(k: Kit, floor: number, s: number): Rect {
  const y = floors[floor];
  const x = floor === 1 ? -s : s;
  const z = s * 6.5;
  const n = floor ? 8 : 9;
  // Leave a two-metre landing beside each throne for the turn up to the gallery.
  const foot = floor === 1 ? 3 : 2;
  const end = foot + n * 0.6;
  k.stairs((foot + 0.3) * x, y, z, 2.2, n, x > 0 ? 'e' : 'w', ASH, (floors[floor + 1] - y) / n, 0.6);
  return [x > 0 ? foot : -end, z - 1.1, x > 0 ? end : -foot, z + 1.1];
}

/** Lamps along one side of a floor, and the two pillars that hold up the next. */
function pillarsAndLamps(k: Kit, floor: number, s: number, h: number) {
  const y = floors[floor];
  const top = floors[floor + 1];
  k.bracket(s * 2.8, y + 2.5, s * 8.4, s > 0 ? 'n' : 's');
  k.hang(s * 8, top - 0.35, 0, 0.55);
  for (const a of [-1, 1]) {
    k.off(0.85, h, 0.85, ASH, a * 5.5, y, s * 4.5);
    k.off(1.1, 0.4, 1.1, TRIM, a * 5.5, top - 0.75, s * 4.5);
    k.hang(a * 4.6, top - 0.35, s * 4.65, 0.6);
  }
}

/** A floor, its two staircases turned back on those below, clear of the crossing through the centre. */
function storey(k: Kit, floor: number) {
  const top = floors[floor + 1];
  const h = top - floors[floor] - 0.35;
  const holes: Rect[] = floor ? [well] : [];
  for (const s of [-1, 1]) {
    hallWalls(k, floor, s, h);
    holes.push(staircase(k, floor, s));
    pillarsAndLamps(k, floor, s, h);
  }
  k.slab([-11, -9, 11, 9], top, floor === 0 ? '#b39b79' : ASH, holes, 0.35);
  if (floor) k.railing([-5.25, -4.25, 5.25, 4.25], top, [], 0.8, floor === 1 ? C.dark : STONE, 0.25);
}

/** One outer front: its clock, its bands and battlements, its piers and its standards. */
function front(k: Kit, s: number) {
  royalClock(k, s);
  k.deco(22, 0.26, 0.15, INDIGO, 0, ROOF - 0.48, s * 9.06);
  k.deco(22, 0.17, 0.18, GOLD, 0, ROOF - 0.22, s * 9.06);
  k.merlons('x', 0, s * 8.75, 22, ROOF, STONE, [], 0.5, 1.15, 2);
  k.merlons('z', s * 10.75, 0, 9.8, ROOF, STONE, [], 0.5, 1.15, 2);
  for (const x of [-9.9, -3, 3, 9.9]) {
    k.off(0.9, ROOF, 0.7, ASH, x, 0, s * 9.2);
    for (const y of [0, HALL, GALLERY, ROOF - 0.6]) k.off(1.15, 0.6, 1, TRIM, x, y, s * 9.2);
    k.deco(1.01, 0.3, 0.85, INDIGO, x, 0.6, s * 9.2);
    k.deco(1.04, 0.12, 0.87, GOLD, x, 0.9, s * 9.2);
  }
  for (const x of [-3, 3]) standard(k, x, s * 9.67, 5.9);
  for (const x of [-13.5, 13.5]) standard(k, x, s * 10.1, 7.25);
  k.bracket(s * 3, 2.65, s * 9.55, s > 0 ? 's' : 'n');
}

piece('Walls and forts', 'ground', 'High citadel', {}, k => {
  mapTable(k, -13.5, 8.2);
  for (const s of [-1, 1]) {
    causeway(k, s);
    throne(k, s);
    for (const side of [-1, 1]) tower(k, s * 13.5, side * 7.5);
  }
  for (let floor = 0; floor < 3; floor++) storey(k, floor);
  for (const s of [-1, 1]) {
    front(k, s);
    // The colours of the two approaches continue across the great hall.
    k.deco(7, 0.035, 2.8, s > 0 ? '#375ea4' : '#aa4547', s * 7, HALL, 0);
    for (const z of [-1.2, 1.2]) k.deco(7, 0.045, 0.1, GOLD, s * 7, HALL, z);
  }
});

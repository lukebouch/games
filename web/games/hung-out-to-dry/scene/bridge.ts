// The bridge over the fjord, and the stairs up to it.
import { PlaneGeometry, type Vector3 } from 'three';
import * as land from '../land.ts';
import { Parts, V, type At } from '../plane/parts.ts';
import * as look from './look.ts';

const { BRIDGE } = land;
const RED = look.BRIDGE;
/** A shade deeper than the steel round it. */
const DEEP = '#a83a30';
/** How high the rails along the road and the stairs' floor are. */
const RAILS = BRIDGE.deck + 1.9;
type Stairs = (typeof land.stairs)[number];

/** Its steel, its plates and its road, and the stairs. */
export function bridge(p: Parts) {
  for (const b of land.steel) p.box(b.w, b.h, b.d, b.w === 5 ? '#8d7f86' : RED, { x: b.x, y: b.y, z: b.z });
  plates(p);
  p.box(BRIDGE.reach * 2, 0.06, 5.2, '#7b5f5e', { x: BRIDGE.x, y: BRIDGE.deck + 0.82, z: BRIDGE.z });
  for (const side of [-1, 1]) {
    // A cap on each tower and a cornice on each pier.
    p.box(2.6, 0.5, 7.6, RED, { x: BRIDGE.x + side * BRIDGE.tower, y: 73.2, z: BRIDGE.z });
    p.box(5.8, 0.6, 7.8, '#a3949a', { x: BRIDGE.x + side * (BRIDGE.reach - 3), y: 38.9, z: BRIDGE.z });
  }
  for (const s of land.stairs) steps(p, s);
}
/** Between the ribs of each tower and along the deck. */
function plates(p: Parts) {
  const plate = (wide: number, high: number, at: At) => p.add(new PlaneGeometry(wide, high), DEEP, at);
  /** Two on each of the four sides of a leg. */
  const boxed = (x: number, y: number, z: number) => {
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      for (const along of [-0.42, 0.42])
        plate(0.5, 5.6, {
          x: x + Math.sin(a) * 1.02 + Math.cos(a) * along,
          y,
          z: z + Math.cos(a) * 1.02 - Math.sin(a) * along,
          ry: a,
        });
    }
  };
  for (const side of [-1, 1]) {
    for (const leg of [-2.6, 2.6]) {
      for (let y = 1; y < 72; y += 7.2) {
        const atDeck = Math.abs(y + 3 - BRIDGE.deck) <= 4;
        if (!atDeck) boxed(BRIDGE.x + side * BRIDGE.tower, y + 3, BRIDGE.z + leg);
      }
    }
  }
  for (let x = -BRIDGE.reach + 2.5; x < BRIDGE.reach; x += 5) {
    for (const [z, ry] of [
      [-3.02, Math.PI],
      [3.02, 0],
    ])
      plate(4.2, 0.85, { x: BRIDGE.x + x, y: BRIDGE.deck, z: BRIDGE.z + z, ry });
  }
}
/** Half as long as a flight of the bridge's stairs is on the ground. */
const FLIGHT = 2.5;
/** From how high to how high it goes, which side it ends on, and which of the two lanes it is in. */
type Flight = { from: number; to: number; end: number; lane: number };
/** Each flight from the ground up, to and fro behind a pier. */
function flights({ foot }: Stairs): Flight[] {
  const top = BRIDGE.deck + 0.7;
  const many = Math.round((top - foot) / 3.3);
  const rise = (top - foot) / many;
  return Array.from({ length: many }, (_, i) => ({
    from: foot + i * rise,
    to: foot + (i + 1) * rise,
    end: i % 2 ? -FLIGHT : FLIGHT,
    lane: i % 2 ? 0.68 : -0.68,
  }));
}
function steps(p: Parts, stairs: Stairs) {
  for (const { from, to, end, lane } of flights(stairs)) {
    p.box(1.25, 0.22, Math.hypot(FLIGHT * 2, to - from) + 0.3, '#c39468', {
      x: stairs.x + lane,
      y: (from + to) / 2,
      z: BRIDGE.z,
      rx: Math.atan2(from - to, end * 2),
    });
    // The last leads out onto a floor beside the road.
    const last = to > BRIDGE.deck;
    p.box(2.8, 0.25, last ? 3.8 : 1.3, '#a77d55', {
      x: stairs.x,
      y: to,
      z: BRIDGE.z + (last ? Math.sign(end) * 1.85 : end + Math.sign(end) * 0.6),
    });
  }
}

/** What is long and thin about it: cables, and rails along the road and up the stairs. */
export function cables(p: Parts) {
  /** A pole nobody sees the ends of, by where its own are from the middle of the bridge. */
  const bar = (a: Vector3, b: Vector3, r: number, sides = 4) => {
    a.x += BRIDGE.x;
    b.x += BRIDGE.x;
    a.z += BRIDGE.z;
    b.z += BRIDGE.z;
    p.pole(a, b, r, RED, sides, true);
  };
  const { tower, reach, deck, top } = BRIDGE;
  const hangs = (x: number) => ((x * x) / (tower * tower)) * 28 + 43;
  for (const z of [-2.6, 2.6]) {
    const main: Vector3[] = [];
    for (let x = -tower; x <= tower; x += 8) main.push(V(BRIDGE.x + x, hangs(x), BRIDGE.z + z));
    p.tube(main, 0.35, RED, 26, 5);
    for (const side of [-1, 1]) bar(V(side * tower, top, z), V(side * 112, deck + 1, z), 0.3, 5);
    for (let x = -48; x <= 48; x += 6) bar(V(x, 40, z), V(x, hangs(x), z), 0.14);
  }
  for (const z of [-2.9, 2.9]) {
    bar(V(-reach, RAILS, z), V(reach, RAILS, z), 0.11);
    for (let x = -reach; x <= reach; x += 5) bar(V(x, deck + 0.7, z), V(x, RAILS, z), 0.09, 3);
  }
  for (const s of land.stairs) banisters(p, s);
}
function banisters(p: Parts, stairs: Stairs) {
  const { x, side, foot } = stairs;
  const outer = x + side * 1.4;
  const ends = [-3.8, 3.8].map(z => BRIDGE.z + z);
  for (const corner of [x - 1.4, x + 1.4]) {
    for (const z of ends) p.pole(V(corner, foot - 1, z), V(corner, RAILS, z), 0.13, RED, 4, true);
  }
  for (const z of ends) p.pole(V(x - 1.4, RAILS, z), V(x + 1.4, RAILS, z), 0.11, RED, 4, true);
  p.pole(V(outer, RAILS, ends[0]), V(outer, RAILS, ends[1]), 0.11, RED, 4, true);
  for (const { from, to, end } of flights(stairs))
    p.pole(V(outer, from + 1.1, BRIDGE.z - end), V(outer, to + 1.1, BRIDGE.z + end), 0.1, RED, 4, true);
}

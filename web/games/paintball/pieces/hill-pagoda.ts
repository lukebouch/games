// The mountain shrine pagoda of Lantern Express.
import { type Kit, type Rect, door, win } from '../../../engine/kit.ts';
import { GOLD } from '../../../engine/pieces/parts.ts';
import { piece } from './piece.ts';
import {
  BEAM,
  CREAM,
  DARK,
  GLOW,
  INK,
  PLASTER,
  RED,
  STONE,
  STONE2,
  VERM,
  WHITE,
  WOOD,
  band,
  both,
  chochin,
  fox,
  roof,
} from './village-parts.ts';

const VERM2 = '#a8321f';
const TASSEL = '#b81f2c';
const JADE = '#2f6a5d';
const ROPE = '#d8bf73';
const INDIGO = '#2b3f74';

/** The floors of the hall and of the shrine room over it, and the shrine room's ceiling. */
const HALL = 0.5;
const DECK = 4;
const ROOM = DECK + 2.8;
/** The balcony's floor, and the hole in it for the stairs. */
const SLAB: Rect = [-5.6, -5.6, 5.6, 5.6];
const WELL: Rect = [-4.2, -2.1, -3, 2.1];

/** A stone lantern, its light in a little firebox. */
function toro(k: Kit, x: number, z: number) {
  k.off(0.7, 0.25, 0.7, STONE, x, 0, z);
  k.off(0.3, 1, 0.3, STONE2, x, 0.25, z);
  k.off(0.66, 0.16, 0.66, STONE, x, 1.25, z);
  k.off(0.5, 0.45, 0.5, STONE2, x, 1.41, z);
  k.deco(0.52, 0.24, 0.3, CREAM, x, 1.52, z, GLOW);
  k.deco(0.3, 0.24, 0.52, CREAM, x, 1.52, z, GLOW);
  k.off(1, 0.22, 1, STONE, x, 1.86, z);
  k.off(0.6, 0.14, 0.6, STONE, x, 2.08, z);
  k.deco(0.2, 0.22, 0.2, STONE2, x, 2.22, z);
  k.lamps.push({ x, y: 1.64, z: z + 0.4, i: 4, night: true });
}

/**
 * A storey of the pagoda's tower above the first: plaster between vermilion posts, a lattice door on each face and
 * green brackets under the eaves. Nobody gets in.
 */
function storey(k: Kit, s: number, y: number, h: number) {
  k.off(s, h, s, PLASTER, 0, y, 0);
  for (const i of both) {
    for (const j of both) k.deco(0.34, h, 0.34, VERM, i * (s / 2 - 0.15), y, j * (s / 2 - 0.15));
  }
  band(k, s, s, y + h - 0.5, 0.28, VERM);
  band(k, s, s, y + 0.05, 0.12, VERM);
  k.deco(s + 0.5, 0.24, s + 0.5, JADE, 0, y + h - 0.22, 0);
  for (const i of both) {
    k.deco(s * 0.36, h * 0.56, 0.06, VERM2, 0, y + 0.22, i * (s / 2 + 0.03));
    k.deco(0.06, h * 0.56, s * 0.36, VERM2, i * (s / 2 + 0.03), y + 0.22, 0);
    for (const j of both) {
      k.deco(0.1, 0.1, 0.04, GOLD, j * s * 0.09, y + 0.22 + h * 0.3, i * (s / 2 + 0.07));
      k.deco(0.04, 0.1, 0.1, GOLD, i * (s / 2 + 0.07), y + 0.22 + h * 0.3, j * s * 0.09);
    }
    // A little balcony rail round the base, on the roof below.
    const edge = s / 2 + 0.32;
    for (const j of both) k.deco(0.09, 0.42, 0.09, VERM, i * edge, y, j * edge);
    k.deco(0.09, 0.42, 0.09, VERM, 0, y, i * edge);
    k.deco(0.09, 0.42, 0.09, VERM, i * edge, y, 0);
    k.deco(s + 0.7, 0.07, 0.07, VERM, 0, y + 0.42, i * edge);
    k.deco(0.07, 0.07, s + 0.7, VERM, i * edge, y + 0.42, 0);
  }
}

/** The gold spire on top: base, bowl, nine rings, a flame and a jewel. About 8 m. */
function sorin(k: Kit, y: number) {
  k.off(1.3, 0.4, 1.3, GOLD, 0, y, 0);
  k.off(1, 0.35, 1, '#d9a531', 0, y + 0.4, 0);
  k.off(0.3, 6.6, 0.3, '#c99a33', 0, y + 0.75, 0);
  for (let i = 0; i < 9; i++) k.deco(0.95 - i * 0.04, 0.14, 0.95 - i * 0.04, GOLD, 0, y + 1.1 + i * 0.5, 0);
  const f = y + 5.75;
  k.deco(1.1, 0.8, 0.06, GOLD, 0, f, 0);
  k.deco(0.06, 0.8, 1.1, GOLD, 0, f, 0);
  for (const s of both) {
    k.deco(0.26, 0.6, 0.06, GOLD, s * 0.38, f + 0.62, 0, { rz: -s * 0.45 });
    k.deco(0.06, 0.6, 0.26, GOLD, 0, f + 0.62, s * 0.38, { rx: s * 0.45 });
  }
  k.deco(0.44, 0.5, 0.44, '#ffe27a', 0, y + 7, 0, GLOW);
  k.deco(0.12, 0.6, 0.12, GOLD, 0, y + 7.5, 0);
}

/** A festival banner on a pole, its cloth to the side `out` (1 east, -1 west). */
function nobori(k: Kit, x: number, z: number, out: number, c: string) {
  k.off(0.14, 5.2, 0.14, BEAM, x, 0, z);
  k.deco(1, 0.07, 0.07, BEAM, x + out * 0.48, 4.9, z);
  k.deco(0.8, 3.4, 0.04, c, x + out * 0.5, 1.5, z, { breeze: 0.35 });
  k.deco(0.36, 0.36, 0.05, WHITE, x + out * 0.5, 3.9, z, { breeze: 0.35, rz: Math.PI / 4 });
  for (const e of both) k.deco(0.08, 0.18, 0.05, WHITE, x + out * 0.5 + e * 0.12, 4.18, z, { breeze: 0.35 });
}

/** Twelve vermilion pillars round the open hall, beams between them and gold where they meet. */
function pillars(k: Kit) {
  const grid = [-4.5, -1.5, 1.5, 4.5];
  for (const a of grid) {
    for (const b of grid) {
      if (Math.abs(a) === 4.5 || Math.abs(b) === 4.5) {
        k.off(0.5, DECK - 0.2 - HALL, 0.5, VERM, a, HALL, b);
        k.deco(0.7, 0.2, 0.7, BEAM, a, HALL, b);
        k.deco(0.62, 0.14, 0.62, GOLD, a, DECK - 0.6, b);
      }
    }
  }
  band(k, 8.5, 8.5, DECK - 0.5, 0.3, VERM2, 0.5);
}

/** Lattice screens in the corner bays of the back and sides. The front is open. */
function screens(k: Kit) {
  for (const a of [-3, 3]) {
    k.off(2.5, 1, 0.16, WOOD, a, HALL, -4.5);
    k.deco(2.6, 0.08, 0.26, GOLD, a, HALL + 1, -4.5);
    for (const s of both) {
      k.off(0.16, 1, 2.5, WOOD, s * 4.5, HALL, a);
      k.deco(0.26, 0.08, 2.6, GOLD, s * 4.5, HALL + 1, a);
    }
  }
}

/** The heart pillar rises through an altar with four little foxes keeping it. */
function altar(k: Kit) {
  k.off(0.9, DECK - 0.2 - HALL, 0.9, VERM2, 0, HALL, 0);
  for (const y of [1.8, 2.8]) k.deco(0.98, 0.1, 0.98, GOLD, 0, y, 0);
  k.off(2.6, 0.9, 2.6, DARK, 0, HALL, 0);
  k.deco(2.76, 0.1, 2.76, GOLD, 0, HALL + 0.86, 0);
  for (const i of both) {
    for (const j of both) fox(k, i * 0.95, HALL + 0.96, j * 0.95, j, 0.45);
  }
  for (const i of both) {
    k.deco(0.3, 0.3, 0.5, ROPE, i * 0.85, HALL + 0.96, 0);
    k.deco(0.12, 0.3, 0.12, WHITE, 0, HALL + 0.96, i * 0.85);
  }
}

/** A straw rope with paper streamers across the front bay. */
function strawRope(k: Kit) {
  k.deco(3, 0.22, 0.22, ROPE, 0, 3.15, 4.5);
  k.deco(1.2, 0.34, 0.3, ROPE, 0, 3.05, 4.5);
  for (const x of [-1, -0.35, 0.35, 1]) {
    k.deco(0.14, 0.32, 0.03, WHITE, x, 2.85, 4.6, { breeze: 0.6 });
    k.deco(0.14, 0.22, 0.03, WHITE, x + 0.07, 2.65, 4.62, { breeze: 0.8 });
  }
}

/** Up to the balcony, its rail and the lanterns under it. */
function balcony(k: Kit) {
  k.stairs(-3.6, HALL, 1.8, 1.2, 7, 'n', WOOD, 0.5, 0.6);
  k.slab(SLAB, DECK, WOOD, [WELL], 0.2);
  k.railing(SLAB, DECK, [], 0.85, VERM);
  band(k, 10.84, 10.84, DECK + 0.85, 0.05, GOLD, 0.2);
  for (const [x, z] of [
    [-2.7, 2.7],
    [2.7, 2.7],
    [2.7, -2.7],
    [-2.7, -2.7],
  ])
    chochin(k, x, DECK - 0.85, z, { top: DECK - 0.2 });
  // Silk screens on the platform side keep the balcony from overlooking the flags.
  for (const s of both) {
    k.off(5.5, 1.35, 0.12, INDIGO, s * 2.75, DECK + 0.85, 5.52);
    k.off(0.12, 1.35, 9, INDIGO, s * 5.52, DECK + 0.85, 1);
    for (const x of [0.1, 2.75, 5.45]) k.deco(0.12, 1.58, 0.2, VERM, s * x, DECK + 0.8, 5.52);
    k.deco(0.55, 0.55, 0.04, GOLD, s * 2.75, DECK + 1.25, 5.65, { rz: Math.PI / 4 });
  }
}

/** The first roof skirts the balcony. */
function skirt(k: Kit) {
  roof(k, { w: 15.8, d: 15.8, y: 3, n: 3, rise: 0.25, top: 11.6, hole: SLAB, ridge: false });
  for (const i of both) {
    for (const j of both) chochin(k, i * 7, 2.35, j * 7, { c: CREAM, lit: false, top: 2.88 });
  }
}

/** The shrine room: doors north, south and east, a window over the stairs. */
function shrineRoom(k: Kit) {
  k.wall('x', 0, -2.6, 5.6, 2.8, [door(0, 1.6, 2.3)], PLASTER, DECK, 0.4, VERM);
  k.wall('x', 0, 2.6, 5.6, 2.8, [door(0, 1.6, 2.3)], PLASTER, DECK, 0.4, VERM);
  k.wall('z', 2.6, 0, 4.8, 2.8, [door(0, 1.6, 2.3)], PLASTER, DECK, 0.4, VERM);
  k.wall('z', -2.6, 0, 4.8, 2.8, [win(0, 1.2)], PLASTER, DECK, 0.4, VERM);
  for (const i of both) {
    for (const j of both) k.deco(0.5, 2.8, 0.5, VERM, i * 2.6, DECK, j * 2.6);
  }
  k.deco(5.66, 0.3, 5.66, VERM, 0, ROOM - 0.3, 0);
}

/** Two foxes watch the empty bell frame. A torn end of red cord still hangs from its beam. */
function bellFrame(k: Kit) {
  for (const s of both) {
    k.off(0.2, 2.1, 0.2, VERM, s * 0.8, DECK, 0);
    k.deco(0.3, 0.12, 0.3, GOLD, s * 0.8, DECK + 2.1, 0);
  }
  k.deco(1.9, 0.18, 0.22, BEAM, 0, DECK + 1.95, 0);
  k.deco(0.04, 0.35, 0.04, INK, 0, DECK + 1.6, 0);
  for (const s of both) k.deco(0.05, 0.22, 0.05, TASSEL, s * 0.04, DECK + 1.41, 0, { rz: s * 0.32, breeze: 0.5 });
  k.deco(1.2, 0.06, 0.85, VERM, 0, DECK, 0);
  k.deco(0.9, 0.07, 0.56, GOLD, 0, DECK, 0);
  k.off(0.5, 0.7, 1.8, VERM2, -1.9, DECK, 0);
  k.deco(0.6, 0.06, 1.9, GOLD, -1.9, DECK + 0.7, 0);
  for (const s of both) fox(k, -1.9, DECK + 0.76, s * 0.6, s, 0.4);
  k.lamp(1.4, ROOM - 0.5, 1.4, 4);
  for (const i of both) {
    for (const j of both)
      chochin(k, i * 4.55, ROOM - 0.75, j * 4.55, { top: ROOM - 0.12, c: i * j > 0 ? RED : CREAM, lit: i * j > 0 });
  }
}

/** Four more tiers, each narrower, up to the spire. */
function tiers(k: Kit) {
  let y = roof(k, { w: 13.6, d: 13.6, y: ROOM, n: 4, top: 5.8, ridge: false });
  for (const [s, h, eave, next] of [
    [5, 1.9, 12.4, 4.4],
    [4.4, 1.8, 11.2, 3.8],
    [3.8, 1.7, 10, 0],
  ]) {
    storey(k, s, y, h);
    y = roof(k, { w: eave, d: eave, y: y + h, n: next ? 4 : 6, top: next ? next + 0.8 : 1.4, ridge: false });
  }
  sorin(k, y);
}

/** At the foot: stone lanterns, guardian foxes and banners. */
function forecourt(k: Kit) {
  for (const s of both) {
    toro(k, s * 4.8, 7.3);
    k.off(0.9, 1, 0.9, STONE, s * 2.2, 0, 7.3);
    k.deco(1, 0.12, 1, STONE2, s * 2.2, 0.88, 7.3);
    fox(k, s * 2.2, 1, 7.3);
    nobori(k, s * 6.9, 7.3, -s, s < 0 ? VERM : '#28407a');
  }
}

/** Casks of sake behind it, two on three. */
function sakeCasks(k: Kit) {
  for (const [n, y0] of [
    [3, 0],
    [2, 0.75],
  ]) {
    k.off(n * 0.8, 0.75, 0.8, '#efe3c4', 0, y0, -7);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.8;
      k.deco(0.5, 0.4, 0.03, i % 2 ? VERM : INDIGO, x, y0 + 0.17, -7.41);
      k.deco(0.2, 0.2, 0.03, GOLD, x, y0 + 0.27, -7.43);
      k.deco(0.76, 0.06, 0.82, ROPE, x, y0 + 0.62, -7);
    }
  }
}

/**
 * A five-tier shrine pagoda, 16 m square at the eaves and about 26 m to the jewel. The ground floor is an open hall on
 * a stone plinth half a metre high, with an altar round the heart pillar and screens to crouch behind. Stairs inside,
 * by the west wall, climb to a railed balcony at 4 m round a shrine room where the festival bell belongs.
 */
piece('Landmarks', 'ground', 'Hill pagoda', {}, k => {
  k.box(13, 0.25, 13, STONE, 0, 0, 0);
  k.box(11.8, 0.25, 11.8, STONE2, 0, 0.25, 0);
  pillars(k);
  screens(k);
  altar(k);
  strawRope(k);
  balcony(k);
  skirt(k);
  shrineRoom(k);
  bellFrame(k);
  tiers(k);
  forecourt(k);
  sakeCasks(k);
});

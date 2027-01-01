// The rig's derrick, with a zip line from the top of it.
import type { Kit } from '../../../../engine/kit.ts';
import { both, chestAt } from '../../../../engine/pieces/parts.ts';
import { bars, beam, disc, hoop, type P3 } from '../thrills/timber.ts';
import {
  CREAM,
  DECK2,
  DX,
  DZ,
  hazard,
  INK,
  OCHRE,
  OCHRE2,
  pipe,
  RED,
  RUST,
  STEEL,
  STEEL2,
  TEAL,
  valve,
  YEL,
} from './steel.ts';

const FLOOR = 3;
const BOARD = 13;
const CROWN = 20.6;
const half = (y: number) => 3 - (y - FLOOR) / 12;

const RIG_WEST = DX - 4;
const RIG_EAST = DX + 4;
const RIG_NORTH = DZ - 4;
const RIG_SOUTH = DZ + 4;

/** The drill floor on its own four legs, over the hole down to the sea. */
function drillFloor(k: Kit) {
  for (const side of both) {
    for (const q of both) {
      k.off(0.6, FLOOR - 0.3, 0.6, OCHRE, DX + side * 3.6, 0, DZ + q * 3.6);
      beam(k, [DX + side * 3.6, 1, DZ + q * 3.6], [DX + side * 2, FLOOR - 0.4, DZ + q * 3.6], 0.2, 0.2, OCHRE2);
    }
  }
  k.box(8, 0.3, 8, DECK2, DX, FLOOR - 0.3, DZ);
  for (const side of both) {
    k.deco(8.1, 0.34, 0.1, OCHRE, DX, FLOOR - 0.33, DZ + side * 4.02);
    k.deco(0.1, 0.34, 8.1, OCHRE, DX + side * 4.02, FLOOR - 0.33, DZ);
  }
  hazard(k, RIG_WEST + 0.1, RIG_SOUTH - 0.35, RIG_EAST - 0.1, RIG_SOUTH - 0.1, FLOOR);
  k.stairs(2.7, 0, 1.3 + 5 * 0.6, 1.4, 6, 'n', STEEL2);
  for (const side of both) {
    beam(k, [2.7 + side * 0.72, 1, 4.6], [2.7 + side * 0.72, FLOOR + 1, 1.2], 0.08, 0.08, YEL);
    k.deco(0.1, 1, 0.1, STEEL2, 2.7 + side * 0.72, 0.4, 4.4);
  }
  bars(k, 'x', RIG_SOUTH - 0.07, FLOOR, RIG_WEST, 1.95, YEL, STEEL2);
  bars(k, 'x', RIG_SOUTH - 0.07, FLOOR, 3.45, RIG_EAST, YEL, STEEL2);
  bars(k, 'x', RIG_NORTH + 0.07, FLOOR, RIG_WEST, RIG_EAST, YEL, STEEL2);
  bars(k, 'z', RIG_WEST + 0.07, FLOOR, RIG_NORTH, RIG_SOUTH, YEL, STEEL2);
  bars(k, 'z', RIG_EAST - 0.07, FLOOR, RIG_NORTH, RIG_SOUTH, YEL, STEEL2);
}

/** What keeps it from blowing, under the floor. */
function stack(k: Kit) {
  k.off(1.1, 1.9, 1.1, RED, DX, 0, DZ);
  k.deco(1.5, 0.3, 1.5, YEL, DX, 0.45, DZ);
  k.deco(1.5, 0.3, 1.5, YEL, DX, 1.35, DZ);
  k.deco(0.6, 0.8, 0.6, STEEL, DX, 1.9, DZ);
  for (const side of both) {
    pipe(k, [DX + side * 0.6, 0.9, DZ], [DX + side * 2.6, 0.9, DZ], 0.13, STEEL);
    valve(k, DX + side * 1.5, 1, DZ);
  }
}

/** Four legs that lean together, painted for aeroplanes to see. */
function derrickLegs(k: Kit) {
  const bays = 6;
  const at = (y: number, i: number, j: number): P3 => [DX + i * half(y), y, DZ + j * half(y)];
  for (let b = 0; b < bays; b++) {
    const a = FLOOR + b * 3;
    const c = a + 3;
    const col = b % 2 ? CREAM : RED;
    for (const side of both) {
      // The painted lengths are collinear. Butt their ends together so the colours do not overlap.
      for (const q of both) beam(k, at(a, side, q), at(c, side, q), 0.34, 0.34, col, 0);
      beam(k, at(c, -1, side), at(c, 1, side), 0.2, 0.2, col);
      beam(k, at(c, side, -1), at(c, side, 1), 0.2, 0.2, col);
      // The first bay is open to walk in at, front and back.
      if (b) {
        beam(k, at(a, -1, side), at(c, 1, side), 0.12, 0.12, col);
        beam(k, at(a, 1, side), at(c, -1, side), 0.12, 0.12, col);
      }
      beam(k, at(a, side, -1), at(c, side, 1), 0.12, 0.12, col);
      beam(k, at(a, side, 1), at(c, side, -1), 0.12, 0.12, col);
    }
  }
  for (const side of both) {
    for (const q of both) k.off(0.5, 1.9, 0.5, STEEL2, DX + side * 2.95, FLOOR, DZ + q * 2.95);
  }
}

/** The string going down through the turntable, with the block that lifts it. */
function drillString(k: Kit) {
  disc(k, 'deco', 1, 0.1, STEEL2, DX, FLOOR, DZ);
  disc(k, 'deco', 0.6, 0.18, YEL, DX, FLOOR, DZ);
  k.off(0.3, 14, 0.3, STEEL, DX, FLOOR, DZ);
  k.deco(0.5, 0.6, 0.5, STEEL2, DX, FLOOR + 1.4, DZ);
  k.deco(1.1, 1.5, 0.7, YEL, DX, 16.6, DZ);
  k.deco(0.6, 0.5, 0.5, INK, DX, 16.1, DZ);
  hoop(k, 'z', 0.5, 0.8, INK, DX, 17.4, DZ);
  for (const side of both) {
    for (const q of both) k.deco(0.05, 3.2, 0.05, INK, DX + side * 0.35, 18, DZ + q * 0.2);
  }
}

/** Lengths of pipe stood up ready. */
function pipesReady(k: Kit) {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++)
      k.deco(0.22, 10.4, 0.22, (i + j) % 3 ? STEEL : RUST, DX - 2.05 + j * 0.27, FLOOR, DZ + 0.4 + i * 0.27, {
        rz: 0.012 * j,
      });
  }
  k.off(0.9, 1.9, 1.1, '#fff', DX - 1.78, FLOOR, DZ + 0.8, { hide: true });
}

/** The driller's hut. */
function drillersHut(k: Kit) {
  k.off(2.6, 0.12, 2.2, RED, 7.6, FLOOR + 2.4, -5.7);
  k.off(0.12, 2.4, 2.2, CREAM, 8.84, FLOOR, -5.7);
  k.off(2.6, 2.4, 0.12, CREAM, 7.6, FLOOR, -6.74);
  k.off(2.6, 1, 0.12, CREAM, 7.6, FLOOR, -4.66);
  k.off(0.12, 2.4, 0.12, CREAM, 6.36, FLOOR, -4.66);
  k.deco(2.7, 0.2, 2.3, YEL, 7.6, FLOOR + 2.3, -5.7);
  k.off(0.6, 1, 1.4, STEEL2, 8.4, FLOOR, -5.8);
  for (let i = 0; i < 3; i++)
    k.deco(0.06, 0.26, 0.26, [RED, YEL, '#55e08a'][i], 8.1, FLOOR + 0.62, -6.2 + i * 0.4, { glow: true });
  k.mark('loot', 6.7, FLOOR, -5.8);
}

/** Up inside it: to the board halfway, and on to the crown. */
function upInside(k: Kit, zip: P3 | null) {
  const deckAt = (y: number, r: number, hole: [number, number, number, number]) => {
    k.slab([DX - r, DZ - r, DX + r, DZ + r], y, OCHRE2, [hole], 0.2);
    for (let i = 0; 0.6 + i * 0.5 < r; i++) {
      for (const side of both) {
        const z = DZ + side * (0.6 + i * 0.5);
        if (z + 0.05 > hole[1] && z - 0.05 < hole[3]) continue;
        k.deco(2 * r, 0.1, 0.1, INK, DX, y - 0.28, z);
      }
    }
  };
  k.ladder(DX, DZ - 1.3, FLOOR, BOARD, 'n', YEL);
  deckAt(BOARD, 2.6, [DX - 0.65, DZ - 2.1, DX + 0.65, DZ - 1.3]);
  k.ladder(DX, DZ + 0.65, BOARD, CROWN, 's', YEL);
  deckAt(CROWN, 1.9, [DX - 0.65, DZ + 0.65, DX + 0.65, DZ + 1.45]);
  for (const side of both) {
    bars(k, 'x', DZ + side * 2.53, BOARD, DX - 2.6, DX + 2.6, YEL, STEEL2);
    bars(k, 'x', DZ + side * 1.83, CROWN, DX - 1.9, DX + 1.9, YEL, STEEL2);
    bars(k, 'z', DX + side * 1.83, CROWN, DZ - 1.9, DZ + 1.9, YEL, STEEL2);
  }
  bars(k, 'z', DX + 2.53, BOARD, DZ - 2.6, DZ + 2.6, YEL, STEEL2);
  bars(k, 'z', DX - 2.53, BOARD, DZ - 2.6, DZ - (zip ? 0.75 : 0), YEL, STEEL2);
  bars(k, 'z', DX - 2.53, BOARD, DZ + (zip ? 0.75 : 0), DZ + 2.6, YEL, STEEL2);
  k.mark('loot', DX + 1.2, BOARD, DZ - 1);
}

/** The wheels everything hangs from, with a light on top, and what it was all for. */
function crown(k: Kit) {
  // Room to step through the frame from the ladder to the chest.
  const beamY = CROWN + 2.1;
  for (const side of both) {
    k.off(0.24, beamY - CROWN, 0.24, RED, DX + side * 0.9, CROWN, DZ);
  }
  k.off(2.1, 0.24, 0.3, RED, DX, beamY, DZ);
  for (const side of both) hoop(k, 'z', 0.55, 0.16, YEL, DX + side * 0.35, beamY + 0.6, DZ + side * 0.1, 5);
  k.off(0.12, 2, 0.12, CREAM, DX, beamY + 0.2, DZ);
  k.deco(0.34, 0.34, 0.34, '#ff4636', DX, beamY + 2.2, DZ, { glow: true });
  for (const [i, c] of [RED, CREAM, RED].entries())
    k.deco(1.5 - i * 0.1, 0.3, 0.05, c, DX + 0.85, beamY + 1.7 - i * 0.3, DZ, { breeze: 0.7 });
  chestAt(k, DX, CROWN, DZ - 0.8, 'gilded');
}

/** A line back to the land, off a board on the west side. */
function zipBoard(k: Kit, zip: P3) {
  const ZIP_X = DX - 3.4;
  k.span(ZIP_X - 0.7, BOARD - 0.2, DZ - 0.9, DX - 2.6, BOARD, DZ + 0.9, OCHRE2);
  hazard(k, ZIP_X - 0.7, DZ - 0.9, ZIP_X - 0.45, DZ + 0.9, BOARD);
  for (const side of both) {
    k.off(0.2, 3.3, 0.2, YEL, ZIP_X, BOARD, DZ + side * 1);
    beam(k, [ZIP_X, BOARD - 0.2, DZ + side * 0.9], [DX - 2.3, BOARD - 1.8, DZ + side * 0.9], 0.16, 0.16, YEL);
    beam(k, [ZIP_X, BOARD + 3.2, DZ + side], [DX - 1.9, BOARD + 3.2, DZ + side], 0.14, 0.14, YEL);
    for (const [i, c] of [RED, YEL, TEAL].entries())
      k.deco(0.05, 0.55, 0.5, c, ZIP_X, BOARD + 3.9 + (i - 1) * 0.02, DZ + side * (1.3 + i * 0.48), {
        breeze: 0.5 + i * 0.2,
      });
    k.deco(0.12, 1.2, 0.12, CREAM, ZIP_X, BOARD + 3.3, DZ + side);
  }
  k.off(0.3, 0.3, 2.3, YEL, ZIP_X, BOARD + 2.96, DZ);
  k.deco(0.12, 0.18, 0.12, STEEL2, ZIP_X, BOARD + 2.8, DZ);
  hoop(k, 'z', 0.22, 0.1, RED, ZIP_X, BOARD + 2.64, DZ);
  k.mark('zip', ZIP_X, BOARD, DZ, { to: [...zip] });
}

export function derrick(k: Kit, zip: P3 | null) {
  drillFloor(k);
  stack(k);
  derrickLegs(k);
  drillString(k);
  pipesReady(k);
  drillersHut(k);
  upInside(k, zip);
  crown(k);
  if (!zip) return;
  zipBoard(k, zip);
}

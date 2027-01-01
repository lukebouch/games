// The zip line: a tower to set off from and where it comes down.
import { type Axis, C, type Kit } from '../../../../engine/kit.ts';
import { both, word } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import {
  bars,
  beam,
  bunting,
  CORAL,
  CREAM,
  disc,
  GILT,
  hoop,
  INK,
  mast,
  pennant,
  PLANK,
  PLANK2,
  POLE,
  POLE2,
  STEEL2,
  STONE,
  STONE2,
  SUN,
  TEAL,
} from './timber.ts';

/** Hanging points all along an edge, in two colours. */
function scallops(k: Kit, ax: Axis, at: number, y: number, a: number, b: number, c: string, h = 0.42) {
  const n = Math.round((b - a) / 0.44);
  const w = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const u = a + (i + 0.5) * w;
    const col = i % 2 ? CREAM : c;
    const t = i % 2 ? h : h + 0.1;
    if (ax === 'x') k.deco(w, t, 0.08, col, u, y - t, at);
    else k.deco(0.08, t, w, col, at, y - t, u);
  }
}

const DECK = 2.2;
const LEG = 1.9;

function towerLegs(k: Kit, h: number) {
  for (const side of both) {
    for (const end of both) {
      k.footing(0.8, 0.3, 0.8, STONE, side * LEG, 0, end * LEG);
      k.off(0.36, h - 0.3, 0.36, POLE, side * LEG, 0, end * LEG);
      for (const [t, c] of [
        [1.25, CORAL],
        [1.6, CREAM],
        [1.95, CORAL],
      ] as const) {
        if (h > 5) k.deco(0.42, 0.35, 0.42, c, side * LEG, h - 0.3 - t, end * LEG);
      }
    }
  }
  // Braced all the way up but for the first bay, which is there to be walked through.
  const bays = Math.max(2, Math.round(h / 3));
  const bay = (h - 0.3) / bays;
  for (let i = 1; i < bays; i++) {
    for (const side of both) {
      const y0 = i * bay;
      const y1 = Math.min(h - 0.35, y0 + bay);
      k.off(2 * LEG, 0.2, 0.16, POLE2, 0, y0 - 0.1, side * LEG);
      k.off(0.16, 0.2, 2 * LEG, POLE2, side * LEG, y0 - 0.1, 0);
      beam(k, [-LEG, y0, side * LEG], [LEG, y1, side * LEG], 0.1, 0.16, PLANK2);
      beam(k, [LEG, y0, side * LEG], [-LEG, y1, side * LEG], 0.1, 0.16, PLANK2);
      beam(k, [side * LEG, y0, -LEG], [side * LEG, y1, LEG], 0.1, 0.16, PLANK2);
      beam(k, [side * LEG, y0, LEG], [side * LEG, y1, -LEG], 0.1, 0.16, PLANK2);
    }
  }
  for (const side of both) {
    for (const end of both) {
      beam(k, [side * LEG, bay * 0.5, end * LEG], [side * (LEG - 0.9), bay - 0.1, end * LEG], 0.14, 0.14, PLANK2);
      beam(k, [side * LEG, bay * 0.5, end * LEG], [side * LEG, bay - 0.1, end * (LEG - 0.9)], 0.14, 0.14, PLANK2);
    }
  }
}

/** The deck, with the way off the front of it painted on. */
function towerDeck(k: Kit, h: number) {
  k.box(2 * DECK, 0.3, 2 * DECK, PLANK, 0, h - 0.3, 0);
  for (let i = -4; i <= 4; i++) k.deco(0.04, 0.02, 2 * DECK, POLE2, i * 0.49, h, 0);
  for (let i = 0; i < 8; i++) k.deco(0.55, 0.03, 0.36, i % 2 ? SUN : INK, (i - 3.5) * 0.55, h, DECK - 0.18);
  k.deco(0.34, 0.03, 1.5, SUN, 0, h, -0.6);
  for (let i = 0; i < 4; i++) k.deco(1.3 - i * 0.34, 0.03, 0.2, SUN, 0, h, 0.25 + i * 0.2);
  for (const side of both) {
    scallops(k, 'z', side * (DECK + 0.04), h - 0.02, -DECK, DECK, CORAL);
    bars(k, 'z', side * (DECK - 0.08), h, -DECK, DECK - 0.3);
    bars(k, 'x', 0.08 - DECK, h, side > 0 ? 0.65 : -DECK, side > 0 ? DECK : -0.65);
  }
  scallops(k, 'x', DECK + 0.04, h - 0.02, -DECK, DECK, CORAL);
  for (const side of both)
    scallops(k, 'x', -DECK - 0.04, h - 0.02, side > 0 ? 0.6 : -DECK, side > 0 ? DECK : -0.6, CORAL);
  k.ladder(0, -DECK, 0, h, 'n');
}

/** What holds the cable: two striped masts, a beam between them and the wheel it is made fast to. */
function cableMasts(k: Kit, h: number) {
  for (const side of both) {
    mast(k, side * 1.55, h, 1.5, h + 6.2);
    pennant(k, side * 1.55, h + 5.5, 1.5, side, 0, side > 0 ? CORAL : TEAL, 1.15);
    beam(k, [side * 1.55, h + 2.1, 1.5], [side * 0.7, h + 3, 1.5], 0.16, 0.16, POLE);
    beam(k, [side * 1.55, h + 3.1, 1.45], [side * 2, h + 0.95, -2], 0.05, 0.05, STEEL2);
    k.off(0.2, 2.3, 0.2, POLE, side * 2.05, h, -2.05);
    k.deco(0.3, 0.12, 0.3, GILT, side * 2.05, h + 2.3, -2.05);
    bunting(k, [side * 2.05, h + 2.2, -2.05], [side * 1.55, h + 4, 1.5], 0.35);
  }
  k.off(3.7, 0.36, 0.36, POLE, 0, h + 2.96, 1.5);
  k.deco(3.8, 0.1, 0.42, GILT, 0, h + 3.32, 1.5);
  k.deco(3, 1.24, 0.16, CORAL, 0, h + 3.5, 1.5);
  k.deco(2.76, 1, 0.22, CREAM, 0, h + 3.62, 1.5);
  for (const side of both) word(k, 'ZIP', 0, h + 4.02, 1.5 + side * 0.12, 0.15, INK, side);
  bunting(k, [-1.55, h + 5.9, 1.5], [1.55, h + 5.9, 1.5], 0.5);
  k.deco(0.16, 0.5, 0.4, STEEL2, 0, h + 2.62, 1.36);
  hoop(k, 'x', 0.24, 0.1, SUN, 0, h + 2.66, 1.36);
}

/** Helmets for those who are careful, hung along the rail. */
function helmets(k: Kit, h: number) {
  for (const [i, c] of [CORAL, SUN, TEAL, C.blue].entries()) {
    k.deco(0.26, 0.23, 0.3, c, -DECK + 0.26, h + 0.68, -1.5 + i * 0.45);
    k.deco(0.08, 0.05, 0.3, c, -DECK + 0.42, h + 0.68, -1.5 + i * 0.45);
    k.deco(0.27, 0.05, 0.08, CREAM, -DECK + 0.26, h + 0.84, -1.5 + i * 0.45);
  }
}

/**
 * A tower with a ladder up and a zip line from its top to a spot `x`, `y`, `z` from its foot. 5 m by 5, the line going
 * off to the south.
 */
piece(
  'Getting about',
  'ground',
  'Zip tower',
  { h: num(9, 4, 20, 0.5), x: num(0, -400, 400), y: num(0, -60, 60), z: num(60, -400, 400) },
  (k, { h, x, y, z }) => {
    towerLegs(k, h);
    towerDeck(k, h);
    cableMasts(k, h);
    helmets(k, h);
    k.deco(1.5, 0.46, 0.08, CREAM, 1.36, 1.5, -LEG - 0.22);
    word(k, 'HOLD ON', 1.36, 1.71, -LEG - 0.27, 0.05, INK, -1, {}, 0.04);
    k.bracket(1.95, h + 1.8, -2.05, 'w');
    k.mark('zip', 0, h, 1.5, { to: [x, y, z] });
  },
);

/** Where a zip line comes down: a mat and a post. 4 m by 6. */
piece('Getting about', 'ground', 'Zip landing', {}, k => {
  // Low enough at every side to run straight over, whichever way they come in.
  k.box(3.1, 0.3, 5.4, '#2f7de0', 0, 0, 0);
  k.deco(3.16, 0.1, 5.46, CREAM, 0, 0.1, 0);
  for (const z of [-1.35, 0, 1.35]) k.deco(3.12, 0.31, 0.05, '#235fae', 0, 0, z);
  disc(k, 'deco', 1.3, 0.02, CREAM, 0, 0.3, 0);
  disc(k, 'deco', 1, 0.035, CORAL, 0, 0.3, 0);
  disc(k, 'deco', 0.66, 0.05, CREAM, 0, 0.3, 0);
  disc(k, 'deco', 0.34, 0.065, SUN, 0, 0.3, 0);
  for (const side of both) {
    k.footing(0.7, 0.35, 0.9, STONE, side * 1.85, 0, 0);
    mast(k, side * 1.85, 0, 0, 6.2);
    pennant(k, side * 1.85, 5.5, 0, side, 0, side > 0 ? SUN : CORAL, 1.1);
    for (const q of both) {
      beam(k, [side * 1.85, 2.9, 0], [side * 1.85, 0.1, q * 1.7], 0.14, 0.14, POLE);
      k.footing(0.4, 0.2, 0.5, STONE2, side * 1.85, 0, q * 1.75);
      for (const [i, c] of [INK, CREAM].entries()) {
        k.box(0.62, 0.22, 0.62, c, side * 1.72, i * 0.22, q * 2.65);
        k.deco(0.3, 0.02, 0.3, '#15171f', side * 1.72, 0.44, q * 2.65);
      }
    }
    beam(k, [side * 1.85, 2.2, 0], [side * 1.05, 2.98, 0], 0.14, 0.14, POLE);
  }
  k.off(4.1, 0.34, 0.34, POLE, 0, 2.94, 0);
  k.deco(4.2, 0.1, 0.4, GILT, 0, 3.28, 0);
  k.deco(0.16, 0.44, 0.4, STEEL2, 0, 2.6, 0);
  hoop(k, 'x', 0.24, 0.1, SUN, 0, 2.66, 0);
  bunting(k, [-1.85, 5.9, 0], [1.85, 5.9, 0], 0.55);
  bunting(k, [-1.85, 4.6, 0], [1.85, 4.6, 0], 0.5, [TEAL, CREAM, CORAL, SUN]);
  k.bracket(1.74, 2.2, 0, 'w');
});

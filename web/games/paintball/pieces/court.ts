// What only Paintball's maps have, besides what engine/pieces/court.ts has for any.
import { BLAZE, FLAME, GREEN, INK, IRON, STONE, STONE2 } from '../../../engine/pieces/court.ts';
import { both, glow } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { banner } from './heraldry.ts';
import { piece } from './piece.ts';

/** A banner for a wall face: its back is to the north, and it hangs from the gold bar at its height. */
piece(
  'Building parts',
  'ground',
  'Duck banner',
  { c: colour(GREEN), l: num(3, 2, 5) },
  (k, v) => banner(k, 0, 0, 0, v.l, 's', v.c),
  3.9,
);

/**
 * An iron fire basket on a stone foot, for beacon hills and wall tops: embers by day, and at night a bright warm light.
 */
piece('Lights', 'ground', 'Brazier', {}, k => {
  k.off(0.6, 0.8, 0.6, STONE2, 0, 0, 0);
  k.deco(0.8, 0.16, 0.8, STONE, 0, 0, 0);
  k.deco(0.74, 0.1, 0.74, STONE, 0, 0.72, 0);
  k.off(0.9, 0.34, 0.9, IRON, 0, 0.82, 0);
  k.deco(1.02, 0.08, 1.02, INK, 0, 1.12, 0);
  for (const i of both) {
    for (const j of both) k.deco(0.07, 0.36, 0.07, INK, i * 0.48, 1.14, j * 0.48);
  }
  k.deco(0.76, 0.08, 0.76, '#ff5a1f', 0, 1.14, 0, glow);
  k.deco(0.3, 0.5, 0.3, FLAME, -0.15, 1.2, 0.1, { glow: true, emit: 'embers' });
  k.deco(0.26, 0.66, 0.26, FLAME, 0.16, 1.2, -0.1, glow);
  k.deco(0.16, 0.36, 0.16, BLAZE, 0, 1.2, 0, glow);
  k.lamps.push({ x: 0, y: 1.9, z: 0, i: 10, night: true });
});

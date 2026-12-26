// What only Paintball's maps have, besides what engine/pieces/frontier.ts has for any.
import { IVORY, RED, poster, posts, veranda } from '../../../engine/pieces/frontier.ts';
import { BRASS, DARK, GOLD, WHITE, both } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

// ---- Parts, for these and for lots built from other houses

/** Stands against a wall at 0, out to the south. */
piece(
  'Building parts',
  'ground',
  'Porch',
  { w: num(8, 3, 16), d: num(2, 1.5, 3), h: num(2.7, 2.4, 3.2), bays: num(0, 0, 6, 1), c: colour(WHITE) },
  (k, v) => veranda(k, v.w, 0, v.d, v.h, posts(v.w, [], v.bays || undefined), v.c),
);
piece('Building parts', 'ground', 'Wanted poster', {}, k => poster(k), 1.4);
/** Two carved horses wait by the saloon and hotel. Only the original wooden
 * body catches paint. The neck nods on one peg and the tail flicks on another. */
piece(
  'Cover and props',
  'ground',
  'Saddled horse',
  { coat: colour('#b5693f'), blanket: colour(RED), mane: colour('#432b27') },
  (k, { coat, blanket, mane }) => {
    const hoof = '#342526';
    const leather = '#78442b';
    const phase = parseInt(coat.slice(1, 3), 16) * 0.056;
    k.off(1.7, 0.85, 0.7, coat, 0, 0.65, 0);
    for (const s of both) {
      for (const t of both) {
        k.deco(0.218, 0.62, 0.21, coat, s * 0.62, 0.11, t * 0.22);
        k.deco(0.23, 0.16, 0.216, WHITE, s * 0.62, 0.14, t * 0.22);
        k.deco(0.25, 0.148, 0.234, hoof, s * 0.62 + 0.015, 0, t * 0.22);
      }
      k.deco(0.86, 0.38, 0.07, blanket, -0.05, 1.17, s * 0.367);
      k.deco(0.86, 0.059, 0.072, GOLD, -0.05, 1.21, s * 0.378);
      k.deco(0.092, 0.52, 0.071, leather, -0.05, 0.98, s * 0.408);
      k.deco(0.204, 0.143, 0.068, BRASS, -0.05, 0.943, s * 0.413);
      k.deco(0.102, 0.071, 0.075, hoof, -0.05, 0.978, s * 0.42);
      k.deco(0.13, 0.28, 0.55, leather, -0.05 + 0.26 * s, 1.53, 0);
    }
    k.deco(0.86, 0.095, 0.79, blanket, -0.05, 1.5, 0);
    k.deco(0.6, 0.148, 0.52, DARK, -0.05, 1.58, 0);
    k.deco(0.095, 0.18, 0.11, leather, 0.21, 1.77, 0);
    k.moving({ kind: 'rock', x: -0.81, y: 1.39, z: 0, yaw: 0, axis: 'along', swing: 0.205, rate: 2.37, phase }, () => {
      k.deco(0.19, 0.73, 0.19, mane, -0.955, 0.741, 0, { rz: -0.25 });
      k.deco(0.21, 0.36, 0.24, mane, -1.025, 0.44, 0);
    });
    k.moving({ kind: 'rock', x: 0.77, y: 1.3, z: 0, yaw: 0, axis: 'across', swing: 0.126, rate: 1.38, phase }, () => {
      k.deco(0.409, 0.803, 0.417, coat, 0.91, 1.19, 0, { rz: -0.21 });
      k.deco(0.19, 0.568, 0.218, mane, 0.749, 1.47, 0, { rz: -0.215 });
      k.deco(0.506, 0.454, 0.44, coat, 1.112, 1.704, 0);
      k.deco(0.235, 0.116, 0.29, mane, 0.991, 2.107, 0);
      k.deco(0.345, 0.276, 0.397, '#674031', 1.413, 1.731, 0);
      k.deco(0.086, 0.293, 0.42, blanket, 1.33, 1.728, 0);
      k.deco(0.121, 0.237, 0.082, IVORY, 1.339, 1.964, 0, { rz: 0.37 });
      for (const s of both) {
        k.deco(0.119, 0.202, 0.1, coat, 0.921, 2.121, s * 0.153, { rz: 0.18 });
        k.deco(0.088, 0.098, 0.041, '#221e26', 1.194, 1.993, 0.224 * s);
        k.deco(0.063, 0.061, 0.033, hoof, 1.518, 1.878, 0.195 * s);
        k.deco(0.084, 0.091, 0.036, GOLD, 1.329, 1.81, 0.219 * s);
      }
    });
  },
);

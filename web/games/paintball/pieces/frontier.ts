// What only Paintball's maps have, besides what engine/pieces/frontier.ts has for any.
import { IVORY, RED, poster, posts, veranda } from '../../../engine/pieces/frontier.ts';
import { BRASS, DARK, GOLD, WHITE, both } from '../../../engine/pieces/parts.ts';
import { colour, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

// ---- Parts, for these and for lots built from other houses

/** Stands against a wall at 0, out to the south. */
piece('Building parts', 'ground', 'Porch', { w: num(8, 3, 16), d: num(2, 1.5, 3), h: num(2.7, 2.4, 3.2), bays: num(0, 0, 6, 1), c: colour(WHITE) }, (k, v) => veranda(k, v.w, 0, v.d, v.h, posts(v.w, [], v.bays || undefined), v.c));
piece('Building parts', 'ground', 'Wanted poster', {}, k => poster(k), 1.4);
/** Two carved horses wait by the saloon and hotel. Only the original wooden
 * body catches paint. The neck nods on one peg and the tail flicks on another. */
piece('Cover and props', 'ground', 'Saddled horse', { coat: colour('#b5693f'), blanket: colour(RED), mane: colour('#432b27') }, (k, { coat, blanket, mane }) => {
  const hoof = '#342526', leather = '#78442b', phase = parseInt(coat.slice(1, 3), 16) * .056;
  k.off(1.7, .85, .7, coat, 0, .65, 0);
  for (const s of both) {
    for (const t of both) {
      k.deco(.218, .62, .21, coat, s * .62, .11, t * .22);
      k.deco(.23, .16, .216, WHITE, s * .62, .14, t * .22);
      k.deco(.25, .148, .234, hoof, s * .62 + .015, 0, t * .22);
    }
    k.deco(.86, .38, .07, blanket, -.05, 1.17, s * .367);
    k.deco(.86, .059, .072, GOLD, -.05, 1.21, s * .378);
    k.deco(.092, .52, .071, leather, -.05, .98, s * .408);
    k.deco(.204, .143, .068, BRASS, -.05, .943, s * .413);
    k.deco(.102, .071, .075, hoof, -.05, .978, s * .42);
    k.deco(.13, .28, .55, leather, -.05 + .26 * s, 1.53, 0);
  }
  k.deco(.86, .095, .79, blanket, -.05, 1.5, 0);
  k.deco(.6, .148, .52, DARK, -.05, 1.58, 0);
  k.deco(.095, .18, .11, leather, .21, 1.77, 0);
  k.moving({ kind: 'rock', x: -.81, y: 1.39, z: 0, yaw: 0, axis: 'along', swing: .205, rate: 2.37, phase }, () => {
    k.deco(.19, .73, .19, mane, -.955, .741, 0, { rz: -.25 });
    k.deco(.21, .36, .24, mane, -1.025, .44, 0);
  });
  k.moving({ kind: 'rock', x: .77, y: 1.3, z: 0, yaw: 0, axis: 'across', swing: .126, rate: 1.38, phase }, () => {
    k.deco(.409, .803, .417, coat, .91, 1.19, 0, { rz: -.21 });
    k.deco(.19, .568, .218, mane, .749, 1.47, 0, { rz: -.215 });
    k.deco(.506, .454, .44, coat, 1.112, 1.704, 0);
    k.deco(.235, .116, .29, mane, .991, 2.107, 0);
    k.deco(.345, .276, .397, '#674031', 1.413, 1.731, 0);
    k.deco(.086, .293, .42, blanket, 1.33, 1.728, 0);
    k.deco(.121, .237, .082, IVORY, 1.339, 1.964, 0, { rz: .37 });
    for (const s of both) {
      k.deco(.119, .202, .1, coat, .921, 2.121, s * .153, { rz: .18 });
      k.deco(.088, .098, .041, '#221e26', 1.194, 1.993, .224 * s);
      k.deco(.063, .061, .033, hoof, 1.518, 1.878, .195 * s);
      k.deco(.084, .091, .036, GOLD, 1.329, 1.81, .219 * s);
    }
  });
});

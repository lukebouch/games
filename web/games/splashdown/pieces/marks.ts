// Where a game of its own puts something of its own, with nothing built there: a boat at a mooring, a chest, the end of
// a zip line. See world.ts Mark.
import { choice, num } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/**
 * Splashdown's, by kind. `loot` is somewhere a find can lie that nobody can walk to, and `chest` a chest, which `is`
 * wood or gilded. `craft` is where something to drive waits, and `is` says what.
 * `zip` starts a zip line and leads to its other end, `cable` a stop of the cable car and leads to the next, `cannon`
 * leads to where its shot comes down, `bounce` throws whoever lands on it `n` metres up, and `geyser` does so now and
 * then.
 * `vent` gives off air to breathe under water. `secret` is something to find out, `n` being which.
 */
const KINDS = ['loot', 'chest', 'craft', 'zip', 'cable', 'cannon', 'bounce', 'geyser', 'vent', 'secret'] as const;
/** Turn it to face another way. What it `leads` to is measured from its own middle and height. */
piece(
  'Gameplay markers',
  'marker',
  'Mark',
  {
    kind: choice('loot', ...KINDS),
    is: choice('none', 'none', 'wood', 'gilded', 'buggy', 'cart', 'jetski', 'speedboat', 'sub', 'balloon', 'pedalo'),
    n: num(0, 0, 1000),
    leads: choice('no', 'no', 'yes'),
    x: num(0, -1000, 1000),
    y: num(0, -400, 400),
    z: num(0, -1000, 1000),
  },
  (k, v) =>
    k.mark(v.kind, 0, 0, 0, {
      ...(v.is === 'none' ? {} : { is: v.is }),
      ...(v.n ? { n: v.n } : {}),
      ...(v.leads === 'yes' ? { to: [v.x, v.y, v.z] } : {}),
    }),
);

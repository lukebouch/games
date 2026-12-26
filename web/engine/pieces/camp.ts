// Lakeside's summer regatta. Paint, cloth and timber fit against the
// existing pieces. The docks, ladder landings and canoe hulls play as before.
import { both } from './parts.ts';
import { COMMON, piece } from './piece.ts';

export const INK = '#153957';
export const CREAM = '#fff1ce';
export const LAKE = '#11827b';
export const SEA = '#36c9bb';
export const GOLD = '#ffbd29';
export const POPPY = '#f05029';
export const HONEY = '#d49750';
export const OAK = '#914e30';

/** Orange straps and brass latches turn a few blocks into ice chests. */
piece('Cover and props', 'ground', 'Camp cooler', {}, k => {
  COMMON.of('cover-block').build(k, { c: '#ffcf3f' });
  for (const s of both) {
    k.deco(0.18, 1.255, 0.862, POPPY, s * 1.03, 0.024, 0);
    for (const t of both) {
      k.deco(0.233, 0.249, 0.09, INK, s * 1.03, 1.107, t * 0.427);
      k.deco(0.143, 0.084, 0.072, GOLD, s * 1.03, 1.17, t * 0.464);
    }
    k.deco(0.127, 0.195, 0.488, INK, s * 1.493, 0.84, 0);
  }
});

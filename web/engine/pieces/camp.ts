// Lakeside's summer regatta. Paint, cloth and timber fit against the
// existing pieces. The docks, ladder landings and canoe hulls play as before.
import { both } from './parts.ts';
import { COMMON, piece } from './piece.ts';

export const INK = '#153957', CREAM = '#fff1ce', LAKE = '#11827b', SEA = '#36c9bb';
export const GOLD = '#ffbd29', POPPY = '#f05029', HONEY = '#d49750', OAK = '#914e30';

/** Orange straps and brass latches turn a few blocks into ice chests. */
piece('Cover and props', 'ground', 'Camp cooler', {}, k => {
  COMMON.of('cover-block').build(k, { c: '#ffcf3f' });
  for (const s of both) {
    k.deco(.18, 1.255, .862, POPPY, s * 1.03, .024, 0);
    for (const t of both) {
      k.deco(.233, .249, .09, INK, s * 1.03, 1.107, t * .427);
      k.deco(.143, .084, .072, GOLD, s * 1.03, 1.17, t * .464);
    }
    k.deco(.127, .195, .488, INK, s * 1.493, .84, 0);
  }
});

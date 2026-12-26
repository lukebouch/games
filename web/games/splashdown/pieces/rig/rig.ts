// The drilling rig out at sea, Gusher 7: three storeys of somebody else's bad idea to climb about on. Its main deck is
// at 0, the sea about 9 m under that, and the bed below its legs.
import type { Kit } from '../../../../engine/kit.ts';
import { crane, deck, stores } from './deck.ts';
import { derrick } from './derrick.ts';
import { below, legs } from './legs.ts';
import { quarters } from './quarters.ts';

export function rig(k: Kit, { x, y, z }: { x: number; y: number; z: number }) {
  legs(k);
  below(k);
  deck(k);
  quarters(k);
  derrick(k, x || y || z ? [x, y, z] : null);
  crane(k);
  stores(k);
}

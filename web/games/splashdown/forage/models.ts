// What each plant looks like, out of boxes: unripe, ripe, and once somebody has had it. Each stands at the middle of
// the bottom of its frame, facing back out of it, which is z. Only drawn, so nothing here has any say in play.
import type { Rig } from '../../../kit/three/rig.ts';
import { hash } from '../toys/craft.ts';
import { clock, frogbit, garlic, goosegrass } from './drawn/flowers.ts';
import { bean, grape, pepper, rosehip } from './drawn/fruit.ts';
import { some, type Draw, type Look } from './drawn/leaves.ts';
import { honey, ice, jack, nameless } from './drawn/oddities.ts';
import { lantern, puffball } from './drawn/toadstools.ts';
import { PLANTS, type Id } from './plants.ts';

export { GREEN, PICKED, RIPE, type State } from './drawn/leaves.ts';
export { SPORES } from './drawn/toadstools.ts';

const DRAWS: Record<Id, Draw> = {
  pepper,
  lantern,
  clock,
  garlic,
  honey,
  grape,
  puffball,
  bean,
  jack,
  ice,
  frogbit,
  goosegrass,
  rosehip,
  nameless,
};
/**
 * How much bigger than life each is drawn, so that a patch shows from thirty metres and one of them is worth walking
 * over to.
 */
const BIG: Partial<Record<Id, number>> = {
  pepper: 1.12,
  clock: 1.08,
  garlic: 1.15,
  jack: 1.15,
  ice: 1.2,
  frogbit: 1.2,
  goosegrass: 1.15,
};
/** One of plants.ts PLANTS. */
export function plant(r: Rig, kind: number, l: Look) {
  const id = PLANTS[kind].id;
  let k = 0;
  const f = () => hash(l.n * 7 + 3, ++k);
  r.push().scale((BIG[id] ?? 1) * (id === 'honey' || id === 'nameless' ? 1 : some(f, 0.88, 1.1)));
  DRAWS[id](r, f, l);
  r.pop();
}

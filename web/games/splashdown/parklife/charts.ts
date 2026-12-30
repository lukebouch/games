// The maps that come up in bottles: each puts a pin on the two best finds near where it was fished up.
import { KINDS, isGold, type Kind } from '../gear.ts';
import type { Spots } from '../chart.ts';
import type { Pin } from '../screen/minimap.ts';
import type { Stand } from './stand.ts';

/** Worth going for, though not as much as gold, which may be this many metres further off and still come first. */
const RARE: readonly Kind[] = ['rpg', 'jets', 'hook', 'key'];
const GOLD_FIRST = 90;
/** How many pins one map has. */
const PINS = 2;

/** `i` is which of LOOT it is. */
type Chart = { x: number; z: number; i: number };

/** Everything worth a pin, the best first, seen from a rod. */
function worthIt(loot: readonly number[], from: Stand, spots: Spots): Chart[] {
  return loot
    .flatMap((k, i) => {
      const kind = KINDS[k - 1];
      if (!k || !(isGold(kind) || RARE.includes(kind))) return [];
      const [x, , z] = spots[i];
      return [{ x, z, i, far: Math.hypot(x - from.x, z - from.z) + (isGold(kind) ? 0 : GOLD_FIRST) }];
    })
    .sort((a, b) => a.far - b.far);
}

export class Charts {
  private readonly all: Chart[] = [];
  /** How many of your maps have been looked at. */
  private seen = 0;

  /** `rods` are those that brought you up a map, in the order they did. */
  read(rods: readonly number[], stands: readonly (Stand | null)[], loot: readonly number[], spots: Spots) {
    for (const n of rods.slice(this.seen)) {
      const from = stands[n];
      if (!from) continue;
      const fresh = worthIt(loot, from, spots).filter(p => !this.all.some(c => c.x === p.x && c.z === p.z));
      this.all.push(...fresh.slice(0, PINS));
    }
    this.seen = rods.length;
  }
  /** Those that nobody has taken yet. */
  pins(loot: readonly number[] | undefined): Pin[] {
    return this.all
      .filter(c => loot?.[c.i])
      .map(({ x, z }) => ({ x, z, c: '#ffc21a', kind: 'spot', name: 'Rare find' }));
  }
}

// What the crosshair is on, in words.
import type { Target } from './aim.ts';
import { has, isPickaxe, mineTime, type ItemId } from './items.ts';
import { NPCS, ORES } from './level.ts';
import type { Own, View } from './rules.ts';

/** `progress` is how far through mining it you are, 0 to 1, or -1 when you aren't. */
export type Aimed = { words: string; progress: number };

/** `hand` is the item in hand. */
export function aimedAt({ kind, i }: Target, hand: ItemId | null, view: View, own: Own): Aimed {
  if (kind === 'ore' && own.mine > 0) return { words: oreName(i), progress: Math.round(own.mine * 50) / 50 };
  return { words: words(kind, i, hand, view, own), progress: -1 };
}
function words(kind: Target['kind'], i: number, hand: ItemId | null, view: View, own: Own) {
  switch (kind) {
    case 'crop':
      return wheat(view.crops[i], hand);
    case 'ore':
      return `${oreName(i)}: ${howToMine(ORES[i], hand)}`;
    case 'npc':
      return `${NPCS[i].name}: use to trade`;
    case 'furnace':
      return hand === 'iron_ore' ? 'Furnace: use to smelt your iron ore' : 'Furnace: hold iron ore and use it';
    case 'guard':
      return view.guards[i].warden ? 'The Warden' : 'Guard';
    case 'car':
      return car(own);
  }
}
/** `grown` is 0 to 10. */
function wheat(grown: number, hand: ItemId | null) {
  if (grown < 10) return `Wheat: growing ${grown * 10}%`;
  return hand === 'hoe' ? 'Wheat: ready! Use your hoe' : 'Wheat: ready (hold your hoe)';
}
const oreName = (i: number) => (ORES[i].iron ? 'Iron ore' : 'Coal ore');
function howToMine(ore: { iron: boolean }, hand: ItemId | null) {
  if (isPickaxe(hand) && mineTime(hand, ore)) return 'hold the button to mine';
  return ore.iron ? 'needs a stone pickaxe' : 'needs a pickaxe';
}
function car({ inv }: Own) {
  const missing = [has(inv, 'car_keys') ? '' : 'car keys', has(inv, 'gas') ? '' : 'a gas can'].filter(Boolean);
  if (!missing.length) return 'Getaway car: use it to drive away!';
  return `Getaway car: needs ${missing.join(' and ')}`;
}

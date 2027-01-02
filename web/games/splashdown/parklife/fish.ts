// What there is to catch, where, and what comes of it. The server draws lots for it; browsers draw what it was.
import type { Kind } from '../gear.ts';
import type { Water } from './ground.ts';

/**
 * `n` is how likely it is in each water, against the others there. `gift` is what it leaves whoever caught it, one of
 * these.
 */
export type Catch = { id: string; gift: readonly Kind[]; n: Partial<Record<Water, number>> };
const GOLD = ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol'] as const;
const GUNS = ['rifle', 'sniper', 'machine'] as const;
/** The bottle's gift is its map, which isn't one of gear.ts KINDS. */
export const CATCHES: readonly Catch[] = [
  { id: 'trout', gift: ['paint'], n: { lake: 22, river: 22 } },
  { id: 'sunfish', gift: ['paint'], n: { lake: 16, pond: 24 } },
  { id: 'perch', gift: ['paint'], n: { lake: 14, river: 12, pond: 16 } },
  { id: 'pike', gift: ['grenades'], n: { lake: 10, river: 8, pond: 6 } },
  { id: 'salmon', gift: ['boots', 'paint'], n: { river: 14 } },
  { id: 'catfish', gift: ['smock', 'paint', 'paint'], n: { pond: 14, marsh: 16 } },
  { id: 'eel', gift: ['radar', 'paint'], n: { marsh: 14, river: 6, lake: 4 } },
  { id: 'mackerel', gift: ['paint'], n: { sea: 24, deep: 14 } },
  { id: 'snapper', gift: ['paint', 'grenades'], n: { sea: 16, deep: 14, marsh: 10 } },
  { id: 'puffer', gift: ['smock'], n: { sea: 9, marsh: 8 } },
  { id: 'flyer', gift: ['climbers', 'paint'], n: { sea: 10, deep: 8 } },
  { id: 'crab', gift: ['grenades'], n: { sea: 10, marsh: 14 } },
  { id: 'octopus', gift: ['sentry'], n: { deep: 7, marsh: 4 } },
  { id: 'swordfish', gift: ['sniper'], n: { deep: 12 } },
  { id: 'lantern', gift: ['radar'], n: { deep: 12 } },
  { id: 'lobster', gift: ['paint', 'grenades'], n: { hot: 40 } },
  { id: 'poached', gift: ['paint'], n: { hot: 30 } },
  { id: 'golden', gift: GOLD, n: { lake: 3, pond: 6, river: 3, sea: 2.5, deep: 3, marsh: 3, hot: 5 } },
  { id: 'boot', gift: ['boots'], n: { lake: 5, pond: 8, river: 6, sea: 6, marsh: 8, hot: 10 } },
  { id: 'bottle', gift: [], n: { sea: 9, deep: 8, marsh: 6, river: 3 } },
  { id: 'box', gift: ['grenades'], n: { lake: 6, pond: 6, river: 5, sea: 5, deep: 5, marsh: 6 } },
  { id: 'gun', gift: GUNS, n: { lake: 6, pond: 5, river: 5, sea: 5, deep: 5, marsh: 5, hot: 8 } },
  { id: 'duck', gift: ['paint'], n: { lake: 4, pond: 8, hot: 12, sea: 2 } },
];
export const catchOf = (id: string) => CATCHES.findIndex(c => c.id === id);
/** Which of CATCHES bites there. */
export function bite(water: Water, rnd: () => number): number {
  let u = rnd() * CATCHES.reduce((a, c) => a + (c.n[water] ?? 0), 0);
  return Math.max(
    0,
    CATCHES.findIndex(c => (u -= c.n[water] ?? 0) < 0),
  );
}
/** 0 to 1 for how big one is, which everyone works out alike from the tick it came up. Most are small. */
export const sizeOf = (tick: number) => {
  const u = (tick * 0.6180339887) % 1;
  return u * u;
};

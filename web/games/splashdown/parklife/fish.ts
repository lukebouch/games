// What there is to catch, where, and what comes of it. The server draws lots for it; browsers draw what it was.
import type { Kind } from '../gear.ts';
import type { Water } from './ground.ts';

/** `n` is how likely it is in each water, against the others there. `gift` is what it leaves whoever caught it, one of these. `kg` is from the smallest to the biggest. */
export type Catch = { id: string; say: string; gift: readonly Kind[]; kg?: readonly [number, number]; n: Partial<Record<Water, number>> };
const GOLD = ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol'] as const, GUNS = ['rifle', 'sniper', 'machine'] as const;
/** The bottle's gift is its map, which isn't one of gear.ts KINDS. */
export const CATCHES: readonly Catch[] = [
  { id: 'trout', say: 'A rainbow trout', gift: ['paint'], kg: [0.6, 4.2], n: { lake: 22, river: 22 } },
  { id: 'sunfish', say: 'A sunfish', gift: ['paint'], kg: [0.2, 0.9], n: { lake: 16, pond: 24 } },
  { id: 'perch', say: 'A stripy perch', gift: ['paint'], kg: [0.3, 1.6], n: { lake: 14, river: 12, pond: 16 } },
  { id: 'pike', say: 'A pike, full of teeth', gift: ['grenades'], kg: [3, 14], n: { lake: 10, river: 8, pond: 6 } },
  { id: 'salmon', say: 'A leaping salmon', gift: ['boots', 'paint'], kg: [3, 12], n: { river: 14 } },
  { id: 'catfish', say: 'A whiskery catfish', gift: ['smock', 'paint', 'paint'], kg: [2, 20], n: { pond: 14, marsh: 16 } },
  { id: 'eel', say: 'An electric eel', gift: ['radar', 'paint'], kg: [1, 6], n: { marsh: 14, river: 6, lake: 4 } },
  { id: 'mackerel', say: 'A mackerel', gift: ['paint'], kg: [0.3, 1.4], n: { sea: 24, deep: 14 } },
  { id: 'snapper', say: 'A red snapper', gift: ['paint', 'grenades'], kg: [1, 8], n: { sea: 16, deep: 14, marsh: 10 } },
  { id: 'puffer', say: 'A puffed-up pufferfish', gift: ['smock'], kg: [0.4, 2], n: { sea: 9, marsh: 8 } },
  { id: 'flyer', say: 'A flying fish', gift: ['wings', 'paint'], kg: [0.2, 0.8], n: { sea: 10, deep: 8 } },
  { id: 'crab', say: 'A cross crab', gift: ['grenades'], kg: [0.5, 3], n: { sea: 10, marsh: 14 } },
  { id: 'octopus', say: 'An octopus, with its hands full', gift: ['sentry'], kg: [2, 9], n: { deep: 7, marsh: 4 } },
  { id: 'swordfish', say: 'A swordfish!', gift: ['sniper'], kg: [30, 120], n: { deep: 12 } },
  { id: 'lantern', say: 'A lanternfish from the deep', gift: ['radar'], kg: [1, 5], n: { deep: 12 } },
  { id: 'lobster', say: 'A lobster, ready cooked', gift: ['paint', 'grenades'], kg: [0.5, 3], n: { hot: 40 } },
  { id: 'poached', say: 'A poached trout', gift: ['paint'], kg: [0.4, 2], n: { hot: 30 } },
  { id: 'golden', say: 'The golden carp!', gift: GOLD, kg: [5, 9], n: { lake: 3, pond: 6, river: 3, sea: 2.5, deep: 3, marsh: 3, hot: 5 } },
  { id: 'boot', say: 'An old boot. The other one is inside it', gift: ['boots'], n: { lake: 5, pond: 8, river: 6, sea: 6, marsh: 8, hot: 10 } },
  { id: 'bottle', say: 'A bottle with a map in it: it marks something rare', gift: [], n: { sea: 9, deep: 8, marsh: 6, river: 3 } },
  { id: 'box', say: 'Somebody’s bag of water balloons', gift: ['grenades'], n: { lake: 6, pond: 6, river: 5, sea: 5, deep: 5, marsh: 6 } },
  { id: 'gun', say: 'Somebody’s gun, and it still works', gift: GUNS, n: { lake: 6, pond: 5, river: 5, sea: 5, deep: 5, marsh: 5, hot: 8 } },
  { id: 'duck', say: 'A rubber duck, and what it was sitting on', gift: ['paint'], n: { lake: 4, pond: 8, hot: 12, sea: 2 } },
];
export const catchOf = (id: string) => CATCHES.findIndex(c => c.id === id);
/** Which of CATCHES bites there. */
export function bite(water: Water, rnd: () => number): number {
  let u = rnd() * CATCHES.reduce((a, c) => a + (c.n[water] ?? 0), 0);
  return Math.max(0, CATCHES.findIndex(c => (u -= c.n[water] ?? 0) < 0));
}
/** 0 to 1 for how big one is, which everyone works out alike from the tick it came up. Most are small. */
export const sizeOf = (tick: number) => { const u = tick * 0.6180339887 % 1; return u * u; };
/** What one weighs, in kilograms, or 0 for what isn't a fish. */
export const weigh = (i: number, tick: number) => { const kg = CATCHES[i]?.kg; return kg ? kg[0] + (kg[1] - kg[0]) * sizeOf(tick) : 0; };
/** What it is, as whoever caught it is told. */
export function name(i: number, tick: number): string {
  const { say, kg } = CATCHES[i], w = weigh(i, tick);
  if (!kg) return say;
  return `${say} ${say.endsWith('!') ? '' : 'of '}${w < 10 ? w.toFixed(1) : Math.round(w)} kg`.replace('! ', ', ').replace(/kg$/, say.endsWith('!') ? 'kg!' : 'kg');
}
/** The least a fish weighs to be news, in kilograms. */
export const GRAND = 9;
/** What the radio says of the biggest fish anyone has caught so far, or of the golden one. */
export function boast(who: string, i: number, tick: number): string {
  const { id, say } = CATCHES[i], what = say.split(/[,!]/)[0], fish = what[0].toLowerCase() + what.slice(1), w = Math.round(weigh(i, tick));
  if (id === 'golden') return `${who} has caught ${fish}. I have sat by that water for eleven years.`;
  return [`${who} has landed ${fish} of ${w} kg, the biggest catch of the day.`, `The biggest fish so far is ${fish} of ${w} kg. Well done, ${who}, and mind your fingers.`][tick % 2];
}

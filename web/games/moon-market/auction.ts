export const FRUIT = ['Strawberry', 'Pear', 'Grapes'] as const;
export const PURSE = 12;
export const OPENING = 9;
export const INCOME = 3;
export const BONUS = 5;
export type Bid = { fruit: number; coins: number };
export type Result = 'win' | 'tie' | 'low' | 'pass';

/** Cross out every repeated price at the same stall. A smaller offer can then buy the fruit. */
export function closeBids(bids: readonly (Bid | null)[]): Result[] {
  const prices = bids.map(bid => {
    if (!bid) return 0;
    const same = bids.filter(b => b?.fruit === bid.fruit && b.coins === bid.coins);
    return same.length === 1 ? bid.coins : 0;
  });
  return bids.map((bid, i) => {
    if (!bid) return 'pass';
    if (!prices[i]) return 'tie';
    return bids.some((other, j) => other?.fruit === bid.fruit && prices[j] > bid.coins) ? 'low' : 'win';
  });
}

/** Only a fruit strictly behind both the others can finish a set. */
export function valueOf(stars: readonly number[], basket: readonly number[], fruit: number) {
  const set = basket.every((n, i) => i === fruit || n > basket[fruit]);
  return stars[fruit] + (set ? BONUS : 0);
}

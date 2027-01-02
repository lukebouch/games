import { pick } from '../../kit/math.ts';
import { ranked } from '../../kit/match/standings.ts';
import { FRUIT, valueOf, type Bid } from './auction.ts';

/** Shoppers know the prices and their own purse, never anyone else's offer. */
export function shop(stars: number[], basket: number[], coins: number, left: number): Bid {
  const options = FRUIT.map((_, fruit) => {
    const gain = valueOf(stars, basket, fruit);
    const variety = basket[fruit] <= Math.min(...basket) ? 0.9 : 0;
    return { fruit, gain, want: gain + variety + Math.random() * 4 };
  });
  const { fruit, gain } = ranked(options, o => o.want)[0];
  const spend = left === 1 ? coins : Math.min(coins, Math.round(gain * (0.4 + Math.random() * 0.9)));
  // Sometimes undercut an obvious last-round bid, in case everyone else matches.
  return { fruit, coins: Math.max(1, spend - pick([0, 0, 0, 1, 2])) };
}

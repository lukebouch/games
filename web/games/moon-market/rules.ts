import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Bid, Result } from './auction.ts';
import type { Input } from './input.ts';

export const SETTINGS = {
  rounds: {
    label: 'Auctions',
    value: 7,
    options: [
      [5, '5'],
      [7, '7'],
      [9, '9'],
    ],
  },
  seconds: {
    label: 'Time to bid',
    value: 15,
    options: [
      [10, '10 seconds'],
      [15, '15 seconds'],
      [25, '25 seconds'],
    ],
  },
  shoppers: {
    label: 'Fill with robots',
    value: 4,
    options: [
      [2, 'Up to 2 shoppers'],
      [4, 'Up to 4 shoppers'],
      [6, 'Up to 6 shoppers'],
      [8, 'Up to 8 shoppers'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;

export const INFO: GameInfo = {
  id: 'moon-market',
  name: 'Moon Market',
  players: [1, 8],
  settings: SETTINGS,
  tagline: 'Bid in secret. Bring home the fruit.',
  about:
    'Pick one fruit and make a secret offer. Equal bids for the same fruit cancel out. The highest bid left wins the fruit and pays the coins. Collect all three kinds for five extra stars. Most stars wins.',
};

export const NAMES = ['Fig', 'Pepper', 'Coco', 'Yuzu', 'Fern', 'Pip', 'Maple', 'Honey'];
export type Phase = 'ready' | 'bid' | 'sold';
export type Sale = { bid: Bid | null; result: Result; gain: number };
export type Shopper = {
  id: number;
  color: number;
  coins: number;
  score: number;
  basket: number[];
  locked: boolean;
  sale: Sale | null;
};
export type View = {
  clock: number;
  phase: Phase;
  left: number;
  round: number;
  stars: number[];
  players: Shopper[];
};
export type Own = { ack: number; bid: Bid | null } | null;
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

import type { Input } from './input.ts';
import type { Arrival, Switch, Train } from './rail.ts';
import { defineGame } from '../../kit/game.ts';
import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';

export const SETTINGS = {
  trains: {
    label: 'Trains',
    value: 16,
    options: [
      [8, '8 · Short shift'],
      [16, '16 · Full shift'],
      [24, '24 · Overtime'],
    ],
  },
  interval: {
    label: 'Departures',
    value: 240,
    options: [
      [330, 'Sunday · 5½ seconds'],
      [240, 'Local · 4 seconds'],
      [150, 'Express · 2½ seconds'],
    ],
  },
  robots: {
    label: 'Robot helpers',
    value: 0,
    options: [
      [0, 'None'],
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [7, 'Fill every post'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'signal-cabin',
  name: 'Signal Cabin',
  settings: SETTINGS,
  players: [1, 8],
  tagline: 'Eight platforms. One railway crew.',
  about:
    'Work together to get each train to its number in one lap. Tap a switch to turn the track. An exit off the loop resets after one train. The fork on the way to the platform stays put.',
};

export const NAMES = ['Birch', 'Ash', 'Sorrel', 'Elm', 'April', 'Penny', 'Oak', 'Flint'];
export type Phase = 'ready' | 'play' | 'over';
export type Operator = { id: number; color: number; automatic: boolean };
export type View = {
  clock: number;
  phase: Phase;
  left: number;
  time: number;
  players: Operator[];
  points: Switch[];
  trains: Train[];
  next: number | null;
  last: Arrival | null;
  delivered: number;
  wrong: number;
  missed: number;
  best: number;
  streak: number;
};
export type Own = { ack: number } | null;
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

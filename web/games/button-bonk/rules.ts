import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';
import type { Spot } from './physics.ts';

export const SETTINGS = {
  table: {
    label: 'Table',
    value: 0,
    options: [
      [0, 'Open felt'],
      [1, 'Spool slalom'],
      [2, 'Pinwheel'],
    ],
  },
  rounds: {
    label: 'Rounds',
    value: 5,
    options: [
      [3, '3'],
      [5, '5'],
      [7, '7'],
    ],
  },
  seconds: {
    label: 'Time to aim',
    value: 12,
    options: [
      [8, '8 seconds'],
      [12, '12 seconds'],
      [20, '20 seconds'],
    ],
  },
  robots: {
    label: 'Robots',
    value: 3,
    options: [
      [0, 'None'],
      [1, '1'],
      [3, '3'],
      [7, 'Fill every seat'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'button-bonk',
  name: 'Button Bonk',
  players: [1, 8],
  settings: SETTINGS,
  tagline: 'Aim in secret. Bonk together.',
  about:
    'Flick a button across the felt. Everyone shoots at once, so a perfect shot can get knocked right out of the rings. When the buttons stop, the center scores 5, the middle ring 3 and the outside ring 1. Most points wins.',
};

export const NAMES = ['Purl', 'Bobbin', 'Snip', 'Patch', 'Thimble', 'Darn', 'Velvet'];
export type Phase = 'ready' | 'aim' | 'slide' | 'score';
export type Player = Spot & {
  id: number;
  color: number;
  place: number;
  turn: number;
  locked: boolean;
  waiting: boolean;
  gain: number;
  score: number;
};
export type Hit = Spot & { speed: number; button: boolean };
export type View = {
  clock: number;
  phase: Phase;
  left: number;
  round: number;
  players: Player[];
  hits: Hit[];
};
export type Own = { ack: number; shot: Input | null } | null;
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';
import type { Paddle, Raft } from './physics.ts';
import type { Spot } from './river.ts';

export const RIVERS = ['Pine Creek', 'Copper Falls', 'Firefly Gorge'];
export const SETTINGS = {
  river: { label: 'River', value: 0, options: RIVERS.map((name, i): [number, string] => [i, name]) },
  pups: {
    label: 'Run length',
    value: 16,
    options: [
      [8, '8 pups · Short'],
      [16, '16 pups · Day trip'],
      [24, '24 pups · Expedition'],
    ],
  },
  current: {
    label: 'Current',
    value: 5,
    options: [
      [4, 'Gentle'],
      [5, 'Swift'],
      [6, 'White water'],
    ],
  },
  robots: {
    label: 'Robot guides',
    value: 0,
    options: [
      [0, 'None'],
      [1, '1'],
      [3, '3'],
      [7, 'Fill the raft'],
    ],
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'rapid-rescue',
  name: 'Rapid Rescue',
  settings: SETTINGS,
  players: [1, 8],
  tagline: 'One raft. A river full of otter pups.',
  about:
    'Paddle together, skirt the boulders and bring the otter pups home. Brush past a pup to pick it up or throw a life ring when it glows. Pine Creek winds through the forest, Copper Falls cuts through red cliffs and Firefly Gorge lights up at dusk.',
};
export const READY = 3;
export const OVER = 5;
export const NAMES = ['Fern', 'Cedar', 'Rowan', 'Pebble', 'Wren', 'Moss', 'Hazel', 'Pip'];
export const target = (pups: number) => Math.ceil(pups * 0.75);
export type Phase = 'ready' | 'play' | 'over';
export type Rower = Paddle & { id: number; color: number; bot: boolean; rest: number; casts: number; saves: number };
export type Event =
  | { e: 'cast'; id: number; to: Spot; pup: number }
  | { e: 'pickup' | 'miss'; pup: number }
  | { e: 'bump'; rock: number };
export type View = {
  phase: Phase;
  left: number;
  time: number;
  clock: number;
  seed: number;
  raft: Raft;
  players: Rower[];
  events: Event[];
};
export type Own = { ack: number };
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

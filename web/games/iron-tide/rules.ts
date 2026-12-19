import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';

export const SETTINGS = {
  minutes: {
    label: 'Time',
    value: 3,
    options: [
      [1, '1 minute'],
      [3, '3 minutes'],
      [5, '5 minutes'],
    ],
  },
  sea: {
    label: 'Waters',
    value: 1,
    options: [
      [1, 'Pine Strait'],
      [0, 'Open ocean'],
    ],
  },
  robots: {
    label: 'Rival ships',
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
  id: 'iron-tide',
  name: 'Iron Tide',
  players: [1, 8],
  settings: SETTINGS,
  tagline: 'Take the helm. Rule the strait.',
  about:
    'Steer a cruiser through island channels or open water. Train your guns on rival ships and fire volleys to sink the most before time runs out.',
};
export const READY = 3,
  RESPAWN = 6,
  HURRY = 15,
  OVER = 4;
export const NAMES = ['Merlin', 'Kestrel', 'Osprey', 'Gannet', 'Peregrine', 'Petrel', 'Harrier'];
export type Phase = 'ready' | 'play' | 'over';
export type Point = { x: number; y: number };
export type Ship = Point & {
  id: number;
  slot: number;
  color: number;
  score: number;
  angle: number;
  speed: number;
  hp: number;
  reload: number;
  /** Seconds until the ship returns, zero while afloat. */
  sunk: number;
  shield: number;
  /** Where the guns point, from the bow, clockwise. */
  turret: number;
  /** How far the guns are raised, in radians. Higher throws a volley farther, up to 45 degrees. */
  elevation: number;
};
/** A shell in flight: `z` is its height, and `dx`, `dy` and `dz` its speed each way. */
export type Shot = Point & { id: number; z: number; dx: number; dy: number; dz: number; age: number };
export type Event = Point & { id: number; h: number } & (
  | { e: 'fire' | 'splash' }
  | { e: 'hit' | 'sink'; by: number; damage: number }
);
export type View = { time: number; clock: number; phase: Phase; left: number; players: Ship[]; shots: Shot[]; events: Event[] };
export type Own = { ack: number };
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

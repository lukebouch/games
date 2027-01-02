// What the lobby, the server and the browser agree on. The rules of the battle itself are in play/code/sim.js, which
// both the server (engine.ts) and the browser (screen.ts) run.
import type { Input } from './input.ts';
import { defineGame } from '../../kit/game.ts';
import type { GameInfo } from '../../shared/protocol.ts';
export type { Input } from './input.ts';

/** In the order of the Map setting, which starts at 1: 0 is a surprise. */
export const MAPS = [
  { id: 'forest', name: 'Forest' },
  { id: 'catacombs', name: 'Dungeon' },
  { id: 'castle', name: 'Castle' },
  { id: 'mine', name: 'Mine' },
  { id: 'village', name: 'Village' },
  { id: 'mountain', name: 'Mountain' },
  { id: 'manor', name: 'Manor' },
  { id: 'harbor', name: 'Harbor' },
  { id: 'temple', name: 'Temple' },
] as const;
export type MapId = (typeof MAPS)[number]['id'];
export const LEVELS = ['easy', 'normal', 'hard'] as const;

export const SETTINGS = {
  map: {
    label: 'Map',
    value: 0,
    options: [[0, 'Random'], ...MAPS.map(({ name }, i): [number, string] => [i + 1, name])] as [number, string][],
  },
  robots: {
    label: 'Robots',
    value: 1,
    options: [
      [0, 'Easy'],
      [1, 'Normal'],
      [2, 'Hard'],
    ] as [number, string][],
  },
} satisfies GameInfo['settings'];
export type Settings = Record<keyof typeof SETTINGS, number>;

/** Six on each side, always: robots take the places people don't. */
export const SEATED = 12;
/** The lobby is sent this. It must load without a page: the build runs this file. */
export const INFO: GameInfo = {
  id: 'last-wizard-standing',
  name: 'Last Wizard Standing',
  players: [1, SEATED],
  settings: SETTINGS,
  tagline: 'Guard your wizards. Bring down theirs.',
  about:
    'A first-person battle of six against six between two of five peoples: gnomes, ghouls, elves, dwarfs and goblins. Soldiers come back. Wizards don’t. Bring down all three enemy wizards, or have one of yours hold their Wellspring.',
};

/** Seconds the opening has to play, and slow browsers to load, before the battle starts without them. */
export const OPENING = 25;
/** Seconds to take in who won, before the room says so. */
export const CLOSING = 8;

/** opening: both teams are introduced. over: a team has won, and the room is about to say so. */
export type Phase = 'opening' | 'play' | 'over';
/** What the next match will be, dealt while the room waits so that browsers can fetch its map. */
export type Ahead = { map: MapId; kinds: [number, number] };

type Value = number | string | boolean | null;
/** The values of one thing, in the order of a list of fields in play/code/wire.js. */
export type Row = Value[];
export type View = {
  phase: Phase;
  /** Ticks since the match was made. */
  tick: number;
  map: MapId;
  /** Which of the five peoples each team is. */
  kinds: [number, number];
  /** Who sits where, 0 to 5 for one team and 6 to 11 for the other. Robots have negative ids. */
  players: { id: number; seat: number }[];
  /** By seat. */
  fighters: Row[];
  /** By the shot's own id. */
  shots: Record<string, Row>;
  souls: Record<string, Row>;
  /** The Wellspring being held, if one is. */
  held: unknown;
  /** How far round each mine cart is. */
  carts: number[];
  /** What happened since the last view. */
  events: Record<string, unknown>[];
  /** The team that won, and how. */
  won: [team: number, how: string] | null;
};
/** `self` is everything about their own fighter, for their browser to run ahead of the server from. */
export type Own = { ack: number; seat: number; queued: number; self: Record<string, unknown> | null };

export const GAME = defineGame<Settings, View, Own, Input, Ahead>(INFO);

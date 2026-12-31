import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import { HOUSE_NAMES } from './houses/names.ts';
import type { Input } from './input.ts';
import type { Hit, World } from './physics.ts';

/** The most a match seats, and the most who share one house. A bigger crew gets a pair: see houses/pair.ts. */
export const MOST = 16, CREW = 8;
export const NOTES = {
  mop: { id: 2, name: 'Just mopped', text: 'Watch your step. The floors are slippery.' },
  rain: { id: 3, name: "It's raining", text: 'The lawn and road are slick.' },
  vase: { id: 4, name: "Grandma's vase", text: 'One vase is worth $900. Please take care.' },
  paper: { id: 5, name: 'Walls like paper', text: 'Plaster breaks in one hit and costs half as much.' },
  sleeper: { id: 6, name: 'Light sleeper next door', text: 'A loud crash brings the neighbour out for 8 seconds.' },
  tip: { id: 7, name: 'Big tipper', text: 'Finish early for double the speed bonus.' },
  collector: { id: 8, name: 'Collector', text: 'Twice the gnomes. Pack them all for $150 extra.' },
};
export type Note = keyof typeof NOTES;
export const noteNames = Object.keys(NOTES) as Note[];
export const SETTINGS = {
  house: { label: 'House', value: -1, options: [[-1, 'Surprise me'], ...HOUSE_NAMES.map((name, i): [number, string] => [i, name])] },
  time: { label: 'Time', value: 3, options: [[2, '2 minutes'], [3, '3 minutes'], [4, '4 minutes']] },
  robots: { label: 'Robots', value: -1, options: [[-1, 'Fill the crew to three'], [0, 'None'], [1, '1'], [2, '2'], [3, '3'], [7, '7'], [MOST - 1, 'Fill every seat']] },
  notes: {
    label: 'Customer’s note', value: 1,
    options: [[1, 'Surprise'], [0, 'None'], ...Object.values(NOTES).map(n => [n.id, n.name] as [number,string])],
    explain: {
      1: 'The customer picks a note when the job starts.',
      0: 'A regular move with no special requests.',
      ...Object.fromEntries(Object.values(NOTES).map(n => [n.id, n.text])),
    },
  },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
export const INFO: GameInfo = {
  id: 'moving-day', name: 'Moving Day', players: [1, MOST], settings: SETTINGS,
  tagline: 'Mind the piano. And the window.',
  about: 'Empty the house together and pack the truck before it leaves. Grab an end of the sofa or heave it through a window. The customer takes damage out of your pay.',
};

export const READY = 4, AWAY = 7, OVER = 9, HURRY = 30;
export const KEY_SHARE = .5, KEY_TIME = 45, DRIVE = 5, LOCKOUT = 10, CAB_REACH = 1.2;
export const SPEED_SHARE = .8, SPEED_PAY = .0025, HOUSE_CAP = .5, LEFT_COST = 50, PET_PAY = 150, WRECK = .1;
export const STARS = [.3, .52, .72, .9];
export const COST = { window: 60, rail: 80, crack: 40, hole: 200, frame: 40 };
export const CAT_RANGE = 5, CAT_ESCAPE = 6, GOOSE_REST = 8;
export const VASE = 900, GNOME_BONUS = 150, NOISE = 7, NEIGHBOUR = 8;
export const NAMES = ['Dolly', 'Mack', 'Peg', 'Skip', 'Pat', 'Stan', 'Barb', 'Chip',
  'Dot', 'Gus', 'Midge', 'Buck', 'Fern', 'Walt', 'Trudy', 'Ned'];
export type Mods = { note: Note | null; vase: number; neighbour: number };
export type Phase = 'ready' | 'play' | 'away' | 'over';
export const money = (n:number) => (n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US');
export type Invoice = {
  crew: { id:number; name:string; color:number }[];
  lines: { label: string; amount: number }[]; total: number; worth: number; stars: number;
  review: string; record: boolean; awards: { id: number; title: string }[]; leftBehind: number[];
};
export type Event = Hit
  | { e: 'price'; x: number; y: number; amount: number; label: string }
  | { e: 'keys' | 'drive' | 'eject' | 'away'; id: number }
  | { e: 'pet'; action: 'caught' | 'loose' | 'bite' | 'saved' | 'lost'; id: number; x: number; y: number }
  | { e: 'neighbour'; x: number; y: number };
export type PetStatus = 'loose' | 'saved' | 'lost';
export type View = {
  time: number; clock: number; phase: Phase; left: number; house: number; world: World; events: Event[];
  worth: number; loaded: number; total: number; damage: number; pet: PetStatus;
  keys: boolean; driver: number; countdown: number; invoice: Invoice | null;
};
export type Own = { ack: number };
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

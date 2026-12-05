import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';
import type { Car, Zone } from './car.ts';
import { arenas } from './arenas.ts';

export const LAST = 0, POINTS = 1, CROWN = 2, SURPRISE = -1;
export const SETTINGS = {
  mode: { label: 'Mode', value: LAST, options: [[LAST, 'Last car running'], [POINTS, 'Points for damage'], [CROWN, 'Crown']] },
  arena: { label: 'Arena', value: SURPRISE, options: [[SURPRISE, 'Surprise me'], ...arenas.map((a, i): [number, string] => [i, a.name])] },
  minutes: { label: 'Time limit', value: 4, options: [[3, '3 minutes'], [4, '4 minutes'], [6, '6 minutes'], [8, '8 minutes']] },
  fill: { label: 'Robots fill up to', value: 6, options: [[0, 'No robots'], [4, '4 cars'], [6, '6 cars'], [8, '8 cars']] },
  skill: { label: 'Robots are', value: 1, options: [[0, 'Sunday drivers'], [1, 'Decent'], [2, 'Ruthless']] },
  damage: { label: 'Cars are', value: 1, options: [[0, 'Tough'], [1, 'Normal'], [2, 'Fragile']] },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
/** The lobby is sent this. It must load without a page: the build runs this file. */
export const INFO: GameInfo = {
  id: 'crumple-zone', name: 'Crumple Zone', players: [1, 8], settings: SETTINGS,
  tagline: 'Demolition derby. Last engine running wins.',
  about: 'Old cars in a mud arena, smashing each other to bits. Every hit bends the metal where it lands: bumpers hang, doors fall off, wheels bend and come away, radiators boil, and an engine hit too often dies. The nose is built to ram; doors are not. Back into people to save your engine, and T-bone anyone who shows you a side.',
};
/** How hard every hit is, by the Cars are setting. */
export const DAMAGE = [0.6, 1, 1.6];

/** Seconds of each part of a match. */
export const READY = 4, OVER = 6;
/** In Points and Crown a wrecked car comes back this many seconds later, as good as new. */
export const RESPAWN = 4;
/** Points: one for each percent of engine you take off someone, and this many for wrecking them. */
export const WRECK_POINTS = 40;
/** Crown: points a second for wearing it, and how hard a hit (engine percent taken) knocks it to whoever hit. */
export const CROWN_RATE = 1, CROWN_KNOCK = 3;
/** A car that fell, or died, within this many seconds of a hit was wrecked by whoever hit it. */
export const CREDIT = 5;
/** Robots, by their ids. */
export const NAMES = ['Rusty', 'Dolores', 'Big Lou', 'Gasket', 'Marge', 'Sprocket', 'Earl', 'Peaches', 'Dent', 'Tbone'];

export type Phase = 'ready' | 'play' | 'over';
/** A car and the controls it was last given, as each browser runs everyone ahead. */
export type Driven = Car & { k: Control };
export type Control = { dx: number; dy: number; hb: boolean; horn: boolean };
/** A round hay bale. It rolls about when hit. */
export type Bale = { x: number; y: number; vx: number; vy: number; h: number };
/** Each driver. `style` and `num` are how their car looks. `out` is wrecked for good (Last car running). `place` is 1 for the leader. */
export type Driver = { id: number; color: number; style: number; num: number; score: number; wrecks: number; dealt: number; out: boolean; place: number; back: number };
/** What happened. `n` is how hard, in engine percent taken from the worse-hurt car; `da` and `db` are what each car took. */
export type Event =
  | { e: 'crash'; a: number; b: number; x: number; y: number; z: number; n: number; da: number; db: number; za: Zone; zb: Zone | null; tbone: boolean }
  | { e: 'part'; id: number; part: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }
  | { e: 'glass'; id: number; part: number; x: number; y: number; z: number }
  | { e: 'wreck'; id: number; by: number; fell: boolean }
  | { e: 'crown'; id: number; from: number }
  | { e: 'back'; id: number }
  | { e: 'horn'; id: number };
/** Sent to everybody, spectators included, so nothing secret goes in here. `clock` is the music's time. */
export type View = {
  time: number; clock: number; phase: Phase; left: number;
  /** The last stretch: little time left, or two cars in Last car running. The music's top layer comes in. */
  hurry: boolean;
  arena: number; mode: number;
  /** The radius of firm ground in The Crumble, else 0. */
  edge: number;
  cars: Driven[]; bales: Bale[]; drivers: Driver[];
  /** Who wears the crown, 0 for nobody, and where it lies when nobody does. */
  crown: number; crownAt: { x: number; y: number } | null;
  events: Event[];
};
/** For one player: the last of their controls that has been used. */
export type Own = { ack: number };
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

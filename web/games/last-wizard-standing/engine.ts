// The battle's own rules, maps and robots, as the browser runs them too. They are plain scripts that add themselves to
// the global object, so they are only ever imported here and in tests.
import './play/code/sim.js';
import './play/code/maps.js';
import './play/code/bots.js';
import './play/code/wire.js';
import type { MapId, Row } from './rules.ts';

export type Command = {
  fwd: number;
  right: number;
  jump: boolean;
  primary: boolean;
  secondary: boolean;
  yaw: number;
  pitch: number;
};
export type Fighter = {
  id: number;
  team: 0 | 1;
  kind: number;
  name: string;
  human: boolean;
  role: 'wizard' | 'warrior' | 'hunter' | 'assassin';
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  lock: boolean;
  hp: number;
  kills: number;
  wizardKills: number;
  deaths: number;
};
type Shot = { id: number | string; dead?: boolean };
export type World = { id: MapId; nav?: unknown };
export declare class SimClass {
  constructor(roster: Pick<Fighter, 'team' | 'role' | 'name' | 'human'>[], seed: number, map: MapId, kinds: number[]);
  players: Fighter[];
  shots: Shot[];
  souls: { id: number }[];
  events: Record<string, unknown>[];
  kinds: number[];
  carts: { at: number }[];
  cmd: Command[];
  world: World;
  occ: unknown;
  over: boolean;
  winner: number;
  how: string;
  spawn(p: Fighter): void;
  strike(p: Fighter): void;
  push(p: Fighter, bash?: boolean, right?: boolean): void;
  shoot(p: Fighter, kind: string, charge: number): void;
  turn(p: Fighter, dt: number): void;
  fly(dt: number): void;
  step(): void;
  choose(id: number, role: string): void;
  win(team: number, how: string): void;
}
type Field = [name: string, decimals?: number];
const all = globalThis as unknown as {
  G: {
    TICK: number;
    SOLDIERS: string[];
    FOLK: { name: string; bots: string[] }[];
    drawFolk(roll: () => number): [number, number];
    getWorld(map: MapId): World;
  };
  Sim: typeof SimClass;
  Bot: (new (sim: SimClass, id: number, level: string) => Robot) & { learn(world: World): void };
  Wire: { PLAYER: Field[]; SHOT: Field[]; SOUL: Field[]; unpack(keys: number, yaw: number, pitch: number): Command };
};
export type Robot = { id: number; update(dt: number): void };
export const { G, Sim, Bot, Wire } = all;

/** What someone's own browser isn't told of their fighter: it knows, or only drawing needs it. */
const PRIVATE = new Set(['px', 'py', 'pz', 'pyaw', 'id', 'team', 'kind', 'name', 'human']);
const rounded = (v: unknown, k: number): unknown => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * k) / k : null;
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) return v.map(w => rounded(w, k));
  if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([n, w]) => [n, rounded(w, k)]));
  return v;
};
/** One thing's values in the order of `fields`, as fine as each needs to be. */
export const row = (thing: object, fields: Field[]): Row =>
  fields.map(
    ([k, d]) => rounded((thing as Record<string, unknown>)[k], d === undefined ? 1e6 : 10 ** d) as Row[number],
  );
export const plain = (v: unknown) => rounded(v, 1000);
/** A fighter in full, exact enough to carry on from. */
export const selfOf = (p: Fighter) =>
  Object.fromEntries(
    Object.entries(p)
      .filter(([k]) => !PRIVATE.has(k))
      .map(([k, v]) => [k, rounded(v, 1e5)]),
  );

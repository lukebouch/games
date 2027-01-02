import { TICK, defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';

// Rules used by both sides: the server runs them, the client predicts with them.
export const FLOOR = 0;
export const BOX = 1;
export const FIXED = 2;
export const HALF = 0.36;
export const SPEED_UP = 0.15;
export const SLOW_DOWN = 0.08; // seconds a tank takes to reach full speed, and to roll to a stop
export const LOB_FLIGHT = 0.9;
export const LOB_FUSE = 1.2;
export const LOB_BLAST = 1;
export const LOB_CHARGE = 1;
export const FLAME = 0.2; // seconds a blast stays deadly; it is drawn a little longer, fading out
export const DIG = 2; // how far from a bomb bricks break; the blast itself can reach further
// Turret shots bounce off everything solid, break nothing, and set off bombs. They go twice as fast as a Fast tank.
export const SHOT_SPEED = 12;
export const SHOT_RADIUS = 0.09;
export const SHOT_BOUNCES = 2;
export const SHOT_RELOAD = 1.5;
export const BARREL = 0.45; // shots start this far out, at the end of the gun
export const TANK_RADIUS = 0.4; // tanks are drawn round, so shots hit a circle; walls still see a square of HALF
export const BOMB_RADIUS = 0.3; // how close to the middle of a bomb a shot has to come
export const SHOT_ARM = 1; // a shot can hit its own tank only once it has been this far away
export const SHIELD = 2; // seconds a tank that just came back can't be bombed or shot, unless it shoots first
export const BLINK = 0.6; // seconds of shield left when it starts to blink
export const SHOUT = 0.8; // seconds "GO!" shows when a match starts
export const RIM = 1; // how far outside the map ghosts ride
export const MAX_PLAYERS = 8;

// What the host can change before a match. Only the listed values are ever accepted.
export const SIZES = [
  [19, 15],
  [25, 19],
  [31, 23],
  [37, 29],
];
export const SETTINGS = {
  robots: {
    label: 'Robots',
    value: -1,
    options: [
      [-1, '3, only when alone'],
      [0, 'None'],
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [5, '5'],
      [7, '7'],
    ],
  },
  skill: {
    label: 'Robots are',
    value: 1,
    options: [
      [0, 'Easy'],
      [1, 'Normal'],
      [2, 'Hard'],
    ],
  },
  teams: {
    label: 'Sides',
    value: 0,
    options: [
      [0, 'Free for all'],
      [1, 'Sun and Moon'],
    ],
  },
  lives: {
    label: 'Lives',
    value: 1,
    options: [
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [5, '5'],
      [10, '10'],
    ],
  },
  friendly: {
    label: 'Friendly fire',
    value: 1,
    options: [
      [0, 'Off'],
      [1, 'On'],
    ],
  }, // whether your own bombs and shots can kill you
  size: {
    label: 'Map size',
    value: 0,
    options: [
      [0, 'Small'],
      [1, 'Medium'],
      [2, 'Large'],
      [3, 'Huge'],
    ],
  },
  boxes: {
    label: 'Brick walls',
    value: 0.36,
    options: [
      [0, 'None'],
      [0.3, 'Few'],
      [0.36, 'Normal'],
      [0.55, 'Lots'],
    ],
  }, // share of the map
  steel: {
    label: 'Steel blocks',
    value: 0.16,
    options: [
      [0, 'None'],
      [0.095, 'Normal'],
      [0.16, 'Lots'],
    ],
  }, // share of the map
  time: {
    label: 'Time limit',
    value: 180,
    options: [
      [60, '1 min'],
      [120, '2 min'],
      [180, '3 min'],
      [300, '5 min'],
    ],
  },
  speed: {
    label: 'Tank speed',
    value: 6,
    options: [
      [3.7, 'Slow'],
      [4.8, 'Normal'],
      [6, 'Fast'],
      [7.5, 'Turbo'],
    ],
  },
  bombs: {
    label: 'Bombs each',
    value: 5,
    options: [
      [0, 'Off, shooting only'],
      [1, '1'],
      [2, '2'],
      [3, '3'],
      [5, '5'],
      [10, '10'],
    ],
  },
  blast: {
    label: 'Blast reach',
    value: 2,
    options: [
      [1, '1 square'],
      [2, '2 squares'],
      [3, '3 squares'],
      [4, '4 squares'],
    ],
  },
  turrets: {
    label: 'Shooting',
    value: 1,
    options: [
      [0, 'Off'],
      [1, 'On'],
    ],
  },
  fuse: {
    label: 'Bomb fuse',
    value: 2.6,
    options: [
      [2, 'Short'],
      [2.6, 'Normal'],
      [3.5, 'Long'],
    ],
  },
  lobs: {
    label: 'Ghost bombs',
    value: 6,
    options: [
      [0, 'No ghosts'],
      [10, 'Rare'],
      [6, 'Normal'],
      [3, 'Frequent'],
    ],
  }, // seconds between lobs
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;
/** The settings a match really uses. Without bombs, nothing can break bricks and guns are the only weapon. */
export const inEffect = (s: Settings): Settings => (s.bombs ? s : { ...s, boxes: 0, lobs: 0, turrets: 1 });
export const INFO: GameInfo = {
  id: 'boom-party',
  name: 'Boom Party',
  players: [1, MAX_PLAYERS],
  settings: SETTINGS,
  tagline: 'Blow your way out of your box.',
  about:
    'Bomb through the bricks, trap the other tanks. Last tank or team standing wins. Alone, you play against robots.',
};

/** How many robots play when a match starts with this many people. */
export const robotsFor = (s: Settings, people: number) =>
  Math.min(Math.max(0, MAX_PLAYERS - people), s.robots < 0 ? (people === 1 ? 3 : 0) : s.robots);
/** Robots' names, by their ids. */
export const ROBOTS = ['Sprocket', 'Fizzle', 'Cinder', 'Rivet', 'Tinder', 'Gasket', 'Sparky', 'Clunk'];

export type Vec = { x: number; y: number };
export type Phase = 'countdown' | 'play' | 'over';
export type Life = 'alive' | 'dying' | 'ghost' | 'spectator';
export type Team = 'Sun' | 'Moon';
export type PlayerView = Vec & {
  team?: Team;
  id: number;
  color: number;
  angle: number;
  go: number;
  life: Life;
  cooldown: number;
  charge: number;
  lives: number;
  kills: number;
  shield: number; // lives left, counting this one; seconds of shield left
  aim: number;
  reload: number; // where the turret points, and seconds until it can fire
};
export type BombView = {
  team?: Team;
  id: number;
  color: number;
  cell: number;
  fuse: number;
  range: number;
  ghost: boolean;
  pass: number[];
};
export type Flight = Vec & { vx: number; vy: number; bounces: number };
export type ShotView = Flight & { id: number; color: number };
export type LobView = { id: number; color: number; from: Vec; cell: number; left: number };
export type GameEvent =
  | { e: 'boom'; cells: number[]; boxes: number[] }
  | { e: 'dead'; id: number; by: number; shot: boolean }
  | { e: 'shot'; cell: number; by: number; id: number } // id is the new shot's
  | { e: 'bounce'; cell: number }
  | { e: 'drop'; cell: number }
  | { e: 'lob'; cell: number };
/** What everyone sees. */
export type View = {
  time: number;
  clock: number;
  phase: Phase;
  left: number;
  winner: number;
  winningTeam?: Team;
  solo: boolean;
  players: PlayerView[];
  bombs: BombView[];
  lobs: LobView[];
  shots: ShotView[];
  events: GameEvent[];
  map?: { w: number; h: number; cells: number[] };
};
/**
 * `ack`: the last of their inputs that was used. `me`: their tank or ghost as the match has it, while it can move,
 * which is what their screen predicts from. Everyone's view has it only to the thousandth.
 */
export type Own = { ack: number; me: (Body & { reload: number }) | null };
/** What is held. No aim points the turret straight ahead. */
export type Control = Omit<Input, 'seq'>;
export type { Input };

/** A view as it travels: the time as a count of ticks, which a time to the thousandth would only come near. */
type WireView = Omit<View, 'time'> & { tick: number };
/** The same keys in the same order, with one swapped for another. */
function swap<T extends object>(o: object, from: string, to: string, v: unknown): T {
  const out = {} as Record<string, unknown>;
  for (const [k, w] of Object.entries(o)) out[k === from ? to : k] = k === from ? v : w;
  return out as T;
}
export const wire = {
  pack(v: View): View | WireView {
    const tick = Math.round(v.time / TICK);
    return tick * TICK === v.time && 'time' in v && !('tick' in v) ? swap<WireView>(v, 'time', 'tick', tick) : v;
  },
  unpack(w: View | WireView): View {
    return 'tick' in w ? swap<View>(w, 'tick', 'time', w.tick * TICK) : w;
  },
};
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

/**
 * What a bomb's picture makes of its fuse besides how much is left: whether it flashes, its spark, and how many of its
 * 8 bars are lit.
 */
export function fuseLook(fuse: number, full: number) {
  const left = fuse / full;
  let lit = 0;
  while (lit < 8 && lit < left * 8) lit++;
  return {
    hot: Math.sin((fuse * fuse * -6 + fuse * 2) * 4) > 0.2 || fuse < 0.2,
    spark: Math.floor(fuse * 10) % 2,
    lit,
  };
}

export type Body = Vec & { angle: number; go: number }; // go is the share of full speed it has built up

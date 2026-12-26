import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';

export const SETTINGS = {
  mode: { label: 'Mode', value: 0, options: [[0, 'Campaign'], [1, 'Versus']] },
  lives: { label: 'Lives', value: 3, options: [[3, '3 lives'], [5, '5 lives'], [99, 'Unlimited']], when: { mode: [0] } },
  difficulty: { label: 'Difficulty', value: 0, options: [[0, 'Classic'], [1, 'Hard'], [2, 'Master']], when: { mode: [0] } },
  rounds: { label: 'Rounds', value: 3, options: [[3, 'First to 3'], [5, 'First to 5'], [7, 'First to 7']], when: { mode: [1] } },
  arena: { label: 'Arena', value: 0, options: [[0, 'Rotate'], [1, 'Courtyard'], [2, 'Cork Maze'], [3, 'Pitfall'], [4, 'Warp Zone'], [5, 'Fortress']], when: { mode: [1] } },
  robots: { label: 'Robots', value: 0, options: [[0, 'None'], [1, '1'], [3, '3'], [7, 'Fill every seat']] },
} satisfies Record<string, Setting>;
export type Settings = Record<keyof typeof SETTINGS, number>;
export const defaults = () => defaultsOf(SETTINGS) as Settings;

/** The lobby is sent this. It must load without a page: the build runs this file. */
export const INFO: GameInfo = {
  id: 'tanks-rebirth',
  name: 'Tanks Rebirth',
  players: [1, 8],
  settings: SETTINGS,
  tagline: 'Ricochet shells. Lay mines. Clear the tabletop.',
  about: 'A 3D tabletop tank shooter inspired by Wii Play Tanks and Tanks Rebirth. Team up in Campaign to clear 10 escalating missions against 9 classic enemy tank tiers, or battle friends in Versus with bouncing shells, destructible cork walls, holes, teleporters, and chain-reaction mines.',
};

/** Board dimensions: the classic 22x17 Tanks Rebirth grid. */
export const W = 22;
export const H = 17;

/** Phase durations in seconds. */
export const INTRO_TIME = 2.6;
export const CLEAR_TIME = 2.4;
export const RETRY_TIME = 2.2;
export const OVER_TIME = 5.5;

/** Robot names for computer-controlled player seats. */
export const NAMES = ['Tread', 'Ricochet', 'Mortar', 'Turret', 'Shellby', 'Sprocket', 'Bumper'];

export type Phase = 'intro' | 'play' | 'clear' | 'retry' | 'over';
export type BlockKind = 'wood' | 'cork' | 'hole' | 'tp';
export type ShellKind = 'player' | 'standard' | 'rocket' | 'trailed';
export type TankTier = 'brown' | 'ash' | 'marine' | 'yellow' | 'pink' | 'violet' | 'green' | 'white' | 'black';

export type TierSpec = {
  name: string;
  color: string;
  trim: string;
  speed: number;
  stationary: boolean;
  invisible: boolean;
  shellSpeed: number;
  shellKind: ShellKind;
  ricochets: number;
  shellLimit: number;
  shellCooldown: number;
  mineLimit: number;
  mineChance: number;
  turretSpeed: number;
  aimError: number;
  dodgeDist: number;
  smartRicochet: boolean;
  points: number;
};

/** The 9 iconic enemy tank tiers from Tanks Rebirth / Wii Play Tanks. */
export const TIERS: Record<TankTier, TierSpec> = {
  brown: {
    name: 'Brown', color: '#8f5b2c', trim: '#5c3918',
    speed: 0, stationary: true, invisible: false,
    shellSpeed: 7.2, shellKind: 'standard', ricochets: 1, shellLimit: 1, shellCooldown: 3.4,
    mineLimit: 0, mineChance: 0, turretSpeed: 1.1, aimError: 0.24, dodgeDist: 0, smartRicochet: false, points: 100,
  },
  ash: {
    name: 'Ash', color: '#8d9299', trim: '#575c63',
    speed: 2.3, stationary: false, invisible: false,
    shellSpeed: 7.2, shellKind: 'standard', ricochets: 1, shellLimit: 1, shellCooldown: 2.5,
    mineLimit: 0, mineChance: 0, turretSpeed: 1.5, aimError: 0.18, dodgeDist: 2.6, smartRicochet: false, points: 150,
  },
  marine: {
    name: 'Marine', color: '#218a9c', trim: '#145866',
    speed: 2.0, stationary: false, invisible: false,
    shellSpeed: 13.5, shellKind: 'rocket', ricochets: 0, shellLimit: 1, shellCooldown: 2.6,
    mineLimit: 0, mineChance: 0, turretSpeed: 3.2, aimError: 0.08, dodgeDist: 2.8, smartRicochet: false, points: 250,
  },
  yellow: {
    name: 'Yellow', color: '#e6c229', trim: '#9e8012',
    speed: 3.4, stationary: false, invisible: false,
    shellSpeed: 7.2, shellKind: 'standard', ricochets: 1, shellLimit: 1, shellCooldown: 2.6,
    mineLimit: 4, mineChance: 0.45, turretSpeed: 2.0, aimError: 0.16, dodgeDist: 3.4, smartRicochet: false, points: 250,
  },
  pink: {
    name: 'Pink', color: '#e05a9a', trim: '#963162',
    speed: 2.5, stationary: false, invisible: false,
    shellSpeed: 7.4, shellKind: 'standard', ricochets: 1, shellLimit: 3, shellCooldown: 0.75,
    mineLimit: 0, mineChance: 0, turretSpeed: 2.4, aimError: 0.12, dodgeDist: 3.0, smartRicochet: false, points: 350,
  },
  violet: {
    name: 'Violet', color: '#7b48b8', trim: '#4c2878',
    speed: 3.4, stationary: false, invisible: false,
    shellSpeed: 7.5, shellKind: 'standard', ricochets: 1, shellLimit: 5, shellCooldown: 0.65,
    mineLimit: 2, mineChance: 0.18, turretSpeed: 2.8, aimError: 0.1, dodgeDist: 3.6, smartRicochet: true, points: 450,
  },
  green: {
    name: 'Green', color: '#389e48', trim: '#1f6129',
    speed: 0, stationary: true, invisible: false,
    shellSpeed: 13.5, shellKind: 'trailed', ricochets: 2, shellLimit: 2, shellCooldown: 1.25,
    mineLimit: 0, mineChance: 0, turretSpeed: 2.6, aimError: 0.06, dodgeDist: 0, smartRicochet: true, points: 500,
  },
  white: {
    name: 'White', color: '#eef2f5', trim: '#aeb8c2',
    speed: 2.6, stationary: false, invisible: true,
    shellSpeed: 7.6, shellKind: 'standard', ricochets: 1, shellLimit: 5, shellCooldown: 0.65,
    mineLimit: 2, mineChance: 0.22, turretSpeed: 2.8, aimError: 0.1, dodgeDist: 3.4, smartRicochet: true, points: 600,
  },
  black: {
    name: 'Black', color: '#2b2d33', trim: '#141518',
    speed: 4.3, stationary: false, invisible: false,
    shellSpeed: 14.0, shellKind: 'rocket', ricochets: 0, shellLimit: 3, shellCooldown: 1.0,
    mineLimit: 2, mineChance: 0.22, turretSpeed: 3.6, aimError: 0.05, dodgeDist: 4.2, smartRicochet: false, points: 800,
  },
};

export type Control = { dx: number; dy: number; aim: number | null; fire: boolean; mine: boolean };
export const IDLE: Control = { dx: 0, dy: 0, aim: null, fire: false, mine: false };

export type BlockView = { c: number; r: number; t: BlockKind; h: number; tp?: number };
export type PlayerView = {
  id: number;
  color: number;
  x: number;
  y: number;
  body: number;
  turret: number;
  vx: number;
  vy: number;
  alive: boolean;
  kills: number;
  wins: number;
  shells: number;
  mines: number;
  recoil: number;
};
export type EnemyView = {
  id: number;
  tier: TankTier;
  x: number;
  y: number;
  body: number;
  turret: number;
  alive: boolean;
  invisible: boolean;
  reveal: number;
  recoil: number;
};
export type ShellView = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: ShellKind;
  bounces: number;
  owner: number;
};
export type MineView = {
  id: number;
  x: number;
  y: number;
  timer: number;
  max: number;
  hot: boolean;
  owner: number;
};
export type MarkView = { x: number; y: number; color: string };

export type Event =
  | { e: 'shoot'; x: number; y: number; angle: number; kind: ShellKind; owner: number }
  | { e: 'bounce'; x: number; y: number }
  | { e: 'clink'; x: number; y: number }
  | { e: 'mine'; x: number; y: number; owner: number }
  | { e: 'explode'; x: number; y: number; r: number }
  | { e: 'cork'; x: number; y: number }
  | { e: 'kill'; x: number; y: number; color: string; by: number; enemy: boolean }
  | { e: 'warp'; x: number; y: number; toX: number; toY: number }
  | { e: 'clear' | 'fail' | 'life' };

export type View = {
  time: number;
  clock: number;
  phase: Phase;
  left: number;
  mode: number;
  mission: number;
  total: number;
  title: string;
  lives: number;
  enemiesLeft: number;
  won: boolean;
  winner: number;
  blocks: BlockView[];
  players: PlayerView[];
  enemies: EnemyView[];
  shells: ShellView[];
  mines: MineView[];
  marks: MarkView[];
  events: Event[];
};

export type Own = { ack: number };
export type { Input };
export const GAME = defineGame<Settings, View, Own, Input>(INFO);

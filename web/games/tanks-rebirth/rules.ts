import { defaultsOf, type GameInfo, type Setting } from '../../shared/protocol.ts';
import { defineGame } from '../../kit/game.ts';
import type { Input } from './input.ts';

export const SETTINGS = {
  mode: { label: 'Mode', value: 0, options: [[0, 'Campaign'], [1, 'Versus']] },
  master: { label: 'Master Mode', value: 0, options: [[0, 'Vanilla'], [1, 'Master Mod']], when: { mode: [0] } },
  lives: { label: 'Lives', value: 3, options: [[3, '3 lives'], [5, '5 lives'], [99, 'Infinite Lives']], when: { mode: [0] } },
  modifier: {
    label: 'Modifier',
    value: 0,
    options: [
      [0, 'None'],
      [1, 'Armored (+3 HP)'],
      [2, 'Seekers (Homing)'],
      [3, 'Bullet Blocking'],
      [4, 'Ultra Mines (2×)'],
      [5, 'Bullet Hell (3× Bounce)'],
      [6, 'Machine Guns'],
      [7, 'Shotguns'],
      [8, 'All Invisible'],
      [9, 'All Stationary'],
    ],
  },
  flip: { label: 'Mission Flip', value: 0, options: [[0, 'Off'], [1, 'Flip X'], [2, 'Flip Y'], [3, 'Flip XY']], when: { mode: [0] } },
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
  about: 'A 1:1 web port of TanksRebirth (Wii Play Tanks) with the original 3D models, textures, SFX, dynamic layered tank music, all 18 Vanilla & Master Mod tank tiers, modifiers, first-person POV camera, .mission loader, and level editor.',
};

/** Board dimensions: the classic 22x17 Tanks Rebirth grid (MapGrid.STD_WIDTH / STD_HEIGHT). */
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

/** All 18 TanksRebirth enemy tiers (1-9 Vanilla, 10-18 Master Mod). */
export type TankTier =
  | 'brown' | 'ash' | 'marine' | 'yellow' | 'pink' | 'violet' | 'green' | 'white' | 'black'
  | 'bronze' | 'silver' | 'sapphire' | 'ruby' | 'citrine' | 'amethyst' | 'emerald' | 'gold' | 'obsidian';

/** Ordered by TankID (1..18) for TankMusicSystem highest-tier selection & .mission decoding. */
export const TIER_ORDER: readonly TankTier[] = [
  'brown', 'ash', 'marine', 'pink', 'yellow', 'violet', 'green', 'white', 'black',
  'bronze', 'silver', 'sapphire', 'ruby', 'citrine', 'amethyst', 'emerald', 'gold', 'obsidian',
];

export const VANILLA_TO_MASTER: Record<TankTier, TankTier> = {
  brown: 'bronze',
  ash: 'silver',
  marine: 'sapphire',
  pink: 'ruby',
  yellow: 'citrine',
  violet: 'amethyst',
  green: 'emerald',
  white: 'gold',
  black: 'obsidian',
  bronze: 'bronze',
  silver: 'silver',
  sapphire: 'sapphire',
  ruby: 'ruby',
  citrine: 'citrine',
  amethyst: 'amethyst',
  emerald: 'emerald',
  gold: 'gold',
  obsidian: 'obsidian',
};

export type TierSpec = {
  id: number;
  name: string;
  color: string;
  trim: string;
  speed: number;
  stationary: boolean;
  invisible: boolean;
  canLayTread: boolean;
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
  deflects: boolean;
  predicts: boolean;
  points: number;
};

/** Exact 18 enemy tank tiers ported from TanksRebirth AIManager.cs (Vanilla + Master Mod). */
export const TIERS: Record<TankTier, TierSpec> = {
  // === Vanilla Tanks (1-9) ===
  brown: {
    id: 1, name: 'Brown', color: '#98601a', trim: '#5c3918',
    speed: 0, stationary: true, invisible: false, canLayTread: true,
    shellSpeed: 7.2, shellKind: 'standard', ricochets: 1, shellLimit: 1, shellCooldown: 3.4,
    mineLimit: 0, mineChance: 0, turretSpeed: 1.1, aimError: 0.24, dodgeDist: 0, smartRicochet: false, deflects: false, predicts: false, points: 100,
  },
  ash: {
    id: 2, name: 'Ash', color: '#8d9299', trim: '#575c63',
    speed: 2.3, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 7.2, shellKind: 'standard', ricochets: 1, shellLimit: 1, shellCooldown: 2.5,
    mineLimit: 0, mineChance: 0, turretSpeed: 1.5, aimError: 0.18, dodgeDist: 2.6, smartRicochet: false, deflects: false, predicts: false, points: 150,
  },
  marine: {
    id: 3, name: 'Marine', color: '#218a9c', trim: '#145866',
    speed: 2.0, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 13.5, shellKind: 'rocket', ricochets: 0, shellLimit: 1, shellCooldown: 2.6,
    mineLimit: 0, mineChance: 0, turretSpeed: 3.2, aimError: 0.08, dodgeDist: 2.8, smartRicochet: false, deflects: false, predicts: false, points: 250,
  },
  pink: {
    id: 4, name: 'Pink', color: '#e05a9a', trim: '#963162',
    speed: 2.5, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 7.4, shellKind: 'standard', ricochets: 1, shellLimit: 3, shellCooldown: 0.65,
    mineLimit: 0, mineChance: 0, turretSpeed: 2.4, aimError: 0.12, dodgeDist: 3.0, smartRicochet: false, deflects: false, predicts: false, points: 350,
  },
  yellow: {
    id: 5, name: 'Yellow', color: '#e6c229', trim: '#9e8012',
    speed: 3.4, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 7.2, shellKind: 'standard', ricochets: 1, shellLimit: 1, shellCooldown: 2.6,
    mineLimit: 4, mineChance: 0.5, turretSpeed: 2.0, aimError: 0.16, dodgeDist: 3.4, smartRicochet: false, deflects: false, predicts: false, points: 250,
  },
  violet: {
    id: 6, name: 'Violet', color: '#7b48b8', trim: '#4c2878',
    speed: 3.4, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 7.5, shellKind: 'standard', ricochets: 1, shellLimit: 5, shellCooldown: 0.6,
    mineLimit: 2, mineChance: 0.18, turretSpeed: 2.8, aimError: 0.1, dodgeDist: 3.6, smartRicochet: true, deflects: false, predicts: false, points: 450,
  },
  green: {
    id: 7, name: 'Green', color: '#389e48', trim: '#1f6129',
    speed: 0, stationary: true, invisible: false, canLayTread: true,
    shellSpeed: 13.5, shellKind: 'trailed', ricochets: 2, shellLimit: 2, shellCooldown: 1.15,
    mineLimit: 0, mineChance: 0, turretSpeed: 2.6, aimError: 0.06, dodgeDist: 0, smartRicochet: true, deflects: false, predicts: false, points: 500,
  },
  white: {
    id: 8, name: 'White', color: '#eef2f5', trim: '#aeb8c2',
    speed: 2.5, stationary: false, invisible: true, canLayTread: true,
    shellSpeed: 7.6, shellKind: 'standard', ricochets: 1, shellLimit: 5, shellCooldown: 0.6,
    mineLimit: 2, mineChance: 0.22, turretSpeed: 2.8, aimError: 0.1, dodgeDist: 3.4, smartRicochet: true, deflects: false, predicts: false, points: 600,
  },
  black: {
    id: 9, name: 'Black', color: '#2b2d33', trim: '#141518',
    speed: 4.3, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 14.0, shellKind: 'rocket', ricochets: 0, shellLimit: 3, shellCooldown: 1.0,
    mineLimit: 2, mineChance: 0.22, turretSpeed: 3.6, aimError: 0.05, dodgeDist: 4.2, smartRicochet: false, deflects: false, predicts: true, points: 800,
  },

  // === Master Mod Tanks (10-18) ===
  bronze: {
    id: 10, name: 'Bronze', color: '#b57433', trim: '#70441a',
    speed: 0, stationary: true, invisible: false, canLayTread: true,
    shellSpeed: 9.2, shellKind: 'standard', ricochets: 1, shellLimit: 4, shellCooldown: 0.7,
    mineLimit: 0, mineChance: 0, turretSpeed: 3.4, aimError: 0.04, dodgeDist: 0, smartRicochet: true, deflects: false, predicts: true, points: 250,
  },
  silver: {
    id: 11, name: 'Silver', color: '#c4cad1', trim: '#7e8691',
    speed: 3.1, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 9.2, shellKind: 'standard', ricochets: 1, shellLimit: 8, shellCooldown: 0.3,
    mineLimit: 1, mineChance: 0.15, turretSpeed: 3.0, aimError: 0.08, dodgeDist: 3.4, smartRicochet: true, deflects: false, predicts: false, points: 350,
  },
  sapphire: {
    id: 12, name: 'Sapphire', color: '#1e78e6', trim: '#0d448a',
    speed: 2.7, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 12.8, shellKind: 'rocket', ricochets: 0, shellLimit: 3, shellCooldown: 0.25,
    mineLimit: 1, mineChance: 0.12, turretSpeed: 3.8, aimError: 0.05, dodgeDist: 3.6, smartRicochet: false, deflects: false, predicts: true, points: 500,
  },
  ruby: {
    id: 13, name: 'Ruby', color: '#d4354c', trim: '#7d1626',
    speed: 2.5, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 7.6, shellKind: 'standard', ricochets: 1, shellLimit: 10, shellCooldown: 0.18,
    mineLimit: 0, mineChance: 0, turretSpeed: 4.0, aimError: 0.08, dodgeDist: 3.6, smartRicochet: true, deflects: true, predicts: false, points: 600,
  },
  citrine: {
    id: 14, name: 'Citrine', color: '#f5d427', trim: '#a88c0a',
    speed: 5.2, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 13.5, shellKind: 'standard', ricochets: 0, shellLimit: 3, shellCooldown: 1.0,
    mineLimit: 4, mineChance: 0.55, turretSpeed: 3.2, aimError: 0.08, dodgeDist: 4.0, smartRicochet: false, deflects: false, predicts: true, points: 550,
  },
  amethyst: {
    id: 15, name: 'Amethyst', color: '#9c4ce6', trim: '#59208f',
    speed: 3.8, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 8.6, shellKind: 'standard', ricochets: 1, shellLimit: 5, shellCooldown: 0.45,
    mineLimit: 3, mineChance: 0.28, turretSpeed: 3.5, aimError: 0.06, dodgeDist: 4.0, smartRicochet: true, deflects: true, predicts: true, points: 750,
  },
  emerald: {
    id: 16, name: 'Emerald', color: '#1cc45a', trim: '#0c6e30',
    speed: 0, stationary: true, invisible: true, canLayTread: false,
    shellSpeed: 16.5, shellKind: 'trailed', ricochets: 2, shellLimit: 3, shellCooldown: 1.0,
    mineLimit: 0, mineChance: 0, turretSpeed: 3.6, aimError: 0.03, dodgeDist: 0, smartRicochet: true, deflects: false, predicts: true, points: 900,
  },
  gold: {
    id: 17, name: 'Gold', color: '#f2b824', trim: '#996d08',
    speed: 2.0, stationary: false, invisible: true, canLayTread: false,
    shellSpeed: 9.2, shellKind: 'standard', ricochets: 1, shellLimit: 3, shellCooldown: 0.5,
    mineLimit: 2, mineChance: 0.3, turretSpeed: 3.4, aimError: 0.05, dodgeDist: 3.8, smartRicochet: true, deflects: true, predicts: true, points: 950,
  },
  obsidian: {
    id: 18, name: 'Obsidian', color: '#1b1724', trim: '#4e3c6b',
    speed: 5.0, stationary: false, invisible: false, canLayTread: true,
    shellSpeed: 17.5, shellKind: 'rocket', ricochets: 2, shellLimit: 3, shellCooldown: 0.45,
    mineLimit: 2, mineChance: 0.3, turretSpeed: 4.4, aimError: 0.02, dodgeDist: 4.8, smartRicochet: true, deflects: true, predicts: true, points: 1200,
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
  armor: number;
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
  canLayTread: boolean;
  reveal: number;
  armor: number;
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
  homing: boolean;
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
  | { e: 'trip'; x: number; y: number }
  | { e: 'explode'; x: number; y: number; r: number }
  | { e: 'cork'; x: number; y: number }
  | { e: 'armor'; x: number; y: number }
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

// The kinds of thing a player can do, what each is told by, and what it reads as.
import type { B, Pad } from '../../shared/client/pad.ts';
import type { Device } from './device.ts';
import type { Point } from './pointer.ts';

type PadButton = keyof typeof B;
/** A thing on screen for a thumb. `in` puts everything with the same class in one box of that class. */
export type Zone = { label: string; text?: string; cls?: string; in?: string };
export type Press = {
  keys?: readonly string[];
  pad?: readonly PadButton[] | ((p: Pad) => boolean);
  touch?: Zone | (() => boolean);
  /** A mouse button on the `surface`: 0 is left, 2 right. */
  mouse?: 0 | 1 | 2;
};
type FourLists = { up: readonly string[]; down: readonly string[]; left: readonly string[]; right: readonly string[] };
/** Four lists of keys, or the usual ones. */
export type Arrows = 'both' | 'wasd' | 'arrows' | 'none' | FourLists;

export type Button = {
  /** Held, or tapped since the last read. */
  on: boolean;
  /** Went down since the last read. */
  hit: boolean;
};
export type Stick = {
  /** As far as it is pushed. Keys and the D-pad give whole numbers on each axis. */
  x: number;
  y: number;
  /** The same as whole steps. */
  dx: number;
  dy: number;
  /** What pushed it, if anything did. */
  from: Device | null;
  /** The whole steps aren't what they were at the last read, and aren't nothing. For moving about a menu. */
  hit: boolean;
};
export type Aim = {
  /** Where the mouse is on the page, unless a controller or finger took over. */
  cursor: Point | null;
  /** The last way a stick pointed, unless the mouse took over. */
  way: Point | null;
  /** A finger was lifted off the aim stick since the last read. Many games fire on it. */
  released: boolean;
};

export type ButtonSpec = Press & { kind: 'button'; run?: () => void; watching?: boolean };
export type StickSpec = {
  kind: 'stick';
  across?: boolean;
  keys?: Arrows;
  pad?: 'left' | 'right' | 'none' | ((p: Pad) => Point);
  dpad?: boolean;
  touch?: Zone | (() => Point);
  release?: () => void;
};
export type AxisSpec = { kind: 'axis'; less: Press; more: Press; pad?: (p: Pad) => number };
export type AimSpec = { kind: 'aim'; pad?: 'left' | 'right' | 'none'; touch?: Zone };
export type Spec = ButtonSpec | StickSpec | AxisSpec | AimSpec;
type Values = { button: Button; stick: Stick; axis: number; aim: Aim };
/** What a kind of action reads as. */
export type Value<S extends Spec> = Values[S['kind']];

/**
 * Something held or pressed. `run` happens the moment it is, rather than at the next read. Spectators only run it if
 * `watching`.
 */
export const button = (o: Omit<ButtonSpec, 'kind'>): ButtonSpec => ({ kind: 'button', ...o });
/**
 * Two ways at once: WASD and arrows, the left stick and D-pad, and a touch stick if it is given one.
 * `across` is for steering: only left and right count, except that `y` still says how far a stick is pushed.
 */
export const stick = (o: Omit<StickSpec, 'kind'> = {}): StickSpec => ({ kind: 'stick', ...o });
/**
 * One way or the other, -1 to 1. On a controller or touch screen `less` wins when both are held, such as a brake over
 * the gas.
 */
export const axis = (o: Omit<AxisSpec, 'kind'>): AxisSpec => ({ kind: 'axis', ...o });
/** Somewhere to point: the mouse, a stick, or a touch stick. */
export const aim = (o: Omit<AimSpec, 'kind'> = {}): AimSpec => ({ kind: 'aim', ...o });

const WASD: FourLists = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'] };
const ARROWS: FourLists = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] };
const USUAL: Record<Exclude<Arrows, FourLists>, FourLists> = {
  both: {
    up: [...WASD.up, ...ARROWS.up],
    down: [...WASD.down, ...ARROWS.down],
    left: [...WASD.left, ...ARROWS.left],
    right: [...WASD.right, ...ARROWS.right],
  },
  wasd: WASD,
  arrows: ARROWS,
  none: { up: [], down: [], left: [], right: [] },
};
/** The keys for each way. */
export const arrowKeys = (arrows: Arrows = 'both'): FourLists => (typeof arrows === 'object' ? arrows : USUAL[arrows]);

/**
 * The way from a spot to what is aimed at, as an angle, or null if nothing says. `world` turns a spot on the page into
 * one in the world.
 */
export function aimAngle(aim: Aim, from: Point, world: (page: Point) => Point): number | null {
  if (aim.cursor) {
    const to = world(aim.cursor);
    return Math.atan2(to.y - from.y, to.x - from.x);
  }
  return aim.way ? Math.atan2(aim.way.y, aim.way.x) : null;
}

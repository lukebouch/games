// What robots go by of a match and everyone in it, themselves among them.
import type { Body } from '../body.ts';
import type { Sentry } from '../thrown.ts';
import type { World } from '../world.ts';

export type Someone = {
  readonly id: number;
  readonly team: number;
  alive: boolean;
  /** Goes up each time they come in. */
  life: number;
  body: Body;
  yaw: number;
  /** Who last put them out, or 0. */
  by: number;
  /** How many they have put out in all, and since they came in. */
  splats: number;
  streak: number;
  /** Ticks for which nothing can hurt them. */
  shield: number;
  weapon: {
    gun: number;
    ammo: number;
    hopper: number;
    /** Ticks until it can fire again, and until it is full. */
    cool: number;
    reload: number;
    /** How far it may stray now. */
    loose: number;
    /** Balls left to fill it from, or without it as many as they like. */
    spare?: number;
  };
  grenades: number;
  sentries: number;
  /** Ticks until they can throw or place again. */
  busy: number;
};

export type Match<P extends Someone> = {
  readonly world: World;
  readonly teams: boolean;
  readonly ticks: number;
  readonly players: readonly P[];
  /** Its `left` is in ticks. */
  readonly phase: { readonly left: number; is(name: 'ready' | 'play'): boolean };
  readonly settings: { readonly skill: number };
  readonly sentries: readonly Sentry[];
  readonly seats: { readonly robots: readonly P[] };
  find(id: number): P | undefined;
};
/** Whether they play on the same side, which nobody does without teams. */
export const isMate = (m: { readonly teams: boolean }, a: Someone, b: Someone) => m.teams && a.team === b.team;

// What the parts of a screen know of one another. Each game puts its own together, with more besides.
import type { Body } from '../body.ts';
import type { Field } from '../scene.ts';
import type { GameContext } from '../../shared/client/game.ts';
import type { Between } from '../../kit/net/between.ts';
import type { Bodies } from './bodies.ts';
import type { Controls } from './controls.ts';
import type { Ears } from './ears.ts';
import type { Eyes } from './eyes.ts';
import type { Feel } from './feel.ts';
import type { Tags } from './hud/tags.ts';
import type { Match } from './match.ts';
import type { LookPrefs } from './prefs.ts';
import type { Rails } from './rails.ts';

/** Your own body and what is in its hands, as you will be once the server has answered. */
export type Mine = Body & {
  ammo: number;
  cool: number;
  reload: number;
  refill: number;
  /** Where their gun lies, if they have put it down. */
  down?: unknown;
};
export type Ahead = {
  /** Null while there is no body of yours, as while you are out or only watch. */
  readonly me: Mine | null;
  readonly life: number;
  at(part: number, out: { x: number; y: number; z: number }): boolean;
};
type Used =
  | 'yaw'
  | 'pitch'
  | 'prefs'
  | 'item'
  | 'zoom'
  | 'scores'
  | 'turned'
  | 'drag'
  | 'scale'
  | 'targeting'
  | 'nudge'
  | 'launch'
  | 'active'
  | 'openMenu';
export type Steering = Pick<Controls<number, number, LookPrefs>, Used>;
export type Hud = {
  readonly root: HTMLElement;
  readonly tags: Tags;
  name(id: number): string;
  say(words: string, now: number, seconds?: number): void;
  wipe(): void;
};

export type Play = {
  readonly ctx: Pick<GameContext, 'stage' | 'signal' | 'hint' | 'hearing' | 'broadcast'>;
  readonly field: Field;
  readonly match: Match;
  readonly ahead: Ahead;
  readonly input: Steering;
  readonly hud: Hud;
  readonly between: Between;
  readonly eyes: Eyes;
  readonly feel: Feel;
  readonly rails: Rails;
  readonly bodies: Bodies;
  readonly ears: Ears;
};

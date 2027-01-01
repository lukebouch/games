// Someone in Splashdown: a body as the engine moves it, and every other way there is to get about here. It goes to its
// own browser as it is, which carries on from it,
// so it is plain numbers and flags, and whatever is an object in it is replaced, never changed.
import type * as K from './fight/messages.ts';
import type * as P from './fight/guns.ts';
import type { World } from '../../engine/world.ts';
import type { Aboard } from './drop.ts';
import type { Air } from './canopy.ts';
import type { Drive, Seat } from './fleet/drive.ts';
import type { Near } from './fleet/solid.ts';
import type { Line } from './gadgets/step.ts';
import type { By, Rail } from './rides/step.ts';
import type { Perch } from './band/perch.ts';
import type { Riding } from './railway/step.ts';
import type { Swim } from './sea/swim.ts';
import type { Herd } from './steeds/ground.ts';
import type { Steed } from './steeds/move.ts';
import type { Things } from './arms/pocket.ts';
import type { Tide } from './sea/surface.ts';
import type { Tumble } from './wave/swept.ts';
import type { Gale } from './tempest/wind.ts';
import { whirling, type Whirl } from './tempest/whirled.ts';
import type { Slip, Snowed } from './tempest/snowed.ts';
import type { Ate } from './forage/step.ts';
import type { Worn } from './gear.ts';
import type { Row } from './slots.ts';

/**
 * `air` is how they are coming down, from jumping until they land, and `laid` where their canopy came down with them:
 * feet, then the way they faced. What they wear is a flag each (gear.ts WORN).
 */
export type Jumper = P.Body & { [K in Worn]?: true } & {
  aboard?: Aboard;
  air?: Air;
  laid?: readonly [x: number, y: number, z: number, yaw: number];
  /** What the smock they wear and what they have to throw or set down weigh, which only the server knows. See gear.ts. */ pack?: number;
  /** While they are out of their depth. */ swim?: Swim;
  /** While they play an instrument, or sit. */ perch?: Perch;
  /** Ticks of breath left. Left out while they have all of it. */ breath?: number;
  /** Ticks of jetpack fuel left. Left out while it is full. */ fuel?: number;
  /** Their jetpack is burning. */ jet?: true;
  /** The line of the hook they threw, while it is out. */ line?: Line;
  /** E was down last tick, so that holding it is one press. */ gripped?: true;
  /**
   * What they are driving, or riding in as a passenger. The one who drives has how it moves here, for their browser to
   * carry on from.
   */
  drive?: Drive;
  seat?: Seat;
  /** What there is to drive close by, to be pushed aside by or bump into. See fleet/solid.ts Near. */ near?: Near;
  /** The animal they ride, as it moves, and those about them. */ mount?: Steed;
  herd?: Herd;
  /** The great wave, while there is one, for sea/surface.ts seaAt, and once it has them off their feet. */ tide?: Tide;
  tumble?: Tumble;
  /** The twister, while there is one, and once it has them. */ gale?: Gale;
  whirl?: Whirl;
  /** An avalanche, while it runs, and once it has them. */ slip?: Slip;
  snow?: Snowed;
  /** What they have to throw or set down, besides grenades and sentries. */ things?: Things;
  /** What is in each slot of theirs. */ slots?: Row;
  /** Where the bounce pads about them are, x, y and z of each. */ pads?: readonly number[];
  /** What carries them along: a zip line, a cable car, a cannon's shot, a balloon or a carnival ride. */ rail?: Rail;
  /** While they are near a ride that keeps time. */ by?: By;
  /** While they are near the train, or on it. */ train?: Riding;
  /** What they have eaten that is still doing something to them. */ ate?: Ate;
  /** Soaked through, and down until a friend dries them off: ticks left for that. */ floored?: number;
  /** Which friend is down at their feet, for E to dry off. */ tends?: number;
};
/**
 * One way to get about other than on foot, for one control. The server and browsers both run it, on a tidy control, so
 * it must come out the same and may only look at the world and at what it is given.
 * Null if that isn't how they are getting about now, and otherwise whether a ball left their gun. `tick` is the
 * server's, and browsers don't have it.
 */
export type Way = (w: World, b: Jumper, m: P.Weapon, k: K.Control, tick?: number) => boolean | null;
/** Whether something carries them or sweeps them along, once they have landed, but for whatever they stand on. */
export const isCarried = (b: Jumper) =>
  !!(b.drive || b.seat || b.rail || b.mount || b.line || b.glide || b.tumble || b.whirl || b.snow);
/** Whether they get about by themselves, on foot or swimming, with nothing carrying them or sweeping them along. */
export const unaided = (b: Jumper) =>
  !b.aboard &&
  !b.air &&
  !b.drive &&
  !b.seat &&
  !b.rail &&
  !b.ride &&
  !b.mount &&
  !b.glide &&
  !b.tumble &&
  !b.snow &&
  !whirling(b);

// What the parts of the field all go by: which world it is, and how it is looked at.
import type { Level } from '../../kit/three/quality.ts';
import { EYES, type Vision } from '../shading/seen.ts';
import type { World } from '../world.ts';

export class Outlook {
  world: World | null = null;
  night = false;
  /** Someone who isn't playing sees a little more of a night. */
  watching = false;
  /** An aurora hangs over the night. */
  polar = false;
  /** It is the view of the whole map from outside, before anyone plays. */
  postcard = false;
  /** What it is looked at with. By day it is always bare eyes. */
  vision: Vision = EYES;

  get bareEyes() {
    return this.vision === EYES;
  }

  /** Bare eyes see little further by night than a bright light reaches. */
  get dark() {
    return this.night && this.bareEyes;
  }

  get aurora() {
    return this.polar && this.bareEyes;
  }

  /** How misty it is. By night the dark hides as much. */
  get mist() {
    return this.night ? 0 : (this.world?.backdrop.land?.mist ?? 0);
  }

  /** What lights the sky is a moon, by night or in a world whose own sky has one. */
  get moonlit() {
    return this.night || !!this.world?.heavens?.moon;
  }
}

/** What a frame is drawn by. */
export type Frame = {
  /** Seconds since the last one. */
  dt: number;
  width: number;
  height: number;
  level: Level;
  /** Drawn the plain way, on Low or to save power. */
  low: boolean;
  /** The battery is being saved. */
  saver: boolean;
  /** They asked for less motion. */
  calm: boolean;
  /** Where the rides that everyone must see in the same place are. */
  coasterTime: number;
  /** Looking down a scope or through the binoculars. */
  scoped: boolean;
  /** How far off the picture is sharpest, in metres, or 0 for everywhere. */
  focus: number;
  showHands: boolean;
};

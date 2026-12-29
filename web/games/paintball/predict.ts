// Your own player, guessed ahead by the same rules as the match (physics.ts).
import { Predictor as Guess } from '../../engine/screen/predict.ts';
import type { Vec } from '../../engine/control.ts';
import { touches } from './flags.ts';
import { fire, stepAndTrigger, type Ball, type Body, type Weapon } from './physics.ts';
import type { Own, View } from './protocol.ts';

type Spot = { x: number; y: number; z: number };
/** Where the other side's flag can be picked up, and where it can be brought to score, each null while it can't. */
type Seen = { take: Spot | null; score: Spot | null };
const spot = ([x, y, z]: Vec): Spot => ({ x, y, z });

export class Predictor extends Guess<Body & Weapon, Ball, Own> {
  private readonly flags: Seen;
  /** Whether the match gives everyone the elytra, and lets guns be put down. */
  constructor(wings = false, drops = false, brush = false) {
    const flags: Seen = { take: null, score: null };
    super(
      (w, me, k) => {
        const fires = stepAndTrigger(w, me, me, k, wings, undefined, drops, brush);
        // A flag slows them, or stops slowing them, at once, as in the match. Waiting for it to say so, they would be
        // pulled back or on.
        if (me.laden) {
          if (flags.score && touches(me, flags.score)) delete me.laden;
        } else if (flags.take && touches(me, flags.take)) me.laden = true;
        return fires;
      },
      (me, k, id, seq) => fire(me, me, k, id, seq),
    );
    this.flags = flags;
  }
  /** Where the flags are, for someone on `team`. Call before `snap` with the same view. */
  see(flags: View['flags'], team: number) {
    const own = flags?.[team];
    const theirs = own && flags?.[1 - team];
    this.flags.take = theirs && theirs.state !== 'carried' ? spot(theirs.p) : null;
    this.flags.score = own?.state === 'home' ? spot(own.p) : null;
  }
}

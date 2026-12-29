// Your own player, guessed ahead by the same rules as the match (physics.ts).
import { Predictor as Guess } from '../../engine/screen/predict.ts';
import { fire, stepAndTrigger, type Ball, type Body, type Weapon } from './physics.ts';
import type { Own } from './protocol.ts';

export class Predictor extends Guess<Body & Weapon, Ball, Own> {
  /** Whether the match gives everyone the elytra, and lets guns be put down. */
  constructor(wings = false, drops = false, brush = false) {
    super(
      (w, me, k) => stepAndTrigger(w, me, me, k, wings, undefined, drops, brush),
      (me, k, id, seq) => fire(me, me, k, id, seq),
    );
  }
}

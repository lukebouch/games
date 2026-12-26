// Your own player, guessed ahead by the same rules as the match (drop.ts).
import { Predictor as Guess } from '../../../engine/screen/predict.ts';
import { fire, type Ball, type Body, type Weapon } from '../fight/guns.ts';
import type { Own } from '../fight/messages.ts';
import { step } from '../drop.ts';

export class Predictor extends Guess<Body & Weapon, Ball, Own> {
  constructor() {
    super(
      (w, me, k) => step(w, me, me, k, false),
      (me, k, id, seq) => fire(me, me, k, id, seq),
    );
  }
}

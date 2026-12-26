// What a marshmallow, a soak or a lemonade does for you, told as each starts and stops.
import type { Stage } from '../parts.ts';
import type { Own } from '../protocol.ts';
import { fresh } from './sounds.ts';

export class Good {
  /** Seconds left of each. */
  private left = { steady: 0, clean: 0, zip: 0 };
  private readonly stage: Stage;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  read({ steady = 0, clean = 0, zip = 0 }: Own) {
    const { left, stage } = this;
    if (steady > left.steady + 1) stage.say('A perfect marshmallow: your aim is steadier for a while', true);
    if (clean > left.clean + 1) {
      stage.say('Squeaky clean: the next hit runs right off you', true);
      stage.tell(fresh);
    }
    if (zip > left.zip + 1) stage.say('Lemonade! You run quicker for a while', true);
    const slidOff = !clean && left.clean > 1;
    if (slidOff && stage.me()) stage.tell(fresh);
    this.left = { steady, clean, zip };
  }
}

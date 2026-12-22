// How the odd guns sound and look as they fire, for Paintball's arena to go by.
import type { Extra } from '../../paintball/arena.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, DROPS, SLINGSHOT } from './guns.ts';
import { FLYING } from './models.ts';
import { blast, blow, boink, burst, slosh, sproing, tsk, twang } from './sounds.ts';

export const ARMS: NonNullable<Extra['arms']> = {
  [BLUNDERBUSS]: { sound: blast, ball: FLYING[BLUNDERBUSS] },
  [BOUNCER]: { sound: sproing, hop: boink, ball: FLYING[BOUNCER] },
  [BUBBLES]: { sound: blow, land: burst, ball: FLYING[BUBBLES] },
  [SLINGSHOT]: { sound: twang, burst: slosh, ball: FLYING[SLINGSHOT] },
  [DROPS]: { sound: tsk, ball: (r, c, age, seed) => { const s = 0.1 + seed % 3 * 0.02; r.rx(age * 5).box(s, s, s * 1.5, c); } },
};

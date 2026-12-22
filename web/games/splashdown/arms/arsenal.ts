// How the odd guns sound and look as they fire, for Paintball's arena to go by. What they throw is plain water, so it is nobody's colour.
import type { Extra } from '../../paintball/arena.ts';
import { DROPS as WATER } from '../../paintball/streams.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, DROPS, SLINGSHOT } from './guns.ts';
import { FLYING } from './models.ts';
import { blast, blow, boink, burst, slosh, sproing, tsk, twang } from './sounds.ts';

export const ARMS: NonNullable<Extra['arms']> = {
  [BLUNDERBUSS]: { sound: blast, ball: FLYING[BLUNDERBUSS] },
  [BOUNCER]: { sound: sproing, hop: boink, ball: FLYING[BOUNCER] },
  [BUBBLES]: { sound: blow, land: burst, ball: FLYING[BUBBLES] },
  [SLINGSHOT]: { sound: twang, burst: slosh, ball: FLYING[SLINGSHOT] },
  [DROPS]: { sound: tsk, ball: (r, _, age, seed) => { const s = 0.1 + seed % 3 * 0.02; r.rx(age * 5).box(s, s, s * 1.5, WATER[seed % 3]); } },
};

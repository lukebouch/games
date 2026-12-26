// How the odd guns sound and look as they fire. What they throw is plain water, so it is nobody's colour.
import type { Arm } from '../screen/given.ts';
import { DROPS as WATER } from '../screen/streams.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, DROPS, SLINGSHOT, type Odd } from './guns.ts';
import { FLYING } from './models.ts';
import { blast, blow, boink, burst, slosh, sproing, tsk, twang } from './sounds.ts';

export const ARMS: Record<Odd, Arm> = {
  [BLUNDERBUSS]: { sound: blast, ball: FLYING[BLUNDERBUSS] },
  [BOUNCER]: { sound: sproing, hop: boink, ball: FLYING[BOUNCER] },
  [BUBBLES]: { sound: blow, land: burst, ball: FLYING[BUBBLES] },
  [SLINGSHOT]: { sound: twang, burst: slosh, ball: FLYING[SLINGSHOT] },
  [DROPS]: {
    sound: tsk,
    ball: (r, _, age, seed) => {
      const s = 0.1 + (seed % 3) * 0.02;
      r.rx(age * 5).box(s, s, s * 1.5, WATER[seed % 3]);
    },
  },
};

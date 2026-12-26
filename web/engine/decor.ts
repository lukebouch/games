// What lives and moves about on one map and no other. For looks only, and all of it up to the game whose map it is.
import type { Bed } from './butterflies.ts';
import type { School } from './fish.ts';
import type { Rounds } from './neighbours.ts';
import type { Hat } from './windup.ts';

export type Decor = {
  /** Fish that jump, and flowers with a butterfly between them. */
  readonly fish?: School;
  readonly flowers?: readonly Bed[];
  /** What pops off its clockwork souvenir. */
  readonly hat?: Hat;
  /** Who goes about beyond the fence. */
  readonly rounds?: (go: Rounds) => void;
  /** At night: northern lights, and rain in Ultra. */
  readonly aurora?: true;
  readonly rain?: true;
};

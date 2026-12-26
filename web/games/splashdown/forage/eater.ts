// Someone with something at work in them, as a browser draws them.
import type { Outfit } from '../screen/models.ts';
import type { Effect } from './plants.ts';
import type { Worn } from './worn.ts';

export class Eater implements Worn {
  readonly id: number;
  readonly k: Effect;
  /** The tick they began to eat, and when it starts to work, by the clock of the frames. */
  readonly ate: number;
  readonly began: number;
  readonly shine: (on: boolean) => void;
  on = 0;
  t = 0;
  air = false;
  jolt = 0;
  /** Whether they have been told that it is nearly over. */
  warned = false;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** Whether they are anywhere to be seen. */
  placed = false;
  ground = true;
  /** How far they have come since the last step, in metres, and the foot that one was with. */
  gone = 0;
  foot: 1 | -1 = 1;
  /** Seconds until the next of whatever comes off them, of what they do now and then, and of the bees round them. */
  due = 0;
  again = 1.5;
  hum = 0;
  /** How many hiccups, honks or lengths of rainbow there have been, or -1 before that is known. */
  hics = -1;
  /** What they had on when it was last asked, and what that became. */
  from: Outfit | null = null;
  wears: Outfit | null = null;
  constructor(id: number, k: Effect, ate: number, began: number, shine: (on: boolean) => void) {
    this.id = id;
    this.k = k;
    this.ate = ate;
    this.began = began;
    this.shine = shine;
  }
}

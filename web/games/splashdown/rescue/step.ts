// What someone floored, or with a friend at their feet to dry off, may do. The server and browsers both go by it.
import type { Control } from '../../../engine/control.ts';
import { CROUCH, DROP, FIRE, GADGET, JUMP, RELOAD, TOSS, USE, ZOOM } from '../fight/messages.ts';
import type { Jumper } from '../jumper.ts';

/** What takes a hand, or legs. */
const HANDS = FIRE | USE | ZOOM | RELOAD;
const FLOORED = HANDS | DROP | GADGET | TOSS;
const DRYING = HANDS | JUMP | GADGET;

/** What is left of a control once that has been taken off it: the same again for one that already was. */
export function kept(b: Jumper, k: Control): Control {
  if (b.floored) {
    // Afloat they still come up for air. Anywhere else they are down on the ground.
    if (b.swim) return { ...k, b: k.b & ~FLOORED };
    return { ...k, b: (k.b & ~(FLOORED | JUMP)) | CROUCH };
  }
  if (!b.tends) return k;
  return { ...k, b: k.b & ~(k.b & GADGET ? DRYING : GADGET) };
}

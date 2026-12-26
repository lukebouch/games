// What the legends look like (legends.ts), and what they leave about: footprints, snowmen, a hut. Each is drawn from
// what it is doing and how long it has been, so what is coming is there to be seen before it comes.
import type { Rig } from '../../../kit/three/rig.ts';
import { bigfoot } from './giants/bigfoot.ts';
import { hermit } from './giants/hermit.ts';
import { jackalope } from './giants/jackalope.ts';
import { mossy } from './giants/mossy.ts';
import type { Big } from './giants/parts.ts';
import { thunderbird } from './giants/thunderbird.ts';
import { yeti } from './giants/yeti.ts';
import { LEGENDS } from './legends.ts';

export { log } from './giants/bigfoot.ts';
export { hut } from './giants/hut.ts';
export { print } from './giants/prints.ts';
export { snowball, snowman } from './giants/yeti.ts';
export type { Big };

const DRAW = [mossy, bigfoot, yeti, hermit, thunderbird, jackalope] as const;
/**
 * Draws one of LEGENDS, standing at the rig's place and facing the way it does. Each is as large as it is, taking its
 * steps in its own metres.
 */
export function giant(r: Rig, kind: number, p: Big) {
  const { big } = LEGENDS[kind];
  p.s /= big;
  p.v /= big;
  DRAW[kind](r.scale(big), p);
}

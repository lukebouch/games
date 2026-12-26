// What comes up out of a hole, each by its place in FINDS: how it gets out, what it does then, and how it is left lying
// for the rest of the match. All stand in the hole and face whoever dug, along +z, and all is at rest in the end. None
// needs a browser.
import type { Rig } from '../../../kit/three/rig.ts';
import { FINDS, type FindId } from './finds.ts';
import { savings, trunk, crate, capsule, tube, hoard } from './risen/chests.ts';
import { mole, toe, egg, hand } from './risen/neighbours.ts';
import { boot, gnome, jack, wireless, oldSpade } from './risen/keepsakes.ts';
import { main, plug } from './risen/works.ts';
import type { Rise } from './risen/effects.ts';

const LOOKS: Record<FindId, (r: Rig, rise: Rise) => void> = {
  savings,
  trunk,
  crate,
  capsule,
  boot,
  mole,
  main,
  toe,
  gnome,
  plug,
  egg,
  jack,
  wireless,
  hand,
  spade: oldSpade,
  tube,
  hoard,
};
const ALL = FINDS.map(f => LOOKS[f.id]);
/** Draws whatever `what` of FINDS is. */
export const rising = (r: Rig, what: number, rise: Rise) => ALL[what]?.(r, rise);

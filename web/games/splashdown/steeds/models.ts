// What the animals people ride look like, and what is on their backs. The bison and the moose are the wild ones
// (wildlife/beasts.ts), and the dolphin is one of those out at sea, so that a tame one is the same animal with a
// blanket on. How anything on four legs walks is in wildlife/fourlegs.ts.
import type { Rig } from '../../../kit/three/rig.ts';
import { dolphin } from '../sea/life-models.ts';
import { SIDES, type Block } from '../wildlife/bones.ts';
import { LEADER, PLAIN } from '../wildlife/kinds.ts';
import { animal } from '../wildlife/models.ts';
import { coat } from '../wildlife/splats.ts';
import { RAIL, type Name } from './kinds.ts';
import { horse } from './models/horse.ts';
import { ostrich } from './models/ostrich.ts';
import { IRON, WOVEN, rugOf, type Look, type Rug } from './models/tack.ts';
import { tortoise } from './models/tortoise.ts';

export type { Look };
const BISON_RUG: Rug = { wide: 1.03, long: 0.74, down: 0.52, y: 0.84, z: 0.5, roll: 0.98 };
const BISON_RUGS = WOVEN.map(w => rugOf(BISON_RUG, w));
const MOOSE_RUG = rugOf({ wide: 0.8, long: 0.7, down: 0.5, y: 0.79, z: 0.26, roll: 0.72 }, WOVEN[1]);
/** How much smaller the moose people ride is than the biggest of the wild ones, whose antlers it has. */
const TAME = 0.96 / 1.06;
/**
 * How big each is drawn, beside how its model is worked out: its pose has to be told of its speed and the ground in
 * those.
 */
export const SIZE: Record<Name, number> = { horse: 1, bison: 1, ostrich: 1, tortoise: 1, moose: 0.96, dolphin: 1 };
const DOLPHIN: Block[] = [
  [0.46, 0.4, 0.9, '#6f8ba6', 0, 0.02, -0.4],
  [0.38, 0.34, 0.9, '#6f8ba6', 0, 0.02, 0.4],
];

const DRAW: Record<Name, (r: Rig, p: Look) => void> = {
  horse,
  ostrich,
  tortoise,
  bison(r, p) {
    p.look = PLAIN;
    p.tack = BISON_RUGS[p.fur];
    animal(r, 'bison', p);
  },
  moose(r, p) {
    p.look = LEADER;
    p.tack = MOOSE_RUG;
    p.lie = p.tucked;
    r.scale(TAME);
    animal(r, 'moose', p);
  },
  dolphin(r, p) {
    r.rx(p.tilt).rz(p.lean);
    dolphin(r, p.t, p.flex);
    if (p.coat.length) coat(r, p, DOLPHIN, 0.25, [2.6, 0.68, 0.5], 0.17);
  },
};
/** Draws one where the rig is, facing the way it does, its feet on the ground there. */
export function steed(r: Rig, kind: Name, p: Look) {
  DRAW[kind](r, p);
  p.tack = undefined;
  p.lie = 0;
}

/** Where horses are hitched: two posts and a rail, with a trough beyond it. */
export function rail(r: Rig, far: number) {
  const { long, high } = RAIL;
  const wood = '#8b5a33';
  const worn = '#a87145';
  for (const s of SIDES) r.up(0.17, high + 0.08, 0.17, wood, s * (long - 0.25), 0, 0);
  r.box(long * 2, 0.13, 0.13, worn, 0, high - 0.08, 0);
  if (far > 1) return;
  for (const s of SIDES)
    r.box(0.21, 0.06, 0.21, '#6d4425', s * (long - 0.25), high + 0.08, 0).box(
      0.16,
      0.16,
      0.16,
      '#d9c08a',
      s * 0.95,
      high - 0.08,
      0,
    );
  // A horseshoe, nailed up the lucky way.
  if (!far) {
    r.box(0.03, 0.15, 0.02, IRON, -0.06, high - 0.2, 0.08)
      .box(0.03, 0.15, 0.02, IRON, 0.06, high - 0.2, 0.08)
      .box(0.13, 0.035, 0.02, IRON, 0, high - 0.27, 0.08);
    for (const s of SIDES) {
      for (let i = 0; i < 4; i++)
        r.push()
          .move(s * (long - 0.25) + (i - 1.5) * 0.1, 0, 0.14 - (i % 2) * 0.28)
          .rz((i - 1.5) * 0.2)
          .up(0.04, 0.22 + (i % 2) * 0.1, 0.04, '#b9a04e')
          .pop();
    }
  }
}

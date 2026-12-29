// A gun slung on somebody's back while both their hands are busy.
import type { Rig } from '../../../kit/three/rig.ts';
import { gunOf } from '../fight/messages.ts';
import { gunModel } from '../screen/guns.ts';

/** With their back at the rig (screen/models.ts BACK), what the bits of `f` have in hand, `out` metres off it. */
export function slung(r: Rig, f: number, out = 0.08) {
  r.move(0.08, -0.08, out)
    .rz(0.6)
    .rx(-Math.PI / 2)
    .scale(0.62);
  gunModel(r, gunOf(f), '#f4ecd6');
}

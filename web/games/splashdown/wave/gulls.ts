// The gulls that sit about the shore get up all at once and go inland over everyone's heads, well before there is
// anything else to see. Only for looks: each browser makes them up from the wave's own number.
import type { Rig } from '../../../kit/three/rig.ts';
import { bird } from '../../../engine/roost.ts';

type Gull = {
  x: number;
  z: number;
  /** Seconds after the first that it gets up, and how fast and which way it goes. */ at: number;
  speed: number;
  dx: number;
  dz: number;
  up: number;
  beat: number;
};
/** How many there are, for how many seconds they sit there first, and how long it is until the last is out of sight. */
const MANY = 46;
const SIT = 1.5;
const GONE = 34;

export class Gulls {
  private readonly all: Gull[] = [];
  /** `way` is the way the wave goes. `along` are spots on the shore it comes in at. */
  constructor(along: readonly { x: number; z: number }[], way: readonly [number, number], rnd: () => number) {
    if (!along.length) return;
    // In a few flocks, each off one stretch of beach.
    for (let i = 0, s = along[0], late = 0; i < MANY; i++) {
      if (i % 8 === 0) {
        s = along[Math.floor(rnd() * along.length)];
        late = rnd() * 5;
      }
      const a = (rnd() - 0.5) * 0.9;
      const dx = way[0] - way[1] * a;
      const dz = way[1] + way[0] * a;
      const l = Math.hypot(dx, dz);
      this.all.push({
        x: s.x + (rnd() - 0.5) * 14,
        z: s.z + (rnd() - 0.5) * 14,
        at: SIT + late + rnd() * 1.6,
        speed: 8 + rnd() * 3,
        dx: dx / l,
        dz: dz / l,
        up: 11 + rnd() * 12,
        beat: rnd() * 6,
      });
    }
  }
  /** `t` seconds after the wave set off, over ground `floor` high. */
  draw(
    r: Rig,
    t: number,
    floor: (x: number, z: number) => number,
    sees: (x: number, y: number, z: number, r: number) => boolean,
  ) {
    if (t > GONE) return;
    this.all.forEach((g, i) => {
      const s = Math.max(0, t - g.at);
      const up = g.up * (1 - Math.exp(-s * 0.35));
      const x = g.x + g.dx * g.speed * s;
      const z = g.z + g.dz * g.speed * s;
      const y = floor(g.x, g.z) + up + Math.sin(s * 0.8 + g.beat) * 0.6 * Math.min(1, s);
      if (s > GONE - 8 || !sees(x, y, z, 1)) return;
      const out = Math.min(1, s * 3);
      const flap = s * (11 - Math.min(5, s)) + g.beat;
      bird(
        r
          .reset()
          .move(x, y, z)
          .ry(Math.atan2(-g.dx, -g.dz))
          .rz(Math.sin(s * 0.5 + g.beat) * 0.16 * out)
          .scale(1.7),
        'gulls',
        i,
        t,
        out,
        Math.sin(flap) * 0.75 * out,
        0,
      );
    });
  }
}

// What a great wave picks up and carries off, until it lies again where the water runs out. The server's.
import { clamp } from '../../../kit/math.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { fits } from '../fight/guns.ts';
import { GUN_OF, KINDS, type Kind } from '../gear.ts';
import type { Host, Spot } from '../parts.ts';
import type { Bed } from './bed.ts';
import type { WaterAt } from './tide.ts';
import { STEP } from './water.ts';

/** It lies again once the water is as shallow as this, in metres, but for its first few steps. */
const LETS = 0.22;
const FIRST = 10;
/** It goes this much of the water's speed, for at most so many steps, and no nearer the edge of the map than this. */
const FLOATS = 0.8;
const LONGEST = 450;
const MARGIN = 3;

type Adrift = {
  id: number;
  kind: Kind;
  /** How many balls are in it, for a gun. */
  n: number;
  x: number;
  z: number;
  /** The step it was picked up on. */
  since: number;
  /** The last of the land it came over. */
  land: Spot;
};

export class Flotsam {
  private readonly host: Host;
  private readonly world: World;
  private all: Adrift[] = [];
  private floated = 0;
  constructor(host: Host) {
    this.host = host;
    this.world = host.world;
  }

  float(kind: Kind, n: number, { x, y, z }: Spot, step: number) {
    this.all.push({ id: ++this.floated, kind, n, x, z, since: step, land: { x, y, z } });
  }

  /** A step of the water: whatever is afloat goes where that does, and is left lying where it runs out. */
  carry(bed: Bed, waterAt: WaterAt, step: number) {
    const { world } = this;
    const ex = world.w / 2 - MARGIN;
    const ez = world.d / 2 - MARGIN;
    this.all = this.all.filter(a => {
      const water = waterAt(a.x, a.z);
      const ground = groundAt(world, a.x, a.z);
      if (!water || (water.y - ground < LETS && step - a.since > FIRST) || step - a.since > LONGEST) {
        this.settle(a, bed);
        return false;
      }
      const x = clamp(a.x + water.vx * STEP * FLOATS, -ex, ex);
      const z = clamp(a.z + water.vz * STEP * FLOATS, -ez, ez);
      if (groundAt(world, x, z) < water.y) {
        a.x = x;
        a.z = z;
      }
      const y = groundAt(world, a.x, a.z);
      if (y > bed.sea + 0.3 && y < water.y + 1 && fits(world, a.x, y + 0.02, a.z)) a.land = { x: a.x, y, z: a.z };
      return true;
    });
  }

  /** The wave is over, and all of it is left lying. */
  settleAll(bed: Bed) {
    for (const a of this.all) this.settle(a, bed);
    this.all = [];
  }

  /** Where it is, if that is on land with room for it, or else on the last of the land it came over. */
  private settle(a: Adrift, bed: Bed) {
    const y = groundAt(this.world, a.x, a.z);
    const at = y > bed.sea - 0.6 && fits(this.world, a.x, y + 0.02, a.z) ? { x: a.x, y, z: a.z } : a.land;
    this.host.lay(a.kind, [at.x, at.y, at.z], GUN_OF[a.kind] === undefined ? undefined : a.n);
  }

  /** What everyone is told of it: see `Told.adrift` in coming.ts. */
  told(): number[] {
    return this.all.flatMap(a => [a.id, KINDS.indexOf(a.kind), Math.round(a.x * 10), Math.round(a.z * 10)]);
  }
}

// What lies out on the sea bed that a great wave lays bare before it comes, for whoever dares. The server's.
import { groundAt } from '../../../engine/world.ts';
import { fits } from '../fight/guns.ts';
import type { Kind } from '../gear.ts';
import type { Host } from '../parts.ts';
import type { Scout } from './scout.ts';
import type { WaterAt } from './tide.ts';
import { CELL } from './water.ts';

/** How many things there are, what they may be, and how far apart they lie, in metres. */
const MANY = 5;
const WORTHWHILE: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'smock', 'rpg', 'climbers', 'sentry'];
const APART = 26;
/** For how many steps of the water their spot must lie bare, and how long after it does they are there. */
const LONG_ENOUGH = 70;
const APPEARS = 8;
/** How often a spot is tried. */
const TRIES = 200;
/** How far in from the edge of the map they lie, in metres, and for how many seconds more the ring has to leave them alone. */
const MARGIN = 6;
const SPARE = 40;

type Hidden = { x: number; y: number; z: number; kind: Kind; /** The step from which it can be seen. */ at: number };

export class Treasure {
  private readonly host: Host;
  private hidden: Hidden[] = [];
  constructor(host: Host) {
    this.host = host;
  }

  clear() {
    this.hidden = [];
  }

  /** Settles what will lie on the bared bed, in the sun for a while. */
  hide(scout: Scout) {
    const { host, hidden } = this;
    const { nx, x0, z0, high } = scout.bed;
    const spots: number[] = [];
    for (let c = 0; c < scout.bare.length; c++) {
      if (scout.bare[c] >= LONG_ENOUGH && scout.from[c] > 0) spots.push(c);
    }
    for (let i = 0; i < TRIES && hidden.length < MANY && spots.length; i++) {
      const c = spots[Math.floor(host.rnd() * spots.length)];
      const x = x0 + ((c % nx) + 0.5) * CELL;
      const z = z0 + (Math.floor(c / nx) + 0.5) * CELL;
      if (!this.goodFor(x, z)) continue;
      const y = groundAt(host.world, x, z);
      if (Math.abs(y - high[c]) < 2 && fits(host.world, x, y + 0.02, z)) {
        const kind = WORTHWHILE[Math.floor(host.rnd() * WORTHWHILE.length)];
        hidden.push({ x, y, z, at: scout.from[c] + APPEARS, kind });
      }
    }
  }

  /** On the map, clear of the ring for a while, and well away from the rest. */
  private goodFor(x: number, z: number) {
    const { host } = this;
    const { world } = host;
    return (
      Math.abs(x) <= world.w / 2 - MARGIN &&
      Math.abs(z) <= world.d / 2 - MARGIN &&
      host.inside(x, z, SPARE) &&
      !this.hidden.some(t => Math.hypot(t.x - x, t.z - z) < APART)
    );
  }

  /** Lays down whatever the water has gone from by this step. */
  uncover(step: number, waterAt: WaterAt) {
    for (const t of this.hidden) {
      if (step >= t.at && !waterAt(t.x, t.z)) {
        this.host.lay(t.kind, [t.x, t.y, t.z]);
        t.at = Infinity;
      }
    }
  }
}

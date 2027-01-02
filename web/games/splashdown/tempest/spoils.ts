// What an avalanche takes down with it and lays on top of where it stops, and what it uncovers. The server's.
import { TICK } from '../../../shared/protocol.ts';
import { groundAt } from '../../../engine/world.ts';
import { fits } from '../fight/guns.ts';
import { GUN_OF, type Kind } from '../gear.ts';
import type { Host } from '../parts.ts';
import { CELL } from './flow.ts';
import { EVERY, SIDE, STEPS, sample, type Slide, type Still } from './slide.ts';

/** Finds it uncovers: how many on the bared face and how many on top of what it leaves, and which. */
const BARED = 1;
const ONTOP = 3;
const WORTH: readonly Kind[] = ['goldRifle', 'goldSniper', 'goldMachine', 'smock', 'rpg', 'climbers', 'jets'];
/** How often a spot is tried for each of those, and for each thing it brought down, further out every time. */
const TRIES = 40;
const TRIES_NEAR = 30;
/** Steps of the flow from one `take` to the next. */
export const TAKES_EVERY = 10;

type Taken = { kind: Kind; n: number; x: number; z: number };

export class Spoils {
  private readonly host: Host;
  private readonly taken: Taken[] = [];
  constructor(host: Host) {
    this.host = host;
  }

  /** Picks up what lies in the way of the snow as it is, washes paint off under it, and moves on with what it has. */
  take(s: Slide, now: Still) {
    const { host, taken } = this;
    const there = (x: number, z: number) => sample(s, now, x, z);
    for (const f of host.sweep((x, y, z) => {
      const snow = there(x, z);
      return (
        !!snow &&
        snow.deep > 0.3 &&
        y < snow.y + 0.1 &&
        y > snow.y - snow.deep - 1.5 &&
        snow.vx * snow.vx + snow.vz * snow.vz > 1
      );
    }))
      taken.push({ kind: f.kind, n: f.n, x: f.p[0], z: f.p[2] });
    host.wash(
      (x, y, z) => {
        const snow = there(x, z);
        return !!snow && snow.deep > 0.12 && y < snow.y + 0.3;
      },
      (x, y, z) => {
        const snow = there(x, z);
        return !!snow && snow.deep > 0.4 && y < snow.y && snow.vx * snow.vx + snow.vz * snow.vz > 4;
      },
    );
    for (const t of taken) {
      const snow = there(t.x, t.z);
      if (snow) {
        t.x += snow.vx * TAKES_EVERY * EVERY * TICK;
        t.z += snow.vz * TAKES_EVERY * EVERY * TICK;
      }
    }
  }

  /** It has stopped: all of it is laid down, and a few more things where people would have to go and look. */
  leave(s: Slide) {
    this.layTaken();
    const { bare, top } = this.cellsOf(s);
    this.scatter(s, bare, BARED);
    this.scatter(s, top, ONTOP);
  }

  private layTaken() {
    for (const t of this.taken) {
      // As near where it was let go of as there is room for it.
      for (let i = 0; i < TRIES_NEAR; i++) {
        const a = this.host.rnd() * 6.283;
        const d = i * 0.25;
        const n = GUN_OF[t.kind] === undefined ? undefined : t.n;
        if (this.lay(t.kind, t.x + Math.sin(a) * d, t.z + Math.cos(a) * d, n)) break;
      }
    }
    this.taken.length = 0;
  }

  /** The cells of the face that it has left bare, and those of dry land lower down where it lies deep. */
  private cellsOf(s: Slide) {
    const { deep } = s.after(STEPS)!;
    const bare: number[] = [];
    const top: number[] = [];
    for (let c = 0; c < deep.length; c++) {
      if (s.slab[c] && deep[c] < 0.1) bare.push(c);
      else if (!s.slab[c] && deep[c] > 1 && s.flow.bed[c] > 1) top.push(c);
    }
    return { bare, top };
  }

  private scatter(s: Slide, cells: readonly number[], many: number) {
    const { host } = this;
    for (let i = 0, got = 0; i < TRIES && got < many && cells.length; i++) {
      const c = cells[Math.floor(host.rnd() * cells.length)];
      const x = s.x0 + ((c % SIDE) + 0.5) * CELL;
      const z = s.z0 + (Math.floor(c / SIDE) + 0.5) * CELL;
      if (host.inside(x, z, 30) && this.lay(WORTH[Math.floor(host.rnd() * WORTH.length)], x, z)) got++;
    }
  }

  /** Whether there was room for it there. */
  private lay(kind: Kind, x: number, z: number, n?: number) {
    const { host } = this;
    const y = groundAt(host.world, x, z);
    if (!fits(host.world, x, y + 0.02, z)) return false;
    host.lay(kind, [x, y, z], n);
    return true;
  }
}

// What hangs on the washing lines of the island. The breeze stirs it, and a plane going by whips it up.
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import { AGE, EACH, EAST, LONGEST, PHASE, SOUTH, STIR, calmness, grown, swing } from './hanging.ts';
import type { Pieces } from './pieces.ts';
import { MOST } from '../rules.ts';

const SPRING = { pull: 26, drag: 2.6, heavy: 1, most: 1.45 };
/** How near a plane is felt. */
const FELT = 26;
/** What is kept of a plane: where it is, and how it moves. */
const MOVER = 6;
/** Not seen for this long, in seconds, it is hung out again: it drops into place. */
const AGAIN = 1;

export class Pegged {
  private pieces: Pieces;
  private all: Float32Array;
  /** When each was last there. */
  private seen: Float32Array;
  /** Planes that stir the air this frame. */
  private movers = new Float32Array(MOST * MOVER);
  private n = 0;
  constructor(pieces: Pieces) {
    const pegs = land.strung().length * land.PEGS;
    this.pieces = pieces;
    this.all = new Float32Array(pegs * EACH);
    this.seen = new Float32Array(pegs).fill(-9);
  }
  begin() {
    this.n = 0;
  }
  goesBy({ x, y, z, yaw, pitch, v }: Drawn) {
    const { movers } = this;
    if (this.n >= MOST) return;
    const at = this.n++ * MOVER;
    movers[at] = x;
    movers[at + 1] = y;
    movers[at + 2] = z;
    movers[at + 3] = -Math.sin(yaw) * Math.cos(pitch) * v;
    movers[at + 4] = Math.sin(pitch) * v;
    movers[at + 5] = -Math.cos(yaw) * Math.cos(pitch) * v;
  }
  /** Draws one, by its number there. */
  put(i: number, now: number, dt: number) {
    const { all, seen, movers } = this;
    const { next } = this.pieces;
    const line = land.strung()[Math.floor(i / land.PEGS)];
    const peg = line.pegs[i % land.PEGS];
    const at = i * EACH;
    const calm = calmness();
    const step = Math.min(dt, LONGEST);
    if (now - seen[i] > AGAIN) {
      all.fill(0, at, at + EACH);
      all[at + PHASE] = i * 2.1;
      all[at + AGE] = seen[i] < 0 ? 1 : 0;
    }
    seen[i] = now;
    const gust =
      0.5 + 0.35 * Math.sin(now * 0.7 - peg.x * 0.021 - peg.z * 0.013) + 0.15 * Math.sin(now * 1.9 - peg.x * 0.05);
    let east = 0.34 * gust;
    let south = 0.2 * gust;
    let stir = 0;
    for (let k = 0; k < this.n * MOVER; k += MOVER) {
      const far = Math.hypot(movers[k] - peg.x, movers[k + 1] - peg.y, movers[k + 2] - peg.z);
      if (far >= FELT) continue;
      const felt = (1 - far / FELT) ** 2;
      stir += felt;
      east += movers[k + 3] * felt * 0.075;
      south += movers[k + 5] * felt * 0.075;
    }
    all[at + STIR] = Math.max(all[at + STIR] - step * 0.55, Math.min(1.5, stir * 2));
    swing(all, at, east, south, SPRING, step, calm);
    all[at + PHASE] += step * calm * (2.6 + gust * 1.6 + all[at + STIR] * 6);
    all[at + AGE] += dt;
    const cos = Math.cos(line.yaw);
    const sin = Math.sin(line.yaw);
    // The rope sags between its poles, and each hangs as it runs there.
    const along = (((i % land.PEGS) - (land.PEGS - 1) / 2) / (land.PEGS - 1)) * 1.6;
    next.kind = peg.kind;
    next.way = next.seed = i;
    next.x = peg.x;
    next.y = peg.y - 0.05;
    next.z = peg.z;
    next.yaw = line.yaw;
    next.pitch = 0;
    next.roll = Math.atan((2.8 * along) / 24);
    next.size = 2.7 * grown(all[at + AGE]);
    next.phase = all[at + PHASE];
    next.flap = (0.4 + 0.3 * gust + all[at + STIR] * 0.5) * (calm < 1 ? 0.6 : 1);
    next.right = all[at + EAST] * cos - all[at + SOUTH] * sin;
    next.forth = all[at + EAST] * sin + all[at + SOUTH] * cos;
    next.free = 0;
    this.pieces.put();
  }
}

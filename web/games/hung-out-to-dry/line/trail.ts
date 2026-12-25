// The line behind a plane, from the hook under its tail to the knot at its end, with all that hangs on it.
import { FULL } from '../rules.ts';
import { CRUISE } from '../physics.ts';
import type { Drawn } from '../flying/drawn.ts';
import { LAUNDRY } from './cloth.ts';
import { AGE, EACH, EAST, LONGEST, PHASE, SIDE, SOUTH, YAW, calmness, grown, swing } from './hanging.ts';
import type { Pieces } from './pieces.ts';
import type { Ropes } from './ropes.ts';
import { angle, clamp } from '../../../kit/math.ts';

/** What it is drawn with, and where it is seen from. */
type Gear = {
  cam: { x: number; y: number; z: number };
  pieces: Pieces;
  ropes: Ropes;
  knot: (x: number, y: number, z: number, yaw: number, size: number) => void;
};
/** How one is to be seen. */
export type Seen = {
  /** Your own is let shrink away between these two distances, where it nears the camera. */
  hide: readonly [number, number] | null;
  /** The plane is boosting. */
  fast: boolean;
  /** Which color piece `i` is, by any number, or less than 0 while it is still on its way there. */
  worn: (id: number, i: number, kind: number) => number;
};
/**
 * How far from facing whoever looks a piece may hang, along the line as it would, before it turns to them: for other
 * people's, and for your own, which you see from its end.
 */
const FACING = 0.72;
const FACING_OWN = 0.22;
/** How far behind the middle of a plane its hook is. */
const HOOK = 3.86;
/** Smaller than this there is nothing to see. */
const SPECK = 0.02;
/** Some of it is heavier than the rest, so that no two swing together. */
const SPRINGS = Array.from({ length: 5 }, (_, i) => ({ pull: 46, drag: 4.6, heavy: 1 + i * 0.09, most: 1.3 }));
/** How long a rope goes on cracking after it is cut, and into how many parts it bends. */
const CRACK = 0.55;
const BENDS = 9;

export class Trail {
  private gear: Gear;
  /** How each piece hangs (hanging.ts), and how many there were. */
  private all = new Float32Array(FULL * EACH);
  private n = 0;
  /** How far the rope is into its waving, and how long ago some of it came off. */
  private phase: number;
  private cut = CRACK;
  /** The frame it was last drawn in. */
  private stamp = 0;

  // ---- this frame ----
  /** How hard the air blows, how much of all this there is, and how far the rope is whipped about. */
  private air = 0;
  private calm = 1;
  private whip = 0;
  private sin = 0;
  private cos = 0;
  /** The end of the rope so far, and which way it runs there, toward the plane. */
  private x = 0;
  private y = 0;
  private z = 0;
  private tx = 0;
  private ty = 0;
  private tz = 0;
  /** How much of it is seen there. */
  private shows = 1;

  constructor(gear: Gear, id: number) {
    this.gear = gear;
    this.phase = id;
  }
  draw(id: number, plane: Drawn, kinds: string, seen: Seen, dt: number, stamp: number) {
    const n = Math.min(kinds.length, FULL);
    const step = Math.min(dt, LONGEST);
    // Away for a moment, or somewhere new: nothing is left of how it hung.
    if (this.stamp !== stamp - 1) {
      this.n = 0;
      this.cut = CRACK;
    }
    if (n < this.n) this.cut = 0;
    this.cut += dt;
    this.stamp = stamp;
    this.n = Math.min(this.n, n);
    this.hook(plane, step);
    for (let i = 0; i < n; i++) this.hang(i, n, id, plane.hang, +kinds[i], seen, step, dt);
    this.n = n;
    if (this.shows > SPECK) this.end(plane.yaw, n, seen.hide);
  }
  /** Where it starts. */
  private hook(plane: Drawn, step: number) {
    this.air = clamp(plane.v / CRUISE, 0, 1.7);
    this.calm = calmness();
    const { air, calm } = this;
    this.phase += step * calm * (4 + 3.6 * air * air);
    this.whip = (0.06 + 0.045 * air * air) * calm;
    this.sin = Math.sin(plane.yaw);
    this.cos = Math.cos(plane.yaw);
    const { sin, cos } = this;
    const level = Math.cos(plane.pitch);
    this.x = plane.x + sin * level * HOOK;
    this.y = plane.y - Math.sin(plane.pitch) * HOOK - 0.1;
    this.z = plane.z + cos * level * HOOK;
    this.tx = -sin * level;
    this.ty = Math.sin(plane.pitch);
    this.tz = -cos * level;
    this.shows = 1;
  }
  /** Piece `i` of `n`, and the rope to it. `hang` is where they all are. */
  private hang(i: number, n: number, id: number, hang: number[], kind: number, seen: Seen, step: number, dt: number) {
    const { all, air, calm, whip, phase, sin, cos } = this;
    const { cam } = this.gear;
    const { hide } = seen;
    const at = i * EACH;
    const o = 3 + i * 3;
    const color = seen.worn(id, i, kind);
    const wave = Math.sin(phase - i * 0.9) * whip;
    const x = hang[o] + cos * wave * 1.4;
    const y = hang[o + 1] + Math.sin(phase * 0.83 - i * 0.7 + 1) * whip * 1.4;
    const z = hang[o + 2] - sin * wave * 1.4;
    this.shows = hide ? clamp((Math.hypot(x - cam.x, y - cam.y, z - cam.z) - hide[0]) / (hide[1] - hide[0]), 0, 1) : 1;
    // Which way the line runs here, and how it bends.
    const from = i ? o - 3 : 0;
    const to = i < n - 1 ? o + 3 : o;
    const ax = hang[from] - hang[to];
    const ay = hang[from + 1] - hang[to + 1];
    const az = hang[from + 2] - hang[to + 2];
    const far = Math.hypot(ax, ay, az) || 1;
    const bx = i ? this.tx - ax / far : 0;
    const bz = i ? this.tz - az / far : 0;
    if (far > 0.01) {
      this.tx = ax / far;
      this.ty = ay / far;
      this.tz = az / far;
    }
    const { tx, ty, tz } = this;
    const along = Math.atan2(-tz, tx);
    const look = Math.atan2(cam.x - x, cam.z - z);
    // Blown back by the air and thrown out in turns.
    let east = -tx * 0.62 * air * air - bx * 7 * air;
    let south = -tz * 0.62 * air * air - bz * 7 * air;
    const soft = 1 / Math.sqrt(1 + (Math.hypot(east, south) / 1.05) ** 2);
    east *= soft;
    south *= soft;
    const fresh = i >= this.n;
    if (fresh) {
      all.fill(0, at, at + EACH);
      all[at + PHASE] = i * 1.3 + id;
      all[at + SIDE] = Math.abs(angle(look - along)) > Math.PI / 2 ? -1 : 1;
      all[at + YAW] = along;
      all[at + EAST] = east * 0.4;
      all[at + SOUTH] = south * 0.4;
    }
    const sway = Math.sin(phase * 0.31 + i * 1.7) * 0.07 * calm;
    const yaw = this.face(at, along, look, hide ? FACING_OWN : FACING, sway, fresh ? 1 : 1 - Math.exp(-step * 9));
    swing(all, at, east, south, SPRINGS[(i * 7 + kind) % SPRINGS.length], step);
    all[at + PHASE] += step * calm * (3 + 5.5 * air * air + (seen.fast ? 3 : 0));
    all[at + AGE] = color < 0 ? 1 : all[at + AGE] + dt;
    const { shows } = this;
    const size = 1.5 * shows * grown(all[at + AGE]);
    const up = Math.asin(clamp(ty, -1, 1)) * Math.cos(angle(yaw - along));
    if (shows > SPECK && color >= 0) {
      const { next } = this.gear.pieces;
      next.kind = kind;
      next.way = color;
      next.x = x;
      next.y = y;
      next.z = z;
      next.yaw = yaw;
      next.pitch = 0;
      next.roll = up;
      next.size = size;
      next.seed = i * 5 + kind;
      this.put(at, hide ? 0.4 : 1);
    }
    this.tie(i, x, y, z, yaw, up, LAUNDRY[kind].pins * size);
  }
  /**
   * Which way a piece faces. It lies along the line, but turns enough to show its face to whoever is looking, never its
   * edge. Whichever side is nearer will do. `room` is how far it may be from facing them, and `part` how much of the way
   * it turns now.
   */
  private face(at: number, along: number, look: number, room: number, sway: number, part: number) {
    const { all } = this;
    let off = angle(look - along - (all[at + SIDE] < 0 ? Math.PI : 0));
    if (Math.abs(off) > 1.75) {
      all[at + SIDE] *= -1;
      off = angle(off + Math.PI);
    }
    const turn = Math.abs(off) > room ? Math.sign(off) * (Math.abs(off) - room) : 0;
    const yaw = angle(all[at + YAW] + angle(along + turn + sway - all[at + YAW]) * part);
    all[at + YAW] = yaw;
    return yaw;
  }
  /** Draws a piece as it swings. It goes `sideways` that much of what it would. */
  private put(at: number, sideways: number) {
    const { all, air, calm } = this;
    const { pieces } = this.gear;
    const { next } = pieces;
    const cos = Math.cos(next.yaw);
    const sin = Math.sin(next.yaw);
    next.phase = all[at + PHASE];
    next.flap = (0.35 + 0.5 * air * air) * (calm < 1 ? 0.5 : 1);
    next.right = (all[at + EAST] * cos - all[at + SOUTH] * sin) * sideways;
    next.forth = all[at + EAST] * sin + all[at + SOUTH] * cos;
    next.free = 0;
    pieces.put();
  }
  /** The rope to a piece and behind it, from one of its pins, which are `hold` from its middle, to the other. */
  private tie(i: number, x: number, y: number, z: number, yaw: number, up: number, hold: number) {
    const { shows } = this;
    const { ropes } = this.gear;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const flat = hold * Math.cos(up);
    const rise = hold * Math.sin(up);
    if (shows > SPECK) {
      const thick = 0.03 + 0.022 * shows;
      ropes.from(this.x, this.y, this.z).to(x + cos * flat, y + rise, z - sin * flat, i ? 0.17 : 0.3, thick);
      ropes.from(x + cos * flat, y + rise, z - sin * flat).to(x - cos * flat, y - rise, z + sin * flat, 0.012, thick);
    }
    this.x = x - cos * flat;
    this.y = y - rise;
    this.z = z + sin * flat;
  }
  /** What is left over, a knot so nothing slips off, and two loose ends. */
  private end(yaw: number, n: number, hide: Seen['hide']) {
    const { shows, whip, phase } = this;
    const thick = 0.028 + 0.022 * shows;
    const side = Math.sin(phase * 1.1) * whip * 2;
    if (this.cut < CRACK) {
      if (!this.crack(thick, hide)) return;
    } else {
      this.loose(n, side, thick);
    }
    const { x, y, z, tx, ty, tz, sin, cos } = this;
    const { ropes, knot } = this.gear;
    knot(x, y, z, yaw + side, 1.1 * shows);
    for (const way of [-1, 1]) {
      const flutter = Math.sin(phase * 1.7 + way) * 0.12;
      ropes
        .from(x, y, z)
        .to(
          x - tx * 0.5 + cos * (way * 0.13 + flutter),
          y - ty * 0.5 - 0.1 + flutter * way,
          z - tz * 0.5 - sin * (way * 0.13 + flutter),
          -0.05 * way,
          thick * 0.9,
          thick * 0.35,
        );
    }
  }
  private loose(n: number, side: number, thick: number) {
    const { x, y, z, sin, cos } = this;
    const long = n ? 1.1 : 1.5;
    this.x = x - this.tx * long + cos * side;
    this.y = y - this.ty * long - 0.22 + Math.cos(this.phase * 0.9) * this.whip * 2;
    this.z = z - this.tz * long - sin * side;
    this.gear.ropes.from(x, y, z).to(this.x, this.y, this.z, 0.12, thick);
  }
  /** Just cut, it is longer, and cracks like a whip. False if it comes too near the camera to be seen to its end. */
  private crack(thick: number, hide: Seen['hide']) {
    const { x, y, z, sin, cos, calm } = this;
    const { cam, ropes } = this.gear;
    const left = 1 - this.cut / CRACK;
    for (let i = 1; i <= BENDS; i++) {
      const far = i / BENDS;
      const long = (1.2 + 6 * left ** 0.7) * far;
      const lash = Math.sin(far * 5.5 - this.cut * 27) * 1.9 * far * left * calm;
      const nx = x - this.tx * long + cos * lash * 0.4;
      const ny = y - this.ty * long + lash - 0.22 * far;
      const nz = z - this.tz * long - sin * lash * 0.4;
      if (hide && Math.hypot(nx - cam.x, ny - cam.y, nz - cam.z) < hide[0]) return false;
      ropes.from(this.x, this.y, this.z).to(nx, ny, nz, 0, thick);
      this.x = nx;
      this.y = ny;
      this.z = nz;
    }
    return true;
  }
}

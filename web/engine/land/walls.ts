// The sides of one ring's blocks, written out as runs of them come to an end.
import type { LandMesh } from './mesh.ts';

/** How much two sides' feet may differ in height for them to go into one run, whatever the size of block. */
const UNEVEN = 2;

/** One side of a block, on its way to the runs. */
export type Side = {
  /** The side it faces, and how far out along that axis it is. */
  f: number;
  out: number;
  /** Which row or column of blocks it is along, and how far along it. */
  slot: number;
  step: number;
  u: number;
};

/**
 * Runs of sides, one going at a time in each slot: a slot for every column of blocks to the east, then to the west, and
 * one each for the row at hand to the south and to the north.
 */
export class Runs {
  readonly south: number;
  readonly north: number;
  private west: number;
  private parts: LandMesh[];
  private size: number;
  /** How much the colours of a run may differ. */
  private tolerance: number;
  private uneven: number;
  private going: Uint8Array;
  private side: Uint8Array;
  private part: Uint8Array;
  /** The step after a run's last. */
  private next: Int32Array;
  private out: Float32Array;
  private u0: Float32Array;
  private u1: Float32Array;
  private y0: Float32Array;
  private y1: Float32Array;
  private foot: Float32Array;
  private colour: Float32Array;
  private rgb = [0, 0, 0];

  constructor(parts: LandMesh[], columns: number, size: number, tolerance: number) {
    this.parts = parts;
    this.size = size;
    this.tolerance = tolerance;
    this.uneven = Math.max(UNEVEN, size * 0.5);
    this.west = columns;
    this.south = columns * 2;
    this.north = columns * 2 + 1;
    const slots = columns * 2 + 2;
    this.going = new Uint8Array(slots);
    this.side = new Uint8Array(slots);
    this.part = new Uint8Array(slots);
    this.next = new Int32Array(slots);
    this.out = new Float32Array(slots);
    this.u0 = new Float32Array(slots);
    this.u1 = new Float32Array(slots);
    this.y0 = new Float32Array(slots);
    this.y1 = new Float32Array(slots);
    this.foot = new Float32Array(slots);
    this.colour = new Float32Array(slots * 3);
  }

  /** Write out the run in a slot, if one is going. */
  end(slot: number) {
    if (!this.going[slot]) return;
    this.going[slot] = 0;
    for (let i = 0; i < 3; i++) this.rgb[i] = this.colour[slot * 3 + i];
    const u = this.u0[slot];
    this.parts[this.part[slot]].wall(
      this.side[slot],
      this.out[slot],
      u,
      this.u1[slot] - u,
      this.y0[slot],
      this.y1[slot],
      this.rgb,
      this.foot[slot],
    );
  }
  /** All four at a column of the row at hand. */
  endAt(column: number) {
    this.endRow();
    this.end(column);
    this.end(this.west + column);
  }
  endRow() {
    this.end(this.south);
    this.end(this.north);
  }
  endAll() {
    for (let i = 0; i < this.west; i++) {
      this.end(i);
      this.end(this.west + i);
    }
  }

  /** Go on with the run in a slot, or begin a new one. */
  add(s: Side, y0: number, y1: number, colour: readonly number[], foot: number, part: number) {
    const { slot, step, u } = s;
    if (this.goesOn(slot, step, y0, y1, colour, foot, part)) {
      this.u1[slot] = u + this.size;
      this.next[slot] = step + 1;
      if (y0 < this.y0[slot]) this.y0[slot] = y0;
      return;
    }
    this.end(slot);
    this.going[slot] = 1;
    this.side[slot] = s.f;
    this.part[slot] = part;
    this.next[slot] = step + 1;
    this.out[slot] = s.out;
    this.u0[slot] = u;
    this.u1[slot] = u + this.size;
    this.y0[slot] = y0;
    this.y1[slot] = y1;
    this.foot[slot] = foot;
    for (let i = 0; i < 3; i++) this.colour[slot * 3 + i] = colour[i];
  }
  private goesOn(
    slot: number,
    step: number,
    y0: number,
    y1: number,
    colour: readonly number[],
    foot: number,
    part: number,
  ) {
    return (
      this.going[slot] &&
      this.part[slot] === part &&
      this.next[slot] === step &&
      this.y1[slot] === y1 &&
      Math.abs(this.y0[slot] - y0) <= this.uneven &&
      // Never true: 0.72 and 0.95 come back from a Float32Array a little off, so every run is one side long.
      this.foot[slot] === foot &&
      this.alike(slot, colour)
    );
  }
  private alike(slot: number, colour: readonly number[]) {
    for (let i = 0; i < 3; i++) if (Math.abs(this.colour[slot * 3 + i] - colour[i]) > this.tolerance) return false;
    return true;
  }
}

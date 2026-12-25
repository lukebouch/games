// A mesh being written, a quad at a time. It grows as it fills up.
import type { Baked } from './model.ts';
import { NX, NY, NZ } from './sides.ts';

type Bytes = Float32Array | Int8Array | Uint16Array | Uint8Array | Uint32Array;
export function copied<T extends Bytes>(from: T, to: T) {
  to.set(from);
  return to;
}

export class Mesh {
  /** How many vertices there are. */
  n = 0;
  pos: Float32Array;
  nor: Int8Array;
  col: Uint16Array;
  protected light: Uint8Array;
  protected idx: Uint32Array;
  protected indices = 0;
  /** How many vertices there is room for. */
  protected room: number;

  constructor(room: number) {
    this.room = room;
    this.pos = new Float32Array(room * 3);
    this.nor = new Int8Array(room * 4);
    this.col = new Uint16Array(room * 4);
    this.light = new Uint8Array(room * 4);
    this.idx = new Uint32Array(room * 2);
  }

  protected grow() {
    this.room *= 2;
    this.pos = copied(this.pos, new Float32Array(this.room * 3));
    this.nor = copied(this.nor, new Int8Array(this.room * 4));
    this.col = copied(this.col, new Uint16Array(this.room * 4));
    this.light = copied(this.light, new Uint8Array(this.room * 4));
    this.idx = copied(this.idx, new Uint32Array(this.room * 2));
  }

  /**
   * Four corners, in `at`, of side `f` of something, all but their light. It is split from its first corner to its
   * third, or from its second to its fourth. Returns the number of its first vertex.
   */
  protected corners(at: Float64Array, f: number, colour: readonly number[], splitsFirst: boolean) {
    if (this.n + 4 > this.room) this.grow();
    const first = this.n;
    this.n = first + 4;
    const { pos, nor, col, idx } = this;
    const nx = NX[f] * 127;
    const ny = NY[f] * 127;
    const nz = NZ[f] * 127;
    // Flecks can take a colour just past white.
    const red = (colour[0] > 1 ? 1 : colour[0]) * 65535;
    const green = (colour[1] > 1 ? 1 : colour[1]) * 65535;
    const blue = (colour[2] > 1 ? 1 : colour[2]) * 65535;
    for (let i = 0; i < 4; i++) {
      const p = (first + i) * 3;
      const o = (first + i) * 4;
      pos[p] = at[i * 3];
      pos[p + 1] = at[i * 3 + 1];
      pos[p + 2] = at[i * 3 + 2];
      nor[o] = nx;
      nor[o + 1] = ny;
      nor[o + 2] = nz;
      col[o] = red;
      col[o + 1] = green;
      col[o + 2] = blue;
      col[o + 3] = 65535;
    }
    const k = this.indices;
    this.indices = k + 6;
    const from = splitsFirst ? 0 : 1;
    idx[k] = first + from;
    idx[k + 1] = first + from + 1;
    idx[k + 2] = first + from + 2;
    idx[k + 3] = first + from;
    idx[k + 4] = first + from + 2;
    idx[k + 5] = first + ((from + 3) & 3);
    return first;
  }

  /** The first `length` of a buffer. A mesh that came out much smaller than its room is copied, so the room can go. */
  protected part<T extends Bytes>(all: T, length: number) {
    return (this.n * 5 < this.room * 2 ? all.slice(0, length) : all.subarray(0, length)) as T;
  }
  done(): Baked {
    const { n } = this;
    return {
      pos: this.part(this.pos, n * 3),
      nor: this.part(this.nor, n * 4),
      col: this.part(this.col, n * 4),
      light: this.part(this.light, n * 4),
      idx: this.part(this.idx, this.indices),
    };
  }
}

// A mesh being written, a quad at a time. It grows as it fills up.
import type { Baked } from './model.ts';
import { splitsFirst } from './packed.ts';
import { NX, NY, NZ } from './sides.ts';

type Bytes = Float32Array | Int8Array | Uint16Array | Uint8Array | Uint32Array;
function copied<T extends Bytes>(from: T, to: T) {
  to.set(from);
  return to;
}

export class MeshOut {
  /** How many vertices there are. */
  n = 0;
  pos: Float32Array;
  nor: Int8Array;
  col: Uint16Array;
  private light: Uint8Array;
  private bounce: Uint8Array;
  private idx: Uint32Array;
  private indices = 0;
  private room: number;

  constructor(room: number) {
    this.room = room;
    this.pos = new Float32Array(room * 3);
    this.nor = new Int8Array(room * 4);
    this.col = new Uint16Array(room * 4);
    this.light = new Uint8Array(room * 4);
    this.bounce = new Uint8Array(room * 4);
    this.idx = new Uint32Array(room * 2);
  }

  private grow() {
    this.room *= 2;
    this.pos = copied(this.pos, new Float32Array(this.room * 3));
    this.nor = copied(this.nor, new Int8Array(this.room * 4));
    this.col = copied(this.col, new Uint16Array(this.room * 4));
    this.light = copied(this.light, new Uint8Array(this.room * 4));
    this.bounce = copied(this.bounce, new Uint8Array(this.room * 4));
    this.idx = copied(this.idx, new Uint32Array(this.room * 2));
  }

  /** Four corners, in `at`, of side `f` of something, with the light and the bounced light at each. */
  quad(at: Float64Array, f: number, colour: readonly number[], lights: number[], bounces: number[]) {
    if (this.n + 4 > this.room) this.grow();
    const first = this.n;
    this.n = first + 4;
    const { pos, nor, col, light, bounce, idx } = this;
    const nx = NX[f] * 127;
    const ny = NY[f] * 127;
    const nz = NZ[f] * 127;
    const red = colour[0] * 65535;
    const green = colour[1] * 65535;
    const blue = colour[2] * 65535;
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
      const l = lights[i];
      light[o] = l & 255;
      light[o + 1] = (l >> 8) & 255;
      light[o + 2] = (l >> 16) & 255;
      light[o + 3] = l >>> 24;
      const b = bounces[i];
      bounce[o] = b & 255;
      bounce[o + 1] = (b >> 8) & 255;
      bounce[o + 2] = (b >> 16) & 255;
    }
    const k = this.indices;
    this.indices = k + 6;
    const from = splitsFirst(lights[0], lights[1], lights[2], lights[3]) ? 0 : 1;
    idx[k] = first + from;
    idx[k + 1] = first + from + 1;
    idx[k + 2] = first + from + 2;
    idx[k + 3] = first + from;
    idx[k + 4] = first + from + 2;
    idx[k + 5] = first + ((from + 3) & 3);
  }

  done(): Baked {
    const { n } = this;
    // Copy a mesh that came out much smaller than its room, so that the room can go.
    const part = <T extends Bytes>(all: T, length: number) =>
      (n * 5 < this.room * 2 ? all.slice(0, length) : all.subarray(0, length)) as T;
    return {
      pos: part(this.pos, n * 3),
      nor: part(this.nor, n * 4),
      col: part(this.col, n * 4),
      light: part(this.light, n * 4),
      bounce: part(this.bounce, n * 4),
      idx: part(this.idx, this.indices),
    };
  }
}

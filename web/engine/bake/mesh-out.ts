// A mesh of the map itself, with lamps' light and bounced light at every corner.
import { Mesh, copied } from './mesh.ts';
import type { Baked } from './model.ts';
import { splitsFirst } from './packed.ts';

export class MeshOut extends Mesh {
  private bounce: Uint8Array;

  constructor(room: number) {
    super(room);
    this.bounce = new Uint8Array(room * 4);
  }

  protected override grow() {
    super.grow();
    this.bounce = copied(this.bounce, new Uint8Array(this.room * 4));
  }

  /** Four corners, in `at`, of side `f` of something, with the light and the bounced light at each. */
  quad(at: Float64Array, f: number, colour: readonly number[], lights: number[], bounces: number[]) {
    const first = this.corners(at, f, colour, splitsFirst(lights[0], lights[1], lights[2], lights[3]));
    const { light, bounce } = this;
    for (let i = 0; i < 4; i++) {
      const o = (first + i) * 4;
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
  }

  override done(): Baked {
    return { ...super.done(), bounce: this.part(this.bounce, this.n * 4) };
  }
}

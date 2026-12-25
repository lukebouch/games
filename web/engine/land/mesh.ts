// A mesh of the country, lit by nothing but daylight.
import { Mesh } from '../bake/mesh.ts';
import { DOWN, UP } from '../bake/sides.ts';

type Rgb = readonly number[];
/** By the middle of its underside. `glow` is lit from within, like a window at night. */
export type Cuboid = { w: number; h: number; d: number; x: number; y: number; z: number; glow?: boolean };

/** Daylight at the top and the foot of what stands on the ground, and under what does not. */
const OPEN = [1, 1, 1, 1];
const FOOT = 0.82;
const UNDER = [0.6, 0.6, 0.6, 0.6];
/** The light of what shines by itself, as `light` in the bake has it (bake/model.ts). */
const GLOW = 204;

/** The corners and their light on the way to `quad`, so that each does not need an array of its own. */
const at = new Float64Array(12);
const sideLight = [0, 0, 1, 1];
function corner(i: number, x: number, y: number, z: number) {
  at[i * 3] = x;
  at[i * 3 + 1] = y;
  at[i * 3 + 2] = z;
}

export class LandMesh extends Mesh {
  constructor() {
    super(512);
  }

  private quad(f: number, colour: Rgb, lights: number[], glow: boolean) {
    const first = this.corners(at, f, colour, lights[0] + lights[2] >= lights[1] + lights[3]);
    const { light } = this;
    for (let i = 0; i < 4; i++) {
      const o = (first + i) * 4;
      if (glow) light[o] = light[o + 1] = light[o + 2] = GLOW;
      else light[o + 3] = lights[i] * 255;
    }
  }

  /** A level top. Its lights are at (x0, z0), (x0, z1), (x1, z1) and (x1, z0). */
  top(x0: number, z0: number, x1: number, z1: number, y: number, colour: Rgb, lights = OPEN, glow = false) {
    corner(0, x0, y, z0);
    corner(1, x0, y, z1);
    corner(2, x1, y, z1);
    corner(3, x1, y, z0);
    this.quad(UP, colour, lights, glow);
  }
  /** A side facing `f`, `out` along its axis, and from `u` on for `long` along the other, with light `foot` at its foot. */
  wall(
    f: number,
    out: number,
    u: number,
    long: number,
    y0: number,
    y1: number,
    colour: Rgb,
    foot: number,
    glow = false,
  ) {
    // Which of its ends comes first, for it to face the right way.
    const ahead = f === 1 || f === 4;
    const a = ahead ? u : u + long;
    const b = ahead ? u + long : u;
    if (f < UP) {
      corner(0, out, y0, a);
      corner(1, out, y0, b);
      corner(2, out, y1, b);
      corner(3, out, y1, a);
    } else {
      corner(0, a, y0, out);
      corner(1, b, y0, out);
      corner(2, b, y1, out);
      corner(3, a, y1, out);
    }
    sideLight[0] = sideLight[1] = foot;
    this.quad(f, colour, sideLight, glow);
  }
  /** With its underside, if that can be seen from below. Without the sides that look away from the middle past `bound`. */
  box({ w, h, d, x, y, z, glow }: Cuboid, colour: Rgb, under: boolean, bound: number) {
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    const top = y + h;
    this.top(x0, z0, x1, z1, top, colour, OPEN, glow);
    if (x1 <= bound) this.wall(0, x1, z0, d, y, top, colour, FOOT, glow);
    if (x0 >= -bound) this.wall(1, x0, z0, d, y, top, colour, FOOT, glow);
    if (z1 <= bound) this.wall(4, z1, x0, w, y, top, colour, FOOT, glow);
    if (z0 >= -bound) this.wall(5, z0, x0, w, y, top, colour, FOOT, glow);
    if (!under) return;
    corner(0, x0, y, z0);
    corner(1, x1, y, z0);
    corner(2, x1, y, z1);
    corner(3, x0, y, z1);
    this.quad(DOWN, colour, UNDER, false);
  }

  /** Let the wind take what has been drawn from vertex `from` on, more the higher it is over `foot`. */
  sway(from: number, foot: number) {
    for (let i = from; i < this.n; i++)
      this.col[i * 4 + 3] = 65535 * (1 - Math.min(1, (this.pos[i * 3 + 1] - foot) / 8));
  }
}

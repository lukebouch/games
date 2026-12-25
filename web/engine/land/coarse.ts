// A coarse copy of the land's heights, to tell what lies in the shadow of a hill.
import type { Country } from './country.ts';

/** How dark it is there. */
const SHADE = 0.62;
/** Where nothing is known, so nothing casts a shadow. */
const NOWHERE = -99;

export class Coarse {
  /** How many points there are in a row, each `size` from the next. */
  readonly nx: number;
  readonly heights: Float32Array;
  private nz: number;
  private size: number;
  /** Where the first point is, either way from the middle. */
  private x0: number;
  private z0: number;
  private highest = NOWHERE;
  /** The way to the sun, per metre along the ground. */
  private sunX: number;
  private sunZ: number;
  private sunUp: number;
  private flat: boolean;

  /**
   * Out to `reachX` and `reachZ` from the middle. A `quick` one is made of middles of the outermost ring's blocks,
   * which can then be read off it.
   */
  constructor(country: Country, sun: readonly number[], reachX: number, reachZ: number, quick: boolean) {
    const along = Math.hypot(sun[0], sun[2]);
    this.sunX = sun[0] / along;
    this.sunZ = sun[2] / along;
    this.sunUp = sun[1] / along;
    this.size = quick ? 16 : 8;
    this.x0 = quick ? reachX + this.size / 2 : reachX;
    this.z0 = quick ? reachZ + this.size / 2 : reachZ;
    this.nx = Math.ceil((reachX * 2) / this.size) + 2;
    this.nz = Math.ceil((reachZ * 2) / this.size) + 2;
    this.heights = new Float32Array(this.nx * this.nz);
    this.fill(country, quick ? 2 : 4);
    this.flat = country.ground.base === 'city' || this.highest < country.ground.water + 2;
  }
  private fill(country: Country, detail: number) {
    for (let k = 0; k < this.nz; k++) {
      const z = k * this.size - this.z0;
      for (let i = 0; i < this.nx; i++) {
        const h = country.height(i * this.size - this.x0, z, detail);
        this.heights[k * this.nx + i] = h;
        if (h > this.highest) this.highest = h;
      }
    }
  }

  /** Roughly how high the land is. */
  at(x: number, z: number) {
    const i = Math.round((x + this.x0) / this.size);
    const k = Math.round((z + this.z0) / this.size);
    return i < 0 || k < 0 || i >= this.nx || k >= this.nz ? NOWHERE : this.heights[k * this.nx + i];
  }
  /** Roughly how much it falls, both ways, over 16 m. */
  fall(x: number, z: number) {
    return Math.abs(this.at(x + 8, z) - this.at(x - 8, z)) + Math.abs(this.at(x, z + 8) - this.at(x, z - 8));
  }
  /** How much of the sun gets to a point: all of it, or less behind a hill. */
  sunlight(x: number, y: number, z: number) {
    if (this.flat || y + 10 * this.sunUp + 1 > this.highest) return 1;
    for (let t = 10; t < 130; t += t < 40 ? 8 : 18) {
      if (this.at(x + this.sunX * t, z + this.sunZ * t) > y + this.sunUp * t + 1) return SHADE;
    }
    return 1;
  }
}

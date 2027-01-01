// How much light reaches a point on a surface: from the sky, from lamps, and thrown back by what is near.
import { rgb } from '../../kit/three/color.ts';
import { groundColour } from '../land/ground-colour.ts';
import { TURF, type Box, type World } from '../world.ts';
import { castAny, castNearest, hit, Ray } from './casts.ts';
import { cellOf, gridOf, insideGrid, type BakeGrid } from './grid.ts';
import { stir } from './hash.ts';
import { lampGridOf, lamplight, type LampGrid } from './light.ts';
import { packLight } from './packed.ts';
import type { Quality } from './quality.ts';
import type { FaceRay } from './rays.ts';
import { ShadeCache } from './shade-cache.ts';
import { DOWN, NX, NY, NZ, UP } from './sides.ts';

/** Light is taken this far off the surface. */
const OFF = 0.03;
/** Something nearer than this shades a face. */
const REACH = 1.5;
/** The weight of the ray a quick bake doesn't send to the ground from an upright face, and how much it slants. */
const DOWN_WEIGHT = 0.69397;
const DOWN_SLANT = 1.389;
/** How many spots are remembered as in the sun or not. */
const SUN_SLOTS = 65536;
const SHADED = 1;
const SUNLIT = 2;

/** Spots 43 cm across and 67 cm high share their light, on each side. */
const quickKey = (x: number, y: number, z: number, f: number) =>
  ((Math.round(x * 2.3) + 512) & 1023) |
  (((Math.round(y * 1.5) + 64) & 511) << 10) |
  (((Math.round(z * 2.3) + 512) & 1023) << 19) |
  (f << 29);
/** Spots of 5 cm. */
const fineKey = (x: number, y: number, z: number, f: number) =>
  (((Math.round(x * 20) + 4096) * 4096 + Math.round(y * 20) + 1024) * 8192 + Math.round(z * 20) + 4096) * 6 + f;

export class Shader {
  /** All the light worked out so far, packed. `shade` answers with a place in these. */
  light: Uint32Array;
  bounce: Uint32Array;
  private count = 0;

  /** The colour of the top of each cell of ground, as far as they are known. */
  readonly tops: (readonly number[])[];
  private readonly grid: BakeGrid;
  readonly lamps: LampGrid;
  /** Whether sunlight is thrown back: not at night. */
  readonly sunny: boolean;
  private readonly groundRgb: readonly number[];

  private readonly quickCache: ShadeCache;
  private readonly fineCache = new Map<number, number>();
  private readonly sunKeys = new Int32Array(SUN_SLOTS);
  private readonly sunSeen = new Uint8Array(SUN_SLOTS);
  private readonly toSun: Ray;

  // What the rays of one point have found so far.
  private red = 0.5;
  private green = 0.5;
  private blue = 0.5;
  /** How much is close by, out of `weight`. */
  private close = 0.5;
  private weight = 0.5;
  private readonly w: World;
  private readonly quality: Quality;

  constructor(w: World, quality: Quality) {
    this.w = w;
    this.quality = quality;
    this.grid = gridOf(w);
    this.lamps = lampGridOf(w);
    this.sunny = !w.lamps.some(l => l.night);
    this.groundRgb = rgb(w.palette.ground);
    this.tops = new Array<readonly number[]>(w.w * w.d);
    const [x, y, z] = w.sun;
    this.toSun = new Ray().along(x, y, z, quality.sunFar);
    // Room for all of it from the start, as whatever is outgrown is left behind for the page to tidy up.
    const expected = w.boxes.length * 6 + ((w.w * w.d) >> 1);
    let slots = 1 << 15;
    while (slots < expected && slots < 1 << 21) slots <<= 1;
    this.quickCache = new ShadeCache(quality.quick ? slots * 2 : 1);
    this.light = new Uint32Array(slots);
    this.bounce = new Uint32Array(slots);
  }

  /** Keep light, and say where. */
  keep(light: number, bounce: number): number {
    const at = this.count++;
    if (at === this.light.length) {
      const [lights, bounces] = [this.light, this.bounce];
      this.light = new Uint32Array(at * 2);
      this.light.set(lights);
      this.bounce = new Uint32Array(at * 2);
      this.bounce.set(bounces);
    }
    this.light[at] = light;
    this.bounce[at] = bounce;
    return at;
  }

  /**
   * The light at a point on side `f`, part of a surface whose middle is at `mx`, `my`, `mz`. Taken a little in from the
   * edge, and further in where that is inside something.
   */
  shade(x: number, y: number, z: number, f: number, mx: number, my: number, mz: number): number {
    const { quick } = this.quality;
    const sx = x + NX[f] * OFF;
    const sy = y + NY[f] * OFF;
    const sz = z + NZ[f] * OFF;
    const dx = mx - x;
    const dy = my - y;
    const dz = mz - z;
    let px = sx;
    let py = sy;
    let pz = sz;
    const d2 = dx * dx + dy * dy + dz * dz;
    const fromMiddle = d2 > 1e-12 ? Math.sqrt(d2) : 0;
    if (fromMiddle > 0) {
      const t = 0.02 / fromMiddle < 1 ? 0.02 / fromMiddle : 1;
      px += dx * t;
      py += dy * t;
      pz += dz * t;
    }
    let key = 0;
    if (quick) {
      key = quickKey(px, py, pz, f);
      const known = this.quickCache.get(key);
      if (known >= 0) return known;
    }
    if (fromMiddle > 0 && insideGrid(this.grid, px, py, pz)) {
      for (let i = 1; i <= 4; i++) {
        const t = (i * 0.13) / fromMiddle < 0.9 ? (i * 0.13) / fromMiddle : 0.9;
        px = sx + dx * t;
        py = sy + dy * t;
        pz = sz + dz * t;
        if (!insideGrid(this.grid, px, py, pz)) break;
      }
      if (quick) {
        key = quickKey(px, py, pz, f);
        const known = this.quickCache.get(key);
        if (known >= 0) return known;
      }
    }
    if (quick) {
      const at = this.gather(px, py, pz, f);
      this.quickCache.add(key, at);
      return at;
    }
    const fine = fineKey(px, py, pz, f);
    const known = this.fineCache.get(fine);
    if (known !== undefined) return known;
    const at = this.gather(px, py, pz, f);
    this.fineCache.set(fine, at);
    return at;
  }

  private gather(x: number, y: number, z: number, f: number): number {
    const { grid: g, quality } = this;
    const lit = lamplight(this.lamps, g, x, y, z, f);
    if (f === UP && this.underOpenSky(x, y, z)) return this.keep(packLight(lit[0], lit[1], lit[2], 1), 0);

    this.red = this.green = this.blue = this.close = this.weight = 0;
    const { rays, skyRays } = quality.rays[f];
    const overFar = 1 / quality.far;
    let sky = 0;
    for (let i = 0; i < rays.length; i++) {
      const { ray, weight, sky: looksUp } = rays[i];
      this.weight += weight;
      if (!castNearest(g, ray.from(x, y, z))) {
        if (looksUp) sky += 1;
        continue;
      }
      if (looksUp) sky += hit.dist * overFar * (hit.box < 0 && f === DOWN ? 1 : 0.55);
      if (hit.dist < REACH) this.close += weight * this.closeness(hit.dist);
      if (this.sunny && hit.dist < quality.bounceFar) this.addBounce(rays[i]);
    }
    if (quality.quick && f !== UP && f !== DOWN) this.addGroundBelow(x, y, z);

    const shut = Math.max(0.32, 1 - (1.08 * this.close) / this.weight);
    const open = sky / skyRays;
    const day = 0.26 + 0.74 * (quality.quick ? Math.sqrt(open) * (0.78 + 0.22 * open) : Math.pow(open, 0.65));
    const share = 1 / quality.bounceRays;
    return this.keep(
      packLight(lit[0] * shut, lit[1] * shut, lit[2] * shut, day * shut),
      this.sunny ? packLight(this.red * share, this.green * share, this.blue * share, 0) : 0,
    );
  }
  /** Whether nothing within reach of an upward face's rays is any higher than it. */
  private underOpenSky(x: number, y: number, z: number) {
    const { grid: g } = this;
    const cell = cellOf(g, x, z);
    if (cell < 0) return false;
    const i = Math.floor(x + g.hw);
    const k = Math.floor(z + g.hd);
    if (this.quality.quick) return y >= g.block4ReachY[(k >> 2) * g.bw4 + (i >> 2)];
    return y >= g.blockReachY[(k >> 3) * g.bw + (i >> 3)];
  }
  /** How much something at this distance shades a face. The quick curve follows the other without `pow`. */
  private closeness(distance: number) {
    const u = 1 - distance * (1 / REACH);
    return this.quality.quick ? Math.sqrt(u) * (0.7 + 0.3 * u) : Math.pow(u, 0.7);
  }

  /** Add the light thrown back by what a ray has just hit. */
  private addBounce({ ray }: FaceRay) {
    const { dist, box, axis, sign } = hit;
    const nx = axis === 0 ? sign : 0;
    const ny = axis === 1 ? sign : 0;
    const nz = axis === 2 ? sign : 0;
    const x = ray.ox + ray.dx * dist;
    const y = ray.oy + ray.dy * dist;
    const z = ray.oz + ray.dz * dist;
    const facing = nx * this.toSun.dx + ny * this.toSun.dy + nz * this.toSun.dz;
    const sun = facing > 0 && this.inSun(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02) ? facing : 0;
    const fromSky = ny > 0 ? 0.9 : ny < 0 ? 0.3 : 0.6;
    const { bounceFar } = this.quality;
    const strength = (1.18 * sun + 0.62 * fromSky) * (1 - dist * dist * (1 / (bounceFar * bounceFar)));
    if (box >= 0) {
      const { boxCol } = this.grid;
      this.red += boxCol[box * 3] * strength;
      this.green += boxCol[box * 3 + 1] * strength;
      this.blue += boxCol[box * 3 + 2] * strength;
    } else this.addColour(this.groundAt(x - nx * 0.01, y, z - nz * 0.01, ny > 0), strength);
  }
  private addColour(colour: readonly number[], strength: number) {
    this.red += colour[0] * strength;
    this.green += colour[1] * strength;
    this.blue += colour[2] * strength;
  }
  /** The colour of the ground at a point on its top or on one of its sides. */
  private groundAt(x: number, y: number, z: number, onTop: boolean): readonly number[] {
    const cell = cellOf(this.grid, x, z);
    if (cell < 0) return this.groundRgb;
    const { h, cap, soil, turf } = this.w.terrain;
    if (onTop) return this.tops[cell] ?? groundColour(cap[cell], this.w.backdrop.ground);
    return rgb(turf?.[cell] && y > h[cell] - TURF ? turf[cell] : soil[cell]);
  }
  /** Whether the sun reaches a point, for all to come within the same couple of metres. */
  private inSun(x: number, y: number, z: number) {
    const { sunSpots } = this.quality;
    const key =
      ((Math.round(x * sunSpots) + 512) & 1023) |
      (((Math.round(y * sunSpots) + 64) & 511) << 10) |
      (((Math.round(z * sunSpots) + 512) & 1023) << 19);
    const slot = stir(key) & (SUN_SLOTS - 1);
    let seen = this.sunKeys[slot] === key ? this.sunSeen[slot] : 0;
    if (seen === 0) {
      seen = castAny(this.grid, this.toSun.from(x, y, z)) ? SHADED : SUNLIT;
      this.sunKeys[slot] = key;
      this.sunSeen[slot] = seen;
    }
    return seen === SUNLIT;
  }
  /** Stands in for a ray from an upright face down to the ground, which a quick bake doesn't trace. */
  private addGroundBelow(x: number, y: number, z: number) {
    this.weight += DOWN_WEIGHT;
    const cell = cellOf(this.grid, x, z);
    const above = y - (cell >= 0 ? this.grid.h[cell] : 0);
    if (above <= 0) return;
    const distance = above * DOWN_SLANT;
    if (distance < REACH) this.close += DOWN_WEIGHT * this.closeness(distance);
    const { bounceFar } = this.quality;
    if (!this.sunny || distance >= bounceFar) return;
    const strength = (0.7 * this.toSun.dy + 0.56) * (1 - distance * distance * (1 / (bounceFar * bounceFar)));
    this.addColour(this.tops[cell] ?? this.groundRgb, strength);
  }

  /** One light for a whole small box, taken on top of it or on the first side of it that isn't inside something. */
  shadeProp(b: Box): number {
    const { grid: g } = this;
    let x = (b.x0 + b.x1) * 0.5;
    let y = (b.y0 + b.y1) * 0.5;
    let z = (b.z0 + b.z1) * 0.5;
    let f = UP;
    if (insideGrid(g, x, y + OFF, z)) {
      if (!insideGrid(g, x, b.y1 + OFF, z)) y = b.y1;
      else if (!insideGrid(g, b.x1 + OFF, y, z)) {
        x = b.x1;
        f = 0;
      } else if (!insideGrid(g, b.x0 - OFF, y, z)) {
        x = b.x0;
        f = 1;
      } else if (!insideGrid(g, x, y, b.z1 + OFF)) {
        z = b.z1;
        f = 4;
      } else {
        z = b.z0;
        f = 5;
      }
    }
    if (this.quality.quick) {
      // To the nearest metre, so that dense clusters of slats and bars share their light.
      const qx = Math.round(x);
      const qy = Math.round(y);
      const qz = Math.round(z);
      if (!insideGrid(g, qx + NX[f] * OFF, qy + NY[f] * OFF, qz + NZ[f] * OFF)) {
        x = qx;
        y = qy;
        z = qz;
      }
    }
    return this.shade(x, y, z, f, x, y, z);
  }
}

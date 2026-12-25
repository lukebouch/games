// The colours of the country.
import { rgb } from '../../kit/three/color.ts';
import { C, hash } from '../kit.ts';
import type { Country } from './country.ts';
import { offCourse, outside, roadReach, rowAt, within, type Kind } from './features.ts';
import { groundColour } from './ground-colour.ts';
import { fbm, noise, smooth } from './noise.ts';
import { STRATA } from './site.ts';

type Rgb = readonly number[];
const STRATA_RGB = STRATA.map(rgb);
/** Laid over the strata on top, where the dust settles. */
const DUST = rgb('#e0ab74');
const SNOW = [rgb('#f2f7ff'), rgb('#dfe9f6')] as const;

/** Where bare rock and snow begin, give or take half of `RAGGED`. */
const HEIGHTS = { alpine: { rock: 46, snow: 66 }, others: { rock: 66, snow: 92 } };
const RAGGED = 34;

function copy(from: Rgb, out: number[]) {
  out[0] = from[0];
  out[1] = from[1];
  out[2] = from[2];
}
function mix(a: Rgb, b: Rgb, t: number, out: number[]) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

/** The colours go into the caller's own array, as there is one for every block to the horizon. */
export class Dyes {
  private country: Country;
  private roads: Kind<'road'>[];
  private crops: Kind<'crops'>[];
  private floor: Rgb;
  private shore: Rgb;
  private rock: readonly [Rgb, Rgb];
  private field: Rgb;

  constructor(country: Country, field: readonly [string, string]) {
    const { ground, features } = country;
    this.country = country;
    this.roads = features.filter(f => f.kind === 'road');
    this.crops = features.filter(f => f.kind === 'crops');
    this.floor = rgb(ground.floor ?? C.grass);
    this.shore = rgb(ground.shore);
    this.rock = [rgb(ground.rock), rgb(ground.rock2)];
    this.field = groundColour(field[0], field);
  }

  /** The colour of the road there, or else of the crops. */
  private laid(x: number, z: number, h: number, off: number): Rgb | null {
    const { water } = this.country.ground;
    if (h <= water) return null;
    for (let i = this.roads.length - 1; i >= 0; i--) {
      const f = this.roads[i];
      if (!outside(f, x, z) && offCourse(f, x, z) < roadReach(f, off)) return f.roadRgb!;
    }
    if (h <= water + 0.5) return null;
    for (let i = this.crops.length - 1; i >= 0; i--) {
      const f = this.crops[i];
      if (!outside(f, x, z) && within(f, x, z, 0)) return f.cropRgb![rowAt(f, x, z)];
    }
    return null;
  }

  /**
   * The top of a block `h` high, which stands `drop` above the lowest next to it. `coarse` ones are too far off for
   * the snow line to be drawn finely.
   */
  top(x: number, z: number, h: number, drop: number, slope: number, out: number[], coarse = false) {
    const off = this.country.out(x, z);
    const laid = this.laid(x, z, h, off);
    if (laid) {
      copy(laid, out);
      return;
    }
    const fleck = hash(Math.floor(x / 4), Math.floor(z / 4), 7);
    const grown = !this.bare(x, z, h, drop, slope, fleck, coarse, out);
    if (grown) copy(this.floor, out);
    // Into the colour of the map's own field, close to the fence.
    if (h > this.country.ground.water + 0.4 && h < 6) mix(out, this.field, 1 - smooth(6, 34, off), out);
    if (grown) return;
    const shade = 0.96 + 0.08 * fleck;
    out[0] *= shade;
    out[1] *= shade;
    out[2] *= shade;
  }
  /** Sand, rock or snow, where nothing grows. False where something does. */
  private bare(
    x: number,
    z: number,
    h: number,
    drop: number,
    slope: number,
    fleck: number,
    coarse: boolean,
    out: number[],
  ) {
    const { base, water, seed } = this.country.ground;
    if (h <= water + (base === 'coast' ? 2.3 : 0.4)) {
      copy(this.shore, out);
      return true;
    }
    if (base === 'canyon') {
      if (h <= 3) return false;
      const layer = STRATA_RGB[Math.floor(h / 3) % 6];
      for (let i = 0; i < 3; i++) out[i] = (layer[i] + DUST[i]) * 0.5;
      return true;
    }
    const { rock, snow } = base === 'alpine' ? HEIGHTS.alpine : HEIGHTS.others;
    const high = h > rock - RAGGED / 2;
    const steep = slope > 1.15 && drop > 3;
    if (!high && !steep) return false;
    let ragged = -20;
    if (high) {
      const wobble = coarse ? noise(x / 34, z / 34, seed + 20) : fbm(x / 34, z / 34, seed + 20, 3);
      ragged = (wobble - 0.5) * RAGGED;
    }
    if (base !== 'coast' && h + ragged > snow && slope < 2.2 + (h - snow) / 40) {
      mix(SNOW[0], SNOW[1], fleck, out);
      return true;
    }
    if (h + ragged <= rock && !steep) return false;
    mix(this.rock[0], this.rock[1], fleck, out);
    return true;
  }

  /** The side of a block, at height `y` of a side `drop` high, below a top of the colour `top`. */
  side(y: number, top: Rgb, drop: number, size: number, x: number, z: number, out: number[]) {
    if (this.country.ground.base === 'canyon') {
      const layer = Math.floor((y + 60 + noise(x / 50, z / 50, 3) * 3) / 3) % 6;
      copy(STRATA_RGB[(layer + 6) % 6], out);
      return;
    }
    const snowy = top[0] > 0.7 && top[2] > 0.85;
    if (!snowy && drop > cliff(size)) {
      mix(this.rock[0], this.rock[1], hash(Math.floor(x / size), Math.floor(y / 3), 3), out);
      return;
    }
    out[0] = top[0] * (snowy ? 0.86 : 0.84);
    out[1] = top[1] * (snowy ? 0.9 : 0.84);
    out[2] = top[2] * (snowy ? 0.95 : 0.84);
  }
}
/** How high a side of a block of a size has to be to show bare rock. */
function cliff(size: number) {
  if (size < 4) return 2.1;
  if (size < 8) return 3.1;
  return size < 16 ? 7 : 13;
}

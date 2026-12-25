// What a plane low over the sea leaves behind it: the water is blown apart, and lower still it is thrown up.
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Puffs } from './puffs.ts';
import { DROP } from './scraps.ts';
import type { Strokes } from './strokes.ts';
import { clamp, lerp } from '../../../kit/math.ts';

export const FOAM = '#f0dfe8';
/** How many places it is kept for, and what is kept of each. */
const MOST = 40;
const SIZE = 4;
const X = 0;
const Z = 1;
const AGE = 2;
/** How low the plane was: 0 is too high for any of it, and 1 right over the water. */
const LOW = 3;
/** Seconds the foam lasts. */
const LASTS = 1.5;
/** Lower than this, water is thrown up too. */
const THROWN = 0.72;
/**
 * A sheet of water with foam breaking over it, both in lumps of every size that stay where they were thrown up, and
 * rise and sink one after another.
 */
const SHEETS = [
  { high: 1.2, out: 1.16, often: 1.5, color: '#a9cbe8' },
  { high: 1.8, out: 1.25, often: 2.3, color: '#fff4e6' },
];
/** Seconds the water is up. */
const UP = 0.42;

/** The same luck each time for the same number, 0 to 1, so that a stroke stays as it was drawn. */
const luckOf = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5;
  return v - Math.floor(v);
};

export class Spray {
  /** Newest first. */
  private places = new Float32Array(MOST * SIZE);
  private n = 0;
  /** It has been to this many places, over the sea or not. */
  private count = 0;
  clear() {
    this.n = 0;
  }
  /** Where the plane is now. */
  add(plane: Drawn, puffs: Puffs) {
    const { places } = this;
    this.count++;
    const over = land.ground(plane.x, plane.z) < -0.4;
    const low = over ? clamp((9 - plane.y) / 6, 0, 1) : 0;
    if (!low && !this.n) return;
    places.copyWithin(SIZE, 0, (MOST - 1) * SIZE);
    this.n = Math.min(MOST, this.n + 1);
    places[X] = plane.x;
    places[Z] = plane.z;
    places[AGE] = 0;
    places[LOW] = low;
    while (this.n && places[(this.n - 1) * SIZE + AGE] > LASTS) this.n--;
    if (low >= 0.75 && this.count % 4 === 0) throwDrops(plane, puffs);
  }
  draw(strokes: Strokes, dt: number, yaw: number) {
    for (let i = 0; i < this.n; i++) this.places[i * SIZE + AGE] += dt;
    if (this.n <= 1) return;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    for (const side of [-1, 1]) {
      this.foam(strokes, side);
      for (const sheet of SHEETS) this.sheet(strokes, sheet, side, cos * side, -sin * side);
    }
  }
  /**
   * Dabs of foam that drift apart and thin as they go. Lower still there is spray beside them, which leaves its foam
   * where it comes down.
   */
  private foam(strokes: Strokes, side: number) {
    const { places, n } = this;
    for (let i = 0; i < n; i++) {
      const at = i * SIZE;
      const age = places[at + AGE];
      const low = places[at + LOW];
      const number = this.count - i;
      const older = Math.min(n - 1, i + 1) * SIZE;
      const newer = Math.max(0, i - 1) * SIZE;
      const dx = places[newer + X] - places[older + X];
      const dz = places[newer + Z] - places[older + Z];
      const far = Math.hypot(dx, dz) || 1;
      const thrown = clamp((low - THROWN) * 20, 0, 1);
      const out = (1 + age * 6.5 + (luckOf(number * 1.7 + side) - 0.5) * 0.35) * side;
      const fade = clamp(1 - age / LASTS, 0, 1) * Math.min(1, i / 9) * (1 - thrown * clamp(3.1 - age * 5, 0, 1));
      const dry = luckOf(Math.floor(number / 4) + side * 3) < 0.3;
      const brush = dry ? 0 : 0.25 + 0.75 * luckOf(number + side * 5);
      if (fade * brush < 0.02 || !low) {
        strokes.draw('foam', FOAM);
        continue;
      }
      strokes.to(
        places[at + X] + (dz / far) * out,
        0.22,
        places[at + Z] - (dx / far) * out,
        (0.06 + 0.4 * fade) * low * brush,
      );
    }
    strokes.draw('foam', FOAM);
  }
  /** `sx`, `sz` is the way out to that side. */
  private sheet(strokes: Strokes, sheet: (typeof SHEETS)[number], side: number, sx: number, sz: number) {
    const { places, n } = this;
    for (let f = 0; f < n - 1; f += 0.16) {
      const i = Math.floor(f);
      const t = f - i;
      const at = i * SIZE;
      const next = at + SIZE;
      const done = lerp(places[at + AGE], places[next + AGE], t) / UP;
      const low = clamp((lerp(places[at + LOW], places[next + LOW], t) - THROWN) * 4, 0, 1);
      if (done >= 1) break;
      const lump = (this.count - f) * sheet.often + side * 1.3 + sheet.high;
      const size = 0.35 + 0.65 * luckOf(Math.floor(lump / Math.PI) + side * 7);
      const height =
        sheet.high * low * Math.sin(Math.PI * done ** 0.6) * (0.3 + 0.7 * Math.abs(Math.sin(lump)) ** 0.7 * size) * 0.5;
      const out = (1 + done * 3.4) * sheet.out;
      strokes.to(
        lerp(places[at + X], places[next + X], t) + sx * (out + height * 0.7),
        height * 0.9,
        lerp(places[at + Z], places[next + Z], t) + sz * (out + height * 0.7),
        height * 1.2,
      );
    }
    strokes.draw('solid', sheet.color, 1, sx * 0.55, 0.84, sz * 0.55);
  }
}
/** Drops off the water to either side. */
function throwDrops(plane: Drawn, puffs: Puffs) {
  const sin = Math.sin(plane.yaw);
  const cos = Math.cos(plane.yaw);
  const on = plane.v * 0.55;
  for (const side of [-1, 1]) {
    const out = 3 + Math.random() * 5;
    puffs
      .from(plane.x + cos * side * 1.6 + sin * 2, 0.4, plane.z - sin * side * 1.6 + cos * 2)
      .going(cos * side * out - sin * on, 4 + Math.random() * 6, -sin * side * out - cos * on)
      .bit(DROP, 0.25 + Math.random() * 0.2, 0.55, '#d8eef2');
  }
}

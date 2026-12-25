// The air that streams off a plane's wingtips as it boosts, rolls or turns hard.
import type { Drawn } from '../flying/drawn.ts';
import type { Strokes } from './strokes.ts';
import { lerp } from '../../../kit/math.ts';

const AIR = '#fff3dc';
/** How many places it is kept for, and what is kept of each: x, y, z of both tips, and how strongly it showed. */
const MOST = 46;
const SIZE = 7;
const LEFT = 0;
const RIGHT = 3;
const SHOWN = 6;
/** How far out along the wing it comes off, and how far over the plane's middle. */
const OUT = 4.45;
const UP = 0.95;

/** Between `b` and `c`, on a smooth way through all four. */
const curve = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

export class Wingtips {
  /** Newest first. */
  private places = new Float32Array(MOST * SIZE);
  private n = 0;
  /** How many of them it is drawn through, which lets go little by little after a roll. */
  private long = 0;
  /** It has been to this many places, which keeps a stroke as it was drawn. */
  private count = 0;
  clear() {
    this.n = 0;
  }
  /** Where the plane is now, as far as it leans, and how strongly the air is to be seen. */
  add(plane: Drawn, lean: number, shown: number) {
    const { places } = this;
    const sinYaw = Math.sin(plane.yaw);
    const cosYaw = Math.cos(plane.yaw);
    const cos = Math.cos(lean);
    const sin = Math.sin(lean);
    places.copyWithin(SIZE, 0, (MOST - 1) * SIZE);
    this.n = Math.min(MOST, this.n + 1);
    this.count++;
    places[0] = plane.x - cosYaw * OUT * cos - cosYaw * UP * sin;
    places[1] = plane.y - sin * OUT + UP * cos;
    places[2] = plane.z + sinYaw * OUT * cos + sinYaw * UP * sin;
    places[3] = plane.x + cosYaw * OUT * cos - cosYaw * UP * sin;
    places[4] = plane.y + sin * OUT + UP * cos;
    places[5] = plane.z - sinYaw * OUT * cos + sinYaw * UP * sin;
    places[SHOWN] = this.n > 1 ? lerp(places[SIZE + SHOWN], shown, 0.3) : 0;
  }
  /** `most` is how many places it is drawn through now, or will be soon. */
  draw(strokes: Strokes, dt: number, most: number) {
    this.long = Math.max(most, this.long - dt * 40);
    const long = Math.min(this.n, Math.floor(this.long));
    this.tip(strokes, LEFT, long);
    this.tip(strokes, RIGHT, long);
  }
  /**
   * Torn off here and there, as a dry brush leaves it, and drawn as one curve however few places it was seen in.
   */
  private tip(strokes: Strokes, tip: number, long: number) {
    const { places, count } = this;
    for (let i = 0; i < long; i++) {
      const at = i * SIZE;
      const u = i / Math.max(1, long - 1);
      const shown = places[at + SHOWN];
      const torn = (count - i + tip * 4) % 15 < 2 && shown < 1.02 ? 0 : 1;
      const left = shown * torn * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.7;
      if (left <= 0.01) {
        strokes.draw('air', AIR, 0.9);
        continue;
      }
      const wide = (0.07 + 0.075 * Math.abs(Math.sin((count - i) * 0.33 + tip))) * left;
      const a = Math.max(0, i - 1) * SIZE + tip;
      const b = at + tip;
      const c = Math.min(long - 1, i + 1) * SIZE + tip;
      const d = Math.min(long - 1, i + 2) * SIZE + tip;
      // Where it is all but straight, one point does.
      const points = this.bend(a, b, c) > 0.08 ? 3 : 1;
      for (let k = 0; k < points; k++) {
        const t = k / 3;
        strokes.to(
          curve(places[a], places[b], places[c], places[d], t),
          curve(places[a + 1], places[b + 1], places[c + 1], places[d + 1], t),
          curve(places[a + 2], places[b + 2], places[c + 2], places[d + 2], t),
          wide,
          1 - u,
        );
      }
    }
    strokes.draw('air', AIR, 0.9);
  }
  private bend(a: number, b: number, c: number) {
    const { places } = this;
    return (
      Math.abs(places[a] - 2 * places[b] + places[c]) +
      Math.abs(places[a + 1] - 2 * places[b + 1] + places[c + 1]) +
      Math.abs(places[a + 2] - 2 * places[b + 2] + places[c + 2])
    );
  }
}

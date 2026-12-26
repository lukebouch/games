// What the tutorial's pictures are drawn with: colors in the light of the game, and flat shapes of what `eye` sees.
import { INK, SUN } from '../scene/look.ts';
import { clamp } from '../../../kit/math.ts';

export type V = readonly [x: number, y: number, z: number];
/** Places in the picture, or with something after them that isn't drawn. */
export type Pts = readonly (readonly number[])[];
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number };
/** How big the picture is. */
export const W = 160;
export const H = 90;
/** How big something a metre across is when it is a metre off. */
export const LONG = 118;
/** Toward it. */
export const sun = (() => {
  const long = Math.hypot(...SUN);
  return SUN.map(n => n / long) as unknown as V;
})();

export const hex = (color: string): V => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) as unknown as V;
export const mix = (a: V, b: V, f: number): V => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * f) as unknown as V;
export const css = (color: V) =>
  '#' + color.map(part => clamp(Math.round(part), 0, 255).toString(16).padStart(2, '0')).join('');
/** Warm where the sun is, and plum where it isn't. */
export const lit = (color: V, light: number): V => {
  const f = clamp(light, 0, 1);
  return [color[0] * (0.46 + 0.62 * f), color[1] * (0.34 + 0.62 * f), color[2] * (0.56 + 0.24 * f)];
};
/** A color with so much light on it. */
export const inLight = (color: string, light: number) => css(lit(hex(color), light));

export class Pen {
  private g: CanvasRenderingContext2D;
  readonly eye: Eye;
  constructor(g: CanvasRenderingContext2D, eye: Eye) {
    this.g = g;
    this.eye = eye;
  }
  /** Where something is in the picture, and how far off. */
  at(x: number, y: number, z: number): V {
    const { eye } = this;
    const s = Math.sin(eye.yaw);
    const c = Math.cos(eye.yaw);
    const sp = Math.sin(eye.pitch);
    const cp = Math.cos(eye.pitch);
    const dx = x - eye.x;
    const dy = y - eye.y;
    const dz = z - eye.z;
    const right = dx * c - dz * s;
    const ahead = -dx * s - dz * c;
    const far = Math.max(0.5, ahead * cp + dy * sp);
    const up = dy * cp - ahead * sp;
    return [W / 2 + (right / far) * LONG, H / 2 - (up / far) * LONG, far];
  }
  private trace(pts: Pts) {
    this.g.beginPath();
    pts.forEach(([x, y], i) => (i ? this.g.lineTo(x, y) : this.g.moveTo(x, y)));
  }
  /** A filled shape, with a line round it that is `line` wide. */
  poly(pts: Pts, fill: string, line = 0, ink = INK) {
    const { g } = this;
    this.trace(pts);
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (line) {
      g.lineWidth = line;
      g.strokeStyle = ink;
      g.lineJoin = 'round';
      g.stroke();
    }
  }
  path(pts: Pts, color: string, wide: number) {
    const { g } = this;
    this.trace(pts);
    g.lineWidth = wide;
    g.strokeStyle = color;
    g.lineJoin = g.lineCap = 'round';
    g.stroke();
  }
  /** One with ink along either side of it. */
  inked(pts: Pts, color: string, wide: number, ink: number) {
    this.path(pts, INK, ink);
    this.path(pts, color, wide);
  }
}

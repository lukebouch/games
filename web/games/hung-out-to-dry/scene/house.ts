// What buildings are put together from: walls under a roof, windows, doors, chimneys and porches. They stand on y = 1,
// with their fronts, which look out over the fjord, toward -z.
import { ExtrudeGeometry, Matrix4, PlaneGeometry, Shape, Vector2, type BufferGeometry } from 'three';
import { Parts, type At } from '../plane/parts.ts';
import { DYED } from './crowd.ts';

const WALLS = DYED;
export const TRIM = '#fff3dc';
export const STONE = '#8d7f86';
export const TIMBER = '#7a5236';
export const DARK = '#3c3846';
export const SLATE = '#504a58';
/** How high the footings stand out of the ground. */
const FOOTING = 1.35;

/** Where the glass goes: its middle, the way it faces, and its size. Some have a light on behind them. */
export type Pane = { x: number; y: number; z: number; turn: number; wide: number; high: number };
export type Building = { geo: BufferGeometry; panes: Pane[] };
/** Which way a wall faces: the front, the back, or whichever side `x` is on. */
export const FRONT = Math.PI;
export const BACK = 0;
export const endOf = (z: number) => (z < 0 ? FRONT : BACK);
export const sideOf = (x: number) => (x < 0 ? -Math.PI / 2 : Math.PI / 2);
/** Outward from a wall that faces `turn`. */
export const out = (x: number, z: number, turn: number, by: number) => ({
  x: x + Math.sin(turn) * by,
  z: z + Math.cos(turn) * by,
});
export const flat = (wide: number, high: number) => new PlaneGeometry(wide, high);

type Shell = {
  wide: number;
  long: number;
  /** How high its walls go at the sides, and at the top of each gable. */
  eave: number;
  ridge: number;
  roof: string;
  walls?: string;
  /** How far the roof stands out over the walls. */
  over?: number;
  at?: Matrix4;
  /** How far down the footings go, to wherever the ground is. */
  low?: number;
  /** It has no back, as that is inside another roof. */
  wing?: boolean;
};
export class House extends Parts {
  readonly panes: Pane[] = [];
  /** Walls up to a gable at either end, on footings, under two slopes of roof. */
  shell({ wide, long, eave, ridge, roof, walls = WALLS, over = 0.55, at, low = -4.5, wing }: Shell) {
    const deep = long + over * (wing ? 1 : 2);
    const middle = wing ? -over / 2 : 0;
    const half = wide / 2;
    const slope = Math.atan2(ridge - eave, half);
    const rafter = half / Math.cos(slope) + over;
    this.box(wide + 0.24, FOOTING - low, long + 0.24, STONE, { y: (FOOTING + low) / 2 }, at);
    const gable: [number, number][] = [
      [-half, 1.3],
      [half, 1.3],
      [half, eave],
      [0, ridge],
      [-half, eave],
    ];
    this.block(gable, long, walls, {}, at);
    for (const side of [-1, 1]) {
      const x = side * ((Math.cos(slope) * rafter) / 2 - 0.03);
      const y = ridge + 0.12 - (Math.sin(slope) * rafter) / 2;
      const rz = -side * slope;
      this.box(rafter, 0.26, deep, roof, { x, y, z: middle, rz }, at);
      // Boards along the edge of the roof, and down the corners.
      for (const end of wing ? [-1] : [-1, 1]) {
        this.box(rafter, 0.34, 0.12, TRIM, { x, y: y - 0.02, z: end * (long / 2 + over + 0.04), rz }, at);
        this.box(0.3, eave - 1.3, 0.3, TRIM, { x: side * half, y: (eave + 1.3) / 2, z: (end * long) / 2 }, at);
      }
    }
    this.box(0.34, 0.2, deep + 0.1, roof, { y: ridge + 0.2, z: middle }, at);
  }
  /** A flat outline pulled out `long`, its middle at 0. */
  private block(outline: [number, number][], long: number, color: string, at: At, outer?: Matrix4) {
    const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
    const g = new ExtrudeGeometry(shape, { depth: long, bevelEnabled: false });
    this.add(g.translate(0, 0, -long / 2), color, at, outer);
  }
  /** A window, with its frame, its sill and the bars across it. */
  sash(x: number, y: number, z: number, turn: number, wide = 0.95, high = 1.25) {
    this.add(flat(wide + 0.36, high + 0.36), TRIM, { ...out(x, z, turn, 0.04), y, ry: turn });
    this.add(flat(wide + 0.6, 0.2), TRIM, { ...out(x, z, turn, 0.14), y: y - high / 2 - 0.2, ry: turn });
    this.add(flat(0.09, high), TRIM, { ...out(x, z, turn, 0.12), y, ry: turn });
    this.add(flat(wide, 0.09), TRIM, { ...out(x, z, turn, 0.12), y: y + high * 0.12, ry: turn });
    this.panes.push({ ...out(x, z, turn, 0.08), y, turn, wide, high });
  }
  door(x: number, z: number, turn: number, color = '#3f6f6a', wide = 1.05) {
    this.box(wide + 0.36, 2.35, 0.12, TRIM, { ...out(x, z, turn, 0.02), y: 2.4, ry: turn });
    this.box(wide, 2.05, 0.12, color, { ...out(x, z, turn, 0.07), y: 2.35, ry: turn });
    this.box(wide + 0.9, 0.35, 1, STONE, { ...out(x, z, turn, 0.55), y: 1.12, ry: turn });
  }
  /** From `low`, inside the roof, up to `top`. */
  chimney(x: number, z: number, top: number, low: number) {
    this.box(0.8, top - low, 0.8, '#a4604a', { x, y: (top + low) / 2, z });
    this.box(1, 0.22, 1, STONE, { x, y: top, z });
    this.cyl(0.2, 0.24, 0.45, DARK, { x, y: top + 0.3, z }, 6);
  }
  /** Two posts and a little roof over a door. */
  porch(x: number, z: number, turn: number, roof: string) {
    const at = new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
    for (const side of [-1, 1]) {
      this.box(0.16, 2.4, 0.16, TRIM, { x: side * 0.95, y: 2.5, z: 1.35 }, at);
      this.box(1.35, 0.14, 1.7, roof, { x: side * 0.55, y: 4, z: 0.75, rz: -side * 0.6 }, at);
    }
    const gable: [number, number][] = [
      [-1.05, 3.68],
      [1.05, 3.68],
      [0, 4.35],
    ];
    this.block(gable, 0.1, TRIM, { z: 1.45 }, at);
  }
  finished(): Building {
    return { geo: this.build(), panes: this.panes };
  }
}

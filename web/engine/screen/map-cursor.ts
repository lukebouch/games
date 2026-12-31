// Pointing on an open field map. Positions are fractions of the drawn area, without the margin around it.
import { clamp } from '../../kit/math.ts';
import { MAP_UNITS, type MapMark } from '../control.ts';

export type Source = 'keys' | 'mouse' | 'pad' | number;
type Point = { x: number; z: number };

export function mapPoint(box: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, x: number, y: number) {
  const u = (x - box.left) / box.width;
  const v = (y - box.top) / box.height;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { x: u, z: v } : null;
}

export class MapCursor {
  private width = 0;
  private height = 0;
  source: Source | null = null;
  at: Point = { x: 0.5, z: 0.5 };

  get ready() {
    return this.width > 0 && this.height > 0;
  }
  open(width: number, height: number) {
    if (this.width !== width || this.height !== height) this.cancel();
    this.width = width;
    this.height = height;
  }
  close() {
    this.open(0, 0);
  }
  start(source: Source, at?: Point) {
    if (!this.ready || this.source !== null) return false;
    this.source = source;
    this.at = at ?? { x: 0.5, z: 0.5 };
    return true;
  }
  move(x: number, y: number) {
    if (this.source === null) return;
    this.at.x = clamp(this.at.x + x / this.width, 0, 1);
    this.at.z = clamp(this.at.z + y / this.height, 0, 1);
  }
  cancel() {
    this.source = null;
  }
  finish(source: Source): MapMark | null {
    if (source !== this.source) return null;
    this.cancel();
    return { a: 'mark', x: Math.round(this.at.x * MAP_UNITS), z: Math.round(this.at.z * MAP_UNITS) };
  }
}

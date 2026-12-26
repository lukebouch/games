// Boxes placed with a Rig, merged into one mesh that never moves: a building, a room, anything drawn once. Imports
// three.js.
import { BufferAttribute, BufferGeometry } from 'three';
import { rgb } from './color.ts';
import { Rig, type Frame } from './rig.ts';

/** Each face of a unit box: which axis it faces along, and which way. */
const FACES = [
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [2, 1],
  [2, -1],
] as const;
/** The corners of a face, counter-clockwise seen from outside, for one that faces along its axis and one against it. */
const ALONG = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const AGAINST = [
  [-1, -1],
  [-1, 1],
  [1, 1],
  [1, -1],
];

export class Build {
  readonly rig = new Rig((m, w, h, d, c) => this.add(m, [w / 2, h / 2, d / 2], c));
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private add(m: Frame, half: readonly number[], c: string) {
    const [red, green, blue] = rgb(c);
    for (const [axis, way] of FACES) {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const corners = (way > 0 ? ALONG : AGAINST).map(([a, b]) =>
        [0, 1, 2].map(
          i => m[9 + i] + m[axis * 3 + i] * way * half[axis] + m[u * 3 + i] * a * half[u] + m[v * 3 + i] * b * half[v],
        ),
      );
      const nx = m[axis * 3] * way;
      const ny = m[axis * 3 + 1] * way;
      const nz = m[axis * 3 + 2] * way;
      const long = Math.hypot(nx, ny, nz) || 1;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        this.positions.push(...corners[i]);
        this.normals.push(nx / long, ny / long, nz / long);
        this.colors.push(red, green, blue);
      }
    }
  }
  /** Everything so far, as one geometry with a colour at every corner. */
  geometry() {
    const g = new BufferGeometry();
    const set = (name: string, of: number[]) => g.setAttribute(name, new BufferAttribute(new Float32Array(of), 3));
    set('position', this.positions);
    set('normal', this.normals);
    set('color', this.colors);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

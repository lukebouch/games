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

export class Build {
  readonly rig = new Rig((m, w, h, d, c) => this.add(m, [w / 2, h / 2, d / 2], c));
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  /** How many boxes have gone in. */
  boxes = 0;
  private add(m: Frame, half: readonly number[], c: string) {
    const q = rgb(c);
    this.boxes++;
    for (const [ax, s] of FACES) {
      const u = (ax + 1) % 3;
      const v = (ax + 2) % 3;
      // Corners counter-clockwise seen from outside.
      const corners =
        s > 0
          ? [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ]
          : [
              [-1, -1],
              [-1, 1],
              [1, 1],
              [1, -1],
            ];
      const nx = m[ax * 3] * s;
      const ny = m[ax * 3 + 1] * s;
      const nz = m[ax * 3 + 2] * s;
      const l = Math.hypot(nx, ny, nz) || 1;
      const p = corners.map(([a, b]) =>
        [0, 1, 2].map(
          i => m[9 + i] + m[ax * 3 + i] * s * half[ax] + m[u * 3 + i] * a * half[u] + m[v * 3 + i] * b * half[v],
        ),
      );
      for (const i of [0, 1, 2, 0, 2, 3]) {
        this.pos.push(...p[i]);
        this.nor.push(nx / l, ny / l, nz / l);
        this.col.push(q[0], q[1], q[2]);
      }
    }
  }
  /** Everything so far, as one geometry with a colour at every corner. */
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// A plane as a mesh of parts that can move and be painted on. Which of them each corner is of goes along with it, as
// they are moved where they are drawn (hangar.ts).
import { BufferAttribute, BufferGeometry, type Vector3 } from 'three';
import { LAID } from './livery.ts';
import { Parts, type At } from './parts.ts';

/** What moves, by the number its corners carry, about the place they carry with it. */
export const LEFT_AILERON = 1;
export const RIGHT_AILERON = 2;
export const ELEVATOR = 3;
export const RUDDER = 4;
export const BODY = 5;
export const HEAD = 6;
export const SCARF = 7;
export const ARM = 8;
export const BRACE = 9;
/** The place that a part turns about, and its number. */
type Joint = readonly [x: number, y: number, z: number, part: number];
const FIXED: Joint = [0, 0, 0, 0];

export class Model extends Parts {
  /** It has fewer corners, for far off. */
  readonly rough: boolean;
  private uv: number[] = [];
  private joint: number[] = [];
  private on = FIXED;
  constructor(rough: boolean) {
    super();
    this.rough = rough;
  }
  /** So many sides, or steps, or fewer if it is `rough`. */
  sides(n: number, fewer = 3) {
    return this.rough ? fewer : n;
  }
  /** What the next ones are part of, until `fix`. */
  hinge(...joint: Joint) {
    this.on = joint;
  }
  fix() {
    this.on = FIXED;
  }
  override cyl(top: number, foot: number, h: number, color: string, at?: At, sides = 8) {
    super.cyl(top, foot, h, color, at, this.sides(sides, Math.min(sides, top < 0.1 ? 3 : 9)));
  }
  override ball(r: number, color: string, at?: At, detail = 2) {
    super.ball(r, color, at, this.sides(detail, r > 0.15 ? 1 : 0));
  }
  override tube(pts: Vector3[], r: number, color: string, n = 8, sides = 4) {
    super.tube(pts, r, color, this.sides(n), this.sides(sides));
  }
  override add(shape: BufferGeometry, color: string, at: At = {}, outer?: Parameters<Parts['add']>[3]) {
    const { count } = shape.attributes.position;
    const own = shape.userData.laid ? shape.attributes.uv : null;
    for (let i = 0; i < count; i++) {
      this.uv.push(own ? own.getX(i) : LAID.bare[0], own ? own.getY(i) : LAID.bare[1]);
      this.joint.push(...this.on);
    }
    super.add(shape, color, at, outer);
  }
  /** One whose every corner is part of something of its own. */
  strip(shape: BufferGeometry, color: string, joints: number[]) {
    this.add(shape, color);
    this.joint.splice(-joints.length, joints.length, ...joints);
  }
  /** A surface `a` by `b` pieces, each corner a place and where it is in the livery. */
  skin(
    a: number,
    b: number,
    at: (u: number, v: number) => readonly [x: number, y: number, z: number, u: number, v: number],
  ) {
    if (this.rough) {
      a = Math.ceil(a * 0.45);
      b = Math.ceil(b * 0.55);
    }
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= a; i++) {
      for (let j = 0; j <= b; j++) {
        const corner = at(i / a, j / b);
        position.push(corner[0], corner[1], corner[2]);
        uv.push(corner[3], corner[4]);
      }
    }
    for (let i = 0; i < a; i++) {
      for (let j = 0; j < b; j++) {
        const n = i * (b + 1) + j;
        index.push(n, n + 1, n + b + 1, n + 1, n + b + 2, n + b + 1);
      }
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    shape.setIndex(index);
    shape.computeVertexNormals();
    shape.userData.laid = true;
    this.add(shape, '#ffffff');
  }
  override build() {
    const shape = super.build();
    shape.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    shape.setAttribute('joint', new BufferAttribute(new Float32Array(this.joint), 4));
    return shape;
  }
}

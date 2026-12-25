// Meshes made of many simple shapes.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from 'three';

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Used over and over while one is made. */
const place = new Matrix4();
const turn = new Quaternion();
const angles = new Euler();
const paint = new Color();
/** Where a shape goes, how it is turned and how much larger it is, each way. */
export type At = {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
};
/** Many shapes of many colors in one mesh. */
export class Parts {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  private index: number[] = [];
  /** Where everything added after this goes. */
  frame = new Matrix4();
  /** `outer` is where all of it goes once it is `at` its place. */
  add(
    shape: BufferGeometry,
    color: string,
    { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 }: At = {},
    outer?: Matrix4,
  ) {
    place.compose(V(x, y, z), turn.setFromEuler(angles.set(rx, ry, rz)), V(sx, sy, sz));
    if (outer) place.premultiply(outer);
    shape.applyMatrix4(place.premultiply(this.frame));
    const { position, normal } = shape.attributes;
    const before = this.count;
    // Inside out once it is mirrored.
    const [second, third] = place.determinant() < 0 ? [2, 1] : [1, 2];
    paint.set(color);
    for (let i = 0; i < position.count; i++) {
      this.position.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.color.push(paint.r, paint.g, paint.b);
    }
    const index = shape.index ? [...shape.index.array] : [...Array(position.count).keys()];
    for (let i = 0; i < index.length; i += 3)
      this.index.push(before + index[i], before + index[i + second], before + index[i + third]);
    shape.dispose();
  }
  box(w: number, h: number, d: number, color: string, at?: At, outer?: Matrix4) {
    this.add(new BoxGeometry(w, h, d), color, at, outer);
  }
  cyl(top: number, foot: number, h: number, color: string, at?: At, sides = 8) {
    this.add(new CylinderGeometry(top, foot, h, sides), color, at);
  }
  ball(r: number, color: string, at?: At, detail = 2) {
    this.add(new IcosahedronGeometry(r, detail), color, at);
  }
  tube(pts: Vector3[], r: number, color: string, n = 8, sides = 4) {
    this.add(new TubeGeometry(new CatmullRomCurve3(pts), n, r, sides), color);
  }
  /** A straight round pole between two places, `open` if nobody sees its ends. */
  pole(a: Vector3, b: Vector3, r: number, color: string, sides = 5, open = false) {
    const d = b.clone().sub(a);
    const o = new Matrix4().compose(
      a.clone().addScaledVector(d, 0.5),
      new Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()),
      V(1, 1, 1),
    );
    this.add(new CylinderGeometry(r, r, d.length(), sides, 1, open), color, {}, o);
  }
  /** How many corners there are so far. */
  get count() {
    return this.position.length / 3;
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    return g;
  }
}

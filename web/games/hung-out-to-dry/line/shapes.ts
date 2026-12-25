// What washing is made of, as meshes: cloth, clothespins and knots.
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  TorusKnotGeometry,
} from 'three';
import { Parts, V } from '../plane/parts.ts';
import { ROPE } from '../scene/look.ts';

/**
 * A square of cloth, 1 to each side of its middle and 1 down, and two clothespins, `peg` saying which side each is on.
 * The rest of its shape is given where it is drawn. From afar, one flat leg will do for a pin.
 */
export function swatch(cols: number, rows: number, afar: boolean) {
  const position: number[] = [];
  const normal: number[] = [];
  const peg: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      position.push((i / cols) * 2 - 1, -j / rows, 0);
      normal.push(0, 0, 1);
      peg.push(0);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const b = a + cols + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  for (const side of [-1, 1]) {
    for (const leg of legs(side, afar)) {
      const before = position.length / 3;
      const { count } = leg.attributes.position;
      position.push(...leg.attributes.position.array);
      normal.push(...leg.attributes.normal.array);
      for (let i = 0; i < count; i++) peg.push(side);
      for (const i of leg.index!.array) index.push(before + i);
      leg.dispose();
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  shape.setAttribute('peg', new BufferAttribute(new Float32Array(peg), 1));
  shape.setIndex(index);
  return shape;
}
/** A pin astride the rope, a wooden leg on each side of it. */
function legs(side: number, afar: boolean) {
  return (afar ? [0] : [-1, 1]).map(z => {
    const leg = afar ? new PlaneGeometry(0.08, 0.25) : new BoxGeometry(0.062, 0.25, 0.034);
    const turn = new Quaternion().setFromEuler(new Euler(z * 0.13, 0, side * 0.08));
    leg.applyMatrix4(new Matrix4().compose(V(0, 0.015, z * 0.032), turn, V(1, 1, 1)));
    return leg;
  });
}
/** The knot at the end of a line. */
export function knot() {
  const p = new Parts();
  p.add(new TorusKnotGeometry(0.085, 0.045, 36, 5, 2, 3), ROPE);
  return p.build();
}
/** A clothespin, for firing. */
export function pin() {
  const p = new Parts();
  for (const s of [-1, 1]) p.box(0.12, 0.2, 1.3, '#d9a45c', { x: s * 0.13, ry: s * 0.08 });
  p.cyl(0.16, 0.16, 0.36, '#55565e', { rz: Math.PI / 2 }, 8);
  return p.build();
}

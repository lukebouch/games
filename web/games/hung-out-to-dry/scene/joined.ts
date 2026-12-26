// Many copies of a few shapes, in one mesh.
import { BufferAttribute, BufferGeometry, Color, type Matrix4 } from 'three';
import { V } from '../plane/parts.ts';
import { dyed } from './crowd.ts';
import { TRIM } from './house.ts';

/** `walls` is what is painted wherever the shape is DYED. */
export type Copy = { geo: BufferGeometry; at: Matrix4; walls?: string };
export function joined(copies: readonly Copy[]) {
  let corners = 0;
  let faces = 0;
  for (const { geo } of copies) {
    corners += geo.attributes.position.count;
    faces += geo.index!.count;
  }
  const spots = new Float32Array(corners * 3);
  const normals = new Float32Array(corners * 3);
  const colors = new Float32Array(corners * 3);
  const index = new Uint32Array(faces);
  const wall = new Color();
  const v = V(0, 0, 0);
  let corner = 0;
  let face = 0;
  for (const { geo, at, walls } of copies) {
    const { position, normal, color } = geo.attributes;
    const from = corner;
    wall.set(walls ?? TRIM);
    for (let i = 0; i < position.count; i++, corner++) {
      const o = corner * 3;
      v.fromBufferAttribute(position, i).applyMatrix4(at).toArray(spots, o);
      v.fromBufferAttribute(normal, i).transformDirection(at).toArray(normals, o);
      if (dyed(color, i)) wall.toArray(colors, o);
      else {
        colors[o] = color.getX(i);
        colors[o + 1] = color.getY(i);
        colors[o + 2] = color.getZ(i);
      }
    }
    for (const i of geo.index!.array) index[face++] = from + i;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(spots, 3));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.setIndex(new BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

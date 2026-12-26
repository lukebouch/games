// The fields: a fence all round each, and what stands in it.
import { CylinderGeometry, type Vector3 } from 'three';
import * as land from '../land.ts';
import { Parts, V } from '../plane/parts.ts';
import { inField, type Field } from './grounds.ts';
import { TIMBER } from './house.ts';

/** Somewhere `u` along a field and `v` across it, on the ground. */
type Place = (u: number, v: number) => Vector3;
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
function fence(p: Parts, { long, wide }: Field, at: Place) {
  for (let side = 0; side < 4; side++) {
    const [u0, v0] = CORNERS[side];
    const [u1, v1] = CORNERS[(side + 1) % 4];
    const posts = Math.round(((side % 2 ? wide : long) * 2) / 4);
    let last: Vector3 | null = null;
    for (let i = 0; i <= posts; i++) {
      const post = at(u0 + ((u1 - u0) * i) / posts, v0 + ((v1 - v0) * i) / posts);
      if (i < posts) p.box(0.2, 1.9, 0.2, TIMBER, { x: post.x, y: post.y + 0.45, z: post.z });
      // A gap to come in by, on one side.
      const gap = side === 1 && i === 2;
      if (last && !gap) {
        for (const y of [0.6, 1.15])
          p.pole(V(last.x, last.y + y, last.z), V(post.x, post.y + y, post.z), 0.08, '#a77d55', 3);
      }
      last = post;
    }
  }
}
/** Rye, cut and tied up to stand. */
function sheaves(p: Parts, at: Place) {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const { x, y, z } = at(-0.76 + i * 0.38, -0.6 + j * 0.6);
      p.cyl(0.25, 0.7, 1.5, '#e0b050', { x, y: y + 0.7, z }, 7);
      p.cyl(0.5, 0.22, 0.4, '#f0c868', { x, y: y + 1.55, z }, 7);
    }
  }
}
/** Hay hung on racks to dry, like washing. */
function racks(p: Parts, at: Place) {
  for (let i = 0; i < 3; i++) {
    for (const v of [-0.62, 0, 0.62]) {
      const a = at(-0.8 + i * 0.6, v);
      const b = at(-0.42 + i * 0.6, v);
      p.add(new CylinderGeometry(0.5, 0.75, Math.hypot(b.x - a.x, b.z - a.z), 7), '#c9b04e', {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2 + 1.1,
        z: (a.z + b.z) / 2,
        ry: Math.atan2(-(b.z - a.z), b.x - a.x),
        rz: Math.PI / 2,
        sx: 1.5,
      });
      for (const { x, y, z } of [a, b]) p.box(0.16, 2.6, 0.16, TIMBER, { x, y: y + 1.1, z });
    }
  }
}
export function fenced(field: Field) {
  const p = new Parts();
  const at: Place = (u, v) => {
    const [x, z] = inField(field, u, v);
    return V(x, land.ground(x, z), z);
  };
  fence(p, field, at);
  if (field.crop === 'rye') sheaves(p, at);
  if (field.crop === 'hay') racks(p, at);
  return p.build();
}

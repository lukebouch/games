// A crowd of boxes in the light of the field, drawn in one go, which are written straight into its numbers rather than
// placed with a rig: there are thousands of them, and most stay as they are.
import { BoxGeometry, BufferAttribute, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial } from 'three';
import { lit } from '../../../engine/shading.ts';

/** How many numbers there are to each box: where it is and which way round, column by column, and its colour. */
export const PLACE = 16;
export const COLOUR = 3;

export type Crowd = InstancedMesh<BoxGeometry, MeshLambertMaterial>;
/** None yet, and never more than `most`. */
export function crowd(most: number): Crowd {
  const mesh: Crowd = new InstancedMesh(new BoxGeometry(1, 1, 1), lit(new MeshLambertMaterial()), most);
  const corners = mesh.geometry.getAttribute('position').count;
  const light = new Float32Array(corners * 4);
  for (let i = 3; i < light.length; i += 4) light[i] = 1;
  mesh.geometry.setAttribute('light', new BufferAttribute(light, 4));
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * COLOUR), COLOUR);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
/** Sends the graphics card the boxes from one up to another, which have changed. */
export function sendCrowd(mesh: Crowd, from: number, to: number) {
  send(mesh.instanceMatrix, from * PLACE, (to - from) * PLACE);
  send(mesh.instanceColor!, from * COLOUR, (to - from) * COLOUR);
}
function send(numbers: BufferAttribute, from: number, many: number) {
  numbers.clearUpdateRanges();
  numbers.addUpdateRange(from, many);
  numbers.needsUpdate = true;
}
export function disposeCrowd(mesh: Crowd) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
  mesh.dispose();
}

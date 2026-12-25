// Many of one shape, drawn together and moved every frame.
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type BufferAttribute,
  type BufferGeometry,
  type Material,
  type Scene,
} from 'three';

/** Numbers that are filled in again every frame. */
export const live = <T extends BufferAttribute>(numbers: T) => {
  numbers.setUsage(DynamicDrawUsage);
  return numbers;
};
/** `size` of them for each of so many. */
export const liveEach = (many: number, size: number) =>
  live(new InstancedBufferAttribute(new Float32Array(many * size), size));
/** Has the first `n` of them go to the graphics card. */
export function send(numbers: BufferAttribute, n: number) {
  if (!n) return;
  numbers.clearUpdateRanges();
  numbers.addUpdateRange(0, n * numbers.itemSize);
  numbers.needsUpdate = true;
}
/** Up to `most` of a shape, each of a color of its own. None is shown until it is counted. */
export function many(scene: Scene, shape: BufferGeometry, paint: Material, most: number) {
  const mesh = new InstancedMesh(shape, paint, most);
  mesh.setColorAt(0, new Color());
  mesh.count = 0;
  mesh.frustumCulled = false;
  live(mesh.instanceMatrix);
  live(mesh.instanceColor!);
  scene.add(mesh);
  return mesh;
}

// Several shapes drawn as one, of which each instance shows only its own, so that they are drawn together.
import { BufferAttribute, BufferGeometry } from 'three';

/** Many shapes in one, each corner with the number of its own. The shapes are let go. */
export function several(shapes: BufferGeometry[]) {
  const corners = shapes.reduce((sum, shape) => sum + shape.attributes.position.count, 0);
  const all = {
    position: new Float32Array(corners * 3),
    normal: new Float32Array(corners * 3),
    color: new Float32Array(corners * 3),
  };
  const which = new Float32Array(corners);
  const index: number[] = [];
  let at = 0;
  shapes.forEach((shape, number) => {
    const { count } = shape.attributes.position;
    for (const name of ['position', 'normal', 'color'] as const) all[name].set(shape.attributes[name].array, at * 3);
    which.fill(number, at, at + count);
    for (const i of shape.index!.array) index.push(at + i);
    at += count;
    shape.dispose();
  });
  const joined = new BufferGeometry();
  for (const name of ['position', 'normal', 'color'] as const)
    joined.setAttribute(name, new BufferAttribute(all[name], 3));
  joined.setAttribute('which', new BufferAttribute(which, 1));
  joined.setIndex(index);
  return joined;
}
/** Shows each of `several` only its own, by its `kind`. */
export const ONLY = {
  head: 'attribute float which; attribute float kind;',
  vertex: 'if (abs(which - kind) > .5) transformed = vec3(0.);',
};

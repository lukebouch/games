// Many of one thing that move, in one draw call: gulls, sheep, people and boats.
import {
  BufferAttribute,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type BufferGeometry,
  type InterleavedBufferAttribute,
  type Scene,
} from 'three';
import { painted } from './paint.ts';

/** What is painted this is a color of each one's own. */
export const DYED = '#ff00ff';
/** Whether the `i`th corner is painted that. */
export const dyed = (colors: BufferAttribute | InterleavedBufferAttribute, i: number) =>
  colors.getX(i) > 0.99 && colors.getY(i) < 0.01;
export class Crowd {
  readonly mesh: InstancedMesh;
  /** A few numbers for each, that say how it is to be drawn. */
  readonly own: InstancedBufferAttribute;
  /** `look` can use `own`, which is as many numbers as `numbers`. */
  constructor(
    scene: Scene,
    g: BufferGeometry,
    n: number,
    numbers: 1 | 2 | 3,
    look: Parameters<typeof painted>[0] = {},
    colors: string[] = ['#ffffff'],
  ) {
    this.own = new InstancedBufferAttribute(new Float32Array(n * numbers), numbers).setUsage(
      DynamicDrawUsage,
    ) as InstancedBufferAttribute;
    g.setAttribute('own', this.own);
    const col = g.attributes.color;
    const dyed = new Float32Array(col.count);
    const dye = new Float32Array(n * 3);
    const c = new Color();
    for (let i = 0; i < col.count; i++) dyed[i] = +(col.getX(i) > 0.99 && col.getY(i) < 0.01);
    for (let i = 0; i < n; i++) c.set(colors[i % colors.length]).toArray(dye, i * 3);
    g.setAttribute('dyed', new BufferAttribute(dyed, 1));
    g.setAttribute('dye', new InstancedBufferAttribute(dye, 3));
    const { head = '', vertex = '', ...rest } = look;
    this.mesh = new InstancedMesh(
      g,
      painted({
        vertexColors: true,
        ...rest,
        head: `attribute ${numbers > 1 ? `vec${numbers}` : 'float'} own; attribute vec3 dye; attribute float dyed;\n${head}`,
        vertex: `vColor.rgb = mix(vColor.rgb, dye, dyed);\n${vertex}`,
      }),
      n,
    );
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(this.mesh);
  }
  changed() {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.own.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as ReturnType<typeof painted>).dispose();
    this.mesh.dispose();
  }
}

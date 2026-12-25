// Lengths of rope, each a bend between two places. Filled again every frame.
import {
  BufferAttribute,
  DoubleSide,
  InstancedBufferGeometry,
  Mesh,
  type InstancedBufferAttribute,
  type Material,
  type Scene,
} from 'three';
import { ROPE } from '../scene/look.ts';
import { liveEach, send } from '../scene/many.ts';
import { painted } from '../scene/paint.ts';

const MOST = 640;
/** How many parts each is bent in, and how many sides it has. */
const BENDS = 6;
const SIDES = 3;
const paint = () =>
  painted({
    craft: true,
    color: ROPE,
    side: DoubleSide,
    head: 'attribute vec4 from4, to4; attribute vec3 mid; varying float vInk;',
    pixel: 'varying float vInk;',
    tint: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .03, .06), smoothstep(.55, .85, vInk));',
    normal:
      'float t = position.z; vec3 way3 = normalize(mix(mid - from4.xyz, to4.xyz - mid, t) + 1e-5), side = normalize(cross(way3, vec3(.02, 1., .03))); objectNormal = side * position.x + cross(side, way3) * position.y;',
    // Never thinner than a line of ink, or it would come and go from one pixel to the next. From where it would be,
    // it is one: too thin for a color and an outline both.
    vertex:
      'transformed = mix(mix(from4.xyz, mid, t), mix(mid, to4.xyz, t), t); float r4 = mix(from4.w, to4.w, t), ink4 = length((viewMatrix * vec4(transformed, 1.)).xyz) / projectionMatrix[1][1] * .0024; vInk = ink4 / r4; transformed += objectNormal * max(r4, ink4);',
  });

function shape() {
  const corners: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= BENDS; i++) {
    for (let k = 0; k < SIDES; k++) corners.push(Math.cos(k * 2.0944), Math.sin(k * 2.0944), i / BENDS);
  }
  for (let i = 0; i < BENDS; i++) {
    for (let k = 0; k < SIDES; k++) {
      const a = i * SIDES + k;
      const b = i * SIDES + ((k + 1) % SIDES);
      index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
    }
  }
  const rope = new InstancedBufferGeometry();
  rope.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  rope.setAttribute('normal', new BufferAttribute(new Float32Array(corners), 3));
  rope.setIndex(index);
  rope.instanceCount = 0;
  return rope;
}

/** Say from where, then to where: `ropes.from(x, y, z).to(x, y, z, slack, thick)`. */
export class Ropes {
  private shape = shape();
  private paint: Material;
  /** Where each starts and ends, and how thick it is there, and where its middle is pulled to. */
  private starts: InstancedBufferAttribute;
  private ends: InstancedBufferAttribute;
  private middles: InstancedBufferAttribute;
  private n = 0;
  private x = 0;
  private y = 0;
  private z = 0;
  constructor(scene: Scene) {
    const { shape } = this;
    this.paint = paint();
    shape.setAttribute('from4', (this.starts = liveEach(MOST, 4)));
    shape.setAttribute('to4', (this.ends = liveEach(MOST, 4)));
    shape.setAttribute('mid', (this.middles = liveEach(MOST, 3)));
    const mesh = new Mesh(shape, this.paint);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  begin() {
    this.n = 0;
  }
  from(x: number, y: number, z: number) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  /** It sags by `slack` in the middle, and may be thinner at this end. */
  to(x: number, y: number, z: number, slack: number, thick: number, thin = thick) {
    const { n } = this;
    if (n >= MOST) return;
    this.n++;
    this.starts.setXYZW(n, this.x, this.y, this.z, thick);
    this.ends.setXYZW(n, x, y, z, thin);
    this.middles.setXYZ(n, (this.x + x) / 2, (this.y + y) / 2 - slack * 2, (this.z + z) / 2);
  }
  end() {
    const { n } = this;
    this.shape.instanceCount = n;
    for (const numbers of [this.starts, this.ends, this.middles]) send(numbers, n);
  }
  dispose() {
    this.shape.dispose();
    this.paint.dispose();
  }
}

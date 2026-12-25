// Smoke from the chimneys and spray where the falls meet the fjord. Each puff goes round and round on its own, worked
// out as it is drawn, so nobody has to move it.
import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  type DataTexture,
  type Scene,
} from 'three';
import { painted } from './paint.ts';
import { streams } from './grounds.ts';
import { rng } from '../land.ts';

/** Which way the wind blows, as the clouds go. */
const WIND = 'vec3(-.9, 0., -.42)';
export class Smoke {
  private trash: { dispose(): void }[] = [];
  /** `flues` is where chimneys end. */
  constructor(
    scene: Scene,
    flues: readonly (readonly [number, number, number])[],
    shade: DataTexture,
    time: { value: number },
    noise: { value: unknown },
  ) {
    const at: number[] = [];
    const own: number[] = [];
    const r = rng(4);
    const PUFFS = 20;
    const puff = (x: number, y: number, z: number, phase: number, life: number, size: number, kind: number) => {
      at.push(x, y, z);
      own.push(phase, life, size, kind);
    };
    for (const [x, y, z] of flues) {
      const life = 7 + r() * 3;
      const size = 0.7 + r() * 0.45;
      const from = r();
      for (let i = 0; i < PUFFS; i++) puff(x, y, z, from + i / PUFFS, life, size, 0);
    }
    for (const { pts, wide } of streams()) {
      const [x, z] = pts[pts.length - 1];
      for (let i = 0; i < 12; i++)
        puff(x + (r() - 0.5) * 9 * wide, 0.2, z + (r() - 0.5) * 9 * wide, r(), 1.5 + r(), 1.6 + 2.2 * wide, 1);
      // Rings going out over the water.
      for (let i = 0; i < 5; i++) puff(x + (r() - 0.5) * 3, 0.16, z + (r() - 0.5) * 3, i / 5, 6, 10 * wide, 2);
    }
    const g = new InstancedBufferGeometry();
    const flat = new PlaneGeometry(2, 2);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    g.setAttribute('normal', flat.attributes.normal);
    g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(at), 3));
    g.setAttribute('own', new InstancedBufferAttribute(new Float32Array(own), 4));
    g.instanceCount = at.length / 3;
    const mat = painted({
      soft: true,
      shade: { value: shade },
      uniforms: { time, noise },
      head: 'attribute vec3 at; attribute vec4 own; varying vec4 vPuff; uniform float time;',
      normal:
        'vec3 across = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), upward = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); objectNormal = own.w > 1.5 ? vec3(0., 1., 0.) : normalize((across * position.x + upward * position.y) * (own.w < .5 ? 1.1 : .9) + cross(across, upward) * .4 + vec3(0., own.w < .5 ? .3 : .5, 0.));',
      vertex: `float age = fract(time / own.y + own.x), born = floor(time / own.y + own.x); vPuff = vec4(position.xy * 1.3, age, own.w + fract(own.x * 7.3 + born * .37));
if (own.w < 1.5) {
  vec3 mid = at + (own.w < .5 ? ${WIND} * age * own.y * (1. + age * .8) + vec3(sin(born * 3. + age * 5.) * age, (1. - (1. - age) * (1. - age)) * 7., 0.) : ${WIND} * age * 2. + vec3(0., sin(age * 2.6) * own.z * .9, 0.));
  // It parts for the camera, or flying through it would fill the screen.
  transformed = mid + (across * position.x + upward * position.y) * own.z * (own.w < .5 ? mix(.5, 2.5, pow(age, .6)) : mix(.6, 1.3, age)) * smoothstep(3., 14., distance(cameraPosition, mid));
}
else transformed = at + vec3(position.x, 0., position.y) * own.z * mix(.32, 1.3, age);`,
      pixel: 'varying vec4 vPuff; uniform sampler2D noise;',
      // Eaten away from the edge as it gets old, and never as far out as the edge of the sheet it is on.
      tint: `float age = vPuff.z, r = length(vPuff.xy), n = texture2D(noise, vPuff.xy * .13 + vPuff.w * 1.7).r - .48;
if (vPuff.w >= 2.) { if (abs(r - .82 + n * .3) > .1 * (1. - age) + .02 || n < age * .5 - .22) discard; }
else if (r + max(n, -.15) * (vPuff.w < 1. ? 2.1 : 1.2) > .95 - smoothstep(vPuff.w < 1. ? .25 : .35, 1., age) * 1.1) discard;
// Spray sits on the water in a lump of its own: the water would cut the sheet it is on off in a straight line.
else if (vPuff.w >= 1. && vAt.y < vPuff.x * vPuff.x * 1.4 + n * 2.5) discard;
// Lumps in the light, as it falls across anything this flat in a straight line.
diffuseColor.rgb = (vPuff.w < 1. ? vec3(1., .88, .78) : vec3(1., .95, .9)) * (1. + clamp(n, -.2, .2) * 1.3);`,
    });
    const m = new Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 1;
    scene.add(m);
    this.trash.push(g, flat, mat);
  }
  dispose() {
    for (const t of this.trash) t.dispose();
  }
}

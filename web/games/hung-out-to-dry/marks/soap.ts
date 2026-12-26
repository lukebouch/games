// Soap bubbles, which wobble as they drift and pop at the end.
import {
  AddEquation,
  Color,
  CustomBlending,
  InstancedBufferGeometry,
  Mesh,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
  ZeroFactor,
  type InstancedBufferAttribute,
  type Scene,
  type Vector3,
} from 'three';
import { liveEach } from '../scene/many.ts';
import { Pool, clearOf } from './specks.ts';
import { tint } from './tint.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';

const MOST = 190;
/** How many may be held round something at once, and how long one takes to pop, in seconds. */
const HELD = 16;
const POP = 0.16;

/**
 * Its rim, its sheen and the light in it, all drawn, so it has its own ink. It is as sharp as the planes where it
 * covers what is behind it.
 */
const BUBBLE = `varying vec2 p; varying vec4 vHow; varying vec3 vTone; uniform float time;
void main() {
  float seed = vHow.x, pop = vHow.y, a = atan(p.y, p.x), r = length(p), px = fwidth(r), t = time * vHow.w + seed;
  float R = 1. + vHow.z * (sin(a * 2. + t * 3.1) + .7 * sin(a * 3. - t * 2.3 + seed)) + pop * .4, d = r / R, w = max(.05, 2.4 * px);
  if (d > 1. + 2.5 * px) discard;
  float th = d * d * 1.5 + .3 * sin(a + t * .9) + .22 * sin(p.x * 3.7 + t * 1.3 + 1.5 * sin(p.y * 3. - t)) + seed; \
vec3 sheen = .5 + .5 * cos(6.283 * (th + vec3(0., .36, .68)));
  vec3 c = mix(vec3(1., .97, .92), mix(sheen, vTone, .35), .55); \
float k = (.05 + .42 * pow(min(d, 1.), 5.) + .1 * smoothstep(.35, .9, sheen.g) * d) * (1. - smoothstep(0., .25, pop));
  float rim = smoothstep(1. - w - px, 1. - w, d); rim *= pop > 0. ? smoothstep(-px * 9., px * 9., \
cos(a * 11. + seed) + 1. - pop * 2.2) : 1.; c = mix(c, mix(vec3(1., .98, .94), mix(sheen, vTone, .5), .4), rim); k = mix(k, .95, rim);
  float ink = smoothstep(1. - px, 1. + px * .5, d) * step(.001, rim); c = mix(c, vec3(.26, .15, .3), ink); \
k *= 1. - smoothstep(1. + px, 1. + px * 2.4, d);
  float turn = abs(a - 2.25) / .62, lit = smoothstep(.13 * (1. - turn * turn) + px, .13 * (1. - turn * turn) - px, \
abs(r - .7) * 1.6) * step(turn, 1.) + smoothstep(.075 + px, .075 - px, distance(p, vec2(.46, -.52)));
  lit *= 1. - step(.001, pop); c = mix(c, vec3(1.), lit); k = max(k, lit * .95);
  gl_FragColor = vec4(c, k);
}`;
/** In front of whatever is in it, but no bigger for that. */
const PLACE = `attribute vec4 at, how; attribute vec3 tone; varying vec2 p; varying vec4 vHow; varying vec3 vTone; void main() { \
p = position.xy; vHow = how; vTone = tone; vec4 v = viewMatrix * vec4(at.xyz, 1.), n = v; \
n.xyz -= normalize(v.xyz) * min(at.w, -v.z * .6); v.xy += position.xy * at.w; gl_Position = projectionMatrix * v; \
n = projectionMatrix * n; gl_Position.z = n.z / n.w * gl_Position.w; }`;

export class Soap {
  readonly pool = new Pool(MOST);
  readonly mesh: Mesh;
  private shape = new InstancedBufferGeometry();
  /** Where each is and how big, how it moves (its luck, how far popped, how much it wobbles, how fast), and its color. */
  private at: InstancedBufferAttribute;
  private how: InstancedBufferAttribute;
  private tone: InstancedBufferAttribute;
  /** How many are held round something this frame, which come first. */
  private held = 0;
  private color = new Color();
  constructor(scene: Scene, time: { value: number }) {
    const { shape } = this;
    const square = new PlaneGeometry(3.1, 3.1);
    shape.setAttribute('position', square.attributes.position);
    shape.setIndex(square.index);
    shape.instanceCount = 0;
    this.at = liveEach(MOST, 4);
    this.how = liveEach(MOST, 4);
    this.tone = liveEach(MOST, 3);
    shape.setAttribute('at', this.at);
    shape.setAttribute('how', this.how);
    shape.setAttribute('tone', this.tone);
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
        uniforms: { time },
        vertexShader: PLACE,
        fragmentShader: BUBBLE,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }
  /** One that is only there for this frame. `pop` is how far gone it is, 0 to 1. */
  hold({ x, y, z }: { x: number; y: number; z: number }, size: number, seed: number, pop: number, wobble: number) {
    const i = this.held;
    if (i >= HELD) return;
    this.held++;
    this.at.setXYZW(i, x, y, z, size);
    this.how.setXYZW(i, seed, pop, wobble, still() ? 0.25 : 1);
    this.paint(i, tint('#ffffff'));
  }
  private paint(i: number, color: Color) {
    const { r, g, b } = this.color.copyLinearToSRGB(color);
    this.tone.setXYZ(i, r, g, b);
  }
  update(dt: number, cam: Vector3) {
    const { pool, at, how, tone } = this;
    const hold = Math.exp(-1.5 * dt);
    let n = this.held;
    for (let i = pool.n - 1; i >= 0; i--) {
      const bubble = pool.all[i];
      if ((bubble.age += dt) >= bubble.life + POP) {
        pool.drop(i);
        continue;
      }
      const { age, seed, size } = bubble;
      bubble.vx *= hold;
      bubble.vy = bubble.vy * hold + 1.6 * dt;
      bubble.vz *= hold;
      bubble.x += (bubble.vx + Math.sin(age * 2.3 + seed) * 0.8) * dt;
      bubble.y += bubble.vy * dt;
      bubble.z += (bubble.vz + Math.cos(age * 1.9 + seed) * 0.8) * dt;
      const clear = clearOf(cam, bubble, size);
      if (clear <= 0 || n >= MOST) continue;
      const born = Math.min(1, age * 6);
      at.setXYZW(n, bubble.x, bubble.y, bubble.z, size * clear * born * (1 + 0.25 * Math.sin(born * Math.PI)));
      how.setXYZW(n, seed, clamp((age - bubble.life) / POP, 0, 1), 0.045, 1);
      this.paint(n++, bubble.color);
    }
    this.shape.instanceCount = Math.max(1, n);
    this.held = 0;
    this.mesh.visible = n > 0;
    at.needsUpdate = how.needsUpdate = tone.needsUpdate = true;
  }
}

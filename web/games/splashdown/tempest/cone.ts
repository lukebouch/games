// The funnel in the poster look: one twisted paper cone from the ground to the cloud, in two tones with darker ribbons wound round it. Up close the ribbons come apart, so that whoever is taken up in it can see out.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector4 } from 'three';
import { seen } from '../../../engine/shading.ts';
import { INK, NOISE, PRINT, press, uniforms } from '../poster/press.ts';
import { CLOUD, type Foot } from './wind.ts';

const ROUND = 40, UP = 44;
export class Cone {
  private readonly own = { at: { value: new Vector4() }, lean: { value: new Vector4() }, turn: { value: 0 }, vision: seen.vision, sun: seen.sun, inkCloud: press.inkCloud, inkSky: press.inkSky };
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor() {
    const pos: number[] = [], idx: number[] = [], g = new BufferGeometry();
    for (let k = 0; k <= UP; k++) for (let i = 0; i <= ROUND; i++) {
      pos.push(i / ROUND * Math.PI * 2, (k / UP) ** 1.5, 0);
      if (k < UP && i < ROUND) { const a = k * (ROUND + 1) + i, b = a + ROUND + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mesh = new Mesh(g, new ShaderMaterial({ side: DoubleSide, uniforms: { ...uniforms(), ...this.own }, vertexShader: `
uniform vec4 at, lean; uniform float turn; varying vec3 vP; varying vec2 vTurn; varying vec2 vOut;
void main() {
  float tall = ${CLOUD}. - at.y, tip = (1. - lean.z) * tall, h = tip + position.y * (tall - tip), u = clamp(h / ${CLOUD - 10}., 0., 1.), k = u * (.35 + .65 * u), v = h / tall, a = position.x + h * .012;
  // As wide as the wind says, with a bulge that runs up it.
  float r = lean.w * (3. + 1.5 * exp(-h * .22) + .05 * h + 30. * pow(v, 6.)) * (1. + .1 * sin(h * .13 - turn * 1.4) + .06 * sin(a * 3. + h * .08 - turn * 2.2));
  r *= 1. - (1. - smoothstep(0., 20., h - tip)) * (1. - step(.995, lean.z)) * .92;
  vOut = vec2(cos(a), sin(a)); vP = vec3(at.x + lean.x * k + vOut.x * r, at.y + h, at.z + lean.y * k + vOut.y * r); vTurn = vec2(position.x / 6.2831853, h);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`, fragmentShader: `
uniform float turn, vision; uniform vec3 sun, inkCloud[2], inkSky[7]; varying vec3 vP; varying vec2 vTurn; varying vec2 vOut;
${NOISE}
${INK}
${PRINT}
void main() {
  float far = distance(vP, cameraPosition), w = vTurn.x * 3. + 2.2 * log(vTurn.y + 14.) - turn * .35, band = abs(fract(w) - .5) * 2., aa = min(fwidth(w), .4) * 2.;
  if (vision > .5 ? far < 30. : far < 7. || far < 24. && band > .5) discard;
  float side = dot(normalize(vOut), normalize(sun.xz)), sa = fwidth(side), on = smoothstep(-sa, sa, side - .1 - .25 * (band - .5));
  vec3 c = mix(inkCloud[1], mix(inkCloud[0], inkCloud[1], .3), on), ribbon = mix(mix(inkCloud[1], inkSky[6], .6), inkCloud[1], on);
  c = mix(c, ribbon, smoothstep(.5 - aa, .5 + aa, band)); c = mix(c, vec3(1.), inkHeaven.w * .35);
  c = inkFar(c, inkSheets(far) * .7, on, far * .8, vP);
  if (vision > .5) c = vec3(.1 + .1 * dot(c, vec3(.33)));
  gl_FragColor = vec4(asLight(c), 1.);
  #include <colorspace_fragment>
}` }));
    this.mesh.frustumCulled = false;
  }
  /** `s` is seconds in. */
  show(s: number, foot: Foot) {
    this.mesh.visible = foot.down > 0.01;
    this.own.at.value.set(foot.x, foot.y, foot.z, 0); this.own.lean.value.set(foot.lx, foot.lz, foot.down, foot.wide); this.own.turn.value = s;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

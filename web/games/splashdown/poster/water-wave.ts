// The great wave's own water in the poster look, on the shapes that wave/sea.ts gives it: the same sheets as the still sea, a face cut in bands that pale towards the lip, and foam in paper lace.
import { DoubleSide, ShaderMaterial, type IUniform } from 'three';
import { seen } from '../../../engine/shading.ts';
import type { Ripples } from '../../../engine/water.ts';
import { FAMILIES } from './families.ts';
import { INK, NOISE, PRINT, uniforms } from './press.ts';
import { WATER, wet } from './water-ink.ts';
import { SURFACE } from './water.ts';

/** `place` is GLSL that sets `vec3 transformed`, from `head`, which tells how the water stands. `aside` is run first for each pixel. `lace` is how many metres the picture of foam covers. */
export function waveInk({ head, place, aside, own, time, ripples, plain, lace }: { head: string; place: string; aside: string; own: Record<string, IUniform>; time: IUniform; ripples: Ripples; plain: boolean; lace: number }) {
  const m = new ShaderMaterial({
    side: DoubleSide, transparent: true, forceSinglePass: true,
    uniforms: { ...uniforms(), ...wet(), ...own, time, vision: seen.vision, rings: ripples.rings, ringCount: ripples.count, fishShadows: ripples.fishShadows, plain: { value: plain } },
    vertexShader: `uniform float time;
varying vec3 at;
float shallows; vec4 channel;
${head}
void main() { ${place}\nat = transformed; gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.); at = (modelMatrix * vec4(transformed, 1.)).xyz; }`,
    fragmentShader: `varying vec3 at;
varying vec4 vFoam, vRun;
uniform sampler2D lace;
uniform vec4 grid;
uniform float time, vision;
${NOISE}
${INK}
${PRINT}
${WATER}
${SURFACE}
void main() {
  ${aside}
  bool below = seaBelow();
  if (below == gl_FrontFacing) discard;
  vec2 p = at.xz, eye = cameraPosition.xz;
  float far = distance(p, eye), hard = vFoam.w, q = vFoam.z, depth = vFoam.y, wob = inkWob(p), solid = 1.;
  // The same foam twice, each carried along with the water and faded out as it is taken back.
  float age = time * .3, a0 = fract(age), a1 = fract(age + .5); vec2 off = vRun.xy * 3.3;
  vec4 f = mix(texture2D(lace, (p - off * (a0 - .5)) / ${lace}.), texture2D(lace, (p - off * (a1 - .5)) / ${lace}. + .37), abs(a0 * 2. - 1.));
  if (depth < .16 && f.r + .5 * f.g < .72 - 2.6 * depth) discard;
  vec3 up = normalize(cross(dFdx(at), dFdy(at))), c; if (up.y < 0.) up = -up;
  float shore = max(inkOff(p), depth * 4.) + wob * .7, aa = fwidth(shore) + 1e-3;
  if (below) {
    vec3 ray = at - seaEye; float run = length(ray); ray /= run;
    c = mix(inkRoof(at, ray, run), inkDeep(ray), inkLost(seaRun(ray, run)));
  } else {
    c = inkWater(shore, aa);
    // What has been over land is a little brown with it.
    c = mix(c, inkB(${FAMILIES.indexOf('sand')}), .34 * step(depth, 1.9 + wob * .3) * step(1.3, length(vRun.xy)));
    // Its back and its front, a tone apart.
    float turn = far < 260. ? dot(up, seaSun) - seaSun.y : 0.; c = mix(c, mix(c, inkSea[0], .28), smoothstep(.055, .075, turn)); c *= 1. - .13 * smoothstep(-.055, -.075, turn);
    // Up a face the light comes through, in bands, with foam drawn up it.
    float breaking = smoothstep(.06, .3, hard), face = breaking * (1. - smoothstep(.7, .93, up.y)) * smoothstep(.02, .12, q) * (1. - smoothstep(.8, .88, q)), qa = fwidth(q) + 1e-3, rag = q + .09 * (f.b - .5);
    vec3 glass = mix(mix(mix(inkSea[3], inkSea[2], smoothstep(-qa, qa, rag - .24)), inkSea[1], smoothstep(-qa, qa, rag - .45)), inkSea[0], smoothstep(-qa, qa, rag - .66));
    c = mix(c, glass, smoothstep(.45, .5, face));
    float drawn = texture2D(lace, vec2(vRun.w * .043, q * .11 - time * .13)).r, crest = step(.6, q + .34 * (f.b - .5) + .2 * (f.g - .5)) * breaking, toe = step(q + .06 * (f.g - .5), .07) * smoothstep(.25, .6, hard) * step(.0005, q);
    float much = clamp(max(vFoam.x * (1. - face), max(crest * .95, toe * .85)), 0., 1.), least = 1. - .74 * much, fa = fwidth(f.r) + 1e-3;
    float web = smoothstep(least - fa, least + fa, f.r) * step(.05, much), cover = max(max(web, step(.5, crest)), smoothstep(.62, .64, drawn + .2 * q - .1) * step(.5, face));
    cover = max(cover, step(depth, .22) * smoothstep(.5 - fa, .5 + fa, f.r));
    c = mix(c, f.r > least + .16 || crest > .5 && f.g > .45 ? inkFoam : mix(inkFoam, inkSea[0], .55), cover);
    if (hard < .05) c = mix(c, inkGlint, inkDashes(p, far, .3) * step(2.6, shore) * .8 * (1. - cover));
    c = inkOpen(inkRings(c, p, far), at, far);
    float graze = 1. - max(0., dot(normalize(cameraPosition - at), up));
    // Foam, mud and a wall of water hide what is under them.
    solid = max(max(mix(.45, 1., smoothstep(.55, .8, graze)), cover), smoothstep(.02, .1, hard) + step(depth, 1.9) * .4);
  }
  if (vision > .5) c = vec3(.1 + .16 * dot(c, vec3(.33)));
  gl_FragColor = vec4(asLight(c), min(1., solid));
  #include <colorspace_fragment>
}`,
  });
  return m;
}

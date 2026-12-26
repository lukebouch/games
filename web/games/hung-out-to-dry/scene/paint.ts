// Makes every material paint in the same light, under the same clouds and through the same air. painting.ts makes a
// painting of what they draw.
import {
  MeshLambertMaterial,
  Vector2,
  Vector3,
  Vector4,
  type MeshLambertMaterialParameters,
  type Texture,
} from 'three';
import { LIGHT, SUN } from './look.ts';
import { SIZE } from '../land.ts';

/** From light to what is seen. Everything does it as it is drawn, so what the brush works on is eight bits a color. */
export const TONE = `vec3 toned(vec3 x) { x *= ${LIGHT.exposure.toFixed(2)}; \
x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return pow(clamp(x, 0., 1.), vec3(1. / 2.2)); }`;
/** Shared by the scenery and the water: the noise the clouds are cut from, and how far they have drifted. */
export const weather = {
  cloudNoise: { value: null as Texture | null },
  drift: { value: 0 },
  toSun: { value: new Vector3(...SUN).normalize() },
  sky: { value: null as Texture | null },
  /** The planes nearest the camera, whose wash bends trees and washing: x, y, z, and 0 if there is none. */
  gusts: { value: [0, 1, 2, 3].map(() => new Vector4()) },
  /** Which way each of those points: how far east and how far south. */
  noses: { value: [0, 1, 2, 3].map(() => new Vector2()) },
};
/**
 * What the sky looks like that way, as seen. The sea is given its colors at the horizon and in the water, so nobody can
 * say where one ends.
 */
export const HEAVEN = `uniform sampler2D sky; vec3 heaven(vec3 v) { return textureLod(sky, vec2(atan(v.x, -v.z) / 6.28318 + .5, \
clamp((v.y + .05) / 1.05, 0., 1.)), 0.).rgb; }`;
/**
 * How much of the sun a passing cloud keeps off a place, 0 to 1. Projected along the sunlight, so the shadow climbs the
 * slopes facing it.
 */
export const CLOUDS = `uniform sampler2D cloudNoise; uniform float drift; uniform vec3 toSun;
float clouded(vec3 at) {
  vec2 p = at.xz - at.y * toSun.xz / toSun.y + drift * vec2(9., 4.);
  float n = texture2D(cloudNoise, p * .0009).r * .7 + texture2D(cloudNoise, p * .0023 + .4).r * .3;
  return smoothstep(.5, .6, n);
}
/** Low air over the fjord and the valleys, thicker the further off. */
float valleyMist(vec3 at, float far) { return smoothstep(160., 1100., far) * (1. - smoothstep(6., 70., at.y)) * .32; }
/** A little warm air between the near slopes and the next. */
float aerial(float far) { float k = max(0., far / 350. - .25); return .2 * k / (2. + k); }`;
/**
 * How much of a plane's shadow falls on a place, 0 to 1, for something with `gusts` and `noses`, after CLOUDS. It is as
 * they are from above, with a brush's edge, and says how low they are: it comes to meet them as they come down, and is
 * gone once they are high.
 */
export const UNDER = `float under(vec3 at, float rough) {
  float most = 0.;
  for (int i = 0; i < 4; i++) {
    float up = gusts[i].y - at.y; vec2 o = at.xz - gusts[i].xz + toSun.xz / toSun.y * up;
    if (up < 0. || dot(o, o) > 42.) continue;
    float along = dot(o, noses[i]), across = abs(dot(o, vec2(-noses[i].y, noses[i].x)));
    float wings = max(across - 4.6, abs(along - .8) - 1.), body = max(across - .5, abs(along) - 3.1), \
tail = max(across - 1.6, abs(along + 2.8) - .6), soft = .25 + up * .02;
    most = max(most, smoothstep(soft, -soft, min(min(wings, body), tail) + rough) * smoothstep(55., 15., up) * gusts[i].w);
  }
  return most;
}`;
type Look = MeshLambertMaterialParameters & {
  /** Drawn sharp, with a little warm light of its own so cream stays cream in the shade. */
  craft?: boolean;
  /**
   * Brushed like the scenery but without ink, its own or that of what is behind it: smoke, spray and foam. Cut it out
   * rather than fade it. Drawn after everything solid, by a renderOrder of 1.
   */
  soft?: boolean;
  /** Put after the vertex is placed and its normal known. They can use anything in `uniforms`. */
  head?: string;
  normal?: string;
  vertex?: string;
  uniforms?: Record<string, { value: unknown }>;
  /** Where the land's own shadow falls, by place. */
  shade?: { value: unknown };
  /** Put before and after a pixel's color is known, which can use `vAt`, where it is. */
  pixel?: string;
  tint?: string;
};
type Shader = Parameters<MeshLambertMaterial['onBeforeCompile']>[0];
/** Where something in the scenery is, for its fragment shader to know. */
const PLACED = `#include <project_vertex>
vec4 at4 = vec4(transformed, 1.);
#ifdef USE_INSTANCING
at4 = instanceMatrix * at4;
#endif
vAt = (modelMatrix * at4).xyz;`;
const SHADED = `reflectedLight.directDiffuse *= smoothstep(.12, .88, texture2D(shade, vAt.xz / ${SIZE.toFixed(1)} + \
.5).r) * (1.06 - .5 * clouded(vAt));`;
const HAZED = `#ifdef USE_FOG
float far = length(vViewPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, aerial(far) + valleyMist(vAt, far));
#endif`;
/** Tells painting.ts how to treat it: things drawn sharp are 0, what is soft is .7, and scenery is 1. */
function mark({ transparent, craft, soft }: Look) {
  if (transparent) return '';
  if (craft) return 'gl_FragColor.a = 0.;';
  return soft ? 'gl_FragColor.a = .7;' : 'gl_FragColor.a = 1.;';
}
/** Puts `more` straight after one of the parts three's shaders are made of. */
const after = (shader: string, part: string, more: string) =>
  shader.replace(`#include <${part}>`, `#include <${part}>\n${more}`);
function vertexShader(shader: string, { head = '', normal = '', vertex = '', shade }: Look) {
  shader = after(shader, 'common', head);
  shader = after(shader, 'beginnormal_vertex', normal);
  shader = after(shader, 'begin_vertex', vertex);
  if (!shade) return shader;
  return after(shader, 'common', 'varying vec3 vAt;').replace('#include <project_vertex>', PLACED);
}
function fragmentShader(shader: string, look: Look) {
  const { shade, craft, pixel = '', tint = '' } = look;
  const scenery = shade ? `varying vec3 vAt; uniform sampler2D shade;\n${CLOUDS}` : '';
  shader = after(shader, 'common', `${TONE}${scenery}${pixel}`);
  shader = after(shader, 'color_fragment', tint);
  shader = after(shader, 'lights_fragment_end', shade ? SHADED : '');
  shader = after(shader, 'fog_fragment', shade ? HAZED : '');
  const warm = craft ? 'outgoingLight += diffuseColor.rgb * vec3(.30, .20, .07);' : '';
  return shader
    .replace('#include <opaque_fragment>', `${warm}\n#include <opaque_fragment>`)
    .replace('#include <dithering_fragment>', `gl_FragColor.rgb = toned(gl_FragColor.rgb);${mark(look)}`);
}
export function painted(look: Look = {}) {
  const { craft, soft, head, normal, vertex, uniforms, shade, pixel, tint, ...rest } = look;
  const material = new MeshLambertMaterial(soft ? { depthWrite: false, ...rest } : rest);
  material.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (shade) Object.assign(shader.uniforms, { shade }, weather);
    shader.vertexShader = vertexShader(shader.vertexShader, look);
    shader.fragmentShader = fragmentShader(shader.fragmentShader, look);
  };
  const kind = [!!craft, !!soft, !!rest.transparent, head, normal, vertex, !!shade, pixel, tint].join('|');
  material.customProgramCacheKey = () => kind;
  return material;
}

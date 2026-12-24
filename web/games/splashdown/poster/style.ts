// The poster look: the island as a screen-printed national park poster, drawn as they play. A few flat inks to each day, two tones to a thing, and far things in fewer and paler ones.
// This is how the engine gets at it (paintball/style.ts). The world itself is in stage.ts and the layers it lists.
import { BackSide, type MeshLambertMaterial, ShaderChunk, ShaderMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { LAYERED, SHAPED } from '../../../kit/three/shapes.ts';
import { seen } from '../../paintball/shading.ts';
import type { Style } from '../../paintball/style.ts';
import { STEP, stepsOf } from './level.ts';
import { INK, NOISE, press, PRINT, uniforms } from './press.ts';
import { SHADE } from './shade.ts';
import { ring } from './ring.ts';
import './body.ts';
import { stage } from './stage.ts';
import { inWater } from './water-ink.ts';

/** Turns any material the field's light falls on into flat ink: everyone, the animals, the boats, and all else that moves. Its colour picks the ink, and each thing fades into the haze as a whole. */
function lit(m: MeshLambertMaterial, s: WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, uniforms(), { vision: seen.vision, grain: seen.grain, fieldEye: seen.eye, sun: seen.sun });
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 light;
#ifdef STEPPED
attribute float up;
#endif
uniform vec3 diffuse, inkEye;
flat varying vec3 vA, vB;
varying vec4 vLight;
varying vec3 vInkAt;
varying float vInkFar;
${INK}
#ifdef SHAPED
${SHAPED}
#endif`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
#ifdef SHAPED
vec3 shapedAt;
shaped(instanceMatrix, normal, shapedAt, objectNormal);
#endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef SHAPED
transformed = shapedAt;
#endif`)
    .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vec3 painted = diffuse;
#ifdef USE_COLOR
painted *= color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
painted *= instanceColor;
#endif
int ink = family(painted);
vA = inkA(ink); vB = inkB(ink); vLight = light;
#ifdef USE_INSTANCING
vInkAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
vInkFar = distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xz, cameraPosition.xz);
#else
vInkAt = (modelMatrix * vec4(transformed, 1.)).xyz;
vInkFar = distance(vInkAt.xz, cameraPosition.xz);
#endif
#ifdef SHAPED${LAYERED}
#endif
#ifdef STEPPED
gl_Position.z += projectionMatrix[3][2] * up * ${STEP};
#endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
flat varying vec3 vA, vB;
varying vec4 vLight;
varying vec3 vInkAt;
varying float vInkFar;
uniform float vision, grain;
uniform vec3 fieldEye, sun;
${NOISE}
${INK}
${PRINT}`)
    .replace('#include <shadowmap_pars_fragment>', SHADE)
    // The sun is measured on white, before three.js takes the colour up, or whatever has little green in it, as red has, would never be light.
    .replace('#include <lights_lambert_fragment>', 'diffuseColor.rgb = vec3(1.);\n' + ShaderChunk.lights_lambert_fragment)
    .replace('#include <opaque_fragment>', `
#if NUM_DIR_LIGHTS > 0
float lit = reflectedLight.directDiffuse.g / max(directionalLights[0].color.g * RECIPROCAL_PI, 1e-3);
#else
float lit = 0.;
#endif
vec3 face = inverseTransformDirection(normal, viewMatrix);
// What has no daylight at all is a lamp itself, and is printed plain.
float glows = 1. - step(.02, vLight.a), on = max(inkOn(lit, face), glows);
// Whoever is out there stands off the haze and the mist more than the ground they are on does.
vec3 c = inkTone(vA, vB, on, lit * (1. - glows), face);
if (inkLampsOn > 0) c = inkLamplight(c, vA, on, face, vInkAt);
c = inkFar(c, inkSheets(vInkFar) * .7, on, vInkFar * .8, vInkAt + vec3(0., 1.5, 0.));
if (vision > .5) {
  float cold = .06 + .16 * dot(c, vec3(.33)) + .05 * face.y;
  c = vec3(mix(mix(cold, .5, glows), .72 + .28 * max(0., normal.z), step(4., vLight.r)) + (fract(sin(dot(floor(gl_FragCoord.xy / 2.) + grain, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .05);
}
gl_FragColor = vec4(asLight(c), diffuseColor.a);`)
    ;
  void m;
}

/** A pale edge round whoever is drawn with one, like a sticker cut out, which stands them off whatever is behind. It lies as far behind them as they are deep, so that it shows round the outside of
 * them and not between one part and the next, and it thins out with distance. Your own hands are so near that theirs lies close behind each part. */
function line(near: boolean) {
  return new ShaderMaterial({
    side: BackSide, uniforms: { inkPaper: press.inkPaper }, defines: near ? { NEAR: 1 } : {},
    vertexShader: `${SHAPED}
void main() {
  if (form.w <= 0.) { gl_Position = vec4(0., 0., 2., 1.); return; }
  vec3 at, face;
  shaped(instanceMatrix, normal, at, face);
  vec4 p = modelViewMatrix * instanceMatrix * vec4(at, 1.);
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * (face / (size * size)));
#ifdef NEAR
  p.xyz += n * form.w * .75;
  float back = .035;
#else
  // \`edge\` at eight metres: the same on the screen up to there, and less and less of it from there on.
  float far = -p.z;
  if (far > 170.) { gl_Position = vec4(0., 0., 2., 1.); return; }
  p.xyz += n * form.w * clamp(far * .125, .2, 1.) * mix(1., far * .125, .5 * step(8., far)) * smoothstep(170., 110., far);
  float back = .42;
#endif
  vec4 deep = projectionMatrix * vec4(p.xyz * (1. + back / max(length(p.xyz), .2)), 1.);
  gl_Position = projectionMatrix * p;
  gl_Position.z = deep.z / deep.w * gl_Position.w;
}`,
    fragmentShader: `${INK.replace(/uniform[^\n]*\n/g, '').replace(/^(int|vec3 ink).*$/gm, '')}
uniform vec3 inkPaper;
void main() { gl_FragColor = vec4(asLight(inkPaper), 1.);
#include <colorspace_fragment>
}`,
  });
}
export const POSTER: Style = { key: 'poster', lit, steps: stepsOf, sea: inWater, line, ring, world: stage };

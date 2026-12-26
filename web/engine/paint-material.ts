// What paint, or water, is drawn with. Every splash works out its own shape from its seed (splat.ts).
import { CustomBlending, DstColorFactor, MeshLambertMaterial, ShaderMaterial, ZeroFactor, type Material } from 'three';
import type { Paintwork } from './paintwork.ts';
import { lit } from './shading.ts';
import { PX, SHAPE } from './splat.ts';
import { style } from './style.ts';

/** Seconds until a wet patch has dried and is gone. */
export const WET_FOR = 20;
/**
 * Which pixels are still wet, and how much. All of it is dry by the same age, or an older patch would show again where
 * a newer one had gone.
 */
const WET_SHAPE = /* glsl */ `#include <normal_fragment_begin>
float age = vShape.y;
vec2 at = (floor(vAt / PX) + 0.5) * PX;
vec2 found = paintAt(at, age);
if (found.x >= 0.0) discard;
float left = 1.0 - smoothstep(mix(8.0, 13.0, smoothstep(0.0, 0.12, -found.x)), ${WET_FOR.toFixed(1)}, age);
if (left <= 0.0) discard;
// Lit as if it were white, to know how much light there is to shine.
diffuseColor.rgb = vec3(1.0);`;
/** Darkens what is under it, and shines for a moment. */
const WET_LIGHT = /* glsl */ `{
  // By what really falls here, as a midnight with a sky of its own is still lit the way a day is.
  vec3 here = clamp(outgoingLight, vec3(0.02), vec3(1.1));
  float fresh = 1.0 - smoothstep(0.2, 3.0, age), edge = vFleck == 0.0 && found.x > -PX * 0.75 ? 1.0 : 0.0, dark = 0.42 * left;
  vec3 eye = normalize(vViewPosition);
  float bright = fresh * (edge * 0.24 + 0.5 * pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 3.0));
  vec3 shine = vec3(0.45, 0.82, 1.0);
  if (found.y < 0.0) { bright = max(bright, 0.75 * fresh); shine = vec3(0.86, 0.97, 1.0); }
  if (wet) bright += fresh * 0.8 * pow(max(0.0, dot(normal, normalize(mat3(viewMatrix) * sun + eye))), 40.0);
  bright = min(bright, 0.85);
  diffuseColor.a = dark + bright - dark * bright;
  outgoingLight = here * (vec3(0.02, 0.10, 0.20) * dark * (1.0 - bright) + shine * bright) / max(diffuseColor.a, 0.001);
}
#include <opaque_fragment>`;
/**
 * The same for a look of its own: the ground beneath a flat shade darker, cut out with a smooth edge that draws in as
 * it dries.
 */
const flatWet = (paint: Pick<Paintwork, 'elapsed'>) =>
  new ShaderMaterial({
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: ZeroFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: DstColorFactor,
    uniforms: { elapsed: paint.elapsed },
    vertexShader: `attribute vec3 local;
attribute vec4 shape;
uniform float elapsed;
varying vec2 vAt;
varying float vFar;
flat varying float vFleck;
flat varying vec4 vShape;
void main() {
  vAt = local.xy; vFleck = local.z; vShape = vec4(shape.x, elapsed - shape.y, shape.zw);
  vec4 at = viewMatrix * vec4(position, 1.); vFar = -at.z; gl_Position = projectionMatrix * at;
  // A little nearer than it is, by a share of how far off it is, or it would flicker through what it lies on.
  gl_Position.z += projectionMatrix[3][2] * .0024;
}`,
    fragmentShader: `varying vec2 vAt;
varying float vFar;
flat varying float vFleck;
flat varying vec4 vShape;
${SHAPE}
void main() {
  float age = vShape.y, edge = vFleck > 0. ? fleckAt(vAt, vFleck, age).x : shapeAt(vAt, uint(vShape.x + .5), age, vShape.zw).x;
  // A little wider than the rest of the game has it, which goes by whole squares, so that nothing of an older one
  // shows round it.
  if (edge >= ${(PX * 0.4).toFixed(4)} - .34 * smoothstep(${(WET_FOR * 0.45).toFixed(1)}, ${WET_FOR.toFixed(1)}, age)) discard;
  vec3 dark = age < ${(WET_FOR * 0.6).toFixed(1)} ? vec3(.68, .75, .82) : vec3(.82, .87, .91);
  gl_FragColor = vec4(mix(dark, vec3(1.), floor(smoothstep(60., 200., vFar) * 3. + .5) / 3.), 1.);
}`,
  });

/** The seed and the rest come through flat, so exactly. */
const VARYINGS = /* glsl */ `#include <common>
varying vec2 vAt;
flat varying float vFleck;
flat varying vec4 vShape;`;
const VERTEX = /* glsl */ `
attribute vec3 local;
attribute vec4 shape;
uniform float elapsed;`;
const PLACE = /* glsl */ `#include <begin_vertex>
vAt = local.xy; vFleck = local.z;
vShape = vec4(shape.x, elapsed - shape.y, shape.zw);`;
const FRAGMENT = /* glsl */ `
uniform bool wet;
uniform float wash;
const float PX = ${PX};
vec2 paintAt(vec2 p, float age) {
  return vFleck > 0.0 ? fleckAt(p, vFleck, age)
    : shapeAt(p, uint(vShape.x + 0.5), age, vShape.zw);
}`;
/** Paint's colour: a darker edge, a shine, and paler where rain has run over it. */
const PAINT_SHAPE = /* glsl */ `#include <normal_fragment_begin>
float age = vShape.y;
vec2 at = (floor(vAt / PX) + 0.5) * PX;
vec2 found = paintAt(at, age);
float gloss = 1. - smoothstep(.5, 6., age);
if (found.x >= 0.0) discard;
// Flecks are too small for an edge.
if (vFleck == 0.0 && found.x > -PX * 0.75) diffuseColor.rgb *= 0.64;
else if (!wet && found.y < 0.0)
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), mix(0.45, 0.9, 1.0 - smoothstep(0.5, 5.0, age)));
if (wash > 0.0) {
  // It pales as the rain runs over it, in streaks down a wall and all over on the flat.
  float run = step(0.55, fract(sin(floor(vAt.x / PX) * 12.9898 + mod(vShape.x, 97.0)) * 43758.5453));
  float streak = abs((normal * mat3(viewMatrix)).y) > 0.5 ? 0.7 : 0.25 + 0.75 * run;
  float open = smoothstep(0.3, 0.7, vLight.a) * smoothstep(1.5, 30.0, age);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.86, 0.9), 0.55 * wash * streak * open);
}`;
/** Its light, and in the wet a raised gloss. */
const PAINT_LIGHT = /* glsl */ `outgoingLight = day
  ? mix(outgoingLight, diffuseColor.rgb, 0.85)
  : max(outgoingLight, diffuseColor.rgb * 0.1);
if (wet) {
  // A raised meniscus around each splat. The glint follows the eye and fades as paint dries.
  vec3 eye = normalize(vViewPosition);
  vec3 lightDir = mat3(viewMatrix) * sun;
  float edge = 1.0 - smoothstep(0.0, PX * 1.6, -found.x);
  vec3 face = abs(normal * mat3(viewMatrix));
  vec3 bulge = mat3(viewMatrix) * (face.x > 0.5 ? vec3(0.0, at.y, at.x) :
    face.y > 0.5 ? vec3(at.x, 0.0, at.y) : vec3(at, 0.0));
  vec3 n = normalize(normal + bulge * (0.85 + 1.5 * edge));
  float glint = pow(max(0.0, dot(n, normalize(lightDir + eye))), 48.0);
  float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);
  outgoingLight *= 1.0 - gloss * (0.12 + 0.24 * edge);
  outgoingLight += gloss * (vec3(1.0, 0.93, 0.8) * glint * 1.2 + vec3(0.68, 0.86, 1.0) * rim * 0.7);
  if (found.y < 0.0) outgoingLight = mix(outgoingLight, vec3(1.0), 0.65 * gloss);
}
#include <opaque_fragment>`;

/** `under` lays down the depth of water, before what is seen of it (paintwork.ts). */
export function paintMaterial(paint: Paintwork, under = false): Material {
  if (style.now && paint.watery) return flatWet(paint);
  const m = lit(
    new MeshLambertMaterial({
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const before = m.onBeforeCompile;
  m.userData.ultra = { kind: 'paint', paint, under };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.elapsed = paint.elapsed;
    s.uniforms.wet = paint.wet;
    s.uniforms.wash = paint.wash;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', VARYINGS + VERTEX)
      .replace('#include <begin_vertex>', PLACE);
    // The snapped outline must agree with Cover on every setting.
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', VARYINGS + SHAPE + FRAGMENT)
      .replace('#include <normal_fragment_begin>', paint.watery ? WET_SHAPE : PAINT_SHAPE)
      .replace('#include <opaque_fragment>', paint.watery ? WET_LIGHT : PAINT_LIGHT);
  };
  return m;
}

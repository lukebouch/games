// First-person boxes are close enough to see the grain of the wood, and a few millimetres of rounding on each edge.
import type { MeshLambertMaterial } from 'three';
import { rgb } from '../kit/three/color.ts';
import { C } from './look.ts';
import { IRON, STEEL, WOODS } from './look.ts';
import { seen } from './shading.ts';

/**
 * Lines along the longest side of each piece of wood, bending round a knot, and rings on its sawn ends. ultra/props.ts
 * has the same.
 */
const GRAIN = `
float woodGrain(vec2 p, float seed, float kind) {
  float f;
  if (kind > 1.5) f = length(p + vec2(.011, .007) * sin(vec2(seed, seed * 1.7))) * 115.;
  else {
    vec2 q = p - vec2(.07 * sin(seed * 3.1), .015 * sin(seed * 5.3));
    f = (q.y * (1. - .85 * exp(-q.x * q.x * 900. - q.y * q.y * 5000.)) + .0022 * sin(p.x * 24. + seed) + .0009 * sin(p.x * 61. + seed * 2.)) * 85.;
  }
  float t = fract(f), line = smoothstep(.45, .85, t) * (1. - smoothstep(.88, 1., t));
  line *= 1. - smoothstep(.3, .8, fwidth(f));
  return 1.05 - .36 * line - .07 * sin(f * 1.9 + seed);
}`;

export function gunFinish(m: MeshLambertMaterial) {
  const before = m.onBeforeCompile;
  m.userData.ultra = { kind: 'gun' };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.polishOn = seen.shadowMode;
    const decl = `#include <common>
uniform float polishOn;
varying vec2 vFaceAt;
flat varying vec2 vFaceSize;
flat varying vec3 vAlong;
flat varying float vPolish;
varying vec2 vGrainAt;
// The piece's seed, and 0 for no grain, 1 along it or 2 across its end.
flat varying vec2 vWood;`;
    s.vertexShader = s.vertexShader.replace('#include <common>', decl).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vWood = vec2(0.);
if (${WOODS.map(c => `distance(instanceColor, vec3(${rgb(c)})) < .001`).join(' || ')}) {
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 way = size.x > max(size.y, size.z) ? vec3(1.,0.,0.) : size.y > size.z ? vec3(0.,1.,0.) : vec3(0.,0.,1.);
  bool end = abs(dot(normal, way)) > .5;
  vec3 a = end ? way.yzx : way, b = end ? way.zxy : cross(normal, way);
  vGrainAt = vec2(dot(position * size, a), dot(position * size, b));
  vWood = vec2(dot(size, vec3(91., 57., 23.)) + dot(normal, vec3(1., 2., 4.)), end ? 2. : 1.);
}
if (polishOn > .5) {
  // Work on the two axes of each face, in metres after the rig scales the unit cube.
  vec3 u = abs(normal.x) > 0.5 ? vec3(0.,0.,1.) : vec3(1.,0.,0.);
  vec3 v = cross(normal, u);
  mat3 boxToView = mat3(modelViewMatrix) * mat3(instanceMatrix);
  vFaceSize = vec2(length(boxToView * u), length(boxToView * v));
  vFaceAt = vec2(dot(position, u), dot(position, v)) * vFaceSize;
  vAlong = normalize(boxToView * u);
  // The same rig draws the sleeves and hands. Keep fabric matte, polish the metal
  // and lens, and pick out the tiny blocks of paint poured in a reload.
  vPolish = distance(instanceColor, vec3(${rgb(STEEL)})) < .001 ||
            distance(instanceColor, vec3(${rgb(IRON)})) < .001 ? .78 :
            distance(instanceColor, vec3(${rgb(C.lens)})) < .001 ? 1. :
            distance(instanceColor, vec3(${rgb(C.ink)})) < .001 ? .36 :
            max(vFaceSize.x, vFaceSize.y) < .05 ? .64 : .08;
}`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', decl + GRAIN)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (vWood.y > .5) diffuseColor.rgb *= woodGrain(vGrainAt, vWood.x, vWood.y);`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
if (polishOn > .5 && vision < .5) {
  vec2 margin = vFaceSize * .5 - abs(vFaceAt);
  vec2 slope = sign(vFaceAt) * (1. - smoothstep(vec2(0.), min(vec2(.0038), vFaceSize * .3), margin));
  normal = normalize(normal + .82 * (vAlong * slope.x + cross(normal, vAlong) * slope.y));
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
if (polishOn > .5 && vision < .5) {
  vec3 eye = normalize(vViewPosition);
  vec3 ray = reflect(-eye, normal);
  float rim = pow(1. - clamp(dot(normal, eye), 0., 1.), 4.);
  float glint = pow(max(dot(ray, directionalLights[0].direction), 0.), mix(14., 110., vPolish));
  vec3 sky = getHemisphereLightIrradiance(hemisphereLights[0], ray) * (vLight.a * RECIPROCAL_PI);
  vec3 lampsHere = 2. * lamps * vLight.rgb;
  outgoingLight += vPolish * ((sky + lampsHere) * (.045 + .37 * rim) + directionalLights[0].color * (.24 * glint));
}
#include <opaque_fragment>`,
      );
  };
  return m;
}

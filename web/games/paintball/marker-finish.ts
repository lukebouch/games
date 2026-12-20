// First-person boxes are close enough to see a few millimetres of rounding on each edge.
import type { MeshLambertMaterial } from 'three';
import { rgb } from '../../kit/three/color.ts';
import { C } from './look.ts';
import { BRASS, STEEL } from './markers.ts';
import { seen } from './shading.ts';

export function markerFinish(m: MeshLambertMaterial) {
  const before = m.onBeforeCompile;
  m.userData.ultra = { kind: 'marker' };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.polishOn = seen.shadowMode;
    const decl = `#include <common>
uniform float polishOn;
varying vec2 vFaceAt;
flat varying vec2 vFaceSize;
flat varying vec3 vAlong;
flat varying float vPolish;`;
    s.vertexShader = s.vertexShader.replace('#include <common>', decl)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (polishOn > .5) {
  // Work on the two axes of each face, in metres after the rig scales the unit cube.
  vec3 u = abs(normal.x) > 0.5 ? vec3(0.,0.,1.) : vec3(1.,0.,0.);
  vec3 v = cross(normal, u);
  mat3 boxToView = mat3(modelViewMatrix) * mat3(instanceMatrix);
  vFaceSize = vec2(length(boxToView * u), length(boxToView * v));
  vFaceAt = vec2(dot(position, u), dot(position, v)) * vFaceSize;
  vAlong = normalize(boxToView * u);
  // The same rig draws the sleeves and hands. Keep fabric matte, polish the steel
  // and lens, and pick out the individual tiny blocks of paint in the hopper.
  vPolish = distance(instanceColor, vec3(${rgb(STEEL)})) < .001 ||
            distance(instanceColor, vec3(${rgb(BRASS)})) < .001 ? .78 :
            distance(instanceColor, vec3(${rgb(C.lens)})) < .001 ? 1. :
            distance(instanceColor, vec3(${rgb(C.ink)})) < .001 ? .36 :
            max(vFaceSize.x, vFaceSize.y) < .05 ? .64 : .08;
}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', decl)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
if (polishOn > .5 && vision < .5) {
  vec2 margin = vFaceSize * .5 - abs(vFaceAt);
  vec2 slope = sign(vFaceAt) * (1. - smoothstep(vec2(0.), min(vec2(.0038), vFaceSize * .3), margin));
  normal = normalize(normal + .82 * (vAlong * slope.x + cross(normal, vAlong) * slope.y));
}`)
      .replace('#include <opaque_fragment>', `
if (polishOn > .5 && vision < .5) {
  vec3 eye = normalize(vViewPosition);
  vec3 ray = reflect(-eye, normal);
  float rim = pow(1. - clamp(dot(normal, eye), 0., 1.), 4.);
  float glint = pow(max(dot(ray, directionalLights[0].direction), 0.), mix(14., 110., vPolish));
  vec3 sky = getHemisphereLightIrradiance(hemisphereLights[0], ray) * (vLight.a * RECIPROCAL_PI);
  vec3 lampsHere = 2. * lamps * vLight.rgb;
  outgoingLight += vPolish * ((sky + lampsHere) * (.045 + .37 * rim) + directionalLights[0].color * (.24 * glint));
}
#include <opaque_fragment>`);
  };
  return m;
}

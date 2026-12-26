import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import { seen } from './shading.ts';
import type { Box } from './world.ts';

/** Air lit by the revolving optic. Two quads in one draw: the radial beam
 * turns around the mast, and the flare stays on the lens. Neither casts
 * light onto players or into rooms. The normal depth test hides both. */
export function lighthouse(lens: Box, night: boolean) {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1]),
      3,
    ),
  );
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.boundingSphere = new Sphere(new Vector3(), 57);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { drift: seen.drift, vision: seen.vision, quality: seen.shadowMode, night: { value: night } },
    vertexShader: `
uniform float drift, vision, quality;
uniform bool night;
varying vec3 at;
varying float strength;
void main() {
  vec3 lamp = modelMatrix[3].xyz;
  vec3 eye = cameraPosition - lamp;
  float distanceToLamp = length(eye);
  float angle = drift * .54;
  vec3 axis = vec3(cos(angle), .03, sin(angle));
  vec3 look = eye / max(.01, distanceToLamp);
  float toward = smoothstep(.8, .997, dot(look, axis));
  float fade = smoothstep(3., 12., distanceToLamp) * (1. - smoothstep(65., 140., distanceToLamp));
  vec3 p;
  if (position.z < .5) {
    float t = position.x;
    vec3 side = cross(axis, look);
    side /= max(.001, length(side));
    p = lamp + axis * (t * 55.) + side * position.y * (.7 + 3.7 * t);
    strength = (night ? .24 : .115) * (1. + .45 * toward);
  } else {
    vec3 offset = vec3(position.xy, 0.) * mat3(viewMatrix);
    p = lamp + look * 1.55 + offset * (2.3 + 1.45 * toward);
    strength = (night ? .38 : .18) + .49 * toward;
  }
  at = position;
  strength *= vision > .5 || quality < .5 ? 0. : fade;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `
varying vec3 at;
varying float strength;
void main() {
  float w = 1. - smoothstep(.0, 1., abs(at.y));
  float along = 1. - smoothstep(0., 1., at.x);
  float halo = max(0., 1. - length(at.xy));
  float a = at.z < .5 ? w * along * along : halo * halo;
  gl_FragColor = vec4(1., .74, .35, a * strength);
  #include <colorspace_fragment>
}`,
  });
  material.userData.ultra = { kind: 'lighthouse', night };
  material.forceSinglePass = true;
  const mesh = new Mesh(g, material);
  mesh.position.set((lens.x0 + lens.x1) * 0.5, (lens.y0 + lens.y1) * 0.5, (lens.z0 + lens.z1) * 0.5);
  return mesh;
}

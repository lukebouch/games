// Elimination's ring in the poster look: tall flat panels in two strengths of one ink, ruled across so that its height can be read, and cut off in steps toward the top, or it would colour half the sky.
import { DoubleSide, ShaderMaterial } from 'three';
import { INK, press } from './press.ts';

export function ring() {
  const strength = { value: 0.3 };
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { ...press, strength },
    vertexShader: 'varying vec3 at; varying vec2 wide; void main() { at = vec3(position.x, (modelMatrix * vec4(position, 1.)).y, position.z); wide = vec2(length(modelMatrix[0].xyz), 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 at; varying vec2 wide; uniform float strength; ${INK}
void main() {
  // Panels of four to eight metres however wide it is, so that they halve in number now and then as it closes and never slide.
  float n = exp2(floor(log2(6.2831853 * wide.x / 4.))), u = atan(at.x, at.z) / 6.2831853 * n, w = max(fwidth(at.y), 1e-4);
  float even = step(.5, fract(u * .5)), rule = abs(fract(at.y / 9. + .5) - .5) * 9., k = mix(.28, .46, even), tall = at.y + 5. * even;
  k *= tall < 34. ? 1. : tall < 62. ? .6 : tall < 96. ? .28 : 0.;
  if (k == 0.) discard;
  k = mix(k, min(1., k * 1.9), 1. - smoothstep(.16, .16 + w, rule));
  gl_FragColor = vec4(asLight(mix(vec3(1., .3, .52), vec3(1., .56, .68), 1. - smoothstep(.16, .16 + w, rule))), k * min(1., strength));
#include <colorspace_fragment>
}` });
  m.onBeforeRender = () => { strength.value = m.opacity; };
  return m;
}

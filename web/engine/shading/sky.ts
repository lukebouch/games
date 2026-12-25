// The sky and what shines in it: its colours, the sun or moon, the stars, and the glow round every lamp.
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  Points,
  PointsMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { AURORA } from '../aurora.ts';
import { SEA, SEA_WHERE, sea } from '../sea.ts';
import { CLOUDS } from '../weather.ts';
import type { World } from '../world.ts';
import { seen } from './seen.ts';

// The exact same sky as the dome at the far clip, including on battery saver.
// Compute this per vertex on Low, where the fog sometimes cuts across a peak.
export const GRADIENT = `
uniform vec4 warm, dusk;
uniform float sunk;
vec3 gradient(vec3 dir, vec3 sun, vec3 horizon, vec3 high, bool night) {
  float up = max(0., dir.y);
  vec3 sky = mix(horizon, high, smoothstep(0.0, 0.52, up));
  sky *= 1.0 - 0.34 * smoothstep(0.27, 1.0, up);
  float d = max(0., 1. - dot(dir, sun));
  if (!night) {
    // Warm scattered light gathers close to the sun. Keep a cooler opposite
    // horizon so looking away still shows the colour of the hour.
    float arc = smoothstep(0., .89, d);
    float band = (1. - smoothstep(.02, .58, up)) * mix(1., smoothstep(-.17, -.01, dir.y), sunk);
    sky = mix(sky, dusk.rgb, arc * band * dusk.a);
    sky += (1. - arc) * band * warm.a * warm.rgb;
  }
  return sky;
}`;

const DOME_VERTEX = `varying vec3 ray;
void main() {
  ray = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const DOME_FRAGMENT = `varying vec3 ray;
uniform vec3 high, horizon, sun, east, sunlight;
uniform float bloom, wide;
uniform bool night, moon;
${CLOUDS}
#ifdef AURORA
${AURORA}
#endif
${GRADIENT}
#ifdef SEA
${SEA}
#endif
void main() {
  vec3 dir = normalize(ray);
  #ifdef SEA
    if (seaBelow()) {
      gl_FragColor = vec4(seaThrough(vec3(0.), dir, 1e4), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
  float d = max(0., 1. - dot(dir, sun));
  vec3 sky = gradient(dir, sun, horizon, high, night);
  #ifdef AURORA
    sky += northernLights(dir);
  #endif
  if (d < 0.6) {
    // Thick cloud hides it all but for a pale patch.
    float veil = 1. - .94 * smoothstep(0., .22, weather.x);
    float glow = (1.0 - smoothstep(0.0, 0.6, d)) / (1.0 + 42.0 * d) * veil;
    sky += (moon ? vec3(0.04, 0.08, 0.16) : vec3(1.07, .69, .23)) * glow;
    if (!moon) sky += bloom * sunlight * (0.21 / (1.0 + 78.0 * d)) * veil;
    float box = max(abs(dot(dir, east)), abs(dot(dir, cross(sun, east))));
    float size = (moon ? 0.039 : 0.063) * wide;
    vec3 disc = night ? vec3(0.67, 0.78, 1.0) : moon ? sunlight : vec3(1.0, 1.0, 0.88);
    sky = mix(mix(sky, disc, veil), sky, smoothstep(size - .0018, size + .0018, box));
  }
  gl_FragColor = vec4(sky, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * The square sun or moon, its halo and the gradient down to the horizon in one draw. `moon` is there without the rest
 * of an ordinary night in a world with heavens of its own, and `wet` is for whoever is in the water.
 */
export function skyDome({
  high,
  horizon,
  night,
  disc = 1,
  polar = false,
  moon = night,
  wet,
}: {
  high: string | Color;
  horizon: Color;
  night: boolean;
  /** By how much the sun or moon is bigger than usual. */
  disc?: number;
  polar?: boolean;
  moon?: boolean;
  wet: boolean;
}) {
  const east = new Vector3(seen.sun.value.z, 0, -seen.sun.value.x).normalize();
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    defines: { ...(moon && polar ? { AURORA: 1 } : {}), ...(wet ? { SEA: 1 } : {}) },
    uniforms: {
      ...(wet ? sea.uniforms : {}),
      aurora: seen.aurora,
      drift: seen.drift,
      weatherMap: seen.weatherMap,
      weather: seen.weather,
      warm: seen.warm,
      dusk: seen.dusk,
      sunk: seen.sunk,
      high: { value: typeof high === 'string' ? new Color(high) : high },
      horizon: { value: horizon },
      sun: seen.sun,
      bloom: seen.glow,
      sunlight: seen.sunColour,
      east: { value: east },
      night: { value: night },
      moon: { value: moon },
      wide: { value: disc },
    },
    vertexShader: DOME_VERTEX,
    fragmentShader: DOME_FRAGMENT,
  });
  material.userData.ultra = {
    kind: 'sky',
    high: material.uniforms.high.value,
    horizon,
    night,
    moon,
    disc,
    east,
    polar,
  };
  const dome = new Mesh(new SphereGeometry(1500, 24, 16), material);
  dome.renderOrder = 2;
  dome.frustumCulled = false;
  return dome;
}

const STARS_VERTEX = `
uniform float time;
varying vec3 tint;
void main() {
  float key = fract(dot(position, vec3(.00251, .00473, .00811)));
  float sparkle = .86 + .14 * sin(time * (1. + key) + position.x);
  float warmth = fract(key * 123.7);
  tint = mix(vec3(.53, .66, 1.), vec3(1., .86, .64), warmth);
  tint *= (.047 + .73 * pow(key, 5.)) * sparkle;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  gl_PointSize = 1. + step(.82, key) + step(.981, key);
}`;
const STARS_FRAGMENT = `
varying vec3 tint;
void main() {
  vec2 d = gl_PointCoord - .5;
  gl_FragColor = vec4(tint * exp(-8. * dot(d, d)), .86);
  #include <colorspace_fragment>
}`;

/** Stars, at the same places every night, with a gap for a moon `disc` times as big as usual. */
export function stars(polar: boolean, disc: number) {
  const at: number[] = [];
  const count = polar ? 1360 : 450;
  const { x: sunX, y: sunY, z: sunZ } = seen.sun.value;
  for (let i = 0; i < count; i++) {
    const turn = i * 2.39996;
    const y = 0.06 + ((((Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1) * 0.92;
    const across = Math.sqrt(1 - y * y);
    const x = Math.cos(turn) * across;
    const z = Math.sin(turn) * across;
    if (x * sunX + y * sunY + z * sunZ < 1 - 0.003 * disc ** 2) at.push(x * 1400, y * 1400, z * 1400);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  // A few bright guiding stars, many quiet pinpricks. Use the shared
  // clock so the sky rests along with the world in reduced motion.
  const points = new Points(
    geometry,
    new ShaderMaterial({
      userData: { ultra: { kind: 'stars' } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { time: seen.drift },
      vertexShader: STARS_VERTEX,
      fragmentShader: STARS_FRAGMENT,
    }),
  );
  points.renderOrder = 3;
  return points;
}

/** What a lamp glows in, unless it has a halo of its own. */
const HALO = '#ffb04e';
const HALO_VERTEX = `#include <logdepthbuf_vertex>
gl_PointSize *= 1.0 + 0.8 * bloom;
float d = -mvPosition.z;
strength = smoothstep(0.3, 1.0, d) * (1.0 - smoothstep(18.0, 55.0, d));`;
const HALO_IN_WATER = `
// Water spreads the light of a lamp in it wide, and carries it a long way.
if (position.y < seaLevel) { gl_PointSize *= seaNight < .5 ? 1.5 : 2.6; strength = smoothstep(.3, 2., d) * exp(-.034 * d) * (seaNight < .5 ? .7 : 1.); }`;
/** One soft spot per lit lamp. Test against the scene depth so walls hide the glow too. */
export function halos(w: World, night: boolean, wet = false) {
  const geometry = new BufferGeometry();
  const at: number[] = [];
  // Ceiling lamps cast from below the bulb. Lanterns cast from the centre.
  for (const lamp of w.lamps) at.push(lamp.x, lamp.y + (lamp.night ? 0 : 0.4), lamp.z);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  // Each its own colour, if any is not a lamp's: a crystal's, or a mushroom's.
  const coloured = w.lamps.some(lamp => lamp.halo);
  if (coloured) {
    const colours = w.lamps.flatMap(lamp => new Color(lamp.halo ?? HALO).toArray());
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colours), 3));
  }
  const material = new PointsMaterial({
    userData: { ultra: { kind: 'halos', night } },
    color: coloured ? '#fff' : HALO,
    vertexColors: coloured,
    size: 1.55,
    transparent: true,
    opacity: night ? 0.62 : 0.32,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.vision = seen.vision;
    shader.uniforms.bloom = seen.glow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float bloom;')
      .replace('#include <logdepthbuf_vertex>', HALO_VERTEX + (wet ? HALO_IN_WATER : ''));
    if (wet) {
      shader.vertexShader = SEA_WHERE + shader.vertexShader;
      Object.assign(shader.uniforms, sea.uniforms);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float vision, bloom;')
      .replace(
        '#include <opaque_fragment>',
        `float falloff = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
float core = max(0.0, 1.0 - (1.0 - falloff) * (1.0 + 0.8 * bloom));
diffuseColor.a *= strength * (core * core + 0.45 * bloom * falloff * falloff) * (1.0 - step(0.5, vision));
#include <opaque_fragment>`,
      );
  };
  return new Points(geometry, material);
}

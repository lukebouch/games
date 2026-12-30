// How the far scenery (far.ts) is drawn: in the field's own sunlight, with a haze of its own that lets a mountain show
// kilometres after the sea round it is lost.
// The colour it goes to is the sky's behind it, so it is never cut out of it, and it goes sooner by the water, so that
// everything stands in the mist at its feet.
import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  DoubleSide,
  type Material,
  Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three';
import { HIGHLIGHTS } from '../exposure.ts';
import { SEA, sea } from '../sea.ts';
import { GRADIENT, seen, water } from '../shading.ts';
import type { Ripples } from '../water.ts';
import { CLOUDS } from '../weather.ts';
import type { Far } from './sheet.ts';

/**
 * How far the camera sees where there is far scenery, and by how much the sky is drawn bigger to stand beyond it all.
 */
export const FAR_EYE = 11_000;
export const FAR_SKY = 6.9;
/** The sky behind whatever is `dir` from the eye, all but the sun itself (shading.ts `skyDome`). */
const BEHIND = `${GRADIENT}
uniform bool moon;
vec3 behind(vec3 dir) {
  vec3 sky = gradient(dir, sun, airColour, skyTop, !day);
  float d = max(0., 1. - dot(dir, sun));
  if (d < .6 && day) sky += (moon ? vec3(.04, .08, .16) : vec3(1.07, .69, .23)) * ((1. - smoothstep(0., .6, d)) / (1. + 42. * d)) * (1. - .94 * smoothstep(0., .22, weather.x));
  return sky;
}`;

/** What the sky's colours go by, besides the air and the sky overhead. */
const SKIES = {
  warm: seen.warm,
  dusk: seen.dusk,
  sunk: seen.sunk,
  weather: seen.weather,
  ridge: seen.ridge,
  moon: seen.moon,
};

function farShape(b: Far) {
  const g = new BufferGeometry();
  const n = b.pos.length / 12;
  const idx = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
  for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  g.setAttribute('position', new BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new BufferAttribute(b.nor, 4, true));
  g.setAttribute('tint', new BufferAttribute(b.tint, 4, true));
  g.setAttribute('light', new BufferAttribute(b.light, 4, true));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

const VERTEX = `#include <common>
#include <lights_pars_begin>
attribute vec4 light;
#ifndef USE_INSTANCING
attribute vec4 tint;
#endif
uniform vec3 sun;
varying vec3 vCol, vFill, vBeam, vWorld;
flat varying vec3 vFace;
flat varying float vKind;
const vec3 SKY_DIR = vec3(0., .87621591, -.48191875);
void main() {
  vec4 at = vec4(position, 1.);
  vec3 n = normal;
  float kind = light.x, sunlit = light.z;
  #ifdef USE_INSTANCING
    at = instanceMatrix * at;
    at.xyz += modelMatrix[3].xyz;
    n = normalize(mat3(instanceMatrix) * normal);
    vCol = instanceColor;
  #else
    kind *= 255.;
    vCol = tint.rgb * tint.rgb;
  #endif
  vKind = floor(kind + .5); vFace = n; vWorld = at.xyz;
  float up = .5 * dot(n, SKY_DIR) + .5, facing = max(0., dot(n, sun));
  // Steam and cloud let the light through them, so their far side is never dark.
  if (vKind == 5.) { up = .5 + .5 * up; facing = .35 + .65 * facing; }
  vFill = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, up) * RECIPROCAL_PI * light.y * vec3(1.12, 1.22, 1.4);
  vBeam = directionalLights[0].color * (facing * RECIPROCAL_PI * sunlit) * vec3(1.3, 1.22, 1.07);
  if (vKind == 6.) vBeam = vBeam.g * vec3(1., 1.07, 1.16);
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const FRAGMENT = `#include <common>
uniform vec3 airColour, skyTop, sun, ridge;
uniform float clear, fogNear, fogFar;
uniform bool day;
varying vec3 vCol, vFill, vBeam, vWorld;
flat varying vec3 vFace;
flat varying float vKind;
#ifdef SEA
${SEA}
#endif
${CLOUDS}
${HIGHLIGHTS}
${BEHIND}
float chance(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/** How much of a pattern with \`rate\` of its cells to a pixel is left to see: none by the time they are as small as pixels. */
float plain(vec2 p) { vec2 w = fwidth(p); return 1. - smoothstep(.28, .8, max(w.x, w.y)); }
void main() {
  #ifdef SEA
    // With the eye half under, there is only water below the line.
    if (seaBelow()) {
      gl_FragColor = vec4(seaSeen(vec3(0.), vWorld, true), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
  vec3 toEye = cameraPosition - vWorld;
  float dist = length(toEye);
  vec3 dir = -toEye / max(.01, dist);
  vec3 light = vFill * weather.z + vBeam * cloudLight(vWorld, sun) * weather.y;
  float side = 1. - step(.6, abs(vFace.y));
  // Along the face, and up it, in metres.
  vec2 uv = side > .5 ? vec2(dot(vWorld.xz, vec2(vFace.z, -vFace.x)), vWorld.y) : vWorld.xz;
  vec3 col = vCol * light;
  float clearer = 0.;
  if (vKind < .5) {
    // Blocks of slightly different shades, for whoever looks closer.
    vec2 p = uv / vec2(5., 3.2);
    float near = plain(p);
    if (near > 0.) col *= 1. + (chance(floor(p)) - .5) * .17 * near;
  } else if (vKind == 1.) {
    if (side > .5) {
      vec2 p = uv / vec2(5.4, 6.2), f = fract(p);
      float pane = mix(.62, step(.2, f.x) * step(.26, f.y), plain(p));
      vec2 q = floor(uv / vec2(16.2, 24.8));
      float n = chance(q + 3.);
      vec3 out_ = reflect(dir, vFace);
      // A pane here and there is set just so, and throws the sun back at you. Others do as you move.
      vec2 lean = normalize(out_.xz + 1e-4), key = normalize(sun.xz);
      float turn = (n - .5) * 1.5, blaze = smoothstep(.988, .999, dot(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * lean, key)) * step(.3, chance(q + 9.)) * vBeam.g;
      vec3 glass = mix(vec3(.055, .12, .2), vec3(.5, .72, .92), .2 + .4 * n) * (.35 + .75 * light.g);
      if (moon) glass = mix(glass * .4, vec3(1., .72, .34), step(.55, chance(floor(p) + 5.)) * .9);
      col = mix(col, glass, pane * .8) + vec3(2.6, 1.6, .5) * blaze;
      clearer = blaze * .72;
    }
  } else if (vKind == 2.) {
    // Water coming down in threads.
    vec2 p = vec2(uv.x / 2.1, (vWorld.y + drift * 21.) / 15.);
    p.y += chance(vec2(floor(p.x), 3.)) * 7.;
    float thread = mix(.5, chance(floor(p)), plain(p));
    col = mix(vec3(.5, .78, .9), vec3(1.25), thread) * (light * .4 + .62); clearer = .4;
  } else if (vKind == 3.) {
    col = vCol * 1.35; clearer = .62;
  } else if (vKind == 4.) {
    vec2 p = (side > .5 ? vec2(uv.x, vWorld.y + drift * 5.) : uv + drift * vec2(.7, .4)) / 9.;
    float crust = mix(.35, step(.64, chance(floor(p))), plain(p));
    float beat = .88 + .12 * sin(drift * 1.7 + dot(vWorld, vec3(.011)));
    col = mix(vec3(1.7, .4, .03), vec3(.5, .07, .03), crust) * beat; clearer = .7;
  }
  col = highlights(col);
  // Bluer first, as far hills are, and then away into the sky. By the water it is as thick as it is over the sea, which on Low is lost not far from the shore.
  float far_ = 1. - exp(-pow(dist / (clear * 1.6), 1.25)), foot = exp(-max(0., vWorld.y) / (16. + dist * .012));
  float sea = smoothstep(fogNear, fogFar, dist);
  vec3 sky = behind(dir);
  vec3 blue = mix(ridge, sky, .42 + .5 * far_);
  float haze = max(far_, mix(far_, sea * .96, foot * .85)) * (1. - clearer);
  col = mix(col, day ? blue : airColour, haze);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

/**
 * For the meshes from `farShape`, or for kit/three's Boxes, whose light is then what a face is made of (sheet.ts), how
 * open it is, how much sun it gets, and how solid it is. `sky` is the sky's colour overhead, and `boxes` whether it is
 * for those.
 */
export function farMat(sky: Color, boxes = false) {
  const uniforms = UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog, {}]);
  Object.assign(
    uniforms,
    {
      sun: seen.sun,
      day: seen.day,
      drift: seen.drift,
      airColour: seen.air,
      weatherMap: seen.weatherMap,
      skyTop: { value: sky },
      clear: seen.clear,
      ...SKIES,
    },
    sea.on ? sea.uniforms : {},
  );
  const m = new ShaderMaterial({
    lights: true,
    fog: true,
    uniforms,
    defines: sea.on ? { SEA: '' } : {},
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  m.userData.ultra = { kind: 'far', sky, boxes };
  return m;
}

/** Has open water go into the colour of the sky by the time it gets there. */
export function intoSky(m: Material, sky: Color) {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${key}-far`;
  m.userData.ultra = { ...m.userData.ultra, far: true };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.skyTop = { value: sky };
    s.uniforms.airColour = seen.air;
    s.uniforms.clear = seen.clear;
    Object.assign(s.uniforms, SKIES);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform vec3 skyTop, airColour;\nuniform float clear;\n${BEHIND}\nvoid main() {`)
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
{ vec3 off = vWater.xyz - cameraPosition; float d = length(off); gl_FragColor = mix(gl_FragColor, linearToOutputTexel(vec4(behind(off / d), 1.)), smoothstep(clear * .4, clear * 1.5, d) * step(vWater.y, cameraPosition.y)); }`,
      );
  };
  return m;
}
/** The open sea as it is everywhere else (shading.ts `water`), out to islands kilometres off. */
export function farSea(time: { value: number }, ripples: Ripples, sky: Color, fast = true): Material {
  const m = intoSky(water(time, ripples, sky, fast, undefined, 'far'), sky);
  if (sea.on) m.side = DoubleSide;
  return m;
}
/** The far scenery of a map as meshes, all of one material. */
export function farMeshes(all: readonly Far[], sky: Color) {
  if (!all.length) return [];
  const mat = farMat(sky);
  return all.map(b => {
    const m = new Mesh(farShape(b), mat);
    m.renderOrder = 1;
    return m;
  });
}

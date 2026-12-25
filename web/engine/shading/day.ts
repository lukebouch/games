// The static map by day, whose sunlight and sky light are baked into its corners and its ground.
import { type Color, DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { HIGHLIGHTS } from '../exposure.ts';
import { DAY_HDR } from '../patches.ts';
import { SEA, sea } from '../sea.ts';
import { CLOUDS } from '../weather.ts';
import { seen } from './seen.ts';
import { SHADOW_PARS, SUN_SHADOW } from './shadows.ts';
import { GRADIENT } from './sky.ts';
import {
  AMBIENT,
  BOUNCE,
  BREEZE,
  definesOf,
  GRAIN,
  type GroundUniforms,
  groundUniforms,
  hiddenBySea,
  SURFACE_FRAGMENT,
  SURFACE_VERTEX,
} from './surface.ts';

const HDR = DAY_HDR.toFixed(1);

const VERTEX = `#include <common>
#include <lights_pars_begin>
#ifndef GROUND_TEX
attribute vec4 ind;
#ifdef TRACED
attribute vec3 radiance;
#endif
#ifdef STATIC_SHADOW
attribute vec4 dir;
#endif
#endif
uniform vec3 sun;
uniform float drift, breeze, shadowMode;
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#include <shadowmap_pars_vertex>
#endif
#ifdef GROUND_TEX
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vDirBase;
#elif defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
varying vec3 vIndirect;
varying vec3 vDirect;
#else
varying vec3 vCol;
#endif
varying vec4 vView;
const vec3 SKY_DIR = vec3(0.0, 0.87621591, -0.48191875);
${BREEZE}
${SURFACE_VERTEX}
void main() {
  #if defined(FIELD) && !defined(GROUND_TEX)
    finishFace();
  #endif
  #ifdef GROUND_TEX
    vec3 wp = position;
  #else
    vec3 wp = inWind(position, ind.a);
  #endif
  vec4 mvPos = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPos;
  vView = vec4(cameraPosition - wp, -mvPos.z);
  #ifdef GROUND_TEX
    vGroundXZ = position.xz;
    vHemi = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * SKY_DIR.y + 0.5) * RECIPROCAL_PI;
    vDirBase = directionalLights[0].color * (max(0.0, sun.y) * RECIPROCAL_PI);
    #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vDirectionalShadowCoord[0] = shadowMode > 0.5 && sun.y > 0.0 ? directionalShadowMatrix[0] * vec4(position + vec3(0.0, directionalLightShadows[0].shadowNormalBias, 0.0), 1.0) : vec4(-1.0);
    #endif
  #elif defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    #ifdef TRACED
      vIndirect = radiance * radiance * 2.0;
    #else
      vIndirect = ind.rgb * ${HDR};
    #endif
    vDirect = dir.rgb * ${HDR};
    vDirectionalShadowCoord[0] = shadowMode > 0.5 && dir.a > 0.5 ? directionalShadowMatrix[0] * vec4(wp + normal * directionalLightShadows[0].shadowNormalBias, 1.0) : vec4(-1.0);
  #else
    vCol = ind.rgb * ${HDR};
  #endif
}`;
const FRAGMENT = `#include <common>
#include <fog_pars_fragment>
uniform vec3 airColour, ridge;
uniform vec3 sun;
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#include <packing>
${SHADOW_PARS}
${SUN_SHADOW}
#endif
#ifdef GROUND_TEX
uniform sampler2D groundMap, groundLight, groundBounce;
${GRAIN}
uniform vec2 groundHalf, groundSize;
uniform float lamps;
${AMBIENT}
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vDirBase;
#elif defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
varying vec3 vIndirect;
varying vec3 vDirect;
#else
varying vec3 vCol;
#endif
uniform float mist;
varying vec4 vView;
${CLOUDS}
${HIGHLIGHTS}
${SURFACE_FRAGMENT}
#ifdef SEA
${SEA}
#endif
void main() {
${hiddenBySea('cameraPosition - vView.xyz')}
  #ifdef GROUND_TEX
    vec3 diff = grained(texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb, vGroundXZ);
    vec2 luv = (vGroundXZ + groundHalf + 0.5) / (groundSize + 1.0);
    vec4 lt = texture2D(groundLight, luv);
    #ifdef TRACED
      vec3 bn = texture2D(groundBounce, (vGroundXZ + groundHalf) / groundSize).rgb;
    #else
      vec3 bn = texture2D(groundBounce, luv).rgb;
    #endif
    float sh = 1.0;
    #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if (shadowMode > 0.5 && sun.y > 0.0) {
        DirectionalLightShadow ds = directionalLightShadows[0];
        sh = getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, sunRadius(ds.shadowRadius), vDirectionalShadowCoord[0]);
      }
    #endif
    #ifdef TRACED
      vec3 indirect = 2.0 * (bn * bn + lt.rgb * lamps);
    #else
      vec3 indirect = vHemi * ambientLight(lt.a) + lt.rgb * (2.0 * mix(1.0, lamps, step(0.02, lt.a))) + bn * (2.0 * BOUNCE);
    #endif
    vec3 direct = vDirBase * ((0.8 + 0.2 * min(1.0, lt.a * 1.15)) * sh);
    vec3 fill = diff * indirect;
    vec3 beam = diff * direct;
  #elif defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    float sh = 1.0;
    if (shadowMode > 0.5 && vDirect.r + vDirect.g + vDirect.b > 0.0) {
      DirectionalLightShadow ds = directionalLightShadows[0];
      sh = getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, sunRadius(ds.shadowRadius), vDirectionalShadowCoord[0]);
    }
    vec3 fill = vIndirect;
    vec3 beam = vDirect * sh;
  #else
    vec3 fill = vCol;
    vec3 beam = vec3(0.);
  #endif
  vec3 wp = cameraPosition - vView.xyz;
  #if defined(SEA) && defined(FIELD)
    #ifdef GROUND_TEX
      if (seaWets(wp)) seaLit(wp, beam, fill);
    #else
      if (seaWets(wp + vFace * .3)) seaLit(wp, beam, fill);
    #endif
  #endif
  #ifdef FIELD
    // Cool open shade, warm key. Keep the sky fill when a cloud crosses the sun.
    #ifdef TRACED
      beam *= vec3(1.34, 1.23, 1.10);
      fill *= vec3(.86, .94, 1.09);
    #else
      beam *= vec3(1.23, 1.17, 1.08);
      fill *= vec3(.80, .90, 1.09);
    #endif
    beam *= cloudLight(wp, sun) * weather.y;
    fill *= weather.z;
    vec3 col = fill + beam;
    #ifndef GROUND_TEX
      if (vFinish == 7.) col = grained(col, wp.xz); else if (finishOn > .5) col = finishSurface(col, wp, beam, sun, true);
    #endif
  #else
    vec3 col = fill * weather.z + beam * weather.y;
  #endif
  #if defined(SEA) && defined(FIELD)
    #ifdef GROUND_TEX
      col = seaDamp(col, wp, 1.);
    #else
      col = seaDamp(col, wp + vFace * .1, vFace.y);
    #endif
  #endif
  col = highlights(col);
  #ifdef SEA
    col = seaSeen(col, seaAt, below);
    if (!below) {
  #endif
  #ifdef USE_FOG
    float viewDist = length(vView.xyz);
    float distanceAway = max(0., viewDist / fogNear - .13);
    float haze = .22 * distanceAway / (1.85 + distanceAway);
    #ifdef FIELD
      col = mix(col, airColour, haze);
    #else
      // Separate the playable rooftops from the country. The ridge opposite
      // the setting sun goes lilac while the side facing it catches peach.
      float forward = max(0., dot(-vView.xyz, sun) / max(.01, viewDist));
      vec3 air = mix(ridge, airColour, .28 + .66 * forward * forward);
      float hills = smoothstep(.42, 2.8, viewDist / fogNear);
      col = mix(col, air, haze + .29 * hills);
    #endif
    col = mix(col, airColour, smoothstep(fogNear, fogFar, vView.w));
    if (mist > 0.0) {
      float altitude = cameraPosition.y - vView.y;
      float valley = 1.0 - smoothstep(8.0, 115.0, altitude);
      float bank = smoothstep(fogNear, fogNear + 245.0, viewDist);
      col = mix(col, airColour, mist * bank * (0.08 + 0.23 * valley));
    }
  #endif
  #ifdef SEA
    }
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Ultra-lean material for static day geometry: pre-baked vertex lighting (`ind`/`dir`), zero per-vertex lighting math,
 * adaptive shadow taps. `traced` is for light worked out ahead by the path tracer (daylight-file.ts).
 */
export function dayStaticMat(opts: {
  traced?: boolean;
  bounce: boolean;
  shadows: boolean;
  field?: boolean;
  ground?: GroundUniforms;
  sea?: boolean;
}) {
  const material = new ShaderMaterial({
    lights: true,
    fog: true,
    defines: definesOf({
      TRACED: opts.traced,
      BOUNCE: opts.bounce && BOUNCE.toFixed(3),
      GROUND_TEX: !!opts.ground,
      STATIC_SHADOW: opts.shadows,
      FIELD: opts.field,
      SEA: opts.sea,
    }),
    uniforms: {
      ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]),
      airColour: seen.air,
      sun: seen.sun,
      lamps: seen.lamps,
      mist: seen.mist,
      weatherMap: seen.weatherMap,
      weather: seen.weather,
      ridge: seen.ridge,
      drift: seen.drift,
      breeze: seen.breeze,
      detail: seen.detail,
      shadowMode: seen.shadowMode,
      lift: seen.lift,
      finishOn: seen.finish,
      grainy: seen.grainy,
      ...groundUniforms(opts.ground, true),
      ...(opts.sea && sea.uniforms),
    },
    ...(opts.field && { shadowSide: DoubleSide }),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  material.userData.ultra = { kind: 'day', opts };
  return material;
}

const LOW_VERTEX = `#include <common>
#include <fog_pars_vertex>
${GRADIENT}
uniform vec3 skyTop, airColour, sun;
uniform vec4 weather;
#ifdef GROUND_TEX
#include <lights_pars_begin>
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vDirBase;
const vec3 SKY_DIR = vec3(0.0, 0.87621591, -0.48191875);
#else
attribute vec4 ind;
#ifdef HAS_DIR
attribute vec4 dir;
#endif
varying vec3 vCol;
#endif
varying vec4 vFog;
#ifdef SEA
varying vec3 vSeaAt;
#endif
uniform float fogNear, fogFar;
void main() {
  #ifdef SEA
    vSeaAt = position;
  #endif
  vec4 mvPos = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float depth = -mvPos.z;
  float f = smoothstep(fogNear, fogFar, depth);
  float distAway = max(0.0, depth / max(1.0, fogNear) - 0.06);
  float haze = 0.25 * distAway / (1.6 + distAway);
  vec3 sky = gradient(normalize(position - cameraPosition), sun, airColour, skyTop, false);
  vFog = vec4(mix(airColour, sky, f), 1. - (1. - f) * (1. - haze));
  #ifdef GROUND_TEX
    vGroundXZ = position.xz;
    vHemi = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * SKY_DIR.y + 0.5) * RECIPROCAL_PI * weather.z;
    vDirBase = directionalLights[0].color * (max(0.0, sun.y) * RECIPROCAL_PI * weather.y);
  #elif defined(HAS_DIR)
    vCol = (ind.rgb * vec3(.81, .91, 1.1) * weather.z + dir.rgb * vec3(1.18, 1.11, 1.) * weather.y) * ${HDR};
  #else
    vCol = ind.rgb * ${HDR} * weather.z;
  #endif
}`;
const LOW_FRAGMENT = `#include <common>
#include <fog_pars_fragment>
uniform vec3 airColour;
${HIGHLIGHTS}
#ifdef GROUND_TEX
uniform sampler2D groundMap, groundLight, groundBounce;
uniform vec2 groundHalf, groundSize;
uniform float lamps;
${AMBIENT}
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vDirBase;
#else
varying vec3 vCol;
#endif
varying vec4 vFog;
#ifdef SEA
varying vec3 vSeaAt;
${SEA}
#endif
void main() {
${hiddenBySea('vSeaAt')}
  #ifdef GROUND_TEX
    vec3 diff = texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb;
    vec2 luv = (vGroundXZ + groundHalf + 0.5) / (groundSize + 1.0);
    vec4 lt = texture2D(groundLight, luv);
    vec3 bn = texture2D(groundBounce, luv).rgb;
    vec3 indirect = vHemi * ambientLight(lt.a) + lt.rgb * (2.0 * mix(1.0, lamps, step(0.02, lt.a))) + bn * (2.0 * ${BOUNCE.toFixed(3)});
    vec3 direct = vDirBase * (0.8 + 0.2 * min(1.0, lt.a * 1.15));
    vec3 col = diff * (indirect * vec3(.81, .91, 1.1) + direct * vec3(1.18, 1.11, 1.));
  #else
    vec3 col = vCol;
  #endif
  #ifdef SEA
    // The sun and sky are one colour by now, so say it was half and half.
    vec3 side = normalize(cross(dFdx(vSeaAt), dFdy(vSeaAt)));
    if (seaWets(vSeaAt + side * .3)) { vec3 beam = col * .55, fill = col * .45; seaLit(vSeaAt, beam, fill); col = beam + fill; }
    if (below || vSeaAt.y < seaHigh) {
      col = seaSeen(highlights(seaDamp(col, vSeaAt + side * .1, side.y)), vSeaAt, below);
      gl_FragColor = vec4(below ? col : mix(col, vFog.rgb, vFog.a), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
  gl_FragColor = vec4(mix(highlights(col), vFog.rgb, vFog.a), 1.);
  #include <colorspace_fragment>
}`;

/** Low-tier static daylight. No shadow maps or wind, per-vertex fog. */
export function dayLowMat(opts: { hasDir?: boolean; ground?: GroundUniforms; sky: Color; sea?: boolean }) {
  return new ShaderMaterial({
    lights: !!opts.ground,
    fog: true,
    defines: definesOf({ HAS_DIR: opts.hasDir, GROUND_TEX: !!opts.ground, SEA: opts.sea }),
    uniforms: {
      ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]),
      skyTop: { value: opts.sky },
      airColour: seen.air,
      sun: seen.sun,
      lamps: seen.lamps,
      warm: seen.warm,
      dusk: seen.dusk,
      sunk: seen.sunk,
      weather: seen.weather,
      ...groundUniforms(opts.ground, true),
      ...(opts.sea && sea.uniforms),
    },
    vertexShader: LOW_VERTEX,
    fragmentShader: LOW_FRAGMENT,
  });
}

// The static map by night: baked lamplight, the moon, and whatever lights people carry.
import { DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { SEA, sea } from '../sea.ts';
import { seen } from './seen.ts';
import { SHADOW_PARS } from './shadows.ts';
import {
  BREEZE,
  definesOf,
  GRAIN,
  type GroundUniforms,
  groundUniforms,
  hiddenBySea,
  SURFACE_FRAGMENT,
  SURFACE_VERTEX,
} from './surface.ts';

const VARYINGS = `varying vec3 vMvPos;
#ifdef GROUND_TEX
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vMoon;
#else
varying vec3 vViewNormal;
varying vec3 vDiff;
varying vec3 vIndirect;
varying vec3 vMoon;
varying vec2 vLightMeta;
#endif`;
/** The baked light of the spot and the moon's, or, through the binoculars, how cold it looks and nothing more. */
const SURFACE = `    vec4 lt = texture2D(groundLight, (vGroundXZ + groundHalf + 0.5) / (groundSize + 1.0));
    float lightA = lt.a;
    float spotScale = 0.38 + 0.62 * min(1.0, lightA * 1.15);
    vec3 indirect = vHemi * lightA + lt.rgb * (2.0 * mix(1.0, lamps, step(0.02, lightA)));
    vec3 moon = vMoon * spotScale;
    vec3 N = viewMatrix[1].xyz;
  #else
    vec3 diff = vDiff;
    float lightA = vLightMeta.x;
    float spotScale = vLightMeta.y;
    vec3 indirect = vIndirect;
    vec3 moon = vMoon;
    vec3 N = vViewNormal;
  #endif
  if (vision > 1.5) {
    float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float far = length(vMvPos);
    float cold = 0.05 + 0.11 * dot(diff, vec3(0.33)) + 0.05 * N.y;
    cold = mix(cold * (1.0 - 0.6 * smoothstep(8.0, 70.0, far)), 0.5, 1.0 - step(0.02, lightA));
    gl_FragColor = vec4(vec3(cold + noise * 0.05), 1.0);
    return;
  }
  #ifdef SEA
    if (seaWets(seaAt + N * mat3(viewMatrix) * .3)) seaLit(seaAt, moon, indirect);
  #endif
  vec3 direct = moon;`;
/** The end of `main`: the colour, and what the scope makes of it. */
const SCOPE_VIEW = `  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  if (vision > 0.5) {
    float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float l = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) + noise * 0.05;
    gl_FragColor.rgb = vec3(0.10, 1.0, 0.28) * l + smoothstep(0.75, 1.1, l) * 0.5;
  }
}`;

const VERTEX = `#include <common>
#include <lights_pars_begin>
#ifndef GROUND_TEX
attribute vec4 light;
attribute vec4 color;
#endif
uniform vec3 sun;
uniform float lamps, drift, breeze, shadowMode;
uniform int castSpots;
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
#include <shadowmap_pars_vertex>
#endif
${VARYINGS}
${BREEZE}
${SURFACE_VERTEX}
void main() {
  #if defined(FIELD) && !defined(GROUND_TEX)
    finishFace();
  #endif
  #ifdef GROUND_TEX
    vec3 wp = position;
  #else
    vec3 wp = inWind(position, color.a);
  #endif
  vec4 mvPos = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPos;
  vMvPos = mvPos.xyz;
  #ifdef GROUND_TEX
    vec3 wNorm = vec3(0.0, 1.0, 0.0);
    vGroundXZ = position.xz;
    vHemi = hemisphereLights[0].skyColor * RECIPROCAL_PI;
    float dotNL = max(0.0, sun.y);
    vMoon = directionalLights[0].color * (dotNL * RECIPROCAL_PI);
  #else
    vec3 wNorm = normal;
    vViewNormal = mat3(viewMatrix) * normal;
    vDiff = color.rgb;
    float spotScale = 0.38 + 0.62 * min(1.0, light.a * 1.15);
    vLightMeta = vec2(light.a, spotScale);
    vec3 hemi = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * normal.y + 0.5) * RECIPROCAL_PI;
    vIndirect = hemi * light.a + light.rgb * (2.0 * mix(1.0, lamps, step(0.02, light.a)));
    float dotNL = max(0.0, dot(normal, sun));
    vMoon = directionalLights[0].color * (dotNL * RECIPROCAL_PI * spotScale);
  #endif
  #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
    #if NUM_DIR_LIGHT_SHADOWS > 0
      vDirectionalShadowCoord[0] = shadowMode > 0.5 && dotNL > 0.0 ? directionalShadowMatrix[0] * vec4(wp + wNorm * directionalLightShadows[0].shadowNormalBias, 1.0) : vec4(-1.0);
    #endif
    #if NUM_SPOT_LIGHT_COORDS > 0
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_SPOT_LIGHT_COORDS; i++) {
        if (shadowMode > 0.5 && UNROLLED_LOOP_INDEX < castSpots) {
          vec3 sp = wp;
          #if UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS
            sp += wNorm * spotLightShadows[i].shadowNormalBias;
          #endif
          vSpotLightCoord[i] = spotLightMatrix[i] * vec4(sp, 1.0);
        } else {
          vSpotLightCoord[i] = vec4(0.0);
        }
      }
      #pragma unroll_loop_end
    #endif
  #endif
}`;
const FRAGMENT = `#include <common>
#include <fog_pars_fragment>
uniform vec3 airColour;
#include <lights_pars_begin>
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
#include <packing>
${SHADOW_PARS}
#endif
uniform float vision, lamps, grain;
uniform vec3 sun;
${SURFACE_FRAGMENT}
uniform int castSpots, ownSpot;
varying vec3 vMvPos;
#ifdef GROUND_TEX
uniform sampler2D groundMap, groundLight;
${GRAIN}
uniform vec2 groundHalf, groundSize;
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vMoon;
#else
varying vec3 vViewNormal;
varying vec3 vDiff;
varying vec3 vIndirect;
varying vec3 vMoon;
varying vec2 vLightMeta;
#endif
#ifdef SEA
${SEA}
#endif
void main() {
${hiddenBySea('cameraPosition + vMvPos * mat3(viewMatrix)')}
  #ifdef GROUND_TEX
    vec3 diff = grained(texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb, vGroundXZ);
${SURFACE}
  #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if (shadowMode > 0.5 && direct.r + direct.g + direct.b > 0.0) {
      DirectionalLightShadow ds = directionalLightShadows[0];
      direct *= getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, 0.0, vDirectionalShadowCoord[0]);
    }
  #endif
  #if NUM_SPOT_LIGHTS > 0
    if (castSpots > 0 || ownSpot > 0) {
      vec3 spotSum = vec3(0.0);
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_SPOT_LIGHTS; i++) {
        #if UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS
          if (UNROLLED_LOOP_INDEX < castSpots) {
            SpotLight sl = spotLights[i];
            vec3 lv = sl.position - vMvPos;
            float d2 = dot(lv, lv);
            if (sl.distance == 0.0 || d2 < sl.distance * sl.distance) {
              float invD = inversesqrt(max(d2, 1e-8));
              vec3 L = lv * invD;
              float ndl = dot(N, L);
              if (ndl > 0.0) {
                float sa = getSpotAttenuation(sl.coneCos, sl.penumbraCos, dot(L, sl.direction));
                if (sa > 0.0) {
                  float att = sa * getDistanceAttenuation(d2 * invD, sl.distance, sl.decay);
                  #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
                    if (shadowMode > 0.5) {
                      SpotLightShadow ss = spotLightShadows[i];
                      att *= getShadow(spotShadowMap[i], ss.shadowMapSize, ss.shadowIntensity, ss.shadowBias, 0.0, vSpotLightCoord[i]);
                    }
                  #endif
                  spotSum += sl.color * (ndl * RECIPROCAL_PI * att);
                }
              }
            }
          }
        #else
          if (ownSpot > 0) {
            SpotLight sl = spotLights[i];
            vec3 lv = sl.position - vMvPos;
            float d2 = dot(lv, lv);
            if (sl.distance == 0.0 || d2 < sl.distance * sl.distance) {
              float invD = inversesqrt(max(d2, 1e-8));
              vec3 L = lv * invD;
              float ndl = dot(N, L);
              if (ndl > 0.0) {
                float sa = getSpotAttenuation(sl.coneCos, sl.penumbraCos, dot(L, sl.direction));
                if (sa > 0.0) {
                  float att = sa * getDistanceAttenuation(d2 * invD, sl.distance, sl.decay);
                  spotSum += sl.color * (ndl * RECIPROCAL_PI * att);
                }
              }
            }
          }
        #endif
      }
      #pragma unroll_loop_end
      direct += spotSum * spotScale;
    }
  #endif
  vec3 col = diff * (indirect + direct);
  #if defined(FIELD) && !defined(GROUND_TEX)
    if (vision < .5 && finishOn > 0.5) {
      vec3 wp = cameraPosition + vMvPos * mat3(viewMatrix);
      col = vFinish == 7. ? grained(col, wp.xz) : finishSurface(col, wp, direct, sun, false);
    }
  #endif
  #ifdef USE_FOG
    float range = fogFar;
    #ifdef SEA
      col = seaSeen(seaDamp(col, seaAt, (N * mat3(viewMatrix)).y), seaAt, below);
      if (below) range = 1e6;
    #endif
    #ifdef HIGH_LIGHTS
      // Only the bulbs high above the park shine past the normal night visibility limit.
      if (lightA < 0.02 && cameraPosition.y + dot(vMvPos, viewMatrix[1].xyz) > 8.0) range = 165.0;
    #endif
    col = mix(col, airColour, smoothstep(fogNear, range, -vMvPos.z));
  #endif
${SCOPE_VIEW}`;

/**
 * Lean static night material: identity transform, active-spotlight early-out in vertex and fragment, adaptive shadow
 * taps, fast thermal path.
 */
export function nightStaticMat(opts: {
  highLights?: boolean;
  shadows: boolean;
  field?: boolean;
  ground?: GroundUniforms;
  sea?: boolean;
}) {
  const material = new ShaderMaterial({
    lights: true,
    fog: true,
    defines: definesOf({
      HIGH_LIGHTS: opts.highLights,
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
      vision: seen.vision,
      grain: seen.grain,
      castSpots: seen.castSpots,
      ownSpot: seen.ownSpot,
      shadowMode: seen.shadowMode,
      drift: seen.drift,
      breeze: seen.breeze,
      finishOn: seen.finish,
      grainy: seen.grainy,
      ...groundUniforms(opts.ground, false),
      ...(opts.sea && sea.uniforms),
    },
    ...(opts.field && { shadowSide: DoubleSide }),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  material.userData.ultra = { kind: 'night', opts };
  return material;
}

const LOW_VERTEX = `#include <common>
#include <lights_pars_begin>
#ifndef GROUND_TEX
attribute vec4 light;
attribute vec4 color;
#endif
uniform vec3 sun;
uniform float lamps;
${VARYINGS}
void main() {
  vec4 mvPos = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPos;
  vMvPos = mvPos.xyz;
  #ifdef GROUND_TEX
    vGroundXZ = position.xz;
    vHemi = hemisphereLights[0].skyColor * RECIPROCAL_PI;
    vMoon = directionalLights[0].color * (max(0.0, sun.y) * RECIPROCAL_PI);
  #else
    vViewNormal = mat3(viewMatrix) * normal;
    vDiff = color.rgb;
    float spotScale = 0.38 + 0.62 * min(1.0, light.a * 1.15);
    vLightMeta = vec2(light.a, spotScale);
    vec3 hemi = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * normal.y + 0.5) * RECIPROCAL_PI;
    vIndirect = hemi * light.a + light.rgb * (2.0 * mix(1.0, lamps, step(0.02, light.a)));
    vMoon = directionalLights[0].color * (max(0.0, dot(normal, sun)) * RECIPROCAL_PI * spotScale);
  #endif
}`;
const LOW_FRAGMENT = `#include <common>
#include <fog_pars_fragment>
uniform vec3 airColour;
#include <lights_pars_begin>
uniform float vision, lamps, grain;
uniform int ownSpot;
varying vec3 vMvPos;
#ifdef GROUND_TEX
uniform sampler2D groundMap, groundLight;
uniform vec2 groundHalf, groundSize;
varying vec2 vGroundXZ;
varying vec3 vHemi;
varying vec3 vMoon;
#else
varying vec3 vViewNormal;
varying vec3 vDiff;
varying vec3 vIndirect;
varying vec3 vMoon;
varying vec2 vLightMeta;
#endif
#ifdef SEA
${SEA}
#endif
void main() {
${hiddenBySea('cameraPosition + vMvPos * mat3(viewMatrix)')}
  #ifdef GROUND_TEX
    vec3 diff = texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb;
${SURFACE}
  #if NUM_SPOT_LIGHTS > 0
    if (ownSpot > 0) {
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_SPOT_LIGHTS; i++) {
        #if UNROLLED_LOOP_INDEX >= NUM_SPOT_LIGHT_SHADOWS
          SpotLight sl = spotLights[i];
          vec3 lv = sl.position - vMvPos;
          float d2 = dot(lv, lv);
          if (sl.distance == 0.0 || d2 < sl.distance * sl.distance) {
            float invD = inversesqrt(max(d2, 1e-8));
            vec3 L = lv * invD;
            float ndl = dot(N, L);
            if (ndl > 0.0) {
              float sa = getSpotAttenuation(sl.coneCos, sl.penumbraCos, dot(L, sl.direction));
              if (sa > 0.0) {
                float att = sa * getDistanceAttenuation(d2 * invD, sl.distance, sl.decay);
                direct += sl.color * (ndl * RECIPROCAL_PI * att * spotScale);
              }
            }
          }
        #endif
      }
      #pragma unroll_loop_end
    }
  #endif
  vec3 col = diff * (indirect + direct);
  #ifdef USE_FOG
    float range = fogFar;
    #ifdef SEA
      col = seaSeen(seaDamp(col, seaAt, (N * mat3(viewMatrix)).y), seaAt, below);
      if (below) range = 1e6;
    #endif
    #ifdef HIGH_LIGHTS
      if (lightA < 0.02 && cameraPosition.y + dot(vMvPos, viewMatrix[1].xyz) > 8.0) range = 165.0;
    #endif
    col = mix(col, airColour, smoothstep(fogNear, range, -vMvPos.z));
  #endif
${SCOPE_VIEW}`;

/**
 * Lean Low-tier night material: zero shadow maps or shadow varyings, only player's own torch + baked lamplight + moon +
 * night vision.
 */
export function nightLowMat(opts: { highLights?: boolean; ground?: GroundUniforms; sea?: boolean }) {
  return new ShaderMaterial({
    lights: true,
    fog: true,
    defines: definesOf({ HIGH_LIGHTS: opts.highLights, GROUND_TEX: !!opts.ground, SEA: opts.sea }),
    uniforms: {
      ...UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog]),
      airColour: seen.air,
      sun: seen.sun,
      lamps: seen.lamps,
      vision: seen.vision,
      grain: seen.grain,
      ownSpot: seen.ownSpot,
      ...groundUniforms(opts.ground, false),
      ...(opts.sea && sea.uniforms),
    },
    vertexShader: LOW_VERTEX,
    fragmentShader: LOW_FRAGMENT,
  });
}

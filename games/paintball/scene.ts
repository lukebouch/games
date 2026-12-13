// Draws the field with three.js: one mesh for the map, one for everything that moves, one for paint.
import { AdditiveBlending, BufferAttribute, BufferGeometry, BoxGeometry, BackSide, Box3, Color, CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, Frustum, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PCFShadowMap, PerspectiveCamera, Points, PointsMaterial, RGBAFormat, SRGBColorSpace, Scene, ShaderChunk, ShaderMaterial, Sphere, SphereGeometry, SpotLight, Sprite, SpriteMaterial, UniformsLib, UniformsUtils, Vector2, Vector3, WebGLRenderer, type Material } from 'three';
import { decoNear, rgb, lightAt, sunny, type Baked, type GroundTex, type Scene as Shot } from './bake.ts';
import { countryOf, type Country } from './land.ts';
import { BEAM, BEAM_FAR, PAINT_KEPT, TEAM_COLORS } from './rules.ts';
import { plane, PX, seedOf, SHAPE, splash, vary, type Tile } from './splat.ts';
import { centreOf, Cover, type Entry, type Part } from './cover.ts';
import { still } from '../../kit/canvas/motion.ts';
import { Rig, type Frame } from './rig.ts';
import { cast, isLarge, type Box, type World } from './world.ts';
import type { Lamp, Shining } from './night.ts';
import { report } from '../../shared/client/report.ts';
import { animate, nightShow, Outdoors } from './scenery.ts';
import { lighting, Quality } from './lighting.ts';
import { pool, Ripples, SWELL, WATER_LIGHT, WATER_PARS } from './water.ts';
import { saving } from '../../kit/canvas/battery.ts';

type Light = readonly [number, number, number, number] | Float32Array;
/** How the field is looked at: with bare eyes, through the sniper's scope at night, or through binoculars. */
export const EYES = 0, SCOPE = 1, THERMAL = 2;
export type Vision = typeof EYES | typeof SCOPE | typeof THERMAL;
/** In place of light, for what is warm. Only the binoculars know what to do with it. */
export const HOT = [9, 9, 9, 1] as const;
/** Shared by every material. `lamps` is how bright lamplight is. */
const seen = {
  castSpots: { value: 0 }, ownSpot: { value: 0 },
  drift: { value: 0 }, glow: { value: 0 }, detail: { value: 0 }, sunColour: { value: new Color() },
  // Two metres towards the sun, in the orthographic shadow map's depth units.
  lift: { value: 0 },
  sun: { value: new Vector3() }, deep: { value: new Color() }, shallow: { value: new Color() },
  vision: { value: EYES as number }, lamps: { value: 1 }, grain: { value: 0 }, mist: { value: 0 }, day: { value: true },
};
/** How much of the sunlight baked as thrown back off what is near (bake.ts) shows. */
const BOUNCE = 0.85;
/** Cache-coherent 4-tap hardware PCF (each tap performs 2x2 hardware depth comparison in sampler2DShadow): 20% fewer taps, zero trig/noise ALU, and no Vogel stipple. */
const FAST_PCF = `vec2 o = radius * 0.45;
shadow = (
  texture( shadowMap, vec3( shadowCoord.xy + vec2( -o.x, -o.y ), shadowCoord.z ) ) +
  texture( shadowMap, vec3( shadowCoord.xy + vec2(  o.x, -o.y ), shadowCoord.z ) ) +
  texture( shadowMap, vec3( shadowCoord.xy + vec2( -o.x,  o.y ), shadowCoord.z ) ) +
  texture( shadowMap, vec3( shadowCoord.xy + vec2(  o.x,  o.y ), shadowCoord.z ) )
) * 0.25;`;
const VOGEL_OLD = /float phi = interleavedGradientNoise\([\s\S]*?\) \* 0\.2;/;
const FAST_SHADOW_PARS = ShaderChunk.shadowmap_pars_fragment.replace(VOGEL_OLD, FAST_PCF);
/** Skip shadow fetches on surfaces facing away from the light (where dotNL <= 0 makes directLight 0 anyway). */
const GATED_LIGHTS_BEGIN = ShaderChunk.lights_fragment_begin.replaceAll(
  '( directLight.visible && receiveShadow ) ? getShadow(',
  '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow(',
);
/** How much drifting cloud shade dims the sun, 0 to 1. Off: its broad soft patches muddied the shadows. */
const CLOUDS = 0;
/** Identical cloud movement and colour response on the terrain, buildings and moving objects. */
const CLOUD_SHADE = `uniform float drift;
float cloudShade(vec3 point) {
  vec2 p = point.xz - point.y * sun.xz / sun.y - drift * vec2(0.55, 0.24);
  float cloud = sin(dot(p, vec2(0.19, 0.12))) + sin(dot(p, vec2(0.09, -0.23))) + 0.5 * sin(dot(p, vec2(0.41, 0.24)));
  return 1.0 + ${CLOUDS.toFixed(2)} * (0.08 - 0.45 * smoothstep(0.1, 2.1, cloud));
}`;
/** Open ground near a wall keeps nearly all its sky light, so only real corners and rooms go dark. */
const AMBIENT = `float ambientLight(float sky) {
  return min(1.0, sky * 1.3) * mix(0.75, 1.0, smoothstep(0.15, 0.75, sky));
}`;
/** Use the cached sun shadow map on High. Only sample a blocker for surfaces facing the light. */
const SUN_SHADOW = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform float detail, lift;
float sunRadius(float radius) {
  if (detail <= 0.0) return radius;
  vec4 above = vDirectionalShadowCoord[0] - vec4(0.0, 0.0, lift, 0.0);
  float openSky = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, 0.0, 2.6, above);
  return radius * (1.0 + detail * (1.0 - openSky) * 0.3);
}
#endif`;
/** Ground texture uniforms for textured terrain tops (1 m colour + (w+1)x(d+1) bilinear light and bounce). */
type GroundUniforms = { map: { value: DataTexture }; lightMap: { value: DataTexture }; bounceMap: { value: DataTexture }; halfSize: { value: Vector2 }; size: { value: Vector2 } };
/** Adds lamplight and daylight, baked or per box, to three's own sun and sky. With `bounce`, sunlight thrown back off what is near as well, baked with the map. */
function lit(m: MeshLambertMaterial, bounce = false) {
  if (bounce) m.defines = { ...m.defines, BOUNCE: BOUNCE.toFixed(3) };
  m.onBeforeCompile = s => {
    const common = `#include <common>
varying vec4 vLight;
varying float vSun;
uniform vec3 sun;
#ifdef BOUNCE
varying vec3 vBounce;
#endif
uniform bool day;`;
    s.uniforms.sun = seen.sun; s.uniforms.drift = seen.drift; s.uniforms.detail = seen.detail;
    s.uniforms.lift = seen.lift;
    s.vertexShader = s.vertexShader.replace('#include <common>', common + '\n' + CLOUD_SHADE + '\nattribute vec4 light;\n#ifdef BOUNCE\nattribute vec4 bounce;\n#endif')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vLight = light;
#ifdef BOUNCE
vBounce = bounce.rgb;
#endif
vSun = 1.0;
#ifdef USE_SHADOWMAP
  if (day) vSun = cloudShade(worldPosition.xyz);
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', common + '\nuniform float vision, lamps, grain, mist;')
      .replace('#include <shadowmap_pars_fragment>', [FAST_SHADOW_PARS, SUN_SHADOW].join('\n'))
      .replace('#include <lights_fragment_begin>', GATED_LIGHTS_BEGIN.replace('directionalLightShadow.shadowRadius,', 'sunRadius(directionalLightShadow.shadowRadius),'))
      // What has no daylight at all is a lamp itself, which is bright whatever it lights.
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vLight.a;
reflectedLight.indirectDiffuse += diffuseColor.rgb * vLight.rgb * 2.0 * mix(1.0, lamps, step(0.02, vLight.a));
reflectedLight.directDiffuse *= vSun * (0.8 + 0.2 * min(1.0, vLight.a * 1.15));
#ifdef BOUNCE
// Sunlight off what is near, coloured by it. Halved to fit, like lamplight. None by night.
if (day) reflectedLight.indirectDiffuse += diffuseColor.rgb * vBounce * (2.0 * BOUNCE);
#endif`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
#ifdef USE_FOG
  float viewDist = length(vViewPosition);
  // A little blue air between successive rows of cover. Leave the first few metres clear.
  if (day) {
    float distanceAway = max(0.0, viewDist / fogNear - 0.06);
    float haze = 0.25 * distanceAway / (1.6 + distanceAway);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze);
  }
  // The valley fills before the peaks. Recover height from the view-space direction to the eye.
  if (mist > 0.0) {
    float altitude = cameraPosition.y - dot(vViewPosition, viewMatrix[1].xyz);
    float valley = 1.0 - smoothstep(8.0, 115.0, altitude);
    float bank = smoothstep(fogNear, fogNear + 245.0, viewDist);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist * bank * (0.08 + 0.23 * valley));
  }
#endif`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
if (vision > 0.5) {
  float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  if (vision < 1.5) {
    float l = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) + noise * 0.05;
    gl_FragColor.rgb = vec3(0.10, 1.0, 0.28) * l + smoothstep(0.75, 1.1, l) * 0.5;
  } else {
    float far = length(vViewPosition), cold = 0.05 + 0.11 * dot(diffuseColor.rgb, vec3(0.33)) + 0.05 * normal.y;
    cold = mix(cold * (1.0 - 0.6 * smoothstep(8.0, 70.0, far)), 0.5, 1.0 - step(0.02, vLight.a));
    gl_FragColor.rgb = vec3(mix(cold, 0.72 + 0.28 * max(0.0, normal.z), step(4.0, vLight.r)) + noise * 0.05);
  }
}`);
    s.uniforms.vision = seen.vision; s.uniforms.lamps = seen.lamps; s.uniforms.grain = seen.grain; s.uniforms.mist = seen.mist; s.uniforms.day = seen.day;
  };
  return m;
}
/** A gust travels across neighbouring crowns. The trunk and all hard surfaces stay put. */
const BREEZE = `vec3 inWind(vec3 p) {
  #ifndef GROUND_TEX
    if (color.a < 1.0 && drift > 0.0) {
      float wave = dot(p.xz, vec2(0.23, 0.11)) - drift * 1.8;
      float gust = sin(wave) + 0.36 * sin(wave * 1.65 + p.y * 0.8 - drift);
      p.xz += vec2(0.115, 0.047) * gust * (1.0 - color.a) * min(1.0, drift);
    }
  #endif
  return p;
}`;
/** Lean vertex-lit material for static day geometry (identity transform, no spotlights, no night vision). Matches lit() + MeshLambertMaterial. */
function dayStaticMat(opts: { bounce: boolean; shadows: boolean; doubleShadow?: boolean; ground?: GroundUniforms }) {
  const defines: Record<string, string> = {};
  if (opts.bounce) defines.BOUNCE = BOUNCE.toFixed(3);
  if (opts.ground) defines.GROUND_TEX = '';
  if (opts.shadows) defines.STATIC_SHADOW = '';
  const uniforms = UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog, {
    sun: seen.sun, lamps: seen.lamps, mist: seen.mist,
    ...(opts.ground ? { groundMap: opts.ground.map, groundLight: opts.ground.lightMap, groundBounce: opts.ground.bounceMap, groundHalf: opts.ground.halfSize, groundSize: opts.ground.size } : {}),
  }]);
  // Keep shared reactive uniform references intact after UniformsUtils.merge clones them.
  uniforms.sun = seen.sun; uniforms.lamps = seen.lamps; uniforms.mist = seen.mist;
  uniforms.drift = seen.drift; uniforms.detail = seen.detail; uniforms.lift = seen.lift;
  if (opts.ground) {
    uniforms.groundMap = opts.ground.map; uniforms.groundLight = opts.ground.lightMap; uniforms.groundBounce = opts.ground.bounceMap;
    uniforms.groundHalf = opts.ground.halfSize; uniforms.groundSize = opts.ground.size;
  }
  const mat = new ShaderMaterial({
    lights: true, fog: true, defines, uniforms,
    ...(opts.doubleShadow ? { shadowSide: DoubleSide } : {}),
    vertexShader: `#include <common>
#include <lights_pars_begin>
#ifndef GROUND_TEX
attribute vec4 light;
attribute vec4 color;
#ifdef BOUNCE
attribute vec4 bounce;
#endif
#endif
uniform vec3 sun;
uniform float lamps;
${CLOUD_SHADE}
${AMBIENT}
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
void main() {
  vec4 mvPos = viewMatrix * vec4(inWind(position), 1.0);
  gl_Position = projectionMatrix * mvPos;
  vView = vec4(cameraPosition - position, -mvPos.z);
  #ifdef GROUND_TEX
    vGroundXZ = position.xz;
    vHemi = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * SKY_DIR.y + 0.5) * RECIPROCAL_PI;
    vDirBase = directionalLights[0].color * (max(0.0, sun.y) * RECIPROCAL_PI);
    #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vDirectionalShadowCoord[0] = sun.y > 0.0 ? directionalShadowMatrix[0] * vec4(position + vec3(0.0, directionalLightShadows[0].shadowNormalBias, 0.0), 1.0) : vec4(-1.0);
    #endif
  #else
    vec3 diff = color.rgb;
    vec3 hemi = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * dot(normal, SKY_DIR) + 0.5) * RECIPROCAL_PI;
    vec3 indirect = diff * (hemi * ${opts.bounce ? 'ambientLight(light.a)' : 'light.a'} + light.rgb * (2.0 * mix(1.0, lamps, step(0.02, light.a)))
    #ifdef BOUNCE
      + bounce.rgb * (2.0 * BOUNCE)
    #endif
    );
    float dotNL = max(0.0, dot(normal, sun));
    float vSun = 1.0;
    #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vSun = cloudShade(position);
    #endif
    vec3 direct = diff * directionalLights[0].color * (dotNL * RECIPROCAL_PI * vSun * (0.8 + 0.2 * min(1.0, light.a * 1.15)));
    #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vIndirect = indirect;
      vDirect = direct;
      vDirectionalShadowCoord[0] = dotNL > 0.0 ? directionalShadowMatrix[0] * vec4(position + normal * directionalLightShadows[0].shadowNormalBias, 1.0) : vec4(-1.0);
    #else
      vCol = indirect + direct;
    #endif
  #endif
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform vec3 sun;
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#include <packing>
${FAST_SHADOW_PARS}
${SUN_SHADOW}
#endif
#ifdef GROUND_TEX
uniform sampler2D groundMap, groundLight, groundBounce;
uniform vec2 groundHalf, groundSize;
uniform float lamps;
${CLOUD_SHADE}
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
void main() {
  #ifdef GROUND_TEX
    vec3 diff = texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb;
    vec2 luv = (vGroundXZ + groundHalf + 0.5) / (groundSize + 1.0);
    vec4 lt = texture2D(groundLight, luv);
    vec3 bn = texture2D(groundBounce, luv).rgb;
    float sh = 1.0;
    float vSun = 1.0;
    #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      float altG = cameraPosition.y - vView.y;
      vSun = cloudShade(vec3(vGroundXZ.x, altG, vGroundXZ.y));
      if (sun.y > 0.0) {
        DirectionalLightShadow ds = directionalLightShadows[0];
        sh = getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, sunRadius(ds.shadowRadius), vDirectionalShadowCoord[0]);
      }
    #endif
    vec3 indirect = vHemi * ambientLight(lt.a) + lt.rgb * (2.0 * mix(1.0, lamps, step(0.02, lt.a))) + bn * (2.0 * BOUNCE);
    vec3 direct = vDirBase * (vSun * (0.8 + 0.2 * min(1.0, lt.a * 1.15)) * sh);
    vec3 col = diff * (indirect + direct);
  #elif defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    float sh = 1.0;
    if (vDirect.r + vDirect.g + vDirect.b > 0.0) {
      DirectionalLightShadow ds = directionalLightShadows[0];
      sh = getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, sunRadius(ds.shadowRadius), vDirectionalShadowCoord[0]);
    }
    vec3 col = vIndirect + vDirect * sh;
  #else
    vec3 col = vCol;
  #endif
  #ifdef USE_FOG
    float viewDist = length(vView.xyz);
    col = mix(col, fogColor, smoothstep(fogNear, fogFar, vView.w));
    float distanceAway = max(0.0, viewDist / fogNear - 0.06);
    float haze = 0.25 * distanceAway / (1.6 + distanceAway);
    col = mix(col, fogColor, haze);
    if (mist > 0.0) {
      float altitude = cameraPosition.y - vView.y;
      float valley = 1.0 - smoothstep(8.0, 115.0, altitude);
      float bank = smoothstep(fogNear, fogNear + 245.0, viewDist);
      col = mix(col, fogColor, mist * bank * (0.08 + 0.23 * valley));
    }
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
  return mat;
}
/** Lean static night material: identity transform, active-spotlight early-out in vertex and fragment, fast thermal path, exact lit() parity. */
function nightStaticMat(opts: { highLights?: boolean; shadows: boolean; doubleShadow?: boolean; ground?: GroundUniforms }) {
  const defines: Record<string, string> = {};
  if (opts.highLights) defines.HIGH_LIGHTS = '';
  if (opts.ground) defines.GROUND_TEX = '';
  if (opts.shadows) defines.STATIC_SHADOW = '';
  const uniforms = UniformsUtils.merge([UniformsLib.lights, UniformsLib.fog, {
    sun: seen.sun, lamps: seen.lamps, vision: seen.vision, grain: seen.grain, castSpots: seen.castSpots, ownSpot: seen.ownSpot,
    ...(opts.ground ? { groundMap: opts.ground.map, groundLight: opts.ground.lightMap, groundHalf: opts.ground.halfSize, groundSize: opts.ground.size } : {}),
  }]);
  uniforms.sun = seen.sun; uniforms.lamps = seen.lamps; uniforms.vision = seen.vision; uniforms.grain = seen.grain;
  uniforms.castSpots = seen.castSpots; uniforms.ownSpot = seen.ownSpot;
  if (opts.ground) {
    uniforms.groundMap = opts.ground.map; uniforms.groundLight = opts.ground.lightMap;
    uniforms.groundHalf = opts.ground.halfSize; uniforms.groundSize = opts.ground.size;
  }
  uniforms.drift = seen.drift;
  const mat = new ShaderMaterial({
    lights: true, fog: true, defines, uniforms,
    ...(opts.doubleShadow ? { shadowSide: DoubleSide } : {}),
    vertexShader: `#include <common>
#include <lights_pars_begin>
#ifndef GROUND_TEX
attribute vec4 light;
attribute vec4 color;
#endif
uniform vec3 sun;
uniform float lamps, drift;
uniform int castSpots;
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
#include <shadowmap_pars_vertex>
#endif
varying vec3 vMvPos;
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
#endif
${BREEZE}
void main() {
  vec4 mvPos = viewMatrix * vec4(inWind(position), 1.0);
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
      vDirectionalShadowCoord[0] = dotNL > 0.0 ? directionalShadowMatrix[0] * vec4(position + wNorm * directionalLightShadows[0].shadowNormalBias, 1.0) : vec4(-1.0);
    #endif
    #if NUM_SPOT_LIGHT_COORDS > 0
      #pragma unroll_loop_start
      for (int i = 0; i < NUM_SPOT_LIGHT_COORDS; i++) {
        if (UNROLLED_LOOP_INDEX < castSpots) {
          vec3 sp = position;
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
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
#include <packing>
${FAST_SHADOW_PARS}
#endif
uniform float vision, lamps, grain;
uniform int castSpots, ownSpot;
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
void main() {
  #ifdef GROUND_TEX
    vec3 diff = texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb;
    vec4 lt = texture2D(groundLight, (vGroundXZ + groundHalf + 0.5) / (groundSize + 1.0));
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
  vec3 direct = moon;
  #if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if (direct.r + direct.g + direct.b > 0.0) {
      DirectionalLightShadow ds = directionalLightShadows[0];
      direct *= getShadow(directionalShadowMap[0], ds.shadowMapSize, ds.shadowIntensity, ds.shadowBias, ds.shadowRadius, vDirectionalShadowCoord[0]);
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
                    SpotLightShadow ss = spotLightShadows[i];
                    att *= getShadow(spotShadowMap[i], ss.shadowMapSize, ss.shadowIntensity, ss.shadowBias, ss.shadowRadius, vSpotLightCoord[i]);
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
  #ifdef USE_FOG
    float range = fogFar;
    #ifdef HIGH_LIGHTS
      // Only the bulbs high above the park shine past the normal night visibility limit.
      if (lightA < 0.02 && cameraPosition.y + dot(vMvPos, viewMatrix[1].xyz) > 8.0) range = 165.0;
    #endif
    col = mix(col, fogColor, smoothstep(fogNear, range, -vMvPos.z));
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  if (vision > 0.5) {
    float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float l = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) + noise * 0.05;
    gl_FragColor.rgb = vec3(0.10, 1.0, 0.28) * l + smoothstep(0.75, 1.1, l) * 0.5;
  }
}`,
  });
  return mat;
}
/** Builds a compact, deduplicated, cache-local BufferGeometry from a subset of triangles, using Uint16 indices when it fits. */
function compact(b: Baked, indices: ArrayLike<number>) {
  const { pos: bp, nor: bn, col: bc, light: bl, bounce: bo } = b;
  const remap = new Map<string, number>();
  const uniq: number[] = [];
  const count = indices.length;
  const outIdx = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const s = indices[i], s3 = s * 3, s4 = s * 4;
    const key = `${Math.round(bp[s3] * 1000)},${Math.round(bp[s3 + 1] * 1000)},${Math.round(bp[s3 + 2] * 1000)},${bn[s4]},${bn[s4 + 1]},${bn[s4 + 2]},${bc[s4]},${bc[s4 + 1]},${bc[s4 + 2]},${bc[s4 + 3]},${bl[s4]},${bl[s4 + 1]},${bl[s4 + 2]},${bl[s4 + 3]}${bo ? `,${bo[s4]},${bo[s4 + 1]},${bo[s4 + 2]}` : ''}`;
    let dst = remap.get(key);
    if (dst === undefined) { dst = uniq.length; remap.set(key, dst); uniq.push(s); }
    outIdx[i] = dst;
  }
  const n = uniq.length;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint16Array(n * 4), light = new Uint8Array(n * 4);
  const bounce = bo ? new Uint8Array(n * 4) : null;
  const box = new Box3(), at = new Vector3();
  for (let i = 0; i < n; i++) {
    const s = uniq[i], s3 = s * 3, d3 = i * 3, s4 = s * 4, d4 = i * 4;
    const x = bp[s3], y = bp[s3 + 1], z = bp[s3 + 2];
    pos[d3] = x; pos[d3 + 1] = y; pos[d3 + 2] = z;
    box.expandByPoint(at.set(x, y, z));
    nor[d4] = bn[s4]; nor[d4 + 1] = bn[s4 + 1]; nor[d4 + 2] = bn[s4 + 2]; nor[d4 + 3] = bn[s4 + 3];
    col[d4] = bc[s4]; col[d4 + 1] = bc[s4 + 1]; col[d4 + 2] = bc[s4 + 2]; col[d4 + 3] = bc[s4 + 3];
    light[d4] = bl[s4]; light[d4 + 1] = bl[s4 + 1]; light[d4 + 2] = bl[s4 + 2]; light[d4 + 3] = bl[s4 + 3];
    if (bounce && bo) { bounce[d4] = bo[s4]; bounce[d4 + 1] = bo[s4 + 1]; bounce[d4 + 2] = bo[s4 + 2]; bounce[d4 + 3] = bo[s4 + 3]; }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 4, true));
  g.setAttribute('color', new BufferAttribute(col, 4, true));
  g.setAttribute('light', new BufferAttribute(light, 4, true));
  if (bounce) g.setAttribute('bounce', new BufferAttribute(bounce, 4, true));
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(outIdx) : outIdx, 1));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}
/** Position-only BufferGeometry for smooth ground plateaus whose colour, light, and bounce come from textures. */
function compactGround(b: Baked, indices: ArrayLike<number>) {
  const { pos: bp } = b;
  const remap = new Map<string, number>();
  const uniq: number[] = [];
  const count = indices.length;
  const outIdx = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const s = indices[i], s3 = s * 3;
    const key = `${Math.round(bp[s3] * 1000)},${Math.round(bp[s3 + 1] * 1000)},${Math.round(bp[s3 + 2] * 1000)}`;
    let dst = remap.get(key);
    if (dst === undefined) { dst = uniq.length; remap.set(key, dst); uniq.push(s); }
    outIdx[i] = dst;
  }
  const n = uniq.length;
  const pos = new Float32Array(n * 3);
  const box = new Box3(), at = new Vector3();
  for (let i = 0; i < n; i++) {
    const s3 = uniq[i] * 3, d3 = i * 3;
    const x = bp[s3], y = bp[s3 + 1], z = bp[s3 + 2];
    pos[d3] = x; pos[d3 + 1] = y; pos[d3 + 2] = z;
    box.expandByPoint(at.set(x, y, z));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(outIdx) : outIdx, 1));
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new Sphere());
  return g;
}
/** What was baked, deduplicated for the graphics card, with tight bounds and Uint16 indices when it fits. */
function shape(b: Baked) {
  return compact(b, b.idx);
}
/** Splits a baked mesh into compact, frustum-cullable squares `step` metres wide. */
function patches(b: Baked, step: number, posOnly = false) {
  const { pos, idx } = b;
  const lists = new Map<number, number[]>();
  for (let i = 0; i < idx.length; i += 3) {
    const v = idx[i] * 3, k = Math.floor(pos[v] / step) * 1000 + Math.floor(pos[v + 2] / step);
    let l = lists.get(k);
    if (!l) lists.set(k, l = []);
    l.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return [...lists.values()].map(l => posOnly ? compactGround(b, l) : compact(b, l));
}
/** The same sky, shadows, lamps and night vision as the banks. */
function water(time: { value: number }, ripples: Ripples, sky: Color) {
  const m = lit(new MeshLambertMaterial()), before = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.time = time; s.uniforms.deep = seen.deep; s.uniforms.shallow = seen.shallow;
    s.uniforms.skyColour = { value: sky };
    s.uniforms.rings = ripples.rings; s.uniforms.ringCount = ripples.count;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
${SWELL}
attribute float shallows;
attribute vec4 channel;
varying vec4 vWater;
varying vec3 vChannel;`).replace('#include <begin_vertex>', `#include <begin_vertex>
transformed.y += swell(position.xz) * channel.w;
vWater = vec4(transformed, shallows);
vChannel = channel.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WATER_PARS)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + WATER_LIGHT)
      .replace('#include <opaque_fragment>', `outgoingLight += reflectedLight.directDiffuse * sparkle * 3.5;
#include <opaque_fragment>`);
  };
  return m;
}
/** Many boxes in one draw. Fill it again every frame. */
class Boxes {
  readonly mesh: InstancedMesh;
  readonly rig: Rig;
  light: Light = [0, 0, 0, 1];
  /** A colour for every box added while it is set, in place of their own. */
  shade: string | null = null;
  private n = 0;
  private prevN = -1;
  private max: number;
  private lights: InstancedBufferAttribute;
  private geo = new BoxGeometry(1, 1, 1);
  constructor(max: number, mat: Material) {
    this.max = max;
    this.mesh = new InstancedMesh(this.geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.lights = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.geo.setAttribute('light', this.lights);
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor, this.lights]) a.setUsage(DynamicDrawUsage);
    this.rig = new Rig((m, w, h, d, c) => this.add(m, w, h, d, c));
  }
  add(m: Frame, w: number, h: number, d: number, c: string) {
    const n = this.n;
    if (n >= this.max) return;
    const a = this.mesh.instanceMatrix.array as Float32Array, o = n * 16;
    a[o] = m[0] * w; a[o + 1] = m[1] * w; a[o + 2] = m[2] * w;
    a[o + 4] = m[3] * h; a[o + 5] = m[4] * h; a[o + 6] = m[5] * h;
    a[o + 8] = m[6] * d; a[o + 9] = m[7] * d; a[o + 10] = m[8] * d;
    a[o + 12] = m[9]; a[o + 13] = m[10]; a[o + 14] = m[11]; a[o + 15] = 1;
    const k = this.mesh.instanceColor!.array as Float32Array, q = rgb(this.shade ?? c), o3 = n * 3;
    k[o3] = q[0]; k[o3 + 1] = q[1]; k[o3 + 2] = q[2];
    const l = this.lights.array as Float32Array, src = this.light, o4 = n * 4;
    l[o4] = src[0]; l[o4 + 1] = src[1]; l[o4 + 2] = src[2]; l[o4 + 3] = src[3];
    this.n = n + 1;
  }
  begin() { this.n = 0; }
  end() {
    this.mesh.count = this.n;
    if (this.n === 0 && this.prevN === 0) return;
    this.prevN = this.n;
    if (this.n === 0) return;
    const m = this.mesh.instanceMatrix, c = this.mesh.instanceColor!, l = this.lights;
    m.clearUpdateRanges(); m.addUpdateRange(0, this.n * 16); m.needsUpdate = true;
    c.clearUpdateRanges(); c.addUpdateRange(0, this.n * 3); c.needsUpdate = true;
    l.clearUpdateRanges(); l.addUpdateRange(0, this.n * 4); l.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as Material).dispose(); this.mesh.dispose(); }
}
/** Rectangles of paint. A splash is about 6, more where it wraps trim. Paint wholly hidden under newer paint is taken away and partly hidden paint cut down to what shows,
 * so this holds the paint that can be seen. Only when it is full does the oldest go to make room. */
const SQUARES = PAINT_KEPT * 8;
/** Seconds until a splash has stopped growing and dripping, and what it hides can go. */
const SETTLE = 2;
/** How to draw a splash's rectangles again when they are cut down or moved to another depth. */
type Splat = { face: ReturnType<typeof plane>; centre: number[]; col: readonly number[]; light: number[]; shape: number[]; radius: number; settled: number; slots: Map<Part, number[]>; entry?: Entry<Splat> };
class Paintwork {
  readonly mesh: Mesh;
  private geo = new BufferGeometry();
  private pos = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  private nor = new BufferAttribute(new Int8Array(SQUARES * 16), 4, true);
  private col = new BufferAttribute(new Uint16Array(SQUARES * 16), 4, true);
  private lights = new BufferAttribute(new Uint8Array(SQUARES * 16), 4, true);
  // Where on the shape, and the fleck's radius (zero for a full splash).
  private local = new BufferAttribute(new Float32Array(SQUARES * 12), 3);
  // Seed, birth time and the two drips' lengths.
  private shape = new BufferAttribute(new Float32Array(SQUARES * 16), 4);
  private get all() { return [this.pos, this.nor, this.col, this.lights, this.local, this.shape]; }
  readonly elapsed = { value: 0 };
  private cover = new Cover<Splat>();
  /** Oldest first. */
  private splats = new Set<Splat>();
  private free: number[] = []; private top = 0;
  private dirty = new Set<number>();
  /** What a splash hid, to take away or cut down once it has settled. */
  private waiting: { at: number; gone: Splat[]; cut: Part[] }[] = [];
  constructor() {
    const idx = new Uint32Array(SQUARES * 6);
    for (let i = 0; i < SQUARES; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setIndex(new BufferAttribute(idx, 1));
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('normal', this.nor); this.geo.setAttribute('color', this.col); this.geo.setAttribute('light', this.lights);
    this.geo.setAttribute('local', this.local); this.geo.setAttribute('shape', this.shape);
    const m = lit(new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), before = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      before.call(m, s, gl);
      s.uniforms.elapsed = this.elapsed;
      // Flat, so the seed comes through exactly.
      const decl = `#include <common>
varying vec2 vAt;
flat varying float vFleck;
flat varying vec4 vShape;`;
      s.vertexShader = s.vertexShader.replace('#include <common>', decl + `
attribute vec3 local;
attribute vec4 shape;
uniform float elapsed;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vAt = local.xy; vFleck = local.z;
vShape = vec4(shape.x, elapsed - shape.y, shape.zw);`);
      // Big flat pixels with a darker outline and a fixed shine. Bright whatever lights it by day, dimmer by night.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', decl + SHAPE + `
const float PX = ${PX};`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
float age = vShape.y;
vec2 at = (floor(vAt / PX) + 0.5) * PX;
vec2 found = vFleck > 0.0 ? fleckAt(at, vFleck, age)
  : shapeAt(at, uint(vShape.x + 0.5), age, vShape.zw);
if (found.x >= 0.0) discard;
// Flecks are too small for an edge.
if (vFleck == 0.0 && found.x > -PX * 0.75) diffuseColor.rgb *= 0.64;
else if (found.y < 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), mix(0.45, 0.9, 1.0 - smoothstep(0.5, 5.0, age)));`)
        .replace('#include <opaque_fragment>', `outgoingLight = day ? mix(outgoingLight, diffuseColor.rgb, 0.85) : max(outgoingLight, diffuseColor.rgb * 0.1);
#include <opaque_fragment>`);
    };
    this.mesh = new Mesh(this.geo, m);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1;
    this.geo.setDrawRange(0, 0);
  }
  clear() {
    this.cover.clear(); this.splats.clear(); this.free = []; this.top = 0; this.dirty.clear(); this.waiting = [];
    this.elapsed.value = 0; this.geo.setDrawRange(0, 0);
  }
  /** Rectangles of one splash, with how far it has to drip and, for a fleck, its width. `born` is on `elapsed`. */
  add(tiles: readonly Tile[], at: readonly number[], n: readonly number[], seed: number, drips: readonly number[], fleck: number, col: readonly number[], light: ArrayLike<number>, born: number) {
    while (this.room() < tiles.length && this.splats.size) this.remove(this.splats.values().next().value!);
    const face = plane(n), s: Splat = { face, centre: centreOf(tiles, at, face, fleck), col, light: Array.from(light), shape: [seedOf(seed), born, drips[0], drips[1]], radius: fleck / 2, settled: born + SETTLE, slots: new Map() };
    const { entry, buried, shrunk, moved } = this.cover.add(s, { tiles, at, n, seed, drips, fleck });
    s.entry = entry; this.splats.add(s);
    for (const part of entry.parts) this.place(s, part, part.tiles);
    for (const part of moved) this.deepen(part);
    if (buried.length || shrunk.length) this.waiting.push({ at: s.settled, gone: buried, cut: shrunk });
  }
  /** Takes away and cuts down what settled paint hides. */
  tidy() {
    const now = this.elapsed.value;
    if (!this.waiting.some(w => w.at <= now)) return;
    const due = this.waiting.filter(w => w.at <= now);
    this.waiting = this.waiting.filter(w => w.at > now);
    for (const w of due) for (const s of w.gone) this.remove(s);
    // Paint still growing over a part might not reach where it will, so what is under it stays for now. It is cut again once that settles.
    for (const w of due) for (const part of w.cut) {
      const s = (part.entry as Entry<Splat>).tag, old = s.slots.get(part);
      if (!old || !this.splats.has(s)) continue;
      const tiles = this.cover.trim(part, over => over.tag.settled > now);
      if (!tiles || tiles.length > old.length + this.room()) continue;
      for (const i of old) this.release(i);
      this.place(s, part, tiles);
    }
  }
  private room() { return this.free.length + SQUARES - this.top; }
  private remove(s: Splat) {
    if (!this.splats.delete(s)) return;
    this.cover.drop(s.entry!);
    for (const slots of s.slots.values()) for (const i of slots) this.release(i);
  }
  /** Out of sight, for the next splash to use. */
  private release(i: number) {
    (this.pos.array as Float32Array).fill(0, i * 12, i * 12 + 12);
    this.free.push(i); this.dirty.add(i);
  }
  private place(s: Splat, part: Part, tiles: readonly Tile[]) {
    const slots: number[] = [];
    for (const t of tiles) {
      const i = this.free.pop() ?? this.top++;
      this.tile(i, t, s, part.layer); slots.push(i);
    }
    s.slots.set(part, slots);
  }
  /** To its part's new layer. */
  private deepen(part: Part) {
    const s = (part.entry as Entry<Splat>).tag, slots = s.slots.get(part);
    if (!slots) return;
    const { ax, sign } = part.face, P = this.pos.array as Float32Array, off = Paintwork.offset(part.layer);
    part.tiles.forEach((t, k) => { const i = slots[k]; for (let j = 0; j < 4; j++) P[(i * 4 + j) * 3 + ax] = t.p[ax] + sign * off; this.dirty.add(i); });
  }
  /** Newer paint sits a little further out, so it is drawn over older. */
  private static offset(layer: number) { return 0.006 + layer * 0.0007; }
  private tile(i: number, { p, w, h }: Tile, s: Splat, layer: number) {
    const { ax, sign, u, v } = s.face, flip = (sign > 0) !== (ax === 2), at = s.centre, c = s.col, l = s.light, shape = s.shape;
    const off = Paintwork.offset(layer), P = this.pos.array as Float32Array;
    for (let k4 = 0; k4 < 4; k4++) {
      const right = (k4 === 1 || k4 === 2) !== flip, top = k4 > 1;
      const a = (right ? 1 : -1) * w / 2, b = (top ? 1 : -1) * h / 2;
      const j = i * 4 + k4, o = j * 3, q = j * 4;
      P[o + ax] = p[ax] + sign * off; P[o + u] = p[u] + a; P[o + v] = p[v] + b;
      for (let k = 0; k < 3; k++) { (this.nor.array as Int8Array)[q + k] = k === ax ? sign * 127 : 0; (this.col.array as Uint16Array)[q + k] = c[k] * 65535; }
      (this.col.array as Uint16Array)[q + 3] = 65535;
      this.local.setXYZ(j, p[u] + a - at[u], p[v] + b - at[v], s.radius);
      this.shape.setXYZW(j, shape[0], shape[1], shape[2], shape[3]);
      for (let k = 0; k < 4; k++) (this.lights.array as Uint8Array)[q + k] = Math.min(255, l[k] * (k < 3 ? 127 : 255));
    }
    this.dirty.add(i);
  }
  /** Sends what changed to the graphics card, in as few runs as it takes. */
  flush() {
    if (!this.dirty.size) return;
    const d = [...this.dirty].sort((a, b) => a - b);
    this.dirty.clear();
    for (let k = 0; k < d.length;) {
      let e = k;
      while (e + 1 < d.length && d[e + 1] === d[e] + 1) e++;
      for (const q of this.all) { q.addUpdateRange(d[k] * 4 * q.itemSize, (d[e] - d[k] + 1) * 4 * q.itemSize); q.needsUpdate = true; }
      k = e + 1;
    }
    this.geo.setDrawRange(0, this.top * 6);
  }
  /** Once the card has them. */
  sent() { for (const q of this.all) q.clearUpdateRanges(); }
  dispose() { this.geo.dispose(); (this.mesh.material as Material).dispose(); }
}

/** Someone's light, from their eye, and how it shines. `mine` is the one at the camera, which needs no shadows: whatever it can't reach can't be seen. */
export type Beam = Shining & Lamp & { mine: boolean };
/** Other people's lights that light things up. Any more are only seen shining. */
const CAST = 4, SHAFTS = 7, SHAFT = 6;
/** The lights that are on, and what can be seen of them. */
class Beams {
  private own = new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5);
  private spots = Array.from({ length: CAST }, () => new SpotLight('#fff3d8', 0, BEAM_FAR, BEAM, 0.7, 0.5));
  private spotKey = Array.from({ length: CAST }, () => ({ x: NaN, y: NaN, z: NaN, yaw: NaN, pitch: NaN, angle: NaN, far: NaN }));
  private cone = new CylinderGeometry(0.05, SHAFT * Math.tan(0.31), SHAFT, 14, 1, true);
  private haze = new MeshBasicMaterial({ color: '#b9b095', vertexColors: true, transparent: true, opacity: 0.13, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
  private glow: DataTexture;
  private shafts: { cone: Mesh; flare: Sprite }[] = [];
  private gl: WebGLRenderer;
  private bound = new Sphere();
  constructor(gl: WebGLRenderer, scene: Scene) {
    this.gl = gl;
    const N = 32, px = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { const d = Math.hypot(i % N - N / 2 + 0.5, Math.floor(i / N) - N / 2 + 0.5) / (N / 2), v = Math.max(0, 1 - d) ** 2 + (d < 0.16 ? 0.6 : 0); px.fill(Math.min(255, v * 255), i * 4, i * 4 + 4); }
    this.glow = new DataTexture(px, N, N); this.glow.needsUpdate = true;
    // Its tip at the middle, opening along -z, and fading as it goes.
    this.cone.translate(0, -SHAFT / 2, 0); this.cone.rotateX(Math.PI / 2);
    const p = this.cone.getAttribute('position'), c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.fill(Math.abs(p.getZ(i)) < 0.1 ? 1 : 0, i * 3, i * 3 + 3);
    this.cone.setAttribute('color', new BufferAttribute(c, 3));
    for (const s of this.spots) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0008; s.shadow.normalBias = 0.02; s.shadow.camera.near = 0.1; s.shadow.autoUpdate = false; }
    for (const s of [this.own, ...this.spots]) scene.add(s, s.target);
    for (let i = 0; i < SHAFTS; i++) {
      const cone = new Mesh(this.cone, this.haze), flare = new Sprite(new SpriteMaterial({ map: this.glow, color: '#fff6df', blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
      cone.frustumCulled = false; cone.rotation.order = 'YXZ';
      this.shafts.push({ cone, flare }); scene.add(cone, flare);
    }
  }
  private aim(s: SpotLight, b: Beam) { s.angle = b.angle; s.distance = b.far; s.penumbra = b.soft; s.intensity = b.power; const c = Math.cos(b.pitch); s.position.set(b.x, b.y, b.z); s.target.position.set(b.x - Math.sin(b.yaw) * c, b.y + Math.sin(b.pitch), b.z - Math.cos(b.yaw) * c); }
  show(w: World, all: readonly Beam[], cam: { x: number; y: number; z: number }, vision: Vision, frustum: Frustum, maxDist: number) {
    let mine: Beam | undefined;
    const rest: { b: Beam; d: number }[] = [];
    for (const b of all) {
      if (b.mine) { mine = b; continue; }
      const d = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z);
      if (d > maxDist + b.far) continue;
      // Sphere around the beam's illuminated reach: skip lights completely outside the camera frustum.
      const c = Math.cos(b.pitch), half = b.far * 0.5;
      this.bound.center.set(b.x - Math.sin(b.yaw) * c * half, b.y + Math.sin(b.pitch) * half, b.z - Math.cos(b.yaw) * c * half);
      this.bound.radius = half + 1.5;
      if (!frustum.intersectsSphere(this.bound)) continue;
      rest.push({ b, d });
    }
    rest.sort((p, q) => p.d - q.d);
    this.own.intensity = 0;
    const ownOn = !!mine && vision !== THERMAL;
    if (ownOn && mine) this.aim(this.own, mine);
    let castOn = 0;
    this.spots.forEach((s, i) => {
      const b = rest[i]?.b, k = this.spotKey[i];
      if (!b || vision === THERMAL) { s.intensity = 0; return; }
      castOn++;
      this.aim(s, b);
      const moved = Math.abs(b.x - k.x) + Math.abs(b.y - k.y) + Math.abs(b.z - k.z) > 0.005 || Math.abs(b.yaw - k.yaw) + Math.abs(b.pitch - k.pitch) > 0.002 || Math.abs(b.angle - k.angle) > 0.002 || Math.abs(b.far - k.far) > 0.05;
      if (moved) {
        k.x = b.x; k.y = b.y; k.z = b.z; k.yaw = b.yaw; k.pitch = b.pitch; k.angle = b.angle; k.far = b.far;
        s.shadow.needsUpdate = true; this.gl.shadowMap.needsUpdate = true;
      }
    });
    seen.castSpots.value = castOn;
    seen.ownSpot.value = ownOn ? 1 : 0;
    this.haze.color.set(vision === SCOPE ? '#3cff6a' : '#b9b095');
    this.shafts.forEach(({ cone, flare }, i) => {
      const r = rest[i];
      cone.visible = flare.visible = !!r && vision !== THERMAL;
      if (!r || vision === THERMAL) return;
      const { b, d } = r, c = Math.cos(b.pitch), dx = -Math.sin(b.yaw) * c, dy = Math.sin(b.pitch), dz = -Math.cos(b.yaw) * c, h = cast(w, b.x, b.y, b.z, dx, dy, dz, SHAFT + 1), out = Math.min(0.9, Math.max(0, (h ? h.dist : 9) - 0.05)), x = b.x + dx * out, y = b.y - 0.3 + dy * out, z = b.z + dz * out;
      cone.position.set(x, y, z); cone.rotation.set(b.pitch, b.yaw, 0);
      const l = Math.max(0.02, Math.min(1, ((h ? h.dist : SHAFT + 1) - out) / SHAFT));
      // The haze is as wide as the beam's bright middle.
      const wide = Math.tan(Math.min(1.2, b.angle * 0.39)) / Math.tan(0.31);
      cone.scale.set(l * wide, l * wide, l);
      // Blinding when it points at you, and only a lit lens from the side.
      const to = d ? (dx * (cam.x - x) + dy * (cam.y - y) + dz * (cam.z - z)) / Math.max(0.1, Math.hypot(cam.x - x, cam.y - y, cam.z - z)) : 0, size = to > -0.2 ? (0.3 + 2.4 * Math.max(0, to) ** (6 * BEAM / b.angle) * Math.min(1, 0.4 + d / 14)) * Math.sqrt(b.power / 7) : 0;
      flare.visible = size > 0;
      const near = Math.min(0.3, d / 4) / Math.max(0.1, d);
      flare.position.set(x + (cam.x - x) * near, y + (cam.y - y) * near, z + (cam.z - z) * near); flare.scale.set(size, size, 1);
      flare.material.color.set(vision === SCOPE ? '#a8ffbe' : '#fff6df');
    });
  }
  dispose(scene: Scene) {
    for (const s of [this.own, ...this.spots]) { scene.remove(s, s.target); s.dispose(); }
    for (const { cone, flare } of this.shafts) { scene.remove(cone, flare); flare.material.dispose(); }
    this.cone.dispose(); this.haze.dispose(); this.glow.dispose();
  }
}

const NIGHT = { sky: '#05070e', moon: '#9db4e8', high: '#8ea6dc', low: '#3a4560' };
/** By how much the field is lit: the sky all round, and the sun or moon. */
const LIT = { day: [1.95, 3.7], night: [0.036, 0.07], scope: [1.1, 0.7], watching: [0.3, 0.35] } as const;

/** The square sun or moon, its halo and the gradient down to the horizon in one draw. */
function skyDome(high: string, horizon: Color, night: boolean) {
  const east = new Vector3(seen.sun.value.z, 0, -seen.sun.value.x).normalize();
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: {
      high: { value: new Color(high) }, horizon: { value: horizon },
      sun: seen.sun, bloom: seen.glow, sunlight: seen.sunColour, east: { value: east }, night: { value: night },
    },
    vertexShader: `varying vec3 ray;
void main() {
  ray = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `varying vec3 ray;
uniform vec3 high, horizon, sun, east, sunlight;
uniform float bloom;
uniform bool night;
void main() {
  vec3 dir = normalize(ray);
  float up = max(0.0, dir.y);
  vec3 sky = mix(horizon, high, smoothstep(0.0, 0.52, up));
  sky *= 1.0 - 0.34 * smoothstep(0.27, 1.0, up);
  float d = 1.0 - dot(dir, sun);
  if (d < 0.6) {
    float glow = (1.0 - smoothstep(0.0, 0.6, d)) / (1.0 + 42.0 * d);
    sky += (night ? vec3(0.04, 0.08, 0.16) : vec3(1.03, 0.75, 0.15)) * glow;
    if (!night) sky += bloom * sunlight * (0.21 / (1.0 + 78.0 * d));
    float box = max(abs(dot(dir, east)), abs(dot(dir, cross(sun, east))));
    float size = night ? 0.039 : 0.063;
    vec3 disc = night ? vec3(0.67, 0.78, 1.0) : vec3(1.0, 1.0, 0.88);
    sky = mix(disc, sky, smoothstep(size - 0.001, size + 0.001, box));
  }
  gl_FragColor = vec4(sky, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const dome = new Mesh(new SphereGeometry(1500, 24, 16), material);
  dome.renderOrder = 2; dome.frustumCulled = false;
  return dome;
}

/** One soft spot per lit lamp. Test against the scene depth so walls hide the glow too. */
function halos(w: World, night: boolean) {
  const g = new BufferGeometry(), pos: number[] = [];
  // Ceiling lamps cast from below the bulb. Lanterns cast from the centre.
  for (const l of w.lamps) pos.push(l.x, l.y + (l.night ? 0 : 0.4), l.z);
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const m = new PointsMaterial({ color: '#ffb04e', size: 1.55, transparent: true, opacity: night ? 0.62 : 0.32, blending: AdditiveBlending, depthWrite: false, fog: false });
  m.onBeforeCompile = s => {
    s.uniforms.vision = seen.vision; s.uniforms.bloom = seen.glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float bloom;')
      .replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>
gl_PointSize *= 1.0 + 0.8 * bloom;
float d = -mvPosition.z;
strength = smoothstep(0.3, 1.0, d) * (1.0 - smoothstep(18.0, 55.0, d));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float vision, bloom;')
      .replace('#include <opaque_fragment>', `float falloff = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
float core = max(0.0, 1.0 - (1.0 - falloff) * (1.0 + 0.8 * bloom));
diffuseColor.a *= strength * (core * core + 0.45 * bloom * falloff * falloff) * (1.0 - step(0.5, vision));
#include <opaque_fragment>`);
  };
  return new Points(g, m);
}

/** Feather a single instanced footprint, strongest just under the feet. */
function contact() {
  const m = new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec2 footprint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfootprint = position.xz * 2.0;');
    s.fragmentShader = 'varying vec2 footprint;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a *= 1.0 - smoothstep(0.03, 1.0, dot(footprint, footprint));
#include <opaque_fragment>`);
  };
  return m;
}

export class Field {
  readonly cam = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
  /** Everything that moves. */
  readonly things: Boxes;
  /** Your own hands and marker, drawn over the rest. */
  readonly hands: Boxes;
  readonly shades: Boxes;
  /** Heat seen through leaves with the binoculars, drawn over whatever is in front. */
  readonly ghosts: Boxes;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private near = new Scene();
  private nearCam = new PerspectiveCamera(62, 16 / 9, 0.02, 10);
  private nearSun = new DirectionalLight();
  private nearSky = new HemisphereLight();
  private sun = new DirectionalLight();
  private sky = new HemisphereLight();
  private paint = new Paintwork();
  private time = { value: 0 };
  readonly ripples = new Ripples();
  private bg = new Color();
  private water = water(this.time, this.ripples, this.bg);
  private land: Mesh[] = [];
  private outdoors?: Outdoors;
  private wildlife = new Boxes(256, lit(new MeshLambertMaterial()));
  private smoke = new Boxes(64, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.34, depthWrite: false })));
  private moving: ((time: number) => void)[] = [];
  private extras: (Mesh | Points)[] = [];
  /** Static opaque meshes that can be distance-culled when completely hidden in night fog. */
  private fogCull: Mesh[] = [];
  private groundTex: DataTexture[] = [];
  private beams: Beams | null = null;
  private frustum = new Frustum();
  private projScreen = new Matrix4();
  private testSphere = new Sphere();
  private lastFov = 0; private lastAspect = 0;
  /** Elimination's ring, as a wall from deep underground to high in the sky, scaled to its size each frame. */
  private wall = new Mesh(new CylinderGeometry(1, 1, 1, 160, 1, true), new MeshBasicMaterial({ color: '#ff3d7f', transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false, fog: false }));
  /** Nothing of these is warm. */
  private heavens: (Mesh | Points)[] = [];
  private world: World | null = null;
  private deco: (x: number, z: number) => Box[] = () => [];
  lighting = lighting.get();
  private quality = new Quality();
  private ratio = 1;
  private w = 0; private h = 0;
  lost = false;

  /** Throws if there is no WebGL to draw with. */
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false;
    this.gl.autoClear = false; this.gl.info.autoReset = false;
    const gpu = (() => { try { const g = this.gl.getContext(); return String(g.getParameter(g.RENDERER)).slice(0, 80); } catch { return ''; } })();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; report('error', 'paintball webgl', 'WebGL context lost', { detail: { gpu } }); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.sunlight(); });
    const s = this.sun;
    s.castShadow = true; s.shadow.autoUpdate = false; s.shadow.mapSize.set(4096, 4096); s.shadow.bias = -0.0002; s.shadow.radius = 0.6;
    const size = this.gl.capabilities.maxTextureSize;
    if (size < 4096) s.shadow.mapSize.set(size, size);
    this.scene.add(s, s.target, this.sky, this.paint.mesh);
    // Each fighter is up to 117 with a light, so 25 of them (with someone lying splatted) 2925, then 220 balls, 260 drops, 54 for 6 flags, 24 for two to carry, 16 for each grenade and 36 for each sentry, with room for two dozen of the one and a dozen and a half of the other.
    this.things = new Boxes(5000, lit(new MeshLambertMaterial())); this.things.mesh.receiveShadow = true;
    // Up to 56, midway through a reload.
    this.hands = new Boxes(120, lit(new MeshLambertMaterial()));
    this.shades = new Boxes(40, contact());
    this.ghosts = new Boxes(3000, new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false })); this.ghosts.shade = '#fff'; this.ghosts.mesh.renderOrder = 3;
    this.wildlife.mesh.receiveShadow = true;
    this.scene.add(this.wildlife.mesh, this.smoke.mesh, this.things.mesh, this.shades.mesh, this.ghosts.mesh);
    this.wall.visible = false; this.wall.renderOrder = 2; this.scene.add(this.wall);
    this.near.add(this.nearSun, this.nearSky, this.hands.mesh);
    this.cam.rotation.order = this.nearCam.rotation.order = 'YXZ';
  }
  /** `watching` lets someone who isn't playing see a little more of a night. */
  setWorld(w: World, b: Shot, night = false, watching = false) {
    this.clearWorld();
    this.world = w; this.deco = decoNear(w);
    this.outdoors = new Outdoors(w, b.wheels);
    const span = Math.max(w.w, w.d);
    const step = Math.max(48, Math.ceil(span / 5));
    const gStep = Math.max(80, Math.ceil(span / 3));
    const shows = night ? w.boxes.filter(box => box.emit === 'show') : [];
    const stuff: Material = night
      ? nightStaticMat({ shadows: true, doubleShadow: true, highLights: shows.length > 0 })
      : dayStaticMat({ bounce: true, shadows: true, doubleShadow: true });
    // Every map is split into compact frustum-culled patches sized to balance culling and low draw-call count.
    this.land = patches(b, step).map(p => new Mesh(p, stuff));
    if (b.ground && b.ground.mesh.idx.length) {
      const gt = this.makeGround(b.ground);
      const gMat: Material = night
        ? nightStaticMat({ shadows: true, doubleShadow: true, ground: gt })
        : dayStaticMat({ bounce: true, shadows: true, doubleShadow: true, ground: gt });
      for (const p of patches(b.ground.mesh, gStep, true)) this.land.push(new Mesh(p, gMat));
    }
    for (const m of this.land) {
      m.castShadow = m.receiveShadow = true; m.frustumCulled = true; m.matrixAutoUpdate = false; m.updateMatrix();
      this.scene.add(m);
      if (!shows.length || m.geometry.boundingBox!.max.y <= 8) this.fogCull.push(m);
    }
    const p = w.palette;
    seen.drift.value = seen.glow.value = seen.detail.value = 0;
    seen.sunColour.value.set(p.sun);
    seen.sun.value.set(...w.sun); this.nearSun.position.copy(seen.sun.value);
    seen.deep.value.set(p.deep); seen.shallow.value.set(p.shallow);
    const mist = night ? 0 : w.backdrop.land?.mist ?? 0;
    seen.mist.value = mist; seen.day.value = !night;
    this.bg.set(night ? NIGHT.sky : p.sky); this.gl.setClearColor(this.bg);
    this.scene.fog = night ? new Fog(NIGHT.sky, 25, 130) : w.backdrop.land ? new Fog(p.fog, 110 - mist * 24, 1050 - mist * 260) : new Fog(p.fog, 60, 190);
    this.sun.color.set(p.sun); this.sky.color.set(p.hemiSky); this.sky.groundColor.set(p.hemiGround);
    this.nearSun.color.set(p.sun); this.nearSky.color.set(p.hemiSky); this.nearSky.groundColor.set(p.hemiGround);
    // More open sky on the north side. Even two faces out of the sun read separately.
    for (const sky of [this.sky, this.nearSky]) sky.position.set(0, 1, night ? 0 : -0.55);
    this.night = night; this.watching = watching;
    if (night) { for (const s of [this.sun, this.nearSun]) s.color.set(NIGHT.moon); for (const s of [this.sky, this.nearSky]) { s.color.set(NIGHT.high); s.groundColor.set(NIGHT.low); } this.beams = new Beams(this.gl, this.scene); }
    seen.lamps.value = night ? 0.2 : 1;
    this.look(EYES);
    const r = isLarge(w) ? Math.hypot(w.w, w.d) / 2 + 4 : Math.max(w.w, w.d) / 2 + 12, c = this.sun.shadow.camera;
    // Small maps keep sharper texels per metre at 2048 than large maps at 4096 while using a quarter the shadow VRAM and fitting L2 cache.
    const wantShadow = Math.min(this.gl.capabilities.maxTextureSize, isLarge(w) ? 4096 : 2048);
    if (this.sun.shadow.mapSize.x !== wantShadow) {
      this.sun.shadow.mapSize.set(wantShadow, wantShadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    // A shadow texel covers more ground on a big map. Offset by enough to avoid stripes on sunlit faces.
    this.sun.shadow.normalBias = Math.max(0.04, 2.4 * r / this.sun.shadow.mapSize.x);
    this.sun.position.copy(seen.sun.value).multiplyScalar(r + 35);
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 2 * r + 80; c.updateProjectionMatrix();
    seen.lift.value = 2 / (c.far - c.near);
    for (const q of w.bases) {
      const m = new Mesh(new BoxGeometry(q.x1 - q.x0, q.y1 - q.y0 - 0.04, q.z1 - q.z0), new MeshBasicMaterial({ color: TEAM_COLORS[q.side], transparent: true, opacity: night ? 0.05 : 0.2, side: DoubleSide, depthWrite: false }));
      m.position.set((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2); m.renderOrder = 2; this.extras.push(m);
    }
    if (w.water.length) { const m = new Mesh(pool(w), this.water); m.receiveShadow = true; m.renderOrder = 1; this.extras.push(m); }
    const white = new MeshBasicMaterial({ color: night ? '#0d1220' : '#fff', fog: false });
    if (!w.backdrop.land || night) for (const q of w.backdrop.clouds) for (const [cw, dx, dy] of [[13, 0, 0], [7, 1, 2.6]]) {
      const m = new Mesh(new BoxGeometry(cw * q.k, 2.6 * q.k, 4), white), a = Math.atan2(q.x, q.z);
      m.rotation.y = a; m.position.set(q.x + dx * q.k * Math.cos(a), q.y + dy * q.k, q.z - dx * q.k * Math.sin(a)); m.renderOrder = 2; this.extras.push(m); this.heavens.push(m);
    }
    this.country = countryOf(w);
    this.vista(b.vista, r, night);
    for (const box of shows) {
      const show = nightShow(box);
      this.extras.push(show.sparks, show.cone);
      this.moving.push(t => show.pose(t, t > 0 && this.vision === EYES));
    }
    const moving = [...b.wheels, ...b.vista.moving];
    if (moving.length) {
      const material = lit(new MeshLambertMaterial({ vertexColors: true }));
      const rides = shows.length ? lit(new MeshLambertMaterial({ vertexColors: true, fog: false })) : material;
      for (const part of moving) {
        const kind = part.motion.kind;
        const m = new Mesh(shape(part), kind === 'ferris' || kind === 'gondola' || kind === 'carousel' || kind === 'train' ? rides : material);
        m.receiveShadow = true;
        this.moving.push(animate(m, part.motion));
        this.extras.push(m);
      }
    }
    const horizon = new Color(night ? '#192648' : p.fog);
    this.distant.push(skyDome(night ? NIGHT.sky : p.sky, horizon, night));
    if (night) this.distant.push(this.stars());
    else if (w.backdrop.land) {
      const hi = this.clouds(horizon, 0, 34); hi.renderOrder = 2; this.extras.push(hi);
      // A thinner, translucent layer between the mountain slopes.
      if (mist) { const lo = this.clouds(horizon, 34, Math.round(18 * mist)); lo.renderOrder = 2; this.extras.push(lo); }
    }
    this.heavens.push(...this.distant);
    this.extras.push(...this.distant);
    if (w.lamps.length) this.extras.push(halos(w, night));
    for (const m of this.extras) { m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); }
    this.sunlight();
    this.clearPaint();
  }
  private makeGround(g: GroundTex): GroundUniforms {
    const tex = new DataTexture(g.data, g.w, g.d, RGBAFormat);
    tex.minFilter = tex.magFilter = NearestFilter;
    tex.colorSpace = SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    const lTex = new DataTexture(g.lightData, g.w + 1, g.d + 1, RGBAFormat);
    lTex.minFilter = lTex.magFilter = LinearFilter;
    lTex.generateMipmaps = false;
    lTex.needsUpdate = true;
    const bTex = new DataTexture(g.bounceData, g.w + 1, g.d + 1, RGBAFormat);
    bTex.minFilter = bTex.magFilter = LinearFilter;
    bTex.generateMipmaps = false;
    bTex.needsUpdate = true;
    this.groundTex.push(tex, lTex, bTex);
    return {
      map: { value: tex }, lightMap: { value: lTex }, bounceMap: { value: bTex },
      halfSize: { value: new Vector2(g.w / 2, g.d / 2) }, size: { value: new Vector2(g.w, g.d) },
    };
  }
  /** What lies beyond the fence. Only the inner ring (within 48 m of the fence) receives map shadows; distant rings skip shadow math altogether. */
  private vista(v: Shot['vista'], shadowR: number, night: boolean) {
    const nearMat: Material = night ? nightStaticMat({ shadows: true }) : dayStaticMat({ bounce: false, shadows: true });
    const farMat: Material = night ? nightStaticMat({ shadows: false }) : dayStaticMat({ bounce: false, shadows: false });
    let usedNear = false, usedFar = false;
    for (let i = 0; i < v.parts.length; i++) {
      const g = shape(v.parts[i]), box = g.boundingBox!;
      const inShadow = v.near !== undefined ? i < v.near : box.min.x <= shadowR && box.max.x >= -shadowR && box.min.z <= shadowR && box.max.z >= -shadowR;
      if (inShadow) usedNear = true; else usedFar = true;
      const m = new Mesh(g, inShadow ? nearMat : farMat);
      m.receiveShadow = inShadow; m.renderOrder = 1;
      this.extras.push(m); this.fogCull.push(m);
    }
    if (!usedNear) nearMat.dispose();
    if (!usedFar) farMat.dispose();
    if (v.water) {
      const n = v.water.pos.length / 3, g = new BufferGeometry(), nor = new Int8Array(n * 4), light = new Uint8Array(n * 4);
      g.setAttribute('shallows', new BufferAttribute(new Float32Array(n), 1));
      g.setAttribute('channel', new BufferAttribute(new Uint8Array(n * 4), 4));
      for (let i = 0; i < n; i++) nor[i * 4 + 1] = 127, light[i * 4 + 3] = 255;
      g.setAttribute('position', new BufferAttribute(v.water.pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('light', new BufferAttribute(light, 4, true)); g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(v.water.idx) : v.water.idx, 1));
      const m = new Mesh(g, this.water); m.renderOrder = 1;
      this.extras.push(m);
    }
  }
  private clouds(haze: Color, start: number, count: number) {
    const low = start > 0, q = new Color(), white = new Color('#ffffff');
    const rnd = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }, pos: number[] = [], col: number[] = [], idx: number[] = [];
    const face = (pts: number[][], s: number, t: number) => { const n = pos.length / 3; for (const v of pts) { pos.push(...v); q.copy(haze).lerp(white, s).multiplyScalar(t).toArray(col, col.length); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (let i = start; i < start + count; i++) {
      const turn = i * 2.39996, r = low ? 310 + rnd(i) * 180 : 420 + rnd(i) * 700;
      const x = Math.cos(turn) * r, z = Math.sin(turn) * r, y = low ? 44 + rnd(i + 50) * 50 : 150 + rnd(i + 50) * 150;
      const k = 1 + rnd(i + 99) * 1.4, height = low ? k * 0.42 : k, s = low ? 0.52 : 0.9 - (r - 420) / 700 * 0.55;
      for (const [w, h, d, dx, dy, dz] of [[52, 9, 30, 0, 0, 0], [30, 9, 22, 8, 9, 2], [26, 7, 20, -22, 3, 8], [14, 6, 12, 4, 18, 0], [24, 6, 18, 28, 2, -6]]) {
        const x0 = x + (dx - w / 2) * k, x1 = x0 + w * k, y0 = y + dy * height, y1 = y0 + h * height, z0 = z + (dz - d / 2) * k, z1 = z0 + d * k;
        face([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], s, 1); face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], s, 0.88);
        face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], s, 0.98); face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], s, 0.92);
        face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], s, 0.94); face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], s, 1);
      }
    }
    const cg = new BufferGeometry();
    cg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); cg.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); cg.setIndex(idx);
    const m = new Mesh(cg, new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: low, depthWrite: !low, opacity: low ? 0.46 : 1 }));
    // Slowly turn the cloud banks at different speeds so the horizon never runs out.
    this.moving.push(t => { m.rotation.y = t * (low ? 0.0011 : 0.0018); m.updateMatrix(); });
    return m;
  }
  /** Goes with the camera, so the sky is never any nearer. */
  private distant: (Mesh | Points)[] = [];
  private country: Country | null = null;
  /** The sun's shadows are drawn once. */
  private sunlight() { this.sun.shadow.needsUpdate = true; this.gl.shadowMap.needsUpdate = true; }
  private night = false; private watching = false; private vision: Vision = EYES;
  /** Stars, at the same places every night. */
  private stars() {
    const at: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = i * 2.39996, y = 0.06 + (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 0.92, r = Math.sqrt(1 - y * y);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // Leave a gap for the moon.
      if (x * seen.sun.value.x + y * seen.sun.value.y + z * seen.sun.value.z < 0.997) at.push(x * 1400, y * 1400, z * 1400);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    return new Points(g, new PointsMaterial({ color: '#8f9bb8', size: 2, sizeAttenuation: false, fog: false }));
  }
  /** Changes what it is looked at with. By day it is always bare eyes. */
  look(v: Vision) {
    this.vision = v = this.night ? v : EYES;
    seen.vision.value = v;
    const [sky, sun] = LIT[!this.night ? 'day' : v === SCOPE ? 'scope' : this.watching ? 'watching' : 'night'];
    this.sky.intensity = sky; this.sun.intensity = sun;
    if (this.night) {
      this.bg.set(v === SCOPE ? '#03240c' : v === THERMAL ? '#07090b' : NIGHT.sky);
      this.gl.setClearColor(this.bg);
      (this.scene.fog as Fog).color.set(v === SCOPE ? '#1c2c22' : NIGHT.sky);
    }
    // Bare eyes see little further than a bright light reaches. The scope and the binoculars see through the dark, and whoever is watching sees more.
    if (this.night) { const f = this.scene.fog as Fog, short = v === EYES && !this.watching; f.near = short ? 12 : 25; f.far = short ? 65 : 130; }
    for (const m of this.heavens) m.visible = v === EYES || v === SCOPE && m instanceof Points;
    if (!this.night || v !== EYES) for (const m of this.fogCull) m.visible = true;
  }
  /** Updates the camera frustum once per frame so dynamic entities and spotlights can cull against it. */
  updateFrustum(width: number, height: number) {
    if (width && height) this.cam.aspect = width / height;
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) {
      this.lastFov = this.cam.fov; this.lastAspect = this.cam.aspect;
      this.cam.updateProjectionMatrix();
    }
    this.cam.updateMatrixWorld();
    this.projScreen.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);
  }
  /** Whether a bounding sphere is inside the camera view and visible through night fog. */
  inView(x: number, y: number, z: number, r: number): boolean {
    if (this.night && this.vision === EYES) {
      const far = (this.scene.fog as Fog).far + r, dx = x - this.cam.position.x, dy = y - this.cam.position.y, dz = z - this.cam.position.z;
      if (dx * dx + dy * dy + dz * dz > far * far) return false;
    }
    this.testSphere.center.set(x, y, z); this.testSphere.radius = r;
    return this.frustum.intersectsSphere(this.testSphere);
  }
  /** Every light that is on. */
  shine(all: readonly Beam[]) {
    if (this.world && this.beams) {
      const maxDist = this.night && this.vision === EYES ? (this.scene.fog as Fog).far : Infinity;
      this.beams.show(this.world, all, this.cam.position, this.vision, this.frustum, maxDist);
    }
    this.torch = all.some(b => b.mine);
  }
  private torch = false;
  private clearWorld() {
    this.beams?.dispose(this.scene); this.beams = null; this.heavens = []; this.fogCull = [];
    seen.castSpots.value = 0; seen.ownSpot.value = 0;
    const mats = new Set<Material>();
    for (const m of [...this.land, ...this.extras]) { this.scene.remove(m); m.geometry.dispose(); if (m.material !== this.water) mats.add(m.material as Material); }
    for (const mat of mats) mat.dispose();
    for (const t of this.groundTex) t.dispose();
    this.groundTex = [];
    this.outdoors = undefined; this.moving = []; this.land = []; this.extras = []; this.distant = []; this.country = null;
  }
  clearPaint() { this.paint.clear(); this.ripples.count.value = 0; }
  private tmp = new Float32Array(4);
  /** Leaves paint on solid surfaces. Returns the waterline instead where there should be spray. */
  splat(seed: number, at: readonly number[], n: readonly number[], c: string, fresh = true, fleck = 0) {
    const w = this.world;
    if (!w) return;
    // The server treats everything beyond the fence as level ground. Here it can be open sea.
    const land = this.country;
    if (land && land.out(at[0], at[2]) > 0) {
      const y = land.block(Math.floor(at[0]) + 0.5, Math.floor(at[2]) + 0.5, 1);
      if (y < land.ground.water) return land.ground.water;
      if (y) return;
    }
    const { tiles, drips, water } = splash(w, this.deco, seed, at, n, fleck);
    if (!tiles.length) return water;
    lightAt(w, at[0] + n[0] * 0.1, at[1] + n[1] * 0.1, at[2] + n[2] * 0.1, this.tmp);
    const born = fresh && !still() ? this.paint.elapsed.value : -5;
    // Flecks all share seed 0, so tell them apart by where they land.
    const col = vary(rgb(c), fleck ? Math.round(at[0] * 100) * 7919 + Math.round(at[1] * 100) * 104729 + Math.round(at[2] * 100) : seedOf(seed));
    this.paint.add(tiles, at, n, seed, drips, fleck, col, this.tmp, born);
  }
  /** Light where something is, for drawing it. */
  light(x: number, y: number, z: number, out: Float32Array) { if (!this.world) return; lightAt(this.world, x, y, z, out); for (let i = 0; i < 3; i++) out[i] *= 0.5; }
  private sunshine = 1;
  render(dt: number, showHands: boolean, width: number, height: number) {
    if (this.lost || !this.world || !width || !height) return;
    const q = this.quality, saver = saving();
    q.frame(dt, this.lighting, saver, devicePixelRatio || 1);
    if (this.ratio !== q.ratio) { this.ratio = q.ratio; this.w = 0; }
    // Ease in without recompiling materials. Drop the extra shadow samples immediately on slow frames.
    const step = Math.min(1, dt * 5);
    seen.glow.value = saver ? 0 : seen.glow.value + ((q.level === 'Low' ? 0 : 1) - seen.glow.value) * step;
    const high = q.level === 'High' && !this.night;
    seen.detail.value = high ? seen.detail.value + (1 - seen.detail.value) * step : 0;
    this.paint.elapsed.value += dt;
    this.paint.tidy();
    const calm = still();
    if (calm) this.ripples.count.value = 0;
    else {
      this.ripples.advance(dt);
      this.time.value = (this.time.value + dt) % 6400;
      if (!saver) seen.drift.value += dt;
    }
    for (const move of this.moving) move(seen.drift.value);
    this.wildlife.begin(); this.smoke.begin();
    if (!saver && !calm && this.vision === EYES) this.outdoors?.draw(this.world, this.wildlife, this.smoke.rig, this.cam.position, seen.drift.value, this.night);
    this.wildlife.end(); this.smoke.end();
    if (width !== this.w || height !== this.h) { this.w = width; this.h = height; this.gl.setPixelRatio(this.ratio); this.gl.setSize(width, height, false); this.cam.aspect = this.nearCam.aspect = width / height; this.nearCam.fov = width < height ? 74 : 62; this.nearCam.updateProjectionMatrix(); }
    if (this.cam.fov !== this.lastFov || this.cam.aspect !== this.lastAspect) { this.lastFov = this.cam.fov; this.lastAspect = this.cam.aspect; this.cam.updateProjectionMatrix(); }
    // In bare-eyes night mode, fog blends everything past fog.far to the exact sky clear colour. Skip meshes beyond it once the sun shadow map is baked.
    if (this.night && this.vision === EYES && !this.sun.shadow.needsUpdate) {
      const far = (this.scene.fog as Fog).far + 2, pos = this.cam.position;
      for (const m of this.fogCull) m.visible = m.geometry.boundingBox!.distanceToPoint(pos) <= far;
    }
    seen.grain.value = calm ? 0 : Math.floor(performance.now() / 50) % 97;
    this.gl.info.reset(); this.gl.clear(true, true, false);
    this.things.end(); this.shades.end(); this.ghosts.end();
    for (const m of this.distant) { m.position.copy(this.cam.position); m.updateMatrix(); }
    this.paint.flush();
    this.gl.render(this.scene, this.cam);
    this.paint.sent();
    if (!showHands) return;
    const p = this.cam.position;
    this.sunshine += ((sunny(this.world, p.x, p.y, p.z) ? 1 : 0) - this.sunshine) * Math.min(1, dt * 9);
    const [sky, sun] = LIT[this.night ? 'night' : 'day'];
    this.nearSun.intensity = sun * this.sunshine; this.nearSky.intensity = sky + (this.torch ? 0.25 : 0);
    this.nearCam.rotation.copy(this.cam.rotation);
    this.hands.end();
    // Map hands into [0, 0.05] depth instead of calling clearDepth(), avoiding a mid-frame TBDR tile flush while beating all world geometry (> 6.3 cm).
    const ctx = this.gl.getContext();
    ctx.depthRange(0.0, 0.05);
    this.gl.render(this.near, this.nearCam);
    ctx.depthRange(0.0, 1.0);
  }
  /** Where Elimination's ring is now, or null for none. */
  ring(q: { x: number; z: number; r: number; closing: boolean } | null) {
    const m = this.wall, w = this.world;
    m.visible = !!q && !!w && q.r > 0.05;
    if (!m.visible || !q || !w) return;
    // Faint while it holds still, so it doesn't colour the whole sky for most of the match.
    (m.material as MeshBasicMaterial).opacity = q.closing ? 0.3 : 0.1;
    const lo = -12, hi = w.ceiling + 40;
    m.position.set(q.x, (lo + hi) / 2, q.z); m.scale.set(q.r, hi - lo, q.r);
  }
  /** For the map pictures (maps/picture.ts), which push the fog back. The game never uses it. */
  get stage() { return this.scene; }
  stats() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, geometries: this.gl.info.memory.geometries, textures: this.gl.info.memory.textures, ratio: this.ratio, lighting: this.quality.level }; }
  dispose() {
    this.clearWorld();
    this.wall.geometry.dispose(); (this.wall.material as Material).dispose();
    this.wildlife.dispose(); this.smoke.dispose();
    this.things.dispose(); this.hands.dispose(); this.shades.dispose(); this.ghosts.dispose(); this.paint.dispose(); this.water.dispose();
    this.sun.dispose(); this.nearSun.dispose();
    this.gl.dispose(); this.gl.forceContextLoss();
  }
}

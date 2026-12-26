// How the field is shaded with three.js: the materials for the map, water, sky and lamps, which share one set of
// uniforms (`seen`)
// for the vision through scopes and binoculars, lamplight, sun and mist.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  BackSide,
  type Camera,
  Color,
  DataTexture,
  DoubleSide,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
  ShaderChunk,
  ShaderMaterial,
  SphereGeometry,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { Reflection } from './reflection.ts';
import type { World } from './world.ts';
import { CLOUDS } from './weather.ts';
import { AURORA } from './aurora.ts';
import { HIGHLIGHTS } from './exposure.ts';
import { DAY_HDR } from './patches.ts';
import { CEILING, SEA, SEA_WHERE, sea, seaKey } from './sea.ts';
import { style } from './style.ts';
import { Ripples, SWELL, WATER_FINISH, WATER_LIGHT, WATER_LIGHT_FAST, WATER_PARS } from './water.ts';

/** How the field is looked at: with bare eyes, through the sniper's scope at night, or through binoculars. */
export const EYES = 0;
export const SCOPE = 1;
export const THERMAL = 2;
export type Vision = typeof EYES | typeof SCOPE | typeof THERMAL;
/** In place of light, for what is warm. Only the binoculars know what to do with it. */
export const HOT = [9, 9, 9, 1] as const;
/** Shared by every material. `lamps` is how bright lamplight is. `shadowMode` selects off, Medium or High. */
export const seen = {
  // Custom field shaders mix fog before converting to the display space.
  // Three's fogColor is already encoded when drawing straight to the canvas.
  air: { value: new Color() },
  aurora: { value: new Vector3() },
  finish: { value: 1 },
  eye: { value: new Vector3() },
  weatherMap: { value: null as DataTexture | null },
  castSpots: { value: 0 },
  ownSpot: { value: 0 },
  drift: { value: 0 },
  breeze: { value: 1 },
  glow: { value: 0 },
  detail: { value: 0 },
  shadowMode: { value: 1 },
  sunColour: { value: new Color() },
  // Two metres towards the sun, in the orthographic shadow map's depth units.
  lift: { value: 0 },
  sun: { value: new Vector3() },
  deep: { value: new Color() },
  shallow: { value: new Color() },
  // The sky's own colours and the weather (heavens.ts).
  /**
   * Whether the sky fades into plain air under the horizon, as the sea does: 1 where the world has a sky of its own and
   * may be looked down on from high up.
   */
  sunk: { value: 0 },
  /** The colour of sunlight in the air, between the trees. */
  shaft: { value: new Color() },
  warm: { value: new Vector4() },
  dusk: { value: new Vector4() },
  ridge: { value: new Color() },
  shade: { value: new Color() },
  cream: { value: new Color() },
  weather: { value: new Vector4(0, 1, 1, 1) },
  bank: { value: new Vector4(0, 0, 1, 0) },
  vision: { value: EYES as number },
  lamps: { value: 1 },
  grain: { value: 0 },
  grainy: { value: 0 },
  mist: { value: 0 },
  day: { value: true },
  /** How far off the open sea is lost in the haze, where there is anything beyond it (far/). */
  clear: { value: 1000 },
  /** Whether the light in the sky is a moon's. */
  moon: { value: false },
};
/** How much of the sunlight baked as thrown back off what is near (bake.ts) shows. */
const BOUNCE = 0.85;
/** Tent filter locked to the shadow texels, so soft shadows don't crawl as the camera moves.
 * Pair adjacent weights in each axis: hardware bilinear comparison evaluates four of them at once.
 * On High widen the penumbra away from contact with the blocker. */
const FAST_PCF = `if (shadowMode < .5) {
  shadow = 1.;
} else if (shadowRadius <= 0.) {
  shadow = texture(shadowMap, shadowCoord.xyz);
} else {
  vec2 pixel = shadowCoord.xy * shadowMapSize - .5;
  vec2 base = floor(pixel) + .5;
  vec2 f = fract(pixel);
  float z = shadowCoord.z - .00009;
  if (shadowMode < 1.5) {
    // [1, 2, 1] at the sub-texel position f.
    vec2 a = 3. - 2. * f, b = 1. + 2. * f;
    vec2 p = (base - 1. + (2. - f) / a) * texelSize;
    vec2 q = (base + 1. + f / b) * texelSize;
    shadow = (a.x * a.y * texture(shadowMap, vec3(p, z))
            + b.x * a.y * texture(shadowMap, vec3(q.x, p.y, z))
            + a.x * b.y * texture(shadowMap, vec3(p.x, q.y, z))
            + b.x * b.y * texture(shadowMap, vec3(q, z))) * .0625;
  } else {
    // [outer, inner, 4, inner, outer]. Narrow near a contact, wider on sunlit paths.
    float blur = smoothstep(.7, 2.75, shadowRadius);
    float outer = .28 + blur * 1.32, inner = 1.85 + blur * 1.4;
    vec2 a = outer + inner * (1. - f);
    float b = 4. + inner;
    vec2 c = outer + inner * f;
    vec2 p = (base - 2. + mix(vec2(inner), vec2(outer), f) / a) * texelSize;
    vec2 q = (base + (inner + (4. - inner) * f) / b) * texelSize;
    vec2 r = (base + 2. + outer * f / c) * texelSize;
    float sum = 4. + 2. * (inner + outer);
    shadow = (a.x * a.y * texture(shadowMap, vec3(p, z))
            + b   * a.y * texture(shadowMap, vec3(q.x, p.y, z))
            + c.x * a.y * texture(shadowMap, vec3(r.x, p.y, z))
            + a.x * b   * texture(shadowMap, vec3(p.x, q.y, z))
            + b   * b   * texture(shadowMap, vec3(q, z))
            + c.x * b   * texture(shadowMap, vec3(r.x, q.y, z))
            + a.x * c.y * texture(shadowMap, vec3(p.x, r.y, z))
            + b   * c.y * texture(shadowMap, vec3(q.x, r.y, z))
            + c.x * c.y * texture(shadowMap, vec3(r, z))) / (sum * sum);
  }
}`;
const VOGEL_OLD = /float phi = interleavedGradientNoise\([\s\S]*?\) \* 0\.2;/;
const FAST_SHADOW_PARS =
  'uniform float shadowMode;\n' + ShaderChunk.shadowmap_pars_fragment.replace(VOGEL_OLD, FAST_PCF);
/**
 * Skip shadow fetches on surfaces facing away from the light (where dotNL <= 0 makes directLight 0 anyway) or when
 * shadows are off.
 */
const GATED_LIGHTS_BEGIN = ShaderChunk.lights_fragment_begin.replaceAll(
  '( directLight.visible && receiveShadow ) ? getShadow(',
  '( directLight.visible && receiveShadow && shadowMode > 0.5 && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow(',
);
/**
 * On a map with undergrowth, bare ground isn't flat paint either: broad patches of lighter and darker, and a fleck to
 * every quarter metre close to.
 */
const GRAIN = `uniform float grainy;
float fleck(vec2 q) { return fract(sin(dot(mod(q, 1024.), vec2(12.9898, 78.233))) * 43758.5453); }
float patchy(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(fleck(i), fleck(i + vec2(1, 0)), f.x), mix(fleck(i + vec2(0, 1)), fleck(i + vec2(1)), f.x), f.y); }
vec3 grained(vec3 c, vec2 p) {
  if (grainy <= 0.) return c;
  vec2 w = fwidth(p);
  float print = max(w.x, w.y), green = clamp((c.g - max(c.r, c.b)) * 6., 0., 1.);
  float broad = patchy(p * .16) + .5 * patchy(p * .43 + 7.) - .75, near = 1. - smoothstep(.06, .24, print);
  c *= 1. + (.10 + .10 * green) * broad;
  if (near <= 0.) return c;
  float f = fleck(floor(p * 4.)), g = fleck(floor(p * 8.) + 31.);
  float speck = (f - .5) * (.10 + .10 * green) + (g - .5) * .07 + .16 * green * step(.93, f) - .13 * step(f, .06);
  return c * (1. + grainy * near * speck);
}`;
/** Open ground near a wall keeps nearly all its sky light, so only real corners and rooms go dark. */
const AMBIENT = `float ambientLight(float sky) {
  return min(1.0, sky * 1.3) * mix(0.75, 1.0, smoothstep(0.15, 0.75, sky));
}`;
/** Use the cached sun shadow map on High. Only sample a blocker for surfaces facing the light. */
const SUN_SHADOW = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform float detail, lift;
float sunRadius(float radius) {
  if (detail <= 0.0 || shadowMode < 1.5) return radius;
  vec4 above = vDirectionalShadowCoord[0] - vec4(0., 0., lift, 0.);
  float openSky = texture(directionalShadowMap[0], above.xyz);
  return mix(radius, 1.1 + (1. - openSky) * 1.65, detail);
}
#endif`;
// The normal attribute is a normalized signed byte vector. "surface" is another
// view of that same buffer, so we can read its fourth byte without another upload.
const SURFACE_VERTEX = `
#if defined(FIELD) && !defined(GROUND_TEX)
attribute vec4 surface;
varying vec4 vEdge;
flat varying float vFinish;
flat varying vec3 vFace;
void finishFace() {
  int bits = int(round(surface.w * 127.));
  vFace = surface.xyz;
  vFinish = float(bits >> 4);
  vEdge = vec4(ivec4(bits) & ivec4(1, 2, 4, 8)) / vec4(1., 2., 4., 8.);
}
#endif`;

const SURFACE_FRAGMENT = `
#if defined(FIELD) && !defined(GROUND_TEX)
${GRAIN}
uniform float finishOn;
varying vec4 vEdge;
flat varying float vFinish;
flat varying vec3 vFace;

// Keep the colour fields quiet. Most of the material cue is the way the light
// turns over the lip of a block, so even the smaller presets get that contour.
vec3 finishSurface(vec3 col, vec3 p, vec3 direct, vec3 key, bool daytime) {
  vec3 eye = cameraPosition - p;
  float dist = length(eye);
  eye /= max(.001, dist);
  float nearField = 1. - smoothstep(16., 52., dist);
  vec3 n = vFace;
  float kind = vFinish;
  vec3 u = abs(n.x) > .5 ? vec3(0,0,1) : vec3(1,0,0);
  vec3 v = abs(n.y) > .5 ? vec3(0,0,1) : vec3(0,1,0);
  vec2 uv = vec2(dot(p,u), dot(p,v));
  // Convert centimetres to a fraction of the original block. Fade thin
  // silhouettes rather than drawing a bright outline on distant railings.
  vec2 footprint = max(fwidth(uv), vec2(.0001));
  vec4 rate = fwidth(vEdge);
  float radius = kind == 3. ? .075 : kind == 5. ? .028 : .048;
  vec4 width = clamp(rate * (radius / footprint + .65).xxyy, .0001, .48);
  vec4 lip = (1. - smoothstep(vec4(0.), width, 1. - vEdge)) * (1. - smoothstep(.32, .92, rate));
  vec3 bevel = (lip.y - lip.x) * u + (lip.w - lip.z) * v;
  // Floor slabs meet flush. A high white rim here reads as a gap in the paving.
  if (n.y > .96 && kind == 0.) bevel *= .28;
  float edge = min(length(bevel), 1.) * nearField;
  // Luminous paper keeps its dark ribs, even in front of a bright sunset.
  if (kind == 4.) return col * (daytime ? .96 : 1.85) * (1. - .16 * edge);
  if (nearField <= 0.) return col;

  vec3 curved = normalize(n + bevel * nearField);
  vec3 refl = reflect(-eye, curved);
  float light = max(direct.r, max(direct.g, direct.b));
  float brightness = max(col.r, max(col.g, col.b));
  float gloss = kind == 1. ? .14 : kind == 2. ? .42 : kind == 5. ? .76 : kind == 6. ? .20 : .065;
  if (kind == 3. && daytime) {
    float back = max(0., dot(-eye, key));
    col *= 1. + nearField * back * back * vec3(.75, .51, .08);
  }
  if (kind == 5.) col *= 1. + nearField * .34 * (smoothstep(-.18, .24, refl.y) - .5);
  float facing = max(dot(curved, key), 0.);
  float r1 = 1. - clamp(dot(curved, eye), 0., 1.);
  float rim = r1 * r1 * r1 * r1;
  float spec = light > .001 ? pow(max(0., dot(refl, key)), 18. + gloss * 100.) : 0.;
  vec3 tint = daytime ? vec3(1., .82, .55) : vec3(.48, .66, 1.);
  // A broad reflection of the sky on upward edges, a sharper glint in the sun.
  float sky = max(0., curved.y) * edge;
  col *= 1. + edge * (.5 * dot(bevel, key) + .06);
  col += nearField * (tint * min(light, 1.) * spec * (gloss + .36 * edge) * facing
       + vec3(.73, .86, 1.) * min(brightness, .62) * (gloss * rim + .18 * edge + .32 * sky));
  return col;
}
#endif`;
/** Ground texture uniforms for textured terrain tops (1 m colour + (w+1)x(d+1) bilinear light and bounce). */
export type GroundUniforms = {
  map: { value: DataTexture };
  lightMap: { value: DataTexture };
  bounceMap: { value: DataTexture };
  halfSize: { value: Vector2 };
  size: { value: Vector2 };
};
/**
 * Adds lamplight and daylight, baked or per box, to three's own sun and sky. With `bounce`, sunlight thrown back off
 * what is near as well, baked with the map.
 */
export function lit(m: MeshLambertMaterial, bounce = false) {
  if (bounce) m.defines = { ...m.defines, BOUNCE: BOUNCE.toFixed(3) };
  m.userData.ultra = { kind: 'lit', bounce };
  m.userData.shapes = true;
  // A look of its own has air of its own.
  if (style.now) m.fog = false;
  // Three goes by the source of the hook, which is the same with a sea and without.
  m.customProgramCacheKey = function (this: Material) {
    return this.onBeforeCompile.toString() + seaKey() + (style.now?.key ?? '');
  };
  m.onBeforeCompile = s => {
    if (style.now) {
      style.now.lit(m, s);
      if (sea.on) inSea(s);
      return;
    }
    const common = `#include <common>
varying vec4 vLight;
uniform vec3 sun;
#ifdef BOUNCE
varying vec3 vBounce;
#endif
uniform bool day;`;
    s.uniforms.sun = seen.sun;
    s.uniforms.detail = seen.detail;
    s.uniforms.shadowMode = seen.shadowMode;
    s.uniforms.lift = seen.lift;
    s.uniforms.weatherMap = seen.weatherMap;
    s.uniforms.weather = seen.weather;
    s.uniforms.fieldEye = seen.eye;
    s.uniforms.drift = seen.drift;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', common + '\nattribute vec4 light;\n#ifdef BOUNCE\nattribute vec4 bounce;\n#endif')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vLight = light;
#ifdef BOUNCE
vBounce = bounce.rgb;
#endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        common + CLOUDS + '\nuniform vec3 fieldEye;\nuniform float vision, lamps, grain, mist;',
      )
      .replace('#include <shadowmap_pars_fragment>', [FAST_SHADOW_PARS, SUN_SHADOW].join('\n'))
      .replace(
        '#include <lights_fragment_begin>',
        GATED_LIGHTS_BEGIN.replace(
          'directionalLightShadow.shadowRadius,',
          'sunRadius(directionalLightShadow.shadowRadius),',
        ).replace('spotLightShadow.shadowRadius,', '0.0,'),
      )
      // What has no daylight at all is a lamp itself, which is bright whatever it lights.
      .replace(
        '#include <aomap_fragment>',
        `reflectedLight.indirectDiffuse *= vLight.a * weather.z;
reflectedLight.indirectDiffuse += diffuseColor.rgb * vLight.rgb * 2.0 * mix(1.0, lamps, step(0.02, vLight.a));
reflectedLight.directDiffuse *= (0.8 + 0.2 * min(1.0, vLight.a * 1.15)) * weather.y;
if (day && shadowMode > .5) {
  // The separate camera for the gun stays at the origin.
  vec3 world = fieldEye - vViewPosition * mat3(viewMatrix);
  reflectedLight.directDiffuse *= cloudLight(world, sun);
}
#ifdef BOUNCE
// Sunlight off what is near, coloured by it. Halved to fit, like lamplight. None by night.
if (day) reflectedLight.indirectDiffuse += diffuseColor.rgb * vBounce * (2.0 * BOUNCE);
#endif`,
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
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
#endif`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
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
}`,
      );
    s.uniforms.vision = seen.vision;
    s.uniforms.lamps = seen.lamps;
    s.uniforms.grain = seen.grain;
    s.uniforms.mist = seen.mist;
    s.uniforms.day = seen.day;
    if (sea.on) inSea(s);
  };
  return m;
}
/**
 * The light, the haze and the look of the water on anything in it or seen through it. Goes after the rest of `lit`,
 * which leaves the names to replace.
 */
export function inSea(s: { uniforms: object; fragmentShader: string }) {
  if (style.now) {
    style.now.sea(s);
    return;
  }
  Object.assign(s.uniforms, sea.uniforms);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\n' + SEA)
    .replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
bool seaIn = seaBelow();
#ifndef SEA_SURFACE
vec3 seaAt = fieldEye - vViewPosition * mat3(viewMatrix);
#endif`,
    )
    .replace(
      'reflectedLight.directDiffuse *= 0.8 +',
      `#ifndef SEA_SURFACE
// Whatever is a lamp itself is as bright down there.
if (vLight.a > .02 && seaWets(seaAt + normal * mat3(viewMatrix) * .3)) seaLit(seaAt, reflectedLight.directDiffuse, reflectedLight.indirectDiffuse);
#endif
reflectedLight.directDiffuse *= 0.8 +`,
    )
    .replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
#ifndef SEA_SURFACE
gl_FragColor.rgb = seaSeen(gl_FragColor.rgb, seaAt, seaIn);
#endif`,
    )
    .replace('#include <fog_fragment>', 'if (!seaIn) {\n#include <fog_fragment>')
    .replace('#include <dithering_fragment>', '}\n#include <dithering_fragment>');
}
/**
 * Has a camera measure depth the other way round, from 1 near by to 0 far off, as the renderer does that draws with it.
 * Three only sees to that itself in the middle of the first frame, which is too late for whatever goes by its
 * projection before.
 */
export function reverse(cam: Camera, on: boolean) {
  (cam as unknown as { _reversedDepth: boolean })._reversedDepth = on;
}
/** For three's own see-through materials: they fade out with the water between. */
export function sunk<T extends Material>(m: T) {
  const before = m.onBeforeCompile;
  m.userData.ultra ??= { kind: 'plain' };
  m.customProgramCacheKey = () => before.toString() + 'sunk' + seaKey();
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    if (!sea.on) return;
    Object.assign(s.uniforms, sea.uniforms);
    s.vertexShader =
      'varying vec3 vSeaAt;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvSeaAt = cameraPosition + mvPosition.xyz * mat3(viewMatrix);',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeaAt;\n' + SEA)
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
if (seaBelow()) { vec3 ray = vSeaAt - seaEye; float far = length(ray); gl_FragColor.a *= exp(-.07 * seaRun(ray / far, far)); }`,
      );
  };
  return m;
}
/** A gust travels across neighbouring crowns. The trunk and all hard surfaces stay put. */
const BREEZE_STATIC = `
vec3 inWind(vec3 p, float stiff) {
  if (breeze > 0.0 && stiff < 0.999 && drift > 0.0) {
    float wave = dot(p.xz, vec2(0.23, 0.11)) - drift * 1.8;
    float gust = sin(wave) + 0.36 * sin(wave * 1.65 + p.y * 0.8 - drift);
    p.xz += vec2(0.115, 0.047) * gust * (1.0 - stiff) * min(1.0, drift) * breeze;
  }
  return p;
}`;
/**
 * Ultra-lean material for static day geometry: pre-baked vertex lighting (`ind`/`dir`), zero per-vertex lighting math,
 * adaptive shadow taps.
 */
export function dayStaticMat(opts: {
  traced?: boolean;
  bounce: boolean;
  shadows: boolean;
  field?: boolean;
  ground?: GroundUniforms;
  sea?: boolean;
}) {
  const defines: Record<string, string> = {};
  if (opts.traced) defines.TRACED = '';
  if (opts.bounce) defines.BOUNCE = BOUNCE.toFixed(3);
  if (opts.ground) defines.GROUND_TEX = '';
  if (opts.shadows) defines.STATIC_SHADOW = '';
  if (opts.field) defines.FIELD = '';
  const uniforms = UniformsUtils.merge([
    UniformsLib.lights,
    UniformsLib.fog,
    {
      sun: seen.sun,
      lamps: seen.lamps,
      mist: seen.mist,
      ...(opts.ground
        ? {
            groundMap: opts.ground.map,
            groundLight: opts.ground.lightMap,
            groundBounce: opts.ground.bounceMap,
            groundHalf: opts.ground.halfSize,
            groundSize: opts.ground.size,
          }
        : {}),
    },
  ]);
  // Keep shared reactive uniform references intact after UniformsUtils.merge clones them.
  uniforms.airColour = seen.air;
  uniforms.sun = seen.sun;
  uniforms.lamps = seen.lamps;
  uniforms.mist = seen.mist;
  uniforms.weatherMap = seen.weatherMap;
  uniforms.weather = seen.weather;
  uniforms.ridge = seen.ridge;
  uniforms.drift = seen.drift;
  uniforms.breeze = seen.breeze;
  uniforms.detail = seen.detail;
  uniforms.shadowMode = seen.shadowMode;
  uniforms.lift = seen.lift;
  uniforms.finishOn = seen.finish;
  uniforms.grainy = seen.grainy;
  if (opts.ground) {
    uniforms.groundMap = opts.ground.map;
    uniforms.groundLight = opts.ground.lightMap;
    uniforms.groundBounce = opts.ground.bounceMap;
    uniforms.groundHalf = opts.ground.halfSize;
    uniforms.groundSize = opts.ground.size;
  }
  const hdr = DAY_HDR.toFixed(1);
  const mat = new ShaderMaterial({
    lights: true,
    fog: true,
    defines,
    uniforms,
    ...(opts.field ? { shadowSide: DoubleSide } : {}),
    vertexShader: `#include <common>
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
${BREEZE_STATIC}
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
      vIndirect = ind.rgb * ${hdr};
    #endif
    vDirect = dir.rgb * ${hdr};
    vDirectionalShadowCoord[0] = shadowMode > 0.5 && dir.a > 0.5 ? directionalShadowMatrix[0] * vec4(wp + normal * directionalLightShadows[0].shadowNormalBias, 1.0) : vec4(-1.0);
  #else
    vCol = ind.rgb * ${hdr};
  #endif
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform vec3 airColour, ridge;
uniform vec3 sun;
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#include <packing>
${FAST_SHADOW_PARS}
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
  #ifdef SEA
    bool below = seaBelow();
    vec3 seaAt = cameraPosition - vView.xyz;
    if (below ? seaLost(seaAt) : seaHidden(seaAt)) {
      gl_FragColor = vec4(below ? seaSeen(vec3(0.), seaAt, true) : mix(seaBody, airColour, smoothstep(fogNear, fogFar, distance(seaAt, seaEye))), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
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
}`,
  });
  if (opts.sea) {
    mat.defines.SEA = '';
    Object.assign(mat.uniforms, sea.uniforms);
  }
  mat.userData.ultra = { kind: 'day', opts };
  return mat;
}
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

/** Low-tier static daylight. No shadow maps or wind, per-vertex fog. */
export function dayLowMat(opts: { hasDir?: boolean; ground?: GroundUniforms; sky: Color; sea?: boolean }) {
  const defines: Record<string, string> = {};
  if (opts.hasDir) defines.HAS_DIR = '';
  if (opts.ground) defines.GROUND_TEX = '';
  const uniforms = UniformsUtils.merge([
    UniformsLib.lights,
    UniformsLib.fog,
    {
      sun: seen.sun,
      lamps: seen.lamps,
      ...(opts.ground
        ? {
            groundMap: opts.ground.map,
            groundLight: opts.ground.lightMap,
            groundBounce: opts.ground.bounceMap,
            groundHalf: opts.ground.halfSize,
            groundSize: opts.ground.size,
          }
        : {}),
    },
  ]);
  uniforms.skyTop = { value: opts.sky };
  uniforms.airColour = seen.air;
  uniforms.sun = seen.sun;
  uniforms.lamps = seen.lamps;
  uniforms.warm = seen.warm;
  uniforms.dusk = seen.dusk;
  uniforms.sunk = seen.sunk;
  uniforms.weather = seen.weather;
  if (opts.ground) {
    uniforms.groundMap = opts.ground.map;
    uniforms.groundLight = opts.ground.lightMap;
    uniforms.groundBounce = opts.ground.bounceMap;
    uniforms.groundHalf = opts.ground.halfSize;
    uniforms.groundSize = opts.ground.size;
  }
  const hdr = DAY_HDR.toFixed(1);
  if (opts.sea) {
    defines.SEA = '';
    Object.assign(uniforms, sea.uniforms);
  }
  return new ShaderMaterial({
    lights: !!opts.ground,
    fog: true,
    defines,
    uniforms,
    vertexShader: `#include <common>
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
    vCol = (ind.rgb * vec3(.81, .91, 1.1) * weather.z + dir.rgb * vec3(1.18, 1.11, 1.) * weather.y) * ${hdr};
  #else
    vCol = ind.rgb * ${hdr} * weather.z;
  #endif
}`,
    fragmentShader: `#include <common>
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
  #ifdef SEA
    bool below = seaBelow();
    vec3 seaAt = vSeaAt;
    if (below ? seaLost(seaAt) : seaHidden(seaAt)) {
      gl_FragColor = vec4(below ? seaSeen(vec3(0.), seaAt, true) : mix(seaBody, airColour, smoothstep(fogNear, fogFar, distance(seaAt, seaEye))), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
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
}`,
  });
}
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
  const defines: Record<string, string> = {};
  if (opts.highLights) defines.HIGH_LIGHTS = '';
  if (opts.ground) defines.GROUND_TEX = '';
  if (opts.shadows) defines.STATIC_SHADOW = '';
  if (opts.field) defines.FIELD = '';
  const uniforms = UniformsUtils.merge([
    UniformsLib.lights,
    UniformsLib.fog,
    {
      sun: seen.sun,
      lamps: seen.lamps,
      vision: seen.vision,
      grain: seen.grain,
      castSpots: seen.castSpots,
      ownSpot: seen.ownSpot,
      ...(opts.ground
        ? {
            groundMap: opts.ground.map,
            groundLight: opts.ground.lightMap,
            groundHalf: opts.ground.halfSize,
            groundSize: opts.ground.size,
          }
        : {}),
    },
  ]);
  uniforms.airColour = seen.air;
  uniforms.sun = seen.sun;
  uniforms.lamps = seen.lamps;
  uniforms.vision = seen.vision;
  uniforms.grain = seen.grain;
  uniforms.castSpots = seen.castSpots;
  uniforms.ownSpot = seen.ownSpot;
  uniforms.shadowMode = seen.shadowMode;
  uniforms.drift = seen.drift;
  uniforms.breeze = seen.breeze;
  uniforms.finishOn = seen.finish;
  uniforms.grainy = seen.grainy;
  if (opts.ground) {
    uniforms.groundMap = opts.ground.map;
    uniforms.groundLight = opts.ground.lightMap;
    uniforms.groundHalf = opts.ground.halfSize;
    uniforms.groundSize = opts.ground.size;
  }
  const mat = new ShaderMaterial({
    lights: true,
    fog: true,
    defines,
    uniforms,
    ...(opts.field ? { shadowSide: DoubleSide } : {}),
    vertexShader: `#include <common>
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
${BREEZE_STATIC}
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
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform vec3 airColour;
#include <lights_pars_begin>
#if defined(STATIC_SHADOW) && defined(USE_SHADOWMAP)
#include <packing>
${FAST_SHADOW_PARS}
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
  #ifdef SEA
    bool below = seaBelow();
    vec3 seaAt = cameraPosition + vMvPos * mat3(viewMatrix);
    if (below ? seaLost(seaAt) : seaHidden(seaAt)) {
      gl_FragColor = vec4(below ? seaSeen(vec3(0.), seaAt, true) : mix(seaBody, airColour, smoothstep(fogNear, fogFar, distance(seaAt, seaEye))), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
  #ifdef GROUND_TEX
    vec3 diff = grained(texelFetch(groundMap, clamp(ivec2(floor(vGroundXZ + groundHalf)), ivec2(0), ivec2(groundSize) - 1), 0).rgb, vGroundXZ);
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
  #ifdef SEA
    if (seaWets(seaAt + N * mat3(viewMatrix) * .3)) seaLit(seaAt, moon, indirect);
  #endif
  vec3 direct = moon;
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
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  if (vision > 0.5) {
    float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float l = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) + noise * 0.05;
    gl_FragColor.rgb = vec3(0.10, 1.0, 0.28) * l + smoothstep(0.75, 1.1, l) * 0.5;
  }
}`,
  });
  if (opts.sea) {
    mat.defines.SEA = '';
    Object.assign(mat.uniforms, sea.uniforms);
  }
  mat.userData.ultra = { kind: 'night', opts };
  return mat;
}
/**
 * Lean Low-tier night material: zero shadow maps or shadow varyings, only player's own torch + baked lamplight + moon +
 * night vision.
 */
export function nightLowMat(opts: { highLights?: boolean; ground?: GroundUniforms; sea?: boolean }) {
  const defines: Record<string, string> = {};
  if (opts.highLights) defines.HIGH_LIGHTS = '';
  if (opts.ground) defines.GROUND_TEX = '';
  const uniforms = UniformsUtils.merge([
    UniformsLib.lights,
    UniformsLib.fog,
    {
      sun: seen.sun,
      lamps: seen.lamps,
      vision: seen.vision,
      grain: seen.grain,
      ownSpot: seen.ownSpot,
      ...(opts.ground
        ? {
            groundMap: opts.ground.map,
            groundLight: opts.ground.lightMap,
            groundHalf: opts.ground.halfSize,
            groundSize: opts.ground.size,
          }
        : {}),
    },
  ]);
  uniforms.airColour = seen.air;
  uniforms.sun = seen.sun;
  uniforms.lamps = seen.lamps;
  uniforms.vision = seen.vision;
  uniforms.grain = seen.grain;
  uniforms.ownSpot = seen.ownSpot;
  if (opts.ground) {
    uniforms.groundMap = opts.ground.map;
    uniforms.groundLight = opts.ground.lightMap;
    uniforms.groundHalf = opts.ground.halfSize;
    uniforms.groundSize = opts.ground.size;
  }
  if (opts.sea) {
    defines.SEA = '';
    Object.assign(uniforms, sea.uniforms);
  }
  return new ShaderMaterial({
    lights: true,
    fog: true,
    defines,
    uniforms,
    vertexShader: `#include <common>
#include <lights_pars_begin>
#ifndef GROUND_TEX
attribute vec4 light;
attribute vec4 color;
#endif
uniform vec3 sun;
uniform float lamps;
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
}`,
    fragmentShader: `#include <common>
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
  #ifdef SEA
    bool below = seaBelow();
    vec3 seaAt = cameraPosition + vMvPos * mat3(viewMatrix);
    if (below ? seaLost(seaAt) : seaHidden(seaAt)) {
      gl_FragColor = vec4(below ? seaSeen(vec3(0.), seaAt, true) : mix(seaBody, airColour, smoothstep(fogNear, fogFar, distance(seaAt, seaEye))), 1.);
      #include <colorspace_fragment>
      return;
    }
  #endif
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
  #ifdef SEA
    if (seaWets(seaAt + N * mat3(viewMatrix) * .3)) seaLit(seaAt, moon, indirect);
  #endif
  vec3 direct = moon;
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
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  if (vision > 0.5) {
    float noise = fract(sin(dot(floor(gl_FragCoord.xy / 2.0) + grain, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    float l = dot(gl_FragColor.rgb, vec3(0.35, 0.5, 0.15)) + noise * 0.05;
    gl_FragColor.rgb = vec3(0.10, 1.0, 0.28) * l + smoothstep(0.75, 1.1, l) * 0.5;
  }
}`,
  });
}
/**
 * The same sky, shadows, lamps and night vision as the banks. `fast` uses a cheaper shader for distant vista water and
 * Low quality.
 * `part` is for the sea: inside the fence, where it shows what is under it, or what goes on from there to the horizon.
 */
export function water(
  time: { value: number },
  ripples: Ripples,
  sky: Color,
  fast = false,
  reflection?: Reflection,
  part?: 'clear' | 'far',
) {
  // It lies still along the fence, and out from there.
  const clear = part === 'clear';
  const flat = part === 'far' || (fast && !clear);
  const m = lit(new MeshLambertMaterial());
  const before = m.onBeforeCompile;
  m.customProgramCacheKey = () =>
    (fast ? 'distantWater' : reflection ? 'mirroredWater' : 'water') + (part ?? '') + seaKey();
  m.userData.ultra = { kind: 'water', fast, reflection, time, ripples, sky, clear, far: part === 'far' };
  // One draw for both sides, before anything else see-through: it hides from above whatever is in the water, and from
  // below what is in the air.
  if (clear) {
    m.transparent = true;
    m.forceSinglePass = true;
  }
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    if (reflection) {
      s.uniforms.mirror = reflection.map;
      s.uniforms.mirrorProjection = reflection.projection;
      s.uniforms.reflectWater = reflection.enabled;
    }
    s.uniforms.time = time;
    s.uniforms.deep = seen.deep;
    s.uniforms.shallow = seen.shallow;
    s.uniforms.skyColour = { value: sky };
    s.uniforms.fishShadows = ripples.fishShadows;
    s.uniforms.rings = ripples.rings;
    s.uniforms.ringCount = ripples.count;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${flat ? '' : SWELL}
attribute float shallows;
attribute vec4 channel;
varying vec4 vWater;
varying vec3 vChannel;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
${flat ? '' : 'transformed.y += swell(position.xz) * channel.w;'}
vWater = vec4(transformed, shallows);
vChannel = channel.xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          WATER_PARS +
          (reflection
            ? `
uniform sampler2D mirror;
uniform mat4 mirrorProjection;
uniform bool reflectWater;`
            : ''),
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n' + (fast ? WATER_LIGHT_FAST : WATER_LIGHT),
      )
      .replace(
        '#include <opaque_fragment>',
        fast
          ? '#include <opaque_fragment>'
          : `${
              reflection
                ? `
if (reflectWater && vision < .5) {
  vec4 projected = mirrorProjection * vec4(vWater.xyz, 1.0);
  vec2 screen = 0.5 + 0.5 * projected.xy / projected.w;
  vec2 ripple = (mat3(viewMatrix) * vec3(up.x, 0.0, up.z)).xy;
  screen += vec2(ripple.x, wave * 0.1 + ripple.y) * vec2(0.027, 0.058) * (1.0 - shore) * (0.3 + 0.7 * fine);
  vec3 reflected = texture2D(mirror, clamp(screen, 0.001, 0.999)).rgb;
  outgoingLight = mirrorWater(outgoingLight, reflected, g2, shore, day);
  outgoingLight += vec3(0.35, 0.46, 0.5) * foam;
}`
                : ''
            }
${WATER_FINISH}
#include <opaque_fragment>`,
      );
    if (!sea.on) return;
    s.fragmentShader =
      '#define SEA_SURFACE\n' +
      s.fragmentShader
        .replace(
          'bool seaIn = seaBelow();',
          `bool seaIn = seaBelow();
// Never the side of it that the eye is not on: the lens has gone through that already.
if (seaIn == gl_FrontFacing) discard;
if (seaIn) {
  vec3 ray = vWater.xyz - seaEye;
  float far = length(ray);
  ray /= far;
  gl_FragColor = vec4(seaThrough(seaCeiling(vWater.xyz, ray, far, skyColour), ray, seaRun(ray, far)), 1.);
  #include <colorspace_fragment>
  return;
}`,
        )
        .replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + CEILING);
    // A pond's crests and pools of light come round again every few metres, which from a parachute over the open sea is
    // a grid. Out here they
    // bend this way and that and come in gusts, and the bed has its own net of light.
    if (part && !fast)
      s.fragmentShader = s.fragmentShader
        .replace(
          'vec2 wind = p -',
          'vec2 roam = 2.3 * sin(p.yx * vec2(.171, .137) + vec2(.4, 2.1)) + .9 * sin(p.yx * vec2(-.43, .39) + p * .11);\nfloat gust = seaBeam(p * .55 + 40.);\nvec2 wind = p + roam -',
        )
        .replace('foam = 0.48 *', 'foam = (.12 + .5 * gust) *')
        .replace(
          'float crest = smoothstep(0.65, 1.48, wave) * fine;',
          'float crest = smoothstep(0.65, 1.48, wave) * fine * (.25 + .9 * gust);',
        )
        .replace('vec2 tile = p *', 'vec2 tile = (p + roam) *')
        .replace('(0.15 + 0.24 * shore));', '(0.15 + 0.24 * shore) * (.12 + .6 * gust));');
    // The shadow of one cloud on the sky's own light is hardly there: on the open sea it would be a dark blotch. A sky
    // full of them is another matter.
    // `part` is the sea wherever a game has moved it to, and the rest may be a pond.
    s.fragmentShader = s.fragmentShader.replace(
      '*= cloudLight(world, sun)',
      `*= mix(1., cloudLight(world, sun), ${part ? '' : 'abs(vWater.y - seaLevel) > .3 ? 1. : '}mix(.25, 1., smoothstep(0., .2, weather.x)))`,
    );
    if (!clear && (fast || part))
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `${part ? '' : 'if (abs(vWater.y - seaLevel) < .1) '}outgoingLight = seaBeyond(outgoingLight, vWater.xyz, g2);\n#include <opaque_fragment>`,
      );
    // Look down into it and it is clear, out across it and it is all sky. What shines on it shows whatever is below.
    if (clear)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float seaDepth = (1. - vWater.w) * .7;
float solid = mix(.12, .46, smoothstep(.3, 10., seaDepth));
solid = mix(solid, 1., min(1., g2 * 1.25));
${fast ? '' : 'solid = max(solid, clamp(foam * 1.2 + dot(outgoingLight - diffuseColor.rgb * 1.5, vec3(.5)), 0., 1.));'}
diffuseColor.a = solid;
#include <opaque_fragment>`,
      );
  };
  return m;
}

/**
 * The square sun or moon, its halo and the gradient down to the horizon in one draw. `moon` is there without the rest
 * of an ordinary night in a world with heavens of its own,
 * and `wet` is for whoever is in the water.
 */
export function skyDome(
  high: string | Color,
  horizon: Color,
  night: boolean,
  disc = 1,
  polar = false,
  moon = night,
  wet = false,
) {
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
    vertexShader: `varying vec3 ray;
void main() {
  ray = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `varying vec3 ray;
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
}`,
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

const HALO = '#ffb04e';
/** One soft spot per lit lamp. Test against the scene depth so walls hide the glow too. */
export function halos(w: World, night: boolean, wet = false) {
  const g = new BufferGeometry();
  const pos: number[] = [];
  // Ceiling lamps cast from below the bulb. Lanterns cast from the centre.
  for (const l of w.lamps) pos.push(l.x, l.y + (l.night ? 0 : 0.4), l.z);
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  // Each its own colour, if any is not a lamp's: a crystal's, or a mushroom's.
  const own = w.lamps.some(l => l.halo);
  if (own)
    g.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(w.lamps.flatMap(l => new Color(l.halo ?? HALO).toArray())), 3),
    );
  const m = new PointsMaterial({
    userData: { ultra: { kind: 'halos', night } },
    color: own ? '#fff' : HALO,
    vertexColors: own,
    size: 1.55,
    transparent: true,
    opacity: night ? 0.62 : 0.32,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  m.onBeforeCompile = s => {
    s.uniforms.vision = seen.vision;
    s.uniforms.bloom = seen.glow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float bloom;')
      .replace(
        '#include <logdepthbuf_vertex>',
        `#include <logdepthbuf_vertex>
gl_PointSize *= 1.0 + 0.8 * bloom;
float d = -mvPosition.z;
strength = smoothstep(0.3, 1.0, d) * (1.0 - smoothstep(18.0, 55.0, d));${
          wet
            ? `
// Water spreads the light of a lamp in it wide, and carries it a long way.
if (position.y < seaLevel) { gl_PointSize *= seaNight < .5 ? 1.5 : 2.6; strength = smoothstep(.3, 2., d) * exp(-.034 * d) * (seaNight < .5 ? .7 : 1.); }`
            : ''
        }`,
      );
    if (wet) {
      s.vertexShader = SEA_WHERE + s.vertexShader;
      Object.assign(s.uniforms, sea.uniforms);
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float strength;\nuniform float vision, bloom;')
      .replace(
        '#include <opaque_fragment>',
        `float falloff = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
float core = max(0.0, 1.0 - (1.0 - falloff) * (1.0 + 0.8 * bloom));
diffuseColor.a *= strength * (core * core + 0.45 * bloom * falloff * falloff) * (1.0 - step(0.5, vision));
#include <opaque_fragment>`,
      );
  };
  return new Points(g, m);
}

/** Feather a single instanced footprint, strongest just under the feet. */
export function contact() {
  const m = new MeshBasicMaterial({
    userData: { ultra: { kind: 'contact' } },
    color: '#000',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  m.onBeforeCompile = s => {
    s.vertexShader =
      'varying vec2 footprint;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfootprint = position.xz * 2.0;');
    s.fragmentShader =
      'varying vec2 footprint;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `diffuseColor.a *= 1.0 - smoothstep(0.03, 1.0, dot(footprint, footprint));
#include <opaque_fragment>`,
      );
  };
  return sunk(m);
}

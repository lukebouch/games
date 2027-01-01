// How three's shadow maps are read: with fewer lookups than its own way, and none where they would show nothing.
import { ShaderChunk } from 'three';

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
  float z = shadowCoord.z + towardLight * .00009;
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
export const SHADOW_PARS =
  `uniform float shadowMode;
#ifdef USE_REVERSED_DEPTH_BUFFER
const float towardLight = 1.;
#else
const float towardLight = -1.;
#endif
` + ShaderChunk.shadowmap_pars_fragment.replace(VOGEL_OLD, FAST_PCF);
/**
 * Skip shadow fetches on surfaces facing away from the light (where dotNL <= 0 makes directLight 0 anyway) or when
 * shadows are off.
 */
export const GATED_LIGHTS_BEGIN = ShaderChunk.lights_fragment_begin.replaceAll(
  '( directLight.visible && receiveShadow ) ? getShadow(',
  '( directLight.visible && receiveShadow && shadowMode > 0.5 && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow(',
);
/** Use the cached sun shadow map on High. Only sample a blocker for surfaces facing the light. */
export const SUN_SHADOW = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform float detail, lift;
float sunRadius(float radius) {
  if (detail <= 0.0 || shadowMode < 1.5) return radius;
  vec4 above = vDirectionalShadowCoord[0] + vec4(0., 0., towardLight * lift, 0.);
  float openSky = texture(directionalShadowMap[0], above.xyz);
  return mix(radius, 1.1 + (1. - openSky) * 1.65, detail);
}
#endif`;

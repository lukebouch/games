// What the shaders of the static map share: its light, its grain, the wind in it, and the finish of its blocks.
import type { DataTexture, Vector2 } from 'three';

/** How much of the sunlight baked as thrown back off what is near (bake.ts) shows. */
export const BOUNCE = 0.85;
/**
 * On a map with undergrowth, bare ground isn't flat paint either: broad patches of lighter and darker, and a fleck to
 * every quarter metre close to.
 */
export const GRAIN = `uniform float grainy;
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
export const AMBIENT = `float ambientLight(float sky) {
  return min(1.0, sky * 1.3) * mix(0.75, 1.0, smoothstep(0.15, 0.75, sky));
}`;
// The normal attribute is a normalized signed byte vector. "surface" is another
// view of that same buffer, so we can read its fourth byte without another upload.
export const SURFACE_VERTEX = `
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

export const SURFACE_FRAGMENT = `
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
/** A gust travels across neighbouring crowns. The trunk and all hard surfaces stay put. */
export const BREEZE = `
vec3 inWind(vec3 p, float stiff) {
  if (breeze > 0.0 && stiff < 0.999 && drift > 0.0) {
    float wave = dot(p.xz, vec2(0.23, 0.11)) - drift * 1.8;
    float gust = sin(wave) + 0.36 * sin(wave * 1.65 + p.y * 0.8 - drift);
    p.xz += vec2(0.115, 0.047) * gust * (1.0 - stiff) * min(1.0, drift) * breeze;
  }
  return p;
}`;
/** For the start of a shader's `main`: what the sea hides, or is lost in it, is only its colour. `at` is its place. */
export const hiddenBySea = (at: string) => `  #ifdef SEA
    bool below = seaBelow();
    vec3 seaAt = ${at};
    if (below ? seaLost(seaAt) : seaHidden(seaAt)) {
      gl_FragColor = vec4(below ? seaSeen(vec3(0.), seaAt, true) : mix(seaBody, airColour, smoothstep(fogNear, fogFar, distance(seaAt, seaEye))), 1.);
      #include <colorspace_fragment>
      return;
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
/** The ground's textures as uniforms. By night there is no light thrown back off things to read. */
export const groundUniforms = (ground: GroundUniforms | undefined, bounce: boolean) =>
  ground && {
    groundMap: ground.map,
    groundLight: ground.lightMap,
    ...(bounce && { groundBounce: ground.bounceMap }),
    groundHalf: ground.halfSize,
    groundSize: ground.size,
  };
/** Those of a shader's defines that are switched on, in the order given. */
export function definesOf(switches: Record<string, string | boolean | undefined>) {
  const defines: Record<string, string> = {};
  for (const [name, on] of Object.entries(switches)) {
    if (on) defines[name] = on === true ? '' : on;
  }
  return defines;
}

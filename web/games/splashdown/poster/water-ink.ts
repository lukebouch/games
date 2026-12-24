// What all water in the poster look goes by: its flat sheets, the haze over them, and how whatever is in it or seen through it is printed.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RedFormat, Vector2 } from 'three';
import { sea, SEA_FLAT, SEA_LENS, SEA_RUN } from '../../paintball/sea.ts';
import type { World } from '../../paintball/world.ts';
import { press } from './press.ts';

/** How far from the shore each metre of water is, 0 to 24 m, on a map that goes `BRIM` metres past the fence, and the seconds that water has drifted, which stand still for whoever wants less motion. */
export const pool = { inkShore: { value: null as DataTexture | null }, inkShoreSize: { value: new Vector2(1, 1) }, inkDrift: { value: 0 } };
const BRIM = 40, DEEP = 24;

export function shoreOf(w: World, level: number) {
  const { w: W, d: D, h } = w.terrain, X = W + BRIM * 2, Z = D + BRIM * 2, n = X * Z, far = new Float32Array(n).fill(1e3), own = new Float32Array(n).fill(level);
  // Where two waters overlap, it is the higher that is seen.
  for (const q of w.water) for (let z = Math.max(0, Math.floor(q.z0) + D / 2 + BRIM); z < Math.min(Z, q.z1 + D / 2 + BRIM); z++) for (let x = Math.max(0, Math.floor(q.x0) + W / 2 + BRIM); x < Math.min(X, q.x1 + W / 2 + BRIM); x++) if (own[z * X + x] < q.y) own[z * X + x] = q.y;
  for (let k = 0; k < D; k++) for (let i = 0; i < W; i++) { const c = (k + BRIM) * X + i + BRIM; if (h[k * W + i] >= own[c]) far[c] = 0; }
  // Out from the land in two passes, one each way.
  const go = (i: number, j: number, d: number) => { if (far[j] + d < far[i]) far[i] = far[j] + d; };
  for (let k = 1; k < Z; k++) for (let i = 1; i < X - 1; i++) { const c = k * X + i; go(c, c - 1, 1); go(c, c - X, 1); go(c, c - X - 1, 1.414); go(c, c - X + 1, 1.414); }
  for (let k = Z - 2; k >= 0; k--) for (let i = X - 2; i > 0; i--) { const c = k * X + i; go(c, c + 1, 1); go(c, c + X, 1); go(c, c + X + 1, 1.414); go(c, c + X - 1, 1.414); }
  // Evened out among its neighbours, or the foam along the metre steps of the land would be a zigzag.
  const even = new Uint8Array(n);
  for (let k = 1; k < Z - 1; k++) for (let i = 1; i < X - 1; i++) { const c = k * X + i, l = (j: number) => Math.min(DEEP, far[j]); even[c] = (l(c) * 4 + 2 * (l(c - 1) + l(c + 1) + l(c - X) + l(c + X)) + l(c - X - 1) + l(c - X + 1) + l(c + X - 1) + l(c + X + 1)) / 16 / DEEP * 255; }
  for (let i = 0; i < X; i++) even[i] = even[n - 1 - i] = 255; for (let k = 0; k < Z; k++) even[k * X] = even[k * X + X - 1] = 255;
  const t = new DataTexture(even, X, Z, RedFormat);
  t.unpackAlignment = 1; t.magFilter = t.minFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true;
  pool.inkShore.value = t; pool.inkShoreSize.value.set(X, Z);
  return t;
}

/** Everything these need besides what is in press.ts. */
export const wet = () => ({ ...sea.uniforms, ...pool, inkSea: press.inkSea, inkFoam: press.inkFoam });
/** For a fragment shader, after INK, NOISE and PRINT (press.ts). */
export const WATER = `
${SEA_FLAT}
${SEA_LENS}
${SEA_RUN}
uniform sampler2D inkShore;
uniform vec2 inkShoreSize;
uniform float inkDrift;
uniform vec3 inkSea[4];
uniform vec3 inkFoam;
/** Shores and sheets go in and out a little, so that none of them is ruled. */
float inkWob(vec2 p) { return sin(p.x * .35 + sin(p.y * .21) * 2.) * .5 + sin(p.y * .43 + p.x * .12) * .5; }
/** Metres from the shore, wherever a game has put the water: over what is dry at rest it is as far as it is deep. */
float inkOff(vec2 p) { return textureLod(inkShore, p / inkShoreSize + .5, 0.).r * ${DEEP}.; }
/** Its ink that far from the shore. \`aa\` is how much of that a pixel is. */
vec3 inkWater(float shore, float aa) {
  return mix(mix(mix(inkSea[0], inkSea[1], smoothstep(-aa, aa, shore - 3.)), inkSea[2], smoothstep(-aa, aa, shore - 8.)), inkSea[3], smoothstep(-aa, aa, shore - 19.));
}
/** Haze in steps out to the horizon, and mist over it. */
vec3 inkOpen(vec3 c, vec3 p, float far) {
  float t = .5 * smoothstep(60., 600., far) + .38 * smoothstep(600., 5000., far);
  return inkFar(mix(c, inkHaze, clamp(floor(t * 9. + .5) / 9. * inkAir.x, 0., .92)), 0., 1., far, p);
}
/** The water itself as whoever is in it sees it that way: bands from the light above to the dark below, and all of it darker further down and in caves. */
vec3 inkDeep(vec3 ray) {
  float up = ray.y + .012 * sin(atan(ray.x, ray.z) * 7.), aa = fwidth(ray.y) + 1e-4;
  vec3 c = inkSea[3] * .72;
  c = mix(c, inkSea[3] * .86, smoothstep(-aa, aa, up + .5));
  c = mix(c, inkSea[3], smoothstep(-aa, aa, up + .2));
  c = mix(c, mix(inkSea[3], inkSea[2], .55), smoothstep(-aa, aa, up - .05));
  c = mix(c, inkSea[2], smoothstep(-aa, aa, up - .28));
  c = mix(c, mix(inkSea[2], inkSea[1], .5), smoothstep(-aa, aa, up - .55));
  return c * (1. - .3 * smoothstep(3., 20., seaLevel - seaEye.y)) * (.5 + .5 * seaOpen);
}
/** How much of what is \`run\` metres of water off is lost in it, in sheets. */
float inkLost(float run) {
  vec4 a = vec4(4., 9., 16., 25.), b = vec4(37., 52., 1e6, 1e6);
  return dot(smoothstep(a * .994, a * 1.006, vec4(run)), vec4(.12, .16, .18, .17)) + dot(smoothstep(b * .994, b * 1.006, vec4(run)), vec4(.17, .12, 0., 0.)) + .08;
}
/** A net of light, for the bed and for the surface from beneath: the edges of cells that bend and drift. */
float inkNet(vec2 p) {
  p += .55 * sin(p.yx * 1.3 + inkDrift * vec2(.5, .4)) + .3 * sin(p.yx * 2.7 - inkDrift * vec2(.35, .45));
  vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), q = o + .2 + .6 * vec2(h1(i + o), h1(i + o + 17.)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(b) - sqrt(a);
}
/** The surface from beneath, not yet lost in the water between: a round window on the sky overhead with a ragged edge, and past it the light of the deep thrown back, with a net on it. */
uniform vec3 inkSky[7];
uniform vec3 inkSun;
vec3 inkRoof(vec3 p, vec3 ray, float far) {
  float net = inkNet(p.xz * .38), aa = fwidth(net) + 1e-4, near = 1. - smoothstep(14., 24., far);
  vec3 c = mix(inkSea[2], inkSea[1], .6);
  c = mix(c, inkSea[0], (1. - smoothstep(-aa, aa, net - .075)) * near);
  float up = ray.y + .035 * sin(p.x * 1.7 + inkDrift * .7) * sin(p.z * 1.9 - inkDrift * .6) + .02 * sin(p.x * 3.1 + p.z * 2.3 + inkDrift), e = fwidth(up) + 1e-4;
  c = mix(c, mix(inkSea[1], inkSea[0], .65), smoothstep(-e, e, up - .6));
  c = mix(c, mix(inkSky[1], inkFoam, .35), smoothstep(-e, e, up - .7));
  float s = dot(normalize(ray + vec3(up - ray.y)), seaSun);
  c = mix(c, inkSun, smoothstep(-e, e, s - .985) * step(.7, up) * inkAir.y);
  return c * (.7 + .3 * inkAir.y);
}
/** An ink \`c\` at \`p\` through whatever water is between. \`much\` is how well things show that lie in water looked down into: people do, and the bed hardly. */
vec3 inkThrough(vec3 c, vec3 p, bool below, float much, float on, vec3 n) {
  vec3 ray = p - seaEye; float far = length(ray);
  if (below) {
    ray /= max(far, .001);
    float run = seaRun(ray, far);
    // The sun's net on what looks up, not far down.
    if (far < 26. && n.y > .3 && on > .5 && p.y < seaLevel) { float net = inkNet((p.xz + seaSun.xz / max(.3, seaSun.y) * (seaLevel - p.y)) * .42), aa = fwidth(net) + 1e-4; c = mix(c, mix(c, inkFoam, .38), (1. - smoothstep(-aa, aa, net - .07)) * inkAir.y * step(seaLevel - p.y, 14.) * step(run, 25.)); }
    // Everything in it is a little of its colour, however near.
    if (p.y < seaLevel && !seaInRoom(p)) c = mix(mix(c, c * inkSea[1] / max(max(inkSea[1].r, inkSea[1].g), inkSea[1].b), .5), inkSea[1], .12);
    return mix(c, inkDeep(ray), inkLost(run));
  }
  float depth = seaLevel - p.y;
  if (seaMoves()) {
    if (p.y >= seaHigh) return c;
    vec4 over = seaOver(p.xz); depth += over.g;
    if (over.r < .5 || depth <= 0.) { // Wet where it has been.
      return mix(c, c * vec3(.70, .76, .82), smoothstep(.25, .27, over.b) * step(p.y - seaLevel, over.a + .1)); }
  } else if (depth <= 0. || seaEye.y <= seaLevel) return c;
  vec2 top = p.xz - ray.xz * (depth / max(1e-3, -ray.y));
  if (!seaMoves() && !seaCovers(top) && abs(top.x) < inkShoreSize.x * .5 - ${BRIM}. && abs(top.y) < inkShoreSize.y * .5 - ${BRIM}.) return c;
  float off = inkOff(top), shore = (seaMoves() ? max(off, depth * 4.) : off) + inkWob(top) * .7;
  vec3 at = vec3(top.x, seaLevel, top.y), sheet = inkOpen(inkWater(shore, fwidth(shore) + 1e-3), at, distance(top, seaEye.xz));
  vec4 a = vec4(.5, 1.4, 3., 6.);
  // Far off nothing does, as it would only be a smudge of haze.
  much *= 1. - smoothstep(60., 130., far);
  return mix(sheet, c, much * (.8 - dot(smoothstep(a - .04, a + .04, vec4(depth)), vec4(.18, .2, .2, .22))));
}`;

const LAST = 'gl_FragColor = vec4(asLight(c)';
/** Has a material of this look know of deep water: `Style.sea`. Goes by the names that \`print\` and \`lit\` have in their fragment shaders. */
export function inWater(s: { uniforms: object; fragmentShader: string }) {
  if (!s.fragmentShader.includes(LAST)) throw new Error('Nothing here to print under water');
  const land = s.fragmentShader.includes('inkMiles(vInkFar)'), n = s.fragmentShader.includes('vec3 face =') ? 'face' : 'vN';
  Object.assign(s.uniforms, wet());
  s.fragmentShader = s.fragmentShader.replace('void main() {', `${WATER}\nvoid main() {\nbool seaIn = seaBelow();${land ? `
// The bed is only water from a little way off, whichever side of the surface the eye is on.
if (seaIn ? distance(vInkAt, seaEye) > 80. : !seaMoves() && vInkAt.y < seaLevel - 3.2 && seaEye.y > seaLevel && seaCovers(vInkAt.xz)) {
  vec3 sheet = seaIn ? inkDeep(normalize(vInkAt - seaEye)) : inkThrough(inkSea[2], vInkAt, false, 0., 0., vec3(0.));
  gl_FragColor = vec4(asLight(sheet), 1.);
  #include <colorspace_fragment>
  return;
}` : ''}`)
    .replace(LAST, `if (vision < .5) c = inkThrough(c, vInkAt, seaIn, ${land ? '.4' : '1.'}, on, ${n});\n${LAST}`);
}

// The sky in flat bands, with the sun or the moon, rays, paper clouds, stars and northern lights. All of it is worked out by the pixel on one big ball, so that it has no seam anywhere.
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { seen } from '../../paintball/shading.ts';
import { parsed } from './families.ts';
import type { Make } from './layer.ts';
import { INK, NOISE, uniforms } from './press.ts';
import { dayOf, sheetsOf } from './today.ts';

/** How much more cloud than on a fine day it takes for more of it to come up over the island, and to close over it (skies/days.ts Look.cover). */
const THIN = 0.05, THICK = 0.25;
/** Radians a second that clouds go round in a breeze. */
const GOES = 0.0016;
export const sky: Make = ({ scene, w, drift, ashore }) => {
  const ribbons = sheetsOf(dayOf(w)).from.ribbons, ink = (c: string) => new Color().fromArray(parsed(c));
  // How far round the clouds have gone, and how far they have closed over.
  const goes = { value: 0 }, closed = { value: 0 }, m = new SphereGeometry(1, 48, 24);
  let wind = 1, before = drift.value;
  const mat = new ShaderMaterial({ side: BackSide, depthWrite: false, defines: ribbons ? { RIBBONS: 1 } : {},
    uniforms: { ...uniforms(), dir: seen.sun, vision: seen.vision, t: drift, goes, closed, ribbon: { value: ribbons?.map(ink) ?? [] } },
    vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 inkSky[7], inkCloud[2]; uniform vec3 inkSun, dir; uniform vec4 inkHeaven, inkAir; uniform float vision, t, goes, closed; varying vec3 d;
#ifdef RIBBONS
uniform vec3 ribbon[3];
#endif
${INK}
${NOISE}
float h(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5); }
float pill(vec2 p, vec2 c, float l, float r) { p -= c; p.x = max(0., abs(p.x) - l); return length(p) - r; }
/** Where something is on the picture, in heights of it, so that what is round there is round at the edge of a wide view too. */
vec2 onPlane(vec3 v) { vec3 p = mat3(viewMatrix) * v; return p.xy / max(-p.z, 1e-4); }
void main() {
  vec3 v = normalize(d), to = normalize(dir); bool night = inkAir.w > .5; float big = inkHeaven.z;
  float e = asin(clamp(v.y, -1., 1.)), a = atan(v.x, -v.z), ea = fwidth(e), x = max(0., e + .008 * sin(a * 5. + t * .012) + .006 * sin(a * 11. + 2. - t * .017)) / .82 * 7., aa = fwidth(x);
  vec3 c = inkSky[0];
  for (int i = 1; i < 7; i++) c = mix(c, inkSky[i], smoothstep(-aa, aa, x - pow(float(i), 1.12) * .72));
  if (night) {
    // The top half of the ball laid flat, which has stars as big at the top as low down, and joins up all the way round.
    vec2 flat_ = v.xz / (1. + max(v.y, 0.)), q = flat_ * 34., i = floor(q), f = fract(q) - .5 - (vec2(h1(i + 3.), h1(i + 9.)) - .5) * .6; float r = h1(i), s = .035 + .06 * h1(i + 21.), px = fwidth(q.x) * .6;
    float dot_ = length(f) - s * .7, four = abs(f.x) * abs(f.y) * 60. + length(f) - s * 2.6, star = step(.74, r) * (1. - smoothstep(-px, px, r > .95 ? four : dot_));
    float mw = abs(dot(v, normalize(vec3(.55, .42, -.72)))) + (vn(flat_ * 7.) - .5) * .16, w = fwidth(mw);
    c = mix(c, mix(c, inkSky[0], .2), 1. - smoothstep(.17 - w, .17 + w, mw)); c = mix(c, mix(c, inkSky[0], .22), 1. - smoothstep(.08 - w, .08 + w, mw));
    c = mix(c, vec3(1., .96, .84), star * step(.1, e) * .92);
  }
#ifdef RIBBONS
  // Paper folded to and fro and hung up across the north, one behind the other. Each fold is lit on one side only, and steps down where it turns.
  for (int k = 2; k >= 0; k--) {
    float n = float(k), way = a + .5 * sin(a + n * 2.1) + n * 1.9, fold = way * (13. + n * 3.) + 2.2 * sin(a * 2. + n * 1.7 + t * .03) + t * (.02 + .008 * n), side = abs(fract(fold / 2.) - .5) * 2., turn = step(.5, fract(fold / 2.));
    float there = smoothstep(-.35, .5, cos(a + .35 + n * .8 + .1 * sin(t * .02 + n))), foot = .24 + n * .13 + .07 * sin(a * 2. + n * 2. + t * .017) + .045 * side, tall = (.3 - n * .04) * there * (1. + .22 * sin(a * 5. + n + t * .05)), u = (e - foot) / max(tall, 1e-3), w = ea / max(tall, 1e-3);
    if (there > .02) {
      vec3 p = mix(ribbon[0], ribbon[1], turn), far_ = mix(c, mix(ribbon[2], ribbon[2] * .8, turn), .55);
      p = mix(p, mix(c, p, .62), smoothstep(-w, w, u - .34 - .1 * side)); p = mix(p, far_, smoothstep(-w, w, u - .68 - .1 * side));
      c = mix(c, p, smoothstep(-w, w, u) * (1. - smoothstep(-w, w, u - 1.)) * (1. - .22 * n));
    }
  }
#endif
  // The sun and the moon, as big anywhere in the picture as in the middle of it.
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), side = normalize(cross(to, vec3(0., 1., 0.))), over = cross(side, to);
  float s = dot(to, ahead) > .05 && dot(v, ahead) > .05 ? length(onPlane(v) - onPlane(to)) : 9., sa = fwidth(s) + 1e-5, r = acos(clamp(dot(v, to), -1., 1.)), clear_ = 1. - smoothstep(.45, .6, closed);
  if (inkHeaven.y > 0.) { float ang = atan(dot(v, over), dot(v, side)), edge = fwidth(r) / max(r, 1e-3) * 14.; c = mix(c, mix(c, inkSky[0], .3), smoothstep(-edge, edge, sin(ang * 14.)) * inkHeaven.y * (1. - smoothstep(.75, .8, r)) * clear_); }
  float sun = smoothstep(.12, .4, inkAir.y) * clear_;
  c = mix(c, mix(c, inkSun, night ? .16 : .3), sun * (1. - smoothstep(-sa, sa, s - big * 2.7))); c = mix(c, mix(c, inkSun, night ? .22 : .45), sun * (1. - smoothstep(-sa, sa, s - big * 1.75)));
  if (night) {
    // A moon cut out of paper, with its seas in a second sheet.
    vec2 mp = (onPlane(v) - onPlane(to)) / big; float w = sa / big, cr = min(min(length(mp - vec2(.3, .25)) - .26, length(mp - vec2(-.36, -.06)) - .19), min(length(mp - vec2(.08, -.5)) - .14, length(mp - vec2(-.2, .5)) - .1));
    c = mix(c, mix(inkSun, mix(inkSun, inkSky[1], .24), 1. - smoothstep(-w, w, cr)), sun * (1. - smoothstep(-sa, sa, s - big)));
  } else c = mix(c, inkSun, sun * (1. - smoothstep(-sa, sa, s - big)));
  for (int i = 0; i < 15; i++) {
    if (float(i) >= inkHeaven.x) break;
    float f = float(i), at = h(f) * 6.283 - 3.1416 + goes * (.7 + .6 * h(f + 60.)), up = .1 + h(f + 20.) * .34, k = (.035 + h(f + 40.) * .05) * (.6 + up * 1.6) * min(1., inkHeaven.x - f), da = mod(a - at + 3.1416, 6.2832) - 3.1416;
    if (abs(da) > .7) continue;
    vec2 p = vec2(da * cos(up), e - up);
    float q = min(min(pill(p, vec2(0.), k * 3.4, k * .34), pill(p, vec2(-k * .9, k * .42), k * 1.5, k * .4)), min(pill(p, vec2(k * .7, k * .85), k * .7, k * .42), pill(p, vec2(k * 2.6, -k * .38), k * 1.9, k * .2)));
    if (q < ea) { float low = min(pill(p, vec2(-k * .5, -k * .16), k * 3.2, k * .3), pill(p, vec2(k * .3, k * .28), k * .8, k * .34)); c = mix(c, mix(inkCloud[0], inkCloud[1], 1. - smoothstep(-ea, ea, low)), 1. - smoothstep(-ea, ea, q)); }
  }
  // Thick cloud comes down from the top in three torn sheets, the darkest over the others.
  if (closed > 0.) for (int i = 2; i >= 0; i--) {
    float n = float(i), low = mix(1.5, .64 - n * .2, smoothstep(n * .16, .68 + n * .16, closed)), turn = a + goes * (.5 + .25 * n), wide = cos(low);
    float scallop = max(abs(sin(turn * (6. + n * 2.) + n)) * .8, abs(sin(turn * (9. + n * 3.) + 2. + n * 1.3)) * .62) * (.17 - .035 * n) * wide, q = e - low + sqrt(max(scallop, 0.)) * .32 - .03 * sin(turn * 3. + n);
    vec3 sheet = mix(inkCloud[1], mix(inkCloud[0], inkSky[1], .35), n * .3);
    c = mix(c, mix(sheet, inkCloud[0], .45), smoothstep(-ea, ea, q)); c = mix(c, sheet, smoothstep(-ea, ea, q - .014 - .01 * wide));
  }
  c = mix(c, vec3(1.), inkHeaven.w * .5);
  if (vision > .5) c = vec3(.05 + .09 * dot(c, vec3(.33)));
  gl_FragColor = vec4(asLight(c), 1.);
  #include <colorspace_fragment>
}` });
  const ball = new Mesh(m, mat); ball.frustumCulled = false; ball.renderOrder = 0; ball.matrixAutoUpdate = false;
  return {
    *build() { scene.add(ball); ashore.push(ball); yield 1; },
    skies(s) { wind = s.weather.w; const u = Math.min(1, Math.max(0, (s.weather.x - THIN) / (THICK - THIN))); closed.value = u; },
    frame() { goes.value = (goes.value + Math.max(0, drift.value - before) * wind * GOES); before = drift.value; },
    dispose() { scene.remove(ball); m.dispose(); mat.dispose(); },
  };
};

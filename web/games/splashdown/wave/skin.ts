// What the sea is made of while there is a great wave about: the still sea's own material, taught where the water is now
// and what foam lies on it. ultra.ts says the same in the language that Ultra has.
import { DoubleSide, type Color } from 'three';
import { intoSky } from '../../../engine/far/look.ts';
import type { Reflection } from '../../../engine/reflection.ts';
import { water } from '../../../engine/shading.ts';
import type { Ripples } from '../../../engine/water.ts';
import { EDGE } from './patches.ts';
import { LACE, type Uniforms } from './uniforms.ts';
import { CELL } from './water.ts';
import { BACK, LONG } from './wave.ts';

/** What the still sea is made of, so that this one matches it. */
export type Stuff = {
  time: { value: number };
  ripples: Ripples;
  sky: Color;
  reflection?: Reflection;
  /** Whether what is under it shows through. */ clear: boolean;
  /** Whether there are islands kilometres off past the open sea. */ far: boolean;
};
/** Metres round the edge of the grid over which the open sea takes over. */
export const JOIN = 44;

const PARS = `
uniform sampler2D rise0, rise1, lean0, lean1, run0, run1, far0, far1, curl;
uniform float part, sea, all, crest;
uniform vec2 way, size;
uniform vec4 grid;
varying vec4 vFoam; // How foamy, how deep, how far up a breaking front, and how hard it breaks.
varying vec4 vRun;  // Which way the water goes, and how far along and across the wave this is.
/** The smooth surface through the cells, from four of the card's own blends (a cubic B-spline). */
vec4 smoothly(sampler2D t, vec2 at) {
  vec2 p = at * size - .5, i = floor(p), f = p - i, o = 1. - f, f2 = f * f, o2 = o * o;
  vec2 a = o2 * o / 6. + (4. - 6. * f2 + 3. * f2 * f) / 6., b = 1. - a;
  vec2 l = (i - .5 + (4. - 6. * f2 + 3. * f2 * f) / 6. / a) / size, h = (i + 1.5 + f2 * f / 6. / b) / size;
  return a.y * (a.x * textureLod(t, l, 0.) + b.x * textureLod(t, vec2(h.x, l.y), 0.)) + b.y * (a.x * textureLod(t, vec2(l.x, h.y), 0.) + b.x * textureLod(t, h, 0.));
}
vec4 blended(sampler2D a, sampler2D b, vec2 at) { return mix(smoothly(a, at), smoothly(b, at), part); }
vec4 strip(float s, float row) { vec2 at = vec2(s, (row + .5) / 3.); return mix(textureLod(far0, at, 0.), textureLod(far1, at, 0.), part); }
`;
/** Where a spot on the still sea is now, and all there is to know of the water there. */
const SETUP = `
vec3 tide(vec2 p, float square) {
  vec2 uv = (p - grid.xy) / grid.zw;
  vec2 edge = min(p - grid.xy, grid.xy + grid.zw - p);
  float join = smoothstep(4., ${JOIN}., min(edge.x, edge.y));
  float s = dot(p, way), u = (s + ${BACK}.) / ${LONG * CELL}.;
  // Far out it is drawn taller than it is, or it would be lost in the haze.
  float tall = 1. + 2.1 * smoothstep(420., 1000., -s);
  vec4 rise = strip(u, 0.), lean = strip(u, 1.), run = strip(u, 2.);
  rise.x *= tall; lean.xy *= tall;
  if (join > 0.) { rise = mix(rise, blended(rise0, rise1, uv), join); lean = mix(lean, blended(lean0, lean1, uv), join); run = mix(run, blended(run0, run1, uv), join); }
  float wet = rise.y, y = rise.x / max(wet, .001), deep = rise.w / max(wet, .001), hard = length(lean.zw), q = 0.;
  // Beyond its edge the water dips under the ground, so that it ends in a rounded tongue.
  y = mix(run.z - 1.2, y, smoothstep(.04, .5, wet));
  vec3 to = vec3(p.x, y, p.y);
  if (hard > .02) {
    float foot = lean.x / hard, top = lean.y / hard, h = max(.1, top - foot);
    vec2 dir = lean.zw / hard, side = vec2(-dir.y, dir.x);
    // No breaker throws its lip out evenly all along.
    float ragged = dot(p, side), much = smoothstep(.08, .7, hard) * (.82 + .18 * sin(ragged * .21 + time * .9) * sin(ragged * .083 - time * .4));
    q = clamp((y - foot) / h, 0., 1.);
    vec2 c = textureLod(curl, vec2((q * 63. + .5) / 64., .5), 0.).xy;
    to.xz += dir * (h * much * c.x);
    to.y = mix(y, foot + h * c.y, much);
  }
  to.y = to.y * all + sea;
  vFoam = vec4(rise.z / max(wet, .001), max(0., deep), q, hard) * vec4(all, 1., 1., all);
  vRun = vec4(run.xy / max(wet, .001) * all, s, dot(p, vec2(-way.y, way.x)));
  float open = clamp(deep / .7, 0., 1.);
  shallows = 1. - max(0., deep) / .7;
  channel = vec4(0., 0., 0., open * (1. - smoothstep(1., 4., square)) * (1. - .7 * hard));
  return to;
}
`;
/** Foam, and the light that comes through a wall of water, over the still sea's own colours. */
const COVER = `
{
  float fast = length(vRun.xy), hard = vFoam.w, q = vFoam.z;
  float age = time * .3, a0 = fract(age), a1 = fract(age + .5);
  vec2 spot = pixel(vWater.xz), off = vRun.xy * 3.3;
  // The same foam twice, each carried along with the water and faded out as it is taken back.
  vec4 f0 = texture2D(lace, (spot - off * (a0 - .5)) / LACE), f1 = texture2D(lace, (spot - off * (a1 - .5)) / LACE + .37);
  vec4 f = mix(f0, f1, abs(a0 * 2. - 1.));
  // Up a face the light comes through, greener the nearer the lip, with foam drawn up it in streaks.
  float breaking = smoothstep(.06, .3, hard), steep = 1. - smoothstep(.7, .93, up.y), face = breaking * steep * smoothstep(.02, .12, q) * (1. - smoothstep(.8, .88, q));
  vec3 glass = mix(deep * .8, vec3(.03, .5, .47), smoothstep(.1, .7, q));
  glass = mix(glass, vec3(.16, .78, .66), smoothstep(.45, .8, q));
  diffuseColor.rgb = mix(diffuseColor.rgb, glass, .92 * face);
  vec4 drawn = texture2D(lace, vec2(pixel(vRun.ww).x * .043, q * .11 - time * .13));
  float streak = smoothstep(.6, .76, drawn.r + .2 * q - .1) * face;
  float crest = smoothstep(.6, .68, q + .34 * (drawn.b - .5) + .2 * (f.g - .5) + .1 * (drawn.r - .5)) * breaking, toe = (1. - smoothstep(.02, .10, q + .06 * (f.g - .5))) * smoothstep(.25, .6, hard) * step(.0005, q);
  float much = clamp(max(vFoam.x * (1. - face), max(crest * .95, toe * .85)), 0., 1.), least = 1.0 - .74 * much;
  float web = smoothstep(least, least + .1, f.r) * step(.05, much), cover = max(max(web, crest), .8 * streak);
  // The last of it running up or off a beach is all lace, with the sand between.
  float thin = 1. - smoothstep(.04, .3, vFoam.y);
  cover = max(cover, thin * step(.5, f.r));
  if (vFoam.y < .16 && f.r + .5 * f.g < .72 - 2.6 * vFoam.y) discard;
  // Water that has been over land is brown with it.
  float mud = (1. - smoothstep(.2, 2.6, vFoam.y)) * smoothstep(.8, 4., fast);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .40, .33), .5 * mud);
  vec3 froth = mix(vec3(.42, .62, .70), vec3(.80, .88, .90), bands(.2 + .55 * f.g + .55 * smoothstep(least, least + .35, f.r), 4.));
  // The sun is behind the lip more often than not, and what comes through it is blue.
  froth *= mix(vec3(1.), vec3(.80, .97, 1.), breaking * steep);
  diffuseColor.rgb = mix(diffuseColor.rgb, froth, bands(clamp(cover, 0., 1.), 4.));
  foam = cover * .4;
  // Foam, mud and a wall of water hide what is under them.
  solid = max(max(bands(clamp(cover, 0., 1.), 4.), face), max(.6 * mud, .75 * breaking));
}
`.replaceAll('LACE', `${LACE}.`);

/** The still sea's own material, taught where the wave has put the water and what foam lies on it. */
export function skin(stuff: Stuff, u: Uniforms, fast: boolean, open: boolean) {
  const m = water(
    stuff.time,
    stuff.ripples,
    stuff.sky,
    fast,
    fast ? undefined : stuff.reflection,
    stuff.clear ? (open ? 'far' : 'clear') : undefined,
  );
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.side = DoubleSide;
  m.customProgramCacheKey = () => `${key}-wave${open ? '-open' : ''}`;
  // What Ultra needs is fetched when it is first drawn with that (`Sea.ultra`).
  if (!fast)
    m.userData.ultra = {
      ...m.userData.ultra,
      kind: 'hide',
      open,
      y: u.sea.value,
      ...(open ? { reflection: undefined } : {}),
    };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    Object.assign(s.uniforms, u, { time: stuff.time });
    s.vertexShader = s.vertexShader
      .replace('attribute float shallows;', 'float shallows;')
      .replace('attribute vec4 channel;', 'vec4 channel;')
      .replace('attribute vec4 light;', 'const vec4 light = vec4(0., 0., 0., 1.);')
      .replace(
        'void main() {',
        `${s.vertexShader.includes('uniform float time') ? '' : 'uniform float time;'}\nattribute vec4 spot;${PARS}${SETUP}\nvoid main() {`,
      )
      .replace(
        '#include <begin_vertex>',
        open
          ? 'vec2 still = way * (position.x + crest) + vec2(-way.y, way.x) * position.z;\nvec3 transformed = tide(still, 9.);'
          : `vec3 transformed = tide(position.xz + spot.xy, spot.z);\ntransformed.y += position.y * mod(floor(spot.w / (position.x <= 0. ? 1. : position.x >= ${EDGE}. ? 2. : position.z <= 0. ? 4. : 8.)), 2.);`,
      )
      .replace('swell(position.xz)', 'swell(transformed.xz)');
    s.fragmentShader = s.fragmentShader
      .replace(
        'void main() {',
        `uniform sampler2D lace;\nuniform vec4 grid;\nvarying vec4 vFoam, vRun;\nvoid main() {${
          open
            ? `
vec2 inside = abs(vWater.xz - grid.xy - .5 * grid.zw) - .5 * grid.zw + 6.;
if (max(inside.x, inside.y) < 0.) discard;`
            : ''
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `${fast ? 'float foam = 0.;\nvec3 up = normalize(cross(dFdx(vWater.xyz), dFdy(vWater.xyz)));\nif (up.y < 0.) up = -up;' : ''}\nfloat solid = 0.;${COVER}\n#include <normal_fragment_maps>`,
      )
      .replace('float solid = mix(', 'float hidden = solid;\nsolid = mix(')
      .replace('diffuseColor.a = solid;', 'diffuseColor.a = max(solid, hidden);')
      .replace(
        'outgoingLight = seaBeyond(outgoingLight, vWater.xyz, g2);',
        'outgoingLight = mix(seaBeyond(outgoingLight, vWater.xyz, g2), outgoingLight, solid);',
      );
  };
  return open && stuff.far ? intoSky(m, stuff.sky) : m;
}

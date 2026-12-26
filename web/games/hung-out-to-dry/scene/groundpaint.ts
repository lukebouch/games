// What the land is painted with.
import { Color, Vector4, type DataTexture } from 'three';
import { SIZE } from '../land.ts';
import * as look from './look.ts';
import { UNDER, painted, weather } from './paint.ts';
import { FIELDS } from './grounds.ts';

/** Within this it is drawn with every corner it has. It is eased into its plainer self before that. */
export const FINE = 210;

/** Sand by the water, then grass, rock where it is steep, and snow on high ledges. Then what is marked on it. */
const GROUND = `float wide = texture2D(noise, vAt.xz * .0063).r - .48, q = wide * .75 + (texture2D(noise, \
vAt.zx * .021).r - .48) * .4, ny = normalize(vUp).y, fine = texture2D(noise, vAt.xz * .075).r - .48, \
turned = smoothstep(.3, -.2, dot(normalize(vUp), toSun));
vec3 k = mix(land[1], land[2], smoothstep(-.2, .2, q)); k *= 1. - .2 * smoothstep(.03, .07, texture2D(noise, \
vAt.xz * .043 + .3).r - .53) * smoothstep(.75, .9, ny);
vec3 rock = land[3] * (.78 + .46 * texture2D(noise, vec2((vAt.x + vAt.z * 1.3) * .011, vAt.y * .0035)).r); \
// Heather grows in the grass here and there. Rock is streaked the way it falls.
float seen = smoothstep(420., 90., length(vViewPosition)), streak = texture2D(noise, \
vec2((vAt.x - vAt.z * .8) * .041, vAt.y * .005 + (vAt.x + vAt.z) * .004)).r - .48, chip = texture2D(noise, \
vec2((vAt.x + vAt.z * .7) * .034 + .2, vAt.y * .009 + vAt.z * .006)).r - .48;
k = mix(k, vec3(.34, .19, .2), smoothstep(.04, .07, fine + wide * .7 - .125) * .4 * smoothstep(-.1, .3, dot(normalize(vUp), toSun)));
rock *= 1. + (streak > 0. ? .13 : -.17) * smoothstep(.01, .09, abs(streak)) * seen * (1. - turned);
float bare = smoothstep(.75, .69, ny + q * .15 + fine * .13); k = mix(k, rock, bare); \
float lies = smoothstep(105., 135., vAt.y + q * 60.) * smoothstep(.44, .82, ny); \
float white = smoothstep(.42, .56, lies + (fine * .55 + streak * 1.2 + chip * .9) * smoothstep(0., .3, lies)); k = mix(k, land[4], white);
vec4 mark = texture2D(marks, vAt.xz / ${SIZE.toFixed(1)} + .5);
if (mark.a > .5) {
  // Rows, whichever way this field runs.
  int f = int(mark.b / mark.a * 4.25 + .5) - 1; vec4 at = fields[f]; \
vec2 p = vec2((vAt.x - at.x) * at.z - (vAt.z - at.y) * at.w, (vAt.x - at.x) * at.w + (vAt.z - at.y) * at.z);
  float rows = smoothstep(-.35, .35, sin(p.y * (f == 1 ? 5.2 : f == 0 ? 3.1 : 2.1) + fine * 3.));
  vec3 crop = f == 0 ? mix(vec3(.24, .12, .09), vec3(.13, .3, .09), rows) : f == 1 ? mix(vec3(.62, .36, .07), \
vec3(.86, .56, .15), rows) : f == 2 ? mix(vec3(.4, .4, .1), vec3(.56, .5, .15), rows) : k * mix(vec3(.94), \
vec3(1.04), smoothstep(0., .1, fine));
  k = mix(k, crop, .9);
}
// Wind goes over the grass in long waves, twice as plain in a field, and planes flying low press it down as they pass.
float air = smoothstep(.0, .09, texture2D(noise, vec2(dot(vAt.xz, vec2(.9, .42)) * .0065 + time * .05, dot(vAt.xz, \
vec2(-.42, .9)) * .017)).r - .49) * seen * (mark.a > .5 ? .2 : .09);
float pressed = 0.; for (int i = 0; i < 4; i++) { vec2 b = vAt.xz - gusts[i].xz; \
pressed += exp(-dot(b, b) / 110.) * smoothstep(26., 6., gusts[i].y - vAt.y) * gusts[i].w; }
air += pressed * (.12 + .3 * smoothstep(0., .06, texture2D(noise, vAt.xz * .11 + time * vec2(.3, .2)).r - .48));
k *= 1. + air * (1. - bare);
k = mix(k, vec3(.6, .4, .24), smoothstep(.76, .84, mark.r + fine * .16) * .8);
k = mix(land[0], k, smoothstep(1.2, 2., vAt.y - q * 3.));
// Slopes that face away from the sun go to plum, rock most of all. They still face one half of the sky or the other, \
which is what gives them a shape there: planes of mauve and of deep plum, \
that meet along cracks. Haze brings the mauve out from afar, so near by it is lighter to begin with.
float crag = texture2D(noise, vec2((vAt.x * .8 - vAt.z) * .017, vAt.y * .0042 + vAt.x * .002) + .6).r - .48;
float bulk = texture2D(noise, vec2((vAt.x * .4 + vAt.z) * .0062, vAt.y * .0026) + .3).r - .48; \
// Each of these runs another way, or they would all be a smear on a cliff that faces the wrong one.
float face = dot(normalize(vUp), vec3(.5, .35, -.72)) * .3 + bulk * 1.5 + crag * 1.6 + (streak * 1.1 + chip * .6) * \
seen, lit = smoothstep(.24, .33, face), plane = smoothstep(-.07, .07, face) * .72 + lit * .28;
k *= mix(vec3(1.), mix(mix(vec3(.86, .85, .92), vec3(.98, .94, .98), plane), mix(vec3(.74, .68, .77), vec3(1.3, 1.08, \
1.02) * (1. + .32 * seen * lit), plane), smoothstep(.76, .67, ny)), turned * (1. - white));
k *= mix(vec3(1.), mix(vec3(.76, .77, .95), vec3(1.1, 1.08, 1.05), plane), white * (.6 + .4 * turned)); \
// Snow is blown into drifts, with blue in their hollows.
diffuseColor.rgb = k * (1. + (q * .35 + fine * .3) * (1. - .6 * turned));
// Where the sun is, a plane is in its way.
diffuseColor.rgb *= mix(vec3(1.), vec3(.46, .4, .6), under(vAt, fine * .9) * (1. - turned) * smoothstep(.12, .88, \
texture2D(shade, vAt.xz / ${SIZE.toFixed(1)} + .5).r));
// Water coming down, in strands that run with it, faster the steeper it is, \
and part around the rock. From far off it is one soft ribbon, as strands would be scratches there.
if (mark.g > .02) {
  float close = smoothstep(420., 160., length(vViewPosition)), steep = smoothstep(.1, .6, 1. - ny), \
across = vAt.x + vAt.z, wave = texture2D(noise, vec2(vAt.y * .016 + across * .006, across * .009)).r - .48, \
part = texture2D(noise, vec2(mark.g * .55 + across * .012, vAt.y * mix(.05, .007, steep) + time * .012)).r - .48;
  float wet = mark.g + wave * mix(.5, .3, steep) + part * mix(.3, .8, steep) * mix(.25, 1., \
close) + (texture2D(noise, vAt.xz * .2 + vAt.y * .013).r - .48) * .2;
  float run = texture2D(noise, vec2(mark.g * .9 + across * .02, vAt.y * mix(.03, .008, steep) + time * mix(.06, .2, steep))).r;
  diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .3 * smoothstep(.12, .3, wet) * (1. - turned)), mix(vec3(.3, .46, \
.62), vec3(1., .93, .84), smoothstep(.36, .5, run + (wet - .62) * .35)), smoothstep(.42, mix(.62, .5, close), wet) * mix(.7, 1., close));
}`;
/** `marks` is what is marked on it: paths, streams and fields. */
export const groundPaint = (shade: DataTexture, marks: DataTexture, noise: DataTexture, time: { value: number }) =>
  painted({
    shade: { value: shade },
    uniforms: {
      noise: { value: noise },
      time,
      gusts: weather.gusts,
      noses: weather.noses,
      marks: { value: marks },
      fields: { value: FIELDS.map(f => new Vector4(f.x, f.z, Math.cos(f.yaw), Math.sin(f.yaw))) },
      land: { value: look.LAND.map(c => new Color(c)) },
    },
    head: 'attribute float plain; attribute vec4 plainly; varying vec3 vUp;',
    normal: `float ease = smoothstep(${(FINE - 80).toFixed(1)}, ${(FINE - 10).toFixed(1)}, distance(position, \
cameraPosition)); objectNormal = mix(objectNormal, plainly.xyz, ease); vUp = objectNormal;`,
    vertex: 'transformed.y = mix(position.y, plain, ease);',
    pixel: `varying vec3 vUp; uniform sampler2D noise, marks; uniform vec3 land[5]; \
uniform vec4 fields[${FIELDS.length}], gusts[4]; uniform vec2 noses[4]; uniform float time; ${UNDER}`,
    tint: GROUND,
  });

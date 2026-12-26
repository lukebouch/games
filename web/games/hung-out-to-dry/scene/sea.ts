// The sea round the island, and the fjord.
import { Color, Mesh, PlaneGeometry, ShaderMaterial, type DataTexture } from 'three';
import { DEEP, SIZE } from '../land.ts';
import { V } from '../plane/parts.ts';
import * as look from './look.ts';
import { CLOUDS, HEAVEN, TONE, UNDER, weather } from './paint.ts';

/** `heights` is of the ground, which shows where the water is shallow. */
export function sea(heights: DataTexture, noise: DataTexture, time: { value: number }) {
  const water = new Mesh(
    new PlaneGeometry(9000, 9000),
    new ShaderMaterial({
      uniforms: {
        ...weather,
        hm: { value: heights },
        noise: { value: noise },
        time,
        sun: { value: V(...look.SUN).normalize() },
        sc: { value: new Color(look.LIGHT.sun) },
        deep: { value: new Color(look.WATER.deep) },
        shal: { value: new Color(look.WATER.shallow) },
        haze: { value: new Color(look.LIGHT.haze) },
        rose: { value: new Color(look.LIGHT.rose) },
        top: { value: new Color(look.LIGHT.top) },
        foam: { value: new Color(look.WATER.foam) },
      },
      vertexShader: `varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.)).xyz; \
gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `${TONE}${CLOUDS}${HEAVEN}
varying vec3 w; uniform sampler2D hm, noise; uniform vec4 gusts[4]; uniform vec2 noses[4]; ${UNDER}
uniform vec3 sun, sc, deep, shal, haze, rose, top, foam; uniform float time;
float lumps(vec2 p) { return texture2D(noise, p).r * .6 + texture2D(noise, mat2(.8, .6, -.6, .8) * p * 1.73 + .31).r * .4; }
void main() {
  float d = distance(w, cameraPosition); vec2 u = w.xz / ${SIZE.toFixed(1)} + .5; vec2 e = abs(u - .5);
  float h = max(e.x, e.y) > .495 ? ${DEEP.toFixed(1)} : texture2D(hm, u).r, k = 1. / (1. + d * .004);
  vec2 q = w.xz * .02 + time * vec2(.004, .006); float s = .0125, a = lumps(q), bx = lumps(q + vec2(s, 0.)), bz = lumps(q + vec2(0., s));
  vec3 n = normalize(vec3((a - bx) * 2.4 * k, 1., (a - bz) * 2.4 * k)), v = normalize(cameraPosition - w); \
float fr = .04 + .79 * pow(1. - max(dot(n, v), 0.), 5.);
  float cl = clouded(w); vec3 c = mix(deep, shal, smoothstep(-20., -1., \
h) * .85) * (1. - .22 * cl) * (1. + (a - .47) * .7 * smoothstep(600., 100., d)); \
c += sc * 1.2 * (1. - .85 * cl) * pow(max(dot(reflect(-v, n), sun), 0.), 130.);
  float f = smoothstep(-3.2, -.3, h + (lumps(w.xz * .015 + time * .006) - .5) * 5. + sin(time * .8) * .25);
  vec3 r = reflect(-v, n); r.y = abs(r.y) + .16; c = mix(toned(c), heaven(r), fr); \
c = mix(c, toned(mix(rose, top, .38)), .13 + smoothstep(300., 1500., d) * .67);
  c *= 1. - .4 * under(vec3(w.x, 0., w.z), (a - .47) * 1.6);
  c = mix(c, toned(foam), f * .8); c = mix(c, toned(haze), min(1., aerial(d) + valleyMist(w, d))); \
gl_FragColor = vec4(mix(c, heaven(vec3(-v.x, 0., -v.z)), max(smoothstep(.1, .012, v.y) * smoothstep(400., 1500., d), \
smoothstep(2000., 4300., d))), .95);
}`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  return water;
}

import { BufferAttribute, type Mesh, type ShaderMaterial, type Scene, type DirectionalLight } from 'three';
import { LAMP_GRID, lamplight, type Lamplight } from './lamplight.ts';
import { CLOUDS, Weather } from './weather.ts';
import { Rain } from './rain.ts';
import { MovingShadows } from './moving-shadows.ts';
import type { World } from './world.ts';

/** Map resources that live only while Ultra is selected. The daytime material
 * may be replaced while the map is open, when its traced lighting finishes loading. */
export class Surfaces {
  readonly weather: Weather;
  readonly lamps?: Lamplight;
  readonly rain?: Rain;
  readonly shadows?: MovingShadows;
  private active = new Set<ShaderMaterial>();
  constructor(w: World, scene: Scene, night: boolean, drift: { value: number }, sun: DirectionalLight, movers: Mesh[]) {
    this.weather = new Weather(w, scene, night, drift, sun);
    if (night) {
      this.lamps = lamplight(w);
      if (w.name === 'Lantern Express') {
        this.rain = new Rain(w, drift);
        scene.add(this.rain.streaks);
      }
    }
    if (movers.length) this.shadows = new MovingShadows(sun, movers);
  }
  apply(material: ShaderMaterial, meshes: Mesh[]) {
    if (this.active.has(material)) return;
    this.active.add(material);
    material.defines.FINISH = 1;
    material.uniforms.weatherMap = this.weather.uniforms.weatherMap;
    if (this.lamps) {
      material.defines.LAMPLIGHT = 1;
      Object.assign(material.uniforms, this.lamps);
    }
    if (this.rain) {
      material.defines.RAIN = 1;
      Object.assign(material.uniforms, this.rain.uniforms);
    }
    if (this.shadows) {
      material.defines.MOVING_SHADOW = 1;
      material.uniforms.movingShadow = this.shadows.map;
    }
    // Three reads normals as vec3. Unpack the spare byte only when a shader needs it.
    for (const { geometry: g } of meshes) {
      const normal = g.getAttribute('normal');
      if (!normal || g.hasAttribute('finish')) continue;
      const data = new Uint8Array(normal.count);
      for (let i = 0; i < data.length; i++) data[i] = normal.array[i * 4 + 3];
      g.setAttribute('finish', new BufferAttribute(data, 1));
    }
    material.needsUpdate = true;
  }
  dispose() {
    for (const material of this.active) {
      for (const key of ['FINISH', 'RAIN', 'LAMPLIGHT', 'MOVING_SHADOW']) delete material.defines[key];
      for (const uniforms of [this.lamps, this.rain?.uniforms]) {
        if (uniforms) for (const key of Object.keys(uniforms)) delete material.uniforms[key];
      }
      delete material.uniforms.weatherMap;
      delete material.uniforms.movingShadow;
      material.needsUpdate = true;
    }
    this.weather.dispose();
    this.rain?.dispose();
    this.lamps?.lampGrid.value.dispose();
    this.shadows?.dispose();
  }
}

export const SURFACE_VERTEX = `
#ifdef FINISH
#ifndef GROUND_TEX
attribute float finish;
varying vec4 vEdge;
flat varying float vFinish;
varying vec3 vFace;
#endif
void finishFace() {
  #ifndef GROUND_TEX
    vFace = normal;
    vFinish = floor(finish / 16.);
    vEdge = vec4(ivec4(int(finish)) & ivec4(1, 2, 4, 8)) / vec4(1., 2., 4., 8.);
  #endif
}
#endif`;

export const SURFACE_FRAGMENT = `
#ifdef FINISH
${CLOUDS}
#ifdef MOVING_SHADOW
uniform highp sampler2DShadow movingShadow;
float movingShade(vec3 pos) {
  vec2 texel = .54 / vec2(textureSize(movingShadow, 0));
  pos.z -= .0002;
  return .25 * (texture(movingShadow, pos + vec3(texel, 0.)) + texture(movingShadow, pos - vec3(texel, 0.))
              + texture(movingShadow, pos + vec3(texel.x, -texel.y, 0.)) + texture(movingShadow, pos - vec3(texel.x, -texel.y, 0.)));
}
#endif
#ifdef LAMPLIGHT
${LAMP_GRID}
#endif
#ifndef GROUND_TEX
varying vec4 vEdge;
flat varying float vFinish;
varying vec3 vFace;
#endif
#ifdef RAIN
uniform sampler2D roof, puddles;
uniform vec2 fieldSize;
uniform mat4 streetProjection;
uniform bool reflected;
#endif

float hashCell(vec2 p) {
  vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
float grainAt(vec2 p) {
  vec2 i = floor(p), t = fract(p);
  t = t * t * (3. - 2. * t);
  return mix(mix(hashCell(i), hashCell(i + vec2(1,0)), t.x),
             mix(hashCell(i + vec2(0,1)), hashCell(i + 1.), t.x), t.y);
}

vec3 finishSurface(vec3 col, vec3 p, vec3 direct, vec3 key, bool daytime) {
  vec3 eye = cameraPosition - p;
  float dist = length(eye);
  eye /= max(.001, dist);
  float nearField = 1. - smoothstep(14., 48., dist);
  #ifdef GROUND_TEX
    vec3 n = vec3(0., 1., 0.);
    float kind = 0.;
    vec4 edges = vec4(0.);
  #else
    vec3 n = normalize(vFace);
    float kind = vFinish;
    vec4 edges = vEdge;
  #endif
  vec3 u = abs(n.x) > .5 ? vec3(0,0,1) : vec3(1,0,0);
  vec3 v = abs(n.y) > .5 ? vec3(0,0,1) : vec3(0,1,0);
  vec2 uv = vec2(dot(p,u), dot(p,v));
  // A narrow band in world units with a one-pixel minimum. Split faces have no interior seams.
  vec2 footprint = max(fwidth(uv), vec2(.0001));
  vec4 width = fwidth(edges) * (vec2(.026) / footprint + .7).xxyy;
  vec4 lip = 1. - smoothstep(vec4(0.), max(width, vec4(.0001)), 1. - edges);
  vec3 bevel = (lip.y - lip.x) * u + (lip.w - lip.z) * v;
  float edge = min(length(bevel), 1.) * nearField;
  vec3 curved = normalize(n + .8 * bevel);
  float fine = 1. - smoothstep(.009, .065, max(footprint.x, footprint.y));
  if (daytime && kind != 4.) {
    // Project the moving cloud layer down the sun vector so a shadow crosses
    // roofs, walls and paving continuously. Leave the indirect sky light intact.
    float cover = cloudCover(p, key);
    #ifdef TRACED
      direct *= vec3(1.55, 1.32, 1.05);
    #endif
    col -= direct * cover * vec3(.65, .58, .46);
    direct *= 1. - .65 * cover;
  }
  float brightness = max(col.r, max(col.g, col.b));
  if (kind == 4.) {
    // Luminous paper. Preserve the painted ribs and give the bloom pass a bright core.
    return col * (daytime ? 1.05 : 1.85) * (1. - .13 * edge);
  }
  if (nearField <= 0.) return col;
  float grit = grainAt(uv * 38.) - .5;
  float gloss = .06;
  if (kind == 1.) {
    float knot = grainAt(uv * vec2(2., 5.));
    float rings = grainAt(vec2(uv.x * 3., uv.y * 90. + knot * 5.));
    col *= 1. + (.23 * (rings - .5) + .08 * grit) * fine + .06 * (knot - .5) * nearField;
    gloss = .15;
  } else if (kind == 2.) {
    gloss = .46;
  } else if (kind == 3.) {
    float back = max(0., dot(-eye, key));
    if (daytime) col *= 1. + nearField * back * back * vec3(.58, .46, .08);
  } else if (kind == 5.) {
    // A brushed surface with a broad sky reflection along its rounded rim.
    float sky = smoothstep(-.18, .24, reflect(-eye, curved).y);
    col *= 1. + nearField * (.23 * (sky - .5) + .08 * fine * (grainAt(uv * vec2(3., 125.)) - .5));
    gloss = .82;
  } else if (kind == 6.) {
    float sparkle = smoothstep(.93, 1., hashCell(floor(uv * 48.)));
    float flash = .5 + .5 * sin(dot(eye, vec3(31., 48., 13.)) + 20. * grit);
    col += direct * sparkle * flash * fine * .9;
    col *= mix(vec3(1.), vec3(.83, .94, 1.09), edge);
    gloss = .22;
  } else {
    col *= 1. + .14 * grit * fine + .072 * (grainAt(uv * 5.) - .5) * nearField;
  }
  float facing = max(dot(curved, key), 0.);
  float rim = pow(1. - clamp(dot(curved, eye), 0., 1.), 4.);
  float spec = pow(max(0., dot(reflect(-eye, curved), key)), 24. + gloss * 112.);
  float light = max(direct.r, max(direct.g, direct.b));
  vec3 tint = daytime ? vec3(1., .84, .59) : vec3(.48, .66, 1.);
  col *= 1. + edge * (.48 * dot(bevel, key) + .12);
  col += nearField * (tint * min(light, 1.) * spec * (gloss + .28 * edge) * facing
       + vec3(.76, .85, 1.) * min(brightness, .7) * (gloss * rim + .14 * edge));
  #ifdef LAMPLIGHT
    vec4 lamp = lampsAt(p + n * .45);
    vec3 incoming = lamp.rgb - 128./255.;
    float strength = length(incoming);
    vec3 direction = incoming / max(strength, .001);
    float shine = pow(max(0., dot(reflect(-eye, curved), direction)), 12. + gloss * 58.);
    // Suppress leakage where the baked surface itself is in deep shadow.
    float lit = smoothstep(.003, .05, brightness);
    float warm = lit * nearField * min(lamp.a, strength * 3.);
    col += vec3(1., .52, .17) * warm * ((gloss + .26 * edge) * shine + .08 * edge + .035 * rim);
  #endif
  #ifdef RAIN
    if (n.y > .95 && p.y + .08 >= texture2D(roof, p.xz / fieldSize + .5).r) {
      float pool = smoothstep(.28, .73, grainAt(uv * .81) + .15 * grit * fine);
      col *= .81 + .06 * pool;
      if (reflected && abs(p.y) < .06) {
        vec4 projected = streetProjection * vec4(p, 1.);
        vec2 st = .5 + .5 * projected.xy / projected.w;
        // Small expanding rings disturb the image of the lanterns.
        vec2 cell = uv * 2.4;
        float t = fract(drift * 1.25 + hashCell(floor(cell)));
        vec2 delta = fract(cell) - .5;
        float ring = (1. - smoothstep(.0, .06, abs(length(delta) - t * .46))) * (1. - t);
        st += .018 * delta * ring + vec2(.001, .008) * grit;
        vec3 image = texture2D(puddles, clamp(st, .001, .999)).rgb;
        float border = min(min(st.x, st.y), min(1. - st.x, 1. - st.y));
        float coat = (.07 + .34 * pool + .35 * rim) * smoothstep(0., .07, border);
        col = mix(col, image, coat * nearField);
      }
    }
  #endif
  return col;
}
#endif`;

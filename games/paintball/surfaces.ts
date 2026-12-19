import { BufferAttribute, DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, type DirectionalLight, type Mesh, type Scene, type ShaderMaterial } from 'three';
import { LAMP_GRID, lamplight, type Lamplight } from './lamplight.ts';
import { CLOUDS, Weather } from './weather.ts';
import { Rain } from './rain.ts';
import { MovingShadows } from './moving-shadows.ts';
import type { World } from './world.ts';

const NOISE_SIZE = 128;
let sharedNoise: DataTexture | undefined;

function cellHash(x: number, y: number) {
  let ax = (x * 0.1031) % 1; if (ax < 0) ax += 1;
  let ay = (y * 0.1030) % 1; if (ay < 0) ay += 1;
  let az = (x * 0.0973) % 1; if (az < 0) az += 1;
  const d = ax * (ay + 33.33) + ay * (az + 33.33) + az * (ax + 33.33);
  ax += d; ay += d; az += d;
  const v = ((ax + ay) * az) % 1;
  return v < 0 ? v + 1 : v;
}

/** Shared tileable value-noise texture for hardware-interpolated surface grain. */
function noiseTexture() {
  if (sharedNoise) return sharedNoise;
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const i = (y * NOISE_SIZE + x) * 4;
      data[i] = Math.round(cellHash(x, y) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new DataTexture(data, NOISE_SIZE, NOISE_SIZE, RGBAFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return (sharedNoise = tex);
}

/** Map resources that live only while Ultra is selected. The daytime material
 * may be replaced while the map is open, when its traced lighting finishes loading. */
export class Surfaces {
  readonly weather: Weather;
  readonly lamps?: Lamplight;
  readonly rain?: Rain;
  readonly shadows?: MovingShadows;
  private noise = { value: noiseTexture() };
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
    if (!night && movers.length) this.shadows = new MovingShadows(sun, movers);
  }
  apply(material: ShaderMaterial, meshes: Mesh[]) {
    if (this.active.has(material)) return;
    this.active.add(material);
    material.defines.FINISH = 1;
    material.uniforms.grainMap = this.noise;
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
      material.uniforms.movingBounds = this.shadows.bounds;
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
      delete material.uniforms.grainMap;
      delete material.uniforms.weatherMap;
      delete material.uniforms.movingShadow;
      delete material.uniforms.movingBounds;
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
flat varying vec3 vFace;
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
uniform float finishOn;
uniform sampler2D grainMap;
#ifdef MOVING_SHADOW
uniform highp sampler2DShadow movingShadow;
uniform vec4 movingBounds;
float movingShade(vec3 pos) {
  if (pos.x < movingBounds.x || pos.x > movingBounds.z || pos.y < movingBounds.y || pos.y > movingBounds.w) return 1.0;
  return texture(movingShadow, vec3(pos.xy, pos.z - .0002));
}
#endif
#ifdef LAMPLIGHT
${LAMP_GRID}
#endif
#ifndef GROUND_TEX
varying vec4 vEdge;
flat varying float vFinish;
flat varying vec3 vFace;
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
  return texture2D(grainMap, (p + 0.5) * ${(1 / NOISE_SIZE).toFixed(7)}).r;
}

vec3 finishSurface(vec3 col, vec3 p, vec3 direct, vec3 key, bool daytime) {
  vec3 eye = cameraPosition - p;
  float dist = length(eye);
  eye /= max(.001, dist);
  float nearField = 1. - smoothstep(14., 48., dist);
  #ifdef GROUND_TEX
    vec2 uv = p.xz;
    vec2 footprint = max(fwidth(uv), vec2(.0001));
    float fine = 1. - smoothstep(.009, .065, max(footprint.x, footprint.y));
    float light = max(direct.r, max(direct.g, direct.b));
    if (daytime && light > .001) {
      float cover = cloudCover(p, key);
      #ifdef TRACED
        direct *= vec3(1.55, 1.32, 1.05);
      #endif
      col -= direct * cover * vec3(.65, .58, .46);
      direct *= 1. - .65 * cover;
      light = max(direct.r, max(direct.g, direct.b));
    }
    if (nearField <= 0.) return col;
    float brightness = max(col.r, max(col.g, col.b));
    float grit = fine > 0. ? grainAt(uv * 38.) - .5 : 0.;
    col *= 1. + .14 * grit * fine + .072 * (grainAt(uv * 5.) - .5) * nearField;
    float facing = max(key.y, 0.);
    float r1 = 1. - clamp(eye.y, 0., 1.);
    float r2 = r1 * r1;
    float rim = r2 * r2;
    vec3 refl = vec3(-eye.x, eye.y, -eye.z);
    float spec = (facing > 0. && light > .001) ? pow(max(0., dot(refl, key)), 30.72) : 0.;
    vec3 tint = daytime ? vec3(1., .84, .59) : vec3(.48, .66, 1.);
    col += nearField * (tint * min(light, 1.) * spec * .06 * facing
         + vec3(.76, .85, 1.) * min(brightness, .7) * (.06 * rim));
    #ifdef LAMPLIGHT
      if (brightness > .003) {
        vec4 lamp = lampsAt(p + vec3(0., .45, 0.));
        if (lamp.a > .004) {
          vec3 incoming = lamp.rgb - 128./255.;
          float strength = length(incoming);
          vec3 direction = incoming / max(strength, .001);
          float shine = pow(max(0., dot(refl, direction)), 15.48);
          float lit = smoothstep(.003, .05, brightness);
          float warm = lit * nearField * min(lamp.a, strength * 3.);
          col += vec3(1., .52, .17) * warm * (.06 * shine + .035 * rim);
        }
      }
    #endif
    #ifdef RAIN
      if (p.y + .08 >= texture2D(roof, p.xz / fieldSize + .5).r) {
        float pool = smoothstep(.28, .73, grainAt(uv * .81) + .15 * grit * fine);
        col *= .81 + .06 * pool;
        if (reflected && abs(p.y) < .06) {
          vec4 projected = streetProjection * vec4(p, 1.);
          vec2 st = .5 + .5 * projected.xy / projected.w;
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
  #else
    vec3 n = vFace;
    float kind = vFinish;
    vec4 edges = vEdge;
    vec3 u = abs(n.x) > .5 ? vec3(0,0,1) : vec3(1,0,0);
    vec3 v = abs(n.y) > .5 ? vec3(0,0,1) : vec3(0,1,0);
    vec2 uv = vec2(dot(p,u), dot(p,v));
    // A narrow band in world units with a one-pixel minimum. Split faces have no interior seams.
    vec2 footprint = max(fwidth(uv), vec2(.0001));
    vec4 edgeFw = fwidth(edges);
    float light = max(direct.r, max(direct.g, direct.b));
    if (daytime && kind != 4. && light > .001) {
      // Project the moving cloud layer down the sun vector so a shadow crosses
      // roofs, walls and paving continuously. Leave the indirect sky light intact.
      float cover = cloudCover(p, key);
      #ifdef TRACED
        direct *= vec3(1.55, 1.32, 1.05);
      #endif
      col -= direct * cover * vec3(.65, .58, .46);
      direct *= 1. - .65 * cover;
      light = max(direct.r, max(direct.g, direct.b));
    }
    if (kind == 4.) {
      // Luminous paper. Preserve the painted ribs and give the bloom pass a bright core.
      vec4 width = max(edgeFw * (vec2(.026) / footprint + .7).xxyy, vec4(.0001));
      vec4 dEdge = 1. - edges;
      float edge = 0.;
      if (any(lessThan(dEdge, width))) {
        vec4 lip = 1. - smoothstep(vec4(0.), width, dEdge);
        vec3 bevel = (lip.y - lip.x) * u + (lip.w - lip.z) * v;
        edge = min(length(bevel), 1.) * nearField;
      }
      return col * (daytime ? 1.05 : 1.85) * (1. - .13 * edge);
    }
    if (nearField <= 0.) return col;
    vec4 width = max(edgeFw * (vec2(.026) / footprint + .7).xxyy, vec4(.0001));
    vec4 dEdge = 1. - edges;
    vec3 bevel = vec3(0.);
    float edge = 0.;
    vec3 curved = n;
    if (any(lessThan(dEdge, width))) {
      vec4 lip = 1. - smoothstep(vec4(0.), width, dEdge);
      bevel = (lip.y - lip.x) * u + (lip.w - lip.z) * v;
      edge = min(length(bevel), 1.) * nearField;
      curved = normalize(n + .8 * bevel);
    }
    float fine = 1. - smoothstep(.009, .065, max(footprint.x, footprint.y));
    float brightness = max(col.r, max(col.g, col.b));
    vec3 refl = reflect(-eye, curved);
    float grit = 0.;
    float gloss = .06;
    if (kind == 1.) {
      float knot = grainAt(uv * vec2(2., 5.));
      if (fine > 0.) {
        grit = grainAt(uv * 38.) - .5;
        float rings = grainAt(vec2(uv.x * 3., uv.y * 90. + knot * 5.));
        col *= 1. + (.23 * (rings - .5) + .08 * grit) * fine + .06 * (knot - .5) * nearField;
      } else {
        col *= 1. + .06 * (knot - .5) * nearField;
      }
      gloss = .15;
    } else if (kind == 2.) {
      gloss = .46;
    } else if (kind == 3.) {
      float back = max(0., dot(-eye, key));
      if (daytime) col *= 1. + nearField * back * back * vec3(.58, .46, .08);
    } else if (kind == 5.) {
      // A brushed surface with a broad sky reflection along its rounded rim.
      float sky = smoothstep(-.18, .24, refl.y);
      float brush = fine > 0. ? .08 * fine * (grainAt(uv * vec2(3., 125.)) - .5) : 0.;
      col *= 1. + nearField * (.23 * (sky - .5) + brush);
      gloss = .82;
    } else if (kind == 6.) {
      if (fine > 0.) {
        grit = grainAt(uv * 38.) - .5;
        float sparkle = smoothstep(.93, 1., hashCell(floor(uv * 48.)));
        float flash = .5 + .5 * sin(dot(eye, vec3(31., 48., 13.)) + 20. * grit);
        col += direct * sparkle * flash * fine * .9;
      }
      col *= mix(vec3(1.), vec3(.83, .94, 1.09), edge);
      gloss = .22;
    } else {
      if (fine > 0.) grit = grainAt(uv * 38.) - .5;
      col *= 1. + .14 * grit * fine + .072 * (grainAt(uv * 5.) - .5) * nearField;
    }
    float facing = max(dot(curved, key), 0.);
    float r1 = 1. - clamp(dot(curved, eye), 0., 1.);
    float r2 = r1 * r1;
    float rim = r2 * r2;
    float spec = (facing > 0. && light > .001) ? pow(max(0., dot(refl, key)), 24. + gloss * 112.) : 0.;
    vec3 tint = daytime ? vec3(1., .84, .59) : vec3(.48, .66, 1.);
    col *= 1. + edge * (.48 * dot(bevel, key) + .12);
    col += nearField * (tint * min(light, 1.) * spec * (gloss + .28 * edge) * facing
         + vec3(.76, .85, 1.) * min(brightness, .7) * (gloss * rim + .14 * edge));
    #ifdef LAMPLIGHT
      if (brightness > .003) {
        vec4 lamp = lampsAt(p + n * .45);
        if (lamp.a > .004) {
          vec3 incoming = lamp.rgb - 128./255.;
          float strength = length(incoming);
          vec3 direction = incoming / max(strength, .001);
          float shine = pow(max(0., dot(refl, direction)), 12. + gloss * 58.);
          // Suppress leakage where the baked surface itself is in deep shadow.
          float lit = smoothstep(.003, .05, brightness);
          float warm = lit * nearField * min(lamp.a, strength * 3.);
          col += vec3(1., .52, .17) * warm * ((gloss + .26 * edge) * shine + .08 * edge + .035 * rim);
        }
      }
    #endif
    #ifdef RAIN
      if (n.y > .95 && p.y + .08 >= texture2D(roof, p.xz / fieldSize + .5).r) {
        if (fine > 0. && grit == 0.) grit = grainAt(uv * 38.) - .5;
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
  #endif
}
#endif`;

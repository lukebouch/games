import { DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, type DirectionalLight, type Mesh, type Scene, type ShaderMaterial } from 'three';
import { LAMP_GRID, lamplight, type Lamplight } from './lamplight.ts';
import { Weather } from './weather.ts';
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
  apply(material: ShaderMaterial) {
    if (this.active.has(material)) return;
    this.active.add(material);
    material.defines.FINISH = 1;
    material.uniforms.grainMap = this.noise;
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
    material.needsUpdate = true;
  }
  dispose() {
    for (const material of this.active) {
      for (const key of ['FINISH', 'RAIN', 'LAMPLIGHT', 'MOVING_SHADOW']) delete material.defines[key];
      for (const uniforms of [this.lamps, this.rain?.uniforms]) {
        if (uniforms) for (const key of Object.keys(uniforms)) delete material.uniforms[key];
      }
      delete material.uniforms.grainMap;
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
#ifdef FIELD
uniform float finishOn;
#ifdef FINISH
uniform sampler2D grainMap;
#endif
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
uniform float drift;
uniform sampler2D roof, puddles;
uniform vec2 fieldSize;
uniform mat4 streetProjection;
uniform bool reflected;
#endif

#ifdef FINISH
float hashCell(vec2 p) {
  vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
float grainAt(vec2 p) {
  return texture2D(grainMap, (p + 0.5) * ${(1 / NOISE_SIZE).toFixed(7)}).r;
}
#endif

// Keep the colour fields quiet. Most of the material cue is the way the light
// turns over the lip of a block, so even the smaller presets get that contour.
vec3 finishSurface(vec3 col, vec3 p, vec3 direct, vec3 key, bool daytime) {
  vec3 eye = cameraPosition - p;
  float dist = length(eye);
  eye /= max(.001, dist);
  float nearField = 1. - smoothstep(16., 52., dist);
  #ifdef GROUND_TEX
    vec3 n = vec3(0., 1., 0.);
    vec2 uv = p.xz;
    vec2 footprint = max(fwidth(uv), vec2(.0001));
    float kind = 0.;
    vec3 bevel = vec3(0.);
  #else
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
  #endif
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
  #ifdef FINISH
    float fine = 1. - smoothstep(.009, .065, max(footprint.x, footprint.y));
    if (kind == 1.) {
      float knot = grainAt(uv * vec2(1., 3.));
      float rings = grainAt(vec2(uv.x * 1.8, uv.y * 32. + knot * 2.));
      col *= 1. + .12 * (rings - .5) * fine + .045 * (knot - .5) * nearField;
    } else if (kind == 5.) {
      col *= 1. + .05 * fine * (grainAt(uv * vec2(3., 78.)) - .5);
    } else if (kind == 6.) {
      float sparkle = smoothstep(.96, 1., hashCell(floor(uv * 38.)));
      float flash = .5 + .5 * sin(dot(eye, vec3(31., 48., 13.)) + 20. * grainAt(uv * 38.));
      col += direct * sparkle * flash * fine * .8;
      col *= mix(vec3(1.), vec3(.83, .94, 1.09), edge);
    } else if (kind == 0.) {
      col *= 1. + .06 * (grainAt(uv * 29.) - .5) * fine + .036 * (grainAt(uv * 4.) - .5) * nearField;
    }
  #endif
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
      float grit = grainAt(uv * 38.) - .5;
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

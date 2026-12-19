import { DepthTexture, type DirectionalLight, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Matrix4, type PerspectiveCamera, type Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { CLOUDS, type Weather } from './weather.ts';
import { LAMP_GRID, type Lamplight } from './lamplight.ts';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FULLSCREEN_VERT = `
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Extract highlights before reducing the image, so a tiny lamp keeps its colour against a dark sky.
 * Four successive low passes give a bright core and a much wider, faint halo. Store a quarter of
 * the radiance in byte targets, even when the scene itself can be drawn in half floats. */
class Bloom {
  private layers = Array.from({ length: 4 }, () => new WebGLRenderTarget(1, 1, { depthBuffer: false }));
  private down = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { source: { value: this.layers[0].texture }, first: { value: true }, threshold: { value: 0 } },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D source;
uniform float threshold;
uniform bool first;

vec3 tap(vec2 uv) {
  vec3 c = texture2D(source, uv).rgb;
  if (!first) return c;
  float peak = max(c.r, max(c.g, c.b));
  return min(c * 0.25, vec3(1.0)) * smoothstep(threshold * 0.65, threshold * 1.35, peak);
}
void main() {
  vec2 d = (first ? 0.5 : 1.25) / vec2(textureSize(source, 0));
  vec3 light = tap(coord + d) + tap(coord - d) + tap(coord + vec2(d.x, -d.y)) + tap(coord + vec2(-d.x, d.y));
  // A centre tap between the four bilinear samples keeps broad glows from splitting into copies.
  gl_FragColor = vec4(first ? light * 0.25 : light * 0.2 + tap(coord) * 0.2, 1.0);
}`,
  });
  private quad = new FullScreenQuad(this.down);

  constructor(material: ShaderMaterial, night: boolean) {
    this.down.uniforms.threshold.value = night ? 0.52 : 1.05;
    this.layers.forEach((layer, i) => { material.uniforms['bloom' + i] = { value: layer.texture }; });
  }
  draw(gl: WebGLRenderer, source: WebGLRenderTarget) {
    const u = this.down.uniforms;
    for (const layer of this.layers) {
      u.first.value = layer === this.layers[0];
      u.source.value = source.texture;
      layer.setSize(Math.max(1, source.width >> 1), Math.max(1, source.height >> 1));
      gl.setRenderTarget(layer);
      this.quad.render(gl);
      source = layer;
    }
  }
  dispose() {
    this.down.dispose();
    this.quad.dispose();
    for (const layer of this.layers) layer.dispose();
  }
}

/** Small-scale occlusion for the feet of props, wall seams and moving objects, plus sun scatter.
 * Runs SSAO and sun scatter at reduced resolution and upsamples onto the full frame.
 * Draw hands separately afterwards so the marker cannot darken the field. */
export class ContactShading {
  private target = new WebGLRenderTarget(1, 1, { samples: 0, colorSpace: SRGBColorSpace, depthTexture: new DepthTexture(1, 1) });
  private half = new WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  private halfPixel = new Vector2();
  private unproj = new Vector4();
  private toSun = new Matrix4();
  private sunDir = new Vector3();

  private bloom?: Bloom;
  private configured = false;

  private aoMaterial = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      frame: { value: this.target.texture }, depths: { value: this.target.depthTexture },
      shadow: { value: null }, toSun: { value: this.toSun }, sunDir: { value: this.sunDir },
      halfPixel: { value: this.halfPixel }, unproj: { value: this.unproj },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D depths, frame;
uniform mat4 toSun;
#ifdef ULTRA
uniform mat4 eyeToWorld;
uniform vec3 lightDir;
uniform sampler2D groundAir;
${CLOUDS}
// The banks roll more slowly than the clouds. Their tops break up into wisps.
// Measure from the local surface so deep tunnels never fill with valley mist.
float mistAt(vec3 p) {
  vec2 uv = .5 + p.xz / vec2(textureSize(groundAir, 0));
  if (any(lessThan(uv, vec2(0.))) || any(greaterThanEqual(uv, vec2(1.)))) return 0.;
  vec2 land = textureLod(groundAir, uv, 0.).rg;
  float h = p.y - land.x;
  if (h < 0. || h > 4. || land.y <= 0.) return 0.;
  vec2 flow = (p.xz - drift * vec2(.84, .3)) / 155.;
  vec2 shape = textureLod(weatherMap, flow + vec2(.02, -.035) * h, 0.).rg;
  float bank = smoothstep(.4, .7, dot(shape, vec2(.72, .28)));
  float top = .5 + land.y * 1.45 + 1.95 * bank;
  return land.y * bank * (1. - smoothstep(.24 * top, top, h));
}
#endif
#ifdef NIGHT
${LAMP_GRID}
#endif
uniform vec3 sunDir;
uniform highp sampler2DShadow shadow;
uniform vec2 halfPixel;
uniform vec4 unproj;

float viewZ(float d) {
  return -unproj.w / (unproj.z + (d * 2.0 - 1.0));
}
vec3 pointAt(vec2 uv, float d) {
  float z = viewZ(d);
  return vec3((uv * 2.0 - 1.0) * (-z) * unproj.xy, z);
}
vec3 point(vec2 uv) {
  // Position and depth must refer to the very same full-resolution pixel. Rounding
  // only the depth fetch makes the ground look corrugated at grazing angles.
  vec2 size = vec2(textureSize(depths, 0));
  uv = (floor(uv * size) + .5) / size;
  return pointAt(uv, texture2D(depths, uv).x);
}
float shade(vec3 p, float phase, out vec3 bounce) {
  bounce = vec3(0.0);
  if (p.z < -110.0) return 1.0;
  #ifdef ULTRA
    // Use the closer neighbour on each axis to avoid inventing slopes at silhouettes.
    vec3 left = p - point(coord - vec2(halfPixel.x, 0.0));
    vec3 right = point(coord + vec2(halfPixel.x, 0.0)) - p;
    vec3 down = p - point(coord - vec2(0.0, halfPixel.y));
    vec3 up = point(coord + vec2(0.0, halfPixel.y)) - p;
    vec3 n = normalize(cross(abs(left.z) < abs(right.z) ? left : right, abs(down.z) < abs(up.z) ? down : up));
    const int taps = 14;
    float scale = min(44.0, 0.85 / (-p.z * unproj.y * halfPixel.y));
  #else
    vec3 n = normalize(cross(dFdx(p), dFdy(p)));
    const int taps = 6;
    float scale = min(20.0, 0.85 / (-p.z * unproj.y * halfPixel.y));
  #endif
  float sum = 0.0;
  // A spiral at reduced resolution. Round to texel centres to avoid false slopes on flats.
  float angle = phase * 0.74;
  vec2 ray = vec2(cos(angle), sin(angle));
  for (int i = 0; i < taps; i++) {
    float t = (float(i) + 0.5) * (1.0 / float(taps));
    vec2 uv = coord + round(ray * (1.0 + scale * t * t)) * halfPixel;
    vec3 d = point(uv) - p;
    float r = length(d);
    float facing = dot(n, d) / max(r, 0.0001);
    sum += max(0.0, facing - 0.06) * (1.0 - smoothstep(0.1, 1.65, r));
    #ifdef ULTRA
      // Reuse the occlusion rays for one diffuse bounce. Only nearby, visible surfaces
      // in front of the receiver count. A bright splat on a wall tints the floor below it.
      float weight = max(0.0, facing - 0.025) * (1.0 - smoothstep(0.08, 1.15, r));
      bounce += weight * min(texture2D(frame, uv).rgb, vec3(1.5));
    #endif
    ray = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * ray;
  }
  float fade = 1.0 - smoothstep(45.0, 110.0, -p.z);
  bounce *= fade * (1.55 / float(taps));
  return 1.0 - min(0.63, sum * (2.142 / float(taps))) * fade;
}
void main() {
  vec3 p = point(coord);
  float phase = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  vec3 bounce;
  float ao = shade(p, phase, bounce);
  #ifdef ULTRA
    // Integrate haze and shafts together in the reduced-resolution lighting pass.
    // Only sample the air in front of the first surface. Cap extinction so it
    // never hides a distant player, even when looking along the lake.
    const int steps = 24;
    #ifdef NIGHT
      float reach = min(36., length(p));
    #else
      float reach = min(72., length(p));
    #endif
    vec3 direction = normalize(p);
    vec3 origin = eyeToWorld[3].xyz;
    vec3 ray = mat3(eyeToWorld) * direction;
    vec3 illumination = vec3(0.);
    float fog = 0.;
    #ifndef NIGHT
      float forward = max(0., dot(direction, sunDir));
      float scatter = .00055 + .006 * pow(forward, 5.);
    #endif
    for (int i = 0; i < steps; i++) {
      float d = reach * ((float(i) + phase) / float(steps));
      vec3 at = origin + ray * d;
      float density = mistAt(at) * smoothstep(3., 10., d);
      fog += density;
      #ifdef NIGHT
        illumination += lampsAt(at).a * (1. - .65 * d / 36.) * (.00735 + .012 * density) * vec3(1., .75, .42);
      #else
        vec3 sc = toSun[3].xyz + mat3(toSun) * direction * d;
        float lit = texture(shadow, sc) * (1. - .88 * cloudCover(at, lightDir));
        illumination += lit * (scatter + .009 * density) * vec3(1., .81, .51);
      #endif
    }
    float stride = reach / float(steps);
    float opacity = .24 * (1. - exp(-fog * stride * .105));
    #ifdef NIGHT
      vec3 haze = vec3(.045, .072, .135);
    #else
      vec3 haze = vec3(.64, .78, .9);
    #endif
    vec3 air = haze * opacity + min(illumination * stride, vec3(.18));
    gl_FragColor = vec4(ao * (1. - opacity), bounce * 2. + air / .23);
  #else
    // Sample the cached sunlight along the first few metres of the line of sight.
    float lenP = length(p);
    vec3 direction = p / max(lenP, 0.0001);
    const int steps = 4;
    float reach = min(30.0, lenP);
    float forward = max(0.0, dot(direction, sunDir));
    float f2 = forward * forward;
    float scatter = 0.000024 + 0.00066 * (f2 * f2 * forward);
    float glow = 0.0;
    if (reach * scatter > 0.0002) {
      vec3 start = toSun[3].xyz;
      vec3 delta = mat3(toSun) * direction * reach;
      float lit = 0.0;
      for (int i = 0; i < steps; i++) {
        vec3 pos = start + delta * ((float(i) + phase) / float(steps));
        lit += texture(shadow, pos);
      }
      glow = min(1.0, reach * lit * scatter * (32.0 / float(steps)));
    }
    gl_FragColor = vec4(ao, glow, 0.0, 1.0);
  #endif
}`,
  });

  private compositeMaterial = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      frame: { value: this.target.texture },
      aoMap: { value: this.half.texture },
      depths: { value: this.target.depthTexture }, halfPixel: { value: this.halfPixel }, unproj: { value: this.unproj },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D frame, aoMap;
#ifdef ULTRA
uniform sampler2D bloom0, bloom1, bloom2, bloom3, depths;
uniform vec2 halfPixel;
uniform vec4 unproj;

float distanceAt(vec2 uv) {
  return unproj.w / (unproj.z + 2.0 * texture2D(depths, uv).x - 1.0);
}
// Interpolate only between samples on the same surface. In particular, avoid dark
// fringes around a player or a bright halo from a wall leaking into the foreground.
vec4 lighting() {
  float z = distanceAt(coord);
  vec2 p = coord / halfPixel - 0.5;
  vec2 centre = floor(p + .5);
  vec4 sum = vec4(0.0);
  float weight = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 tap = centre + vec2(i % 3, i / 3) - 1.;
    vec2 uv = (tap + .5) * halfPixel;
    vec2 t = max(vec2(0.), 1. - abs(tap - p) / 1.5);
    float dz = abs(distanceAt(uv) - z) / (0.08 + 0.025 * z);
    float w = t.x * t.y / (1.0 + dz * dz);
    sum += texture2D(aoMap, uv) * w;
    weight += w;
  }
  return (sum + vec4(0.002, 0., 0., 0.)) / (weight + 0.002);
}

float luma(vec2 uv) {
  return dot(texture2D(frame, uv).rgb, vec3(.2126, .7152, .0722));
}
// Smooth stair steps along a high-contrast diagonal, leaving flat colours and
// horizontal and vertical edges sharp. Work on the field before adding light.
vec3 filtered(vec3 centre) {
  vec2 pixel = 1.0 / vec2(textureSize(frame, 0));
  float a = luma(coord - pixel), b = luma(coord + vec2(pixel.x, -pixel.y));
  float c = luma(coord + vec2(-pixel.x, pixel.y)), d = luma(coord + pixel);
  float peak = max(max(a, b), max(c, d));
  float low = min(min(a, b), min(c, d));
  if (peak - low < max(0.012, peak * 0.22)) return centre;
  vec2 edge = vec2(a + b - c - d, b + d - a - c);
  float longest = max(abs(edge.x), abs(edge.y));
  vec2 offset = pixel * edge * (0.72 / max(0.001, longest));
  float w = min(abs(edge.x), abs(edge.y)) / max(0.001, longest);
  return mix(centre, 0.5 * (texture2D(frame, coord - offset).rgb + texture2D(frame, coord + offset).rgb), 0.7 * w);
}
#endif
void main() {
  vec3 col = texture2D(frame, coord).rgb;
  #ifdef ULTRA
    vec4 light = lighting();
    col = filtered(col) * light.r;
    vec3 bloom = texture2D(bloom0, coord).rgb * .16 + texture2D(bloom1, coord).rgb * .25
               + texture2D(bloom2, coord).rgb * .3 + texture2D(bloom3, coord).rgb * .29;
    #ifdef NIGHT
      col += light.gba * .21 + bloom * .72;
    #else
      col = col * 1.055 + light.gba * .23 + bloom * .29;
    #endif
    // The shoulder lives here so the glow still sees the original lamp intensities.
    vec3 shoulder = max(vec3(0.), col - .68);
    col = min(col, vec3(.68)) + shoulder / (1. + 3.125 * shoulder);
  #else
    vec2 ag = texture2D(aoMap, coord).rg;
    col = col * ag.x * 1.055 + (ag.y * 0.25) * vec3(1.0, 0.75, 0.42);
  #endif
  vec2 edge = coord - 0.5;
  col *= 1.0 - 0.42 * dot(edge, edge);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });

  private aoQuad = new FullScreenQuad(this.aoMaterial);
  private screen = new FullScreenQuad(this.compositeMaterial);

  constructor(weather?: Weather, lamps?: Lamplight) {
    if (weather) {
      for (const m of [this.aoMaterial, this.compositeMaterial]) {
        m.defines.ULTRA = 1;
        if (lamps) m.defines.NIGHT = 1;
      }
      Object.assign(this.aoMaterial.uniforms, weather.uniforms, lamps, { eyeToWorld: { value: new Matrix4() } });
      this.bloom = new Bloom(this.compositeMaterial, !!lamps);
    }
    this.target.texture.minFilter = LinearFilter;
    this.target.texture.magFilter = LinearFilter;
  }

  draw(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, sun: DirectionalLight) {
    const { width, height } = gl.domElement;
    if (this.bloom && !this.configured) {
      // Keep the ordinary sRGB buffer on WebGL implementations with no half-float colour attachments.
      if (gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float')) {
        this.target.texture.type = HalfFloatType;
        this.target.texture.colorSpace = LinearSRGBColorSpace;
      }
      this.configured = true;
    }
    const scale = Math.min(0.5, (this.bloom ? 1024 : 640) / width);
    const hw = Math.max(1, Math.round(width * scale)), hh = Math.max(1, Math.round(height * scale));
    this.target.setSize(width, height);
    this.half.setSize(hw, hh);
    this.halfPixel.set(1 / hw, 1 / hh);
    const p = camera.projectionMatrix.elements;
    this.unproj.set(1 / p[0], 1 / p[5], p[10], p[14]);

    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, camera);

    if (this.aoMaterial.uniforms.eyeToWorld) this.aoMaterial.uniforms.eyeToWorld.value = camera.matrixWorld;
    this.toSun.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    const e = this.toSun.elements;
    this.sunDir.set(-e[2], -e[6], -e[10]).normalize();
    this.aoMaterial.uniforms.shadow.value = sun.shadow.map!.depthTexture;

    gl.setRenderTarget(this.half);
    this.aoQuad.render(gl);
    this.bloom?.draw(gl, this.target);

    gl.setRenderTarget(null);
    this.screen.render(gl);
  }
  dispose() {
    this.bloom?.dispose();
    this.target.dispose();
    this.half.dispose();
    this.aoMaterial.dispose();
    this.compositeMaterial.dispose();
    this.aoQuad.dispose();
    this.screen.dispose();
  }
}

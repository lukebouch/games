import { DepthTexture, type DirectionalLight, GLSL3, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, OrthographicCamera, type PerspectiveCamera, PlaneGeometry, RGBFormat, type Scene, ShaderMaterial, SRGBColorSpace, UnsignedInt101111Type, Vector2, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { HIGHLIGHTS } from './exposure.ts';
import { CLOUDS, type Weather } from './weather.ts';
import { LAMP_GRID, type Lamplight } from './lamplight.ts';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new PlaneGeometry(2, 2);

const FULLSCREEN_VERT = `
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FULLSCREEN_VERT_GLSL3 = `
out vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Wide bloom halo from the core already extracted in the AO MRT pass.
 * One tiny 13-tap multi-ring blur replaces a four-pass downsample chain. */
class Bloom {
  private wide = new WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  private blur = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { source: { value: null as WebGLRenderTarget['texture'] | null } },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D source;
void main() {
  vec2 texel = 1.0 / vec2(textureSize(source, 0));
  vec2 d1 = texel * 2.0;
  vec2 d2 = texel * 5.0;
  vec2 d3 = texel * 9.0;
  vec3 c = texture2D(source, coord).rgb * 0.16;
  c += (texture2D(source, coord + d1).rgb + texture2D(source, coord - d1).rgb
      + texture2D(source, coord + vec2(d1.x, -d1.y)).rgb + texture2D(source, coord + vec2(-d1.x, d1.y)).rgb) * 0.10;
  c += (texture2D(source, coord + vec2(d2.x, 0.0)).rgb + texture2D(source, coord - vec2(d2.x, 0.0)).rgb
      + texture2D(source, coord + vec2(0.0, d2.y)).rgb + texture2D(source, coord - vec2(0.0, d2.y)).rgb) * 0.065;
  c += (texture2D(source, coord + d3).rgb + texture2D(source, coord - d3).rgb
      + texture2D(source, coord + vec2(d3.x, -d3.y)).rgb + texture2D(source, coord + vec2(-d3.x, d3.y)).rgb) * 0.045;
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  private quad = new FullScreenQuad(this.blur);

  constructor(material: ShaderMaterial, core: WebGLRenderTarget['texture']) {
    this.blur.uniforms.source.value = core;
    material.uniforms.bloomCore = { value: core };
    material.uniforms.bloomWide = { value: this.wide.texture };
  }
  draw(gl: WebGLRenderer, width: number, height: number) {
    this.wide.setSize(Math.max(1, width >> 2), Math.max(1, height >> 2));
    gl.setRenderTarget(this.wide);
    gl.clear(true, false, false);
    this.quad.render(gl);
  }
  compileAsync(gl: WebGLRenderer) {
    return gl.compileAsync(new Mesh(quadGeo, this.blur), quadCamera);
  }
  dispose() {
    this.blur.dispose();
    this.quad.dispose();
    this.wide.dispose();
  }
}

/** Small-scale occlusion for the feet of props, wall seams and moving objects, plus haze and sun scatter.
 * Runs SSAO, mist/scatter and (on Ultra) bloom extraction + encoded depth in one reduced-resolution
 * MRT pass, then upsamples onto the full frame.
 * Draw hands separately afterwards so the marker cannot darken the field. */
export class ContactShading {
  private target = new WebGLRenderTarget(1, 1, { stencilBuffer: false, colorSpace: SRGBColorSpace, depthTexture: new DepthTexture(1, 1) });
  private half: WebGLRenderTarget;
  private halfPixel = new Vector2();
  private unproj = new Vector4();
  private shift = new Vector2();
  private toSun = new Matrix4();
  private sunDir = new Vector3();

  private bloom?: Bloom;
  private configured = false;

  private aoMaterial: ShaderMaterial;
  private compositeMaterial: ShaderMaterial;
  private aoQuad: FullScreenQuad;
  private screen: FullScreenQuad;

  constructor(night: boolean, weather?: Weather, lamps?: Lamplight) {
    this.half = new WebGLRenderTarget(1, 1, { count: weather ? 2 : 1, depthBuffer: false, stencilBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    this.aoMaterial = new ShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false, depthWrite: false,
      uniforms: {
        frame: { value: this.target.texture }, depths: { value: this.target.depthTexture },
        shift: { value: this.shift }, shadow: { value: null }, toSun: { value: this.toSun }, sunDir: { value: this.sunDir },
        halfPixel: { value: this.halfPixel }, unproj: { value: this.unproj },
        threshold: { value: lamps ? 0.52 : 1.05 },
      },
      vertexShader: FULLSCREEN_VERT_GLSL3,
      fragmentShader: `
in vec2 coord;
layout(location = 0) out vec4 outAO;
#ifdef ULTRA
layout(location = 1) out vec4 outBloom;
#endif
uniform sampler2D depths, frame;
uniform vec2 shift;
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
#if defined(ULTRA) && defined(NIGHT)
${LAMP_GRID}
#endif
uniform vec3 sunDir;
uniform highp sampler2DShadow shadow;
uniform vec2 halfPixel;
uniform vec4 unproj;
uniform float threshold;

float viewZ(float d) {
  return -unproj.w / (unproj.z + (d * 2.0 - 1.0));
}
vec3 pointAt(vec2 uv, float d) {
  float z = viewZ(d);
  return vec3((uv * 2.0 - 1.0 + shift) * (-z) * unproj.xy, z);
}
vec3 point(vec2 uv, vec2 depthSize, vec2 invDepthSize) {
  uv = (floor(uv * depthSize) + 0.5) * invDepthSize;
  return pointAt(uv, texture(depths, uv).x);
}
#ifdef ULTRA
vec3 bloomTap(vec2 uv) {
  vec3 c = texture(frame, uv).rgb;
  float peak = max(c.r, max(c.g, c.b));
  return min(c * 0.25, vec3(1.0)) * smoothstep(threshold * 0.65, threshold * 1.35, peak);
}
#endif
float shade(vec3 p, float phase, vec2 depthSize, vec2 invDepthSize, out vec3 bounce) {
  bounce = vec3(0.0);
  if (p.z < -85.0) return 1.0;
  // At a silhouette the other pixel in a derivative pair may be on an
  // entirely different surface. Use the nearer neighbour along each axis.
  vec3 dx = point(coord + vec2(halfPixel.x, 0.), depthSize, invDepthSize) - p;
  vec3 dy = point(coord + vec2(0., halfPixel.y), depthSize, invDepthSize) - p;
  vec3 left = p - point(coord - vec2(halfPixel.x, 0.), depthSize, invDepthSize);
  vec3 down = p - point(coord - vec2(0., halfPixel.y), depthSize, invDepthSize);
  if (abs(left.z) < abs(dx.z)) dx = left;
  if (abs(down.z) < abs(dy.z)) dy = down;
  vec3 n = normalize(cross(dx, dy));
  const int taps = 10;
  float pixel = -2.0 * p.z * unproj.y * halfPixel.y;
  // A foreground silhouette can be metres from the floor behind it. Limit
  // contact to the world-space footprint of the search, even up close.
  float reach = min(0.6, 18.0 * pixel);
  float scale = reach / pixel;
  float sum = 0.0;
  float angle = .23 + phase * .4;
  vec2 ray = vec2(cos(angle), sin(angle));
  for (int i = 0; i < taps; i++) {
    float t = (float(i) + 0.5) * (1.0 / float(taps));
    vec2 uv = coord + ray * (1.0 + scale * t * t) * halfPixel;
    vec3 d = point(uv, depthSize, invDepthSize) - p;
    float r = length(d);
    float facing = dot(n, d) / max(r, 0.0001);
    float contact = 1.0 - smoothstep(0.0, reach, r);
    sum += max(0.0, facing - 0.06) * contact;
    #ifdef ULTRA
      float weight = max(0.0, facing - 0.025) * contact;
      if (weight > 0.01) bounce += weight * min(texture(frame, uv).rgb, vec3(1.5));
    #endif
    ray = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * ray;
  }
  float fade = 1.0 - smoothstep(38.0, 85.0, -p.z);
  bounce *= fade * (1.18 / float(taps));
  return 1.0 - min(0.67, sum * (2.47 / float(taps))) * fade;
}
void main() {
  vec2 depthSize = vec2(textureSize(depths, 0));
  vec2 invDepthSize = 1.0 / depthSize;
  vec3 p = point(coord, depthSize, invDepthSize);
  float phase = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  vec3 bounce;
  float ao = shade(p, phase, depthSize, invDepthSize, bounce);
  float code = 1. / (1. + max(0., -p.z) * .12);
  #ifdef ULTRA
    // Integrate haze and shafts together in the reduced-resolution lighting pass.
    // Only sample the air in front of the first surface. Cap extinction so it
    // never hides a distant player, even when looking along the lake.
    const int steps = 10;
    float lenP = length(p);
    #ifdef NIGHT
      float reach = min(36., lenP);
    #else
      float reach = min(72., lenP);
    #endif
    vec3 direction = p / max(lenP, 0.0001);
    vec3 origin = eyeToWorld[3].xyz;
    vec3 ray = mat3(eyeToWorld) * direction;
    vec3 illumination = vec3(0.);
    float fog = 0.;
    #ifndef NIGHT
      float forward = max(0., dot(direction, sunDir));
      float f2 = forward * forward;
      float scatter = .00055 + .006 * (f2 * f2 * forward);
      vec3 sunStart = toSun[3].xyz;
      vec3 sunStep = mat3(toSun) * direction;
    #endif
    for (int i = 0; i < steps; i++) {
      float d = reach * ((float(i) + phase) / float(steps));
      vec3 at = origin + ray * d;
      float density = mistAt(at) * smoothstep(3., 10., d);
      fog += density;
      #ifdef NIGHT
        illumination += lampsAt(at).a * (1. - .65 * d / 36.) * (.00735 + .012 * density) * vec3(1., .75, .42);
      #else
        vec3 sc = sunStart + sunStep * d;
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
    outAO = vec4(ao * (1. - opacity), bounce * 2. + air / .23);
    vec2 bd = halfPixel * 0.6;
    vec3 bc = (bloomTap(coord + bd) + bloomTap(coord - bd)
             + bloomTap(coord + vec2(bd.x, -bd.y)) + bloomTap(coord + vec2(-bd.x, bd.y))) * 0.25;
    // Pack reciprocal linear depth in alpha so the composite pass avoids 4 full-res depth reads.
    outBloom = vec4(bc, code);
  #elif defined(NIGHT)
    // The smaller tiers can borrow the shaft channel for a warm pool of
    // light around the brightest visible lanterns, without an HDR buffer.
    float light = 0.;
    vec2 d = vec2(.65, .15);
    for (int i = 0; i < 8; i++) {
      vec3 c = texture(frame, coord + d * halfPixel * (1. + .58 * float(i))).rgb;
      light += smoothstep(.43, .94, dot(c, vec3(.65, .32, .03)));
      d = mat2(-.73737, .67549, -.67549, -.73737) * d;
    }
    outAO = vec4(ao, light * .125, 0., code);
  #else
    float lenP = length(p);
    vec3 direction = p / max(lenP, 0.0001);
    const int steps = 4;
    float reach = min(30.0, lenP);
    float forward = max(0.0, dot(direction, sunDir));
    float f2 = forward * forward;
    float scatter = 0.000024 + 0.00066 * (f2 * f2 * forward);
    float glow = 0.0;
    if (reach * scatter > 0.0012) {
      vec3 start = toSun[3].xyz;
      vec3 delta = mat3(toSun) * direction * reach;
      float lit = 0.0;
      for (int i = 0; i < steps; i++) {
        vec3 pos = start + delta * ((float(i) + phase) / float(steps));
        lit += texture(shadow, pos);
      }
      glow = min(1.0, reach * lit * scatter * (32.0 / float(steps)));
    }
    outAO = vec4(ao, glow, 0., code);
  #endif
}`,
    });

    this.compositeMaterial = new ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        frame: { value: this.target.texture },
        aoMap: { value: this.half.textures[0] },
        focus: { value: 0 },
        depths: { value: this.target.depthTexture }, halfPixel: { value: this.halfPixel }, unproj: { value: this.unproj },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: `
varying vec2 coord;
uniform sampler2D frame, aoMap;
uniform float focus;
${HIGHLIGHTS}
uniform sampler2D depths;
uniform vec2 halfPixel;
uniform vec4 unproj;
#ifdef ULTRA
uniform sampler2D bloomCore, bloomWide;
#endif

// Bilinear taps at half resolution soften contact shadows on flat surfaces.
// Compare reciprocal depths so near rails don't throw a halo onto distant hills.
vec4 neighbour(vec2 uv, float code, inout float weight) {
  vec4 value = texture2D(aoMap, uv);
  #ifdef ULTRA
    float depth = texture2D(bloomCore, uv).a;
  #else
    float depth = value.a;
  #endif
  float delta = (depth - code) * 52.;
  float w = 1. / (1. + delta * delta);
  weight += w;
  return value * w;
}
vec4 lighting(float z) {
  float code = 1. / (1. + max(0., z) * .12);
  float weight = .01;
  vec4 sum = vec4(.01, 0., 0., 0.);
  vec2 d = halfPixel * .68;
  sum += neighbour(coord + d, code, weight);
  sum += neighbour(coord - d, code, weight);
  sum += neighbour(coord + vec2(-d.x, d.y), code, weight);
  sum += neighbour(coord + vec2(d.x, -d.y), code, weight);
  sum += neighbour(coord, code, weight);
  return sum / weight;
}

// Fade in a small cross filter on high-contrast edges. A hard derivative cutoff
// switches on and off as thin rails and leaves move between pixel quads.
vec3 filtered(vec3 centre) {
  vec2 pixel = 1.0 / vec2(textureSize(frame, 0));
  vec3 n = texture2D(frame, coord + vec2(0., pixel.y)).rgb;
  vec3 s = texture2D(frame, coord - vec2(0., pixel.y)).rgb;
  vec3 e = texture2D(frame, coord + vec2(pixel.x, 0.)).rgb;
  vec3 w = texture2D(frame, coord - vec2(pixel.x, 0.)).rgb;
  const vec3 weights = vec3(.2126, .7152, .0722);
  float lc = dot(centre, weights);
  float ln = dot(n, weights), ls = dot(s, weights), le = dot(e, weights), lw = dot(w, weights);
  float peak = max(lc, max(max(ln, ls), max(le, lw)));
  float low = min(lc, min(min(ln, ls), min(le, lw)));
  float contrast = (peak - low) / (peak + .04);
  return mix(centre, (n + s + e + w) * .25, .42 * smoothstep(.2, .6, contrast));
}
// A shallow miniature lens only for the establishing shot. Avoid leaking
// a bright distant sky across the focused silhouette of the landmark.
vec3 lens(vec3 centre, float z) {
  float blur = smoothstep(.19, 1., abs(1. - focus / max(.01, z)));
  if (blur < .015) return centre;
  vec2 radius = vec2(1. / float(textureSize(frame, 0).x) * float(textureSize(frame, 0).y), 1.) * (.0039 * blur);
  vec3 result = centre;
  vec2 d = vec2(.0, 1.);
  for (int i = 0; i < 10; i++) {
    d = mat2(-.73737, .67549, -.67549, -.73737) * d;
    result += texture2D(frame, coord + radius * d * sqrt(float(i + 1) * .1)).rgb;
  }
  return mix(centre, result / 11., smoothstep(.0, .28, blur));
}
void main() {
  float z = unproj.w / (unproj.z + 2. * texture2D(depths, coord).x - 1.);
  vec3 col = filtered(texture2D(frame, coord).rgb);
  if (focus > 0.) col = lens(col, z);
  #ifdef ULTRA
    vec4 bc = texture2D(bloomCore, coord);
    vec4 light = lighting(z);
    col *= light.r;
    vec3 bloom = bc.rgb * .38 + texture2D(bloomWide, coord).rgb * .62;
    #ifdef NIGHT
      col += light.gba * .21 + bloom * .72;
    #else
      col = col * 1.055 + light.gba * .23 + bloom * .29;
    #endif
    // The shoulder lives here so the glow still sees the original lamp intensities.
    col = highlights(col);
  #elif defined(NIGHT)
    vec2 light = lighting(z).rg;
    col = col * mix(1., light.x, .73) * 1.06 + light.y * vec3(.18, .084, .028);
  #else
    vec2 ag = lighting(z).rg;
    col = col * ag.x * 1.05 + (ag.y * .21) * vec3(1., .76, .47);
  #endif
  vec2 edge = coord - 0.5;
  col *= 1.0 - 0.42 * dot(edge, edge);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
    });

    this.aoQuad = new FullScreenQuad(this.aoMaterial);
    this.screen = new FullScreenQuad(this.compositeMaterial);

    for (const m of [this.aoMaterial, this.compositeMaterial]) {
      if (weather) m.defines.ULTRA = 1;
      if (night) m.defines.NIGHT = 1;
    }
    if (weather) {
      Object.assign(this.aoMaterial.uniforms, weather.uniforms, lamps, { eyeToWorld: { value: new Matrix4() } });
      this.bloom = new Bloom(this.compositeMaterial, this.half.textures[1]);
    }
    this.target.texture.minFilter = LinearFilter;
    this.target.texture.magFilter = LinearFilter;
  }

  draw(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, sun: DirectionalLight, focus = 0) {
    const { width, height } = gl.domElement;
    if (this.bloom && !this.configured) {
      const ctx = gl.getContext() as WebGL2RenderingContext;
      let format: number = ctx.SRGB8_ALPHA8;
      // Use packed 32-bit R11F_G11F_B10F HDR (half the bandwidth of RGBA16F) when float color attachments exist.
      if (gl.extensions.has('EXT_color_buffer_float')) {
        format = ctx.R11F_G11F_B10F;
        this.target.texture.format = RGBFormat;
        this.target.texture.type = UnsignedInt101111Type;
        this.target.texture.colorSpace = LinearSRGBColorSpace;
      } else if (gl.extensions.has('EXT_color_buffer_half_float')) {
        format = ctx.RGBA16F;
        this.target.texture.type = HalfFloatType;
        this.target.texture.colorSpace = LinearSRGBColorSpace;
      }
      // The field is drawn offscreen, so canvas antialiasing cannot cover its edges.
      // HDR and depth can support different sample counts on the same device.
      const counts = (f: number): Int32Array | null => ctx.getInternalformatParameter(ctx.RENDERBUFFER, f, ctx.SAMPLES);
      const colour = counts(format), depth = counts(ctx.DEPTH_COMPONENT24);
      this.target.samples = [4, 2].find(n => colour?.includes(n) && depth?.includes(n)) ?? 0;
      this.configured = true;
    }
    const scale = Math.min(0.5, 448 / width);
    const hw = Math.max(1, Math.round(width * scale)), hh = Math.max(1, Math.round(height * scale));
    this.target.setSize(width, height);
    this.half.setSize(hw, hh);
    this.halfPixel.set(1 / hw, 1 / hh);
    const p = camera.projectionMatrix.elements;
    this.shift.set(p[8], p[9]);
    this.compositeMaterial.uniforms.focus.value = focus;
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
    gl.clear(true, false, false);
    this.aoQuad.render(gl);
    this.bloom?.draw(gl, hw, hh);

    gl.setRenderTarget(null);
    gl.clear(true, true, false);
    this.screen.render(gl);
  }
  /** Three chooses a linear output program for every offscreen pass. Borrow the
   * small target only while submitting the programs, never across an await. */
  compileOffscreen<T>(gl: WebGLRenderer, start: () => T) {
    const previous = gl.getRenderTarget();
    try {
      gl.setRenderTarget(this.half);
      return start();
    } finally {
      gl.setRenderTarget(previous);
    }
  }
  compileAsync(gl: WebGLRenderer) {
    const screen = gl.compileAsync(new Mesh(quadGeo, this.compositeMaterial), quadCamera);
    return this.compileOffscreen(gl, () => Promise.all([
      screen,
      gl.compileAsync(new Mesh(quadGeo, this.aoMaterial), quadCamera),
      this.bloom?.compileAsync(gl),
    ]));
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

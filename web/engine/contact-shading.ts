import {
  DepthTexture,
  type DirectionalLight,
  FloatType,
  GLSL3,
  LinearFilter,
  Matrix4,
  Mesh,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { unprojection } from './field/depth.ts';
import { BANK } from './heavens.ts';
import { SEA, sea } from './sea.ts';
import { seen } from './shading.ts';
import { SHAFTS } from './underwater.ts';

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

/** Occlusion, light scattered on its way (or lamplight at night), and how far off it is, in one small picture. */
const OCCLUSION = `
in vec2 coord;
layout(location = 0) out vec4 outAO;
uniform sampler2D depths, frame;
uniform vec2 shift;
uniform mat4 toSun;
uniform vec3 sunDir;
uniform highp sampler2DShadow shadow;
uniform vec2 halfPixel;
uniform vec4 unproj;
#ifdef SEA
uniform mat4 toWorld;
${SEA}
${SHAFTS}
#endif

float viewZ(float d) {
  return -unproj.w / (unproj.z + d);
}
vec3 pointAt(vec2 uv, float d) {
  float z = viewZ(d);
  return vec3((uv * 2.0 - 1.0 + shift) * (-z) * unproj.xy, z);
}
vec3 point(vec2 uv, vec2 depthSize, vec2 invDepthSize) {
  uv = (floor(uv * depthSize) + 0.5) * invDepthSize;
  return pointAt(uv, texture(depths, uv).x);
}
float shade(vec3 p, float phase, vec2 depthSize, vec2 invDepthSize) {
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
    ray = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * ray;
  }
  float fade = 1.0 - smoothstep(38.0, 85.0, -p.z);
  #ifdef SEA
    if (seaMode == 1) fade *= exp(.075 * p.z);
  #endif
  return 1.0 - min(0.67, sum * (2.47 / float(taps))) * fade;
}
void main() {
  vec2 depthSize = vec2(textureSize(depths, 0));
  vec2 invDepthSize = 1.0 / depthSize;
  vec3 p = point(coord, depthSize, invDepthSize);
  float phase = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  float ao = shade(p, phase, depthSize, invDepthSize);
  float code = 1. / (1. + max(0., -p.z) * .12);
  #ifdef SEA
    if (seaMode == 1) {
      float far = length(p);
      vec3 ray = p / max(far, .0001);
      outAO = vec4(ao, seaShafts(mat3(toWorld) * ray, min(far, 34.), toSun[3].xyz, mat3(toSun) * ray, phase), 0., code);
      return;
    }
  #endif
  #ifdef NIGHT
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
}`;

/** The finished picture: the field with what `OCCLUSION` found laid over it. */
const COMPOSITE = `
varying vec2 coord;
uniform sampler2D frame, aoMap;
uniform float focus;
uniform vec3 shaft;
uniform sampler2D depths;
uniform vec2 halfPixel;
uniform vec4 unproj;
#ifdef SEA
uniform int seaMode;
uniform float seaDay;
uniform vec3 seaGlow;
#endif
#ifdef BANK
${BANK}
#endif

// Bilinear taps at half resolution soften contact shadows on flat surfaces.
// Compare reciprocal depths so near rails don't throw a halo onto distant hills.
vec4 neighbour(vec2 uv, float code, inout float weight) {
  vec4 value = texture2D(aoMap, uv);
  float delta = (value.a - code) * 52.;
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
  float z = unproj.w / (unproj.z + texture2D(depths, coord).x);
  vec3 col = filtered(texture2D(frame, coord).rgb);
  if (focus > 0.) col = lens(col, z);
  #ifdef SEA
    vec3 was = col;
  #endif
  #ifdef NIGHT
    vec2 light = lighting(z).rg;
    col = col * mix(1., light.x, .73) * 1.06 + light.y * vec3(.18, .084, .028);
  #else
    vec2 ag = lighting(z).rg;
    col = col * ag.x * 1.05 + (ag.y * .21) * shaft;
  #endif
  #ifdef BANK
    if (bank.y > 0.) {
      vec3 ray = mat3(toWorld) * vec3((coord * 2. - 1. + shift) * unproj.xy, -1.);
      col = lowFog(col, toWorld[3].xyz, ray, z);
    }
  #endif
  #ifdef SEA
    // Light the water throws back is the water's colour, nearly white where there is most of it.
    if (seaMode == 1) {
      // Wider than contact is, or the steps of the light would show as a weave.
      vec4 shafts = lighting(z) * 5.;
      float code = 1. / (1. + max(0., z) * .12), weight = 5.;
      vec2 e = halfPixel * vec2(1.9, .9), f = halfPixel * vec2(-.9, 1.9);
      shafts += neighbour(coord + e, code, weight) + neighbour(coord - e, code, weight) + neighbour(coord + f, code, weight) + neighbour(coord - f, code, weight);
      e *= 1.7; f *= 1.7;
      shafts += neighbour(coord + e, code, weight) + neighbour(coord - e, code, weight) + neighbour(coord + f, code, weight) + neighbour(coord - f, code, weight);
      shafts /= weight;
      col = was * mix(1., shafts.x, .85) * 1.04 + shafts.y * (seaGlow * 1.5 + shafts.y * vec3(.3, .42, .4) * (.06 + .94 * seaDay));
    }
  #endif
  vec2 edge = coord - 0.5;
  col *= 1.0 - 0.42 * dot(edge, edge);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Small-scale occlusion for the feet of props, wall seams and moving objects, plus sun scatter. Runs SSAO, sun scatter
 * and encoded depth in one reduced-resolution pass, then upsamples onto the full frame. Draw hands separately
 * afterwards so the gun cannot darken the field.
 */
export class ContactShading {
  private target = new WebGLRenderTarget(1, 1, {
    stencilBuffer: false,
    colorSpace: SRGBColorSpace,
    depthTexture: new DepthTexture(1, 1),
  });
  private half: WebGLRenderTarget;
  private halfPixel = new Vector2();
  private unproj = new Vector4();
  private shift = new Vector2();
  private toSun = new Matrix4();
  private sunDir = new Vector3();
  private toWorld = new Matrix4();

  private aoMaterial: ShaderMaterial;
  private compositeMaterial: ShaderMaterial;
  private aoQuad: FullScreenQuad;
  private screen: FullScreenQuad;

  /**
   * `bank` is fog lying low (heavens.ts), for a world that has some. `wet` is for one with deep water, where the shafts
   * of light are the sea's while the eye is under it.
   */
  constructor(night: boolean, bank = false, wet = false, reversed = false) {
    // Floating point has its finest steps near zero, now the far side of the picture.
    if (reversed) this.depths.type = FloatType;
    this.half = new WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      stencilBuffer: false,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
    });
    this.aoMaterial = new ShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        frame: { value: this.target.texture },
        depths: { value: this.target.depthTexture },
        shift: { value: this.shift },
        shadow: { value: null },
        toSun: { value: this.toSun },
        sunDir: { value: this.sunDir },
        halfPixel: { value: this.halfPixel },
        unproj: { value: this.unproj },
        ...(wet && { ...sea.uniforms, toWorld: { value: this.toWorld } }),
      },
      defines: { ...(night && { NIGHT: 1 }), ...(wet && { SEA: 1 }) },
      vertexShader: FULLSCREEN_VERT_GLSL3,
      fragmentShader: OCCLUSION,
    });

    this.compositeMaterial = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        frame: { value: this.target.texture },
        aoMap: { value: this.half.textures[0] },
        focus: { value: 0 },
        shaft: seen.shaft,
        depths: { value: this.target.depthTexture },
        halfPixel: { value: this.halfPixel },
        unproj: { value: this.unproj },
        ...(bank && {
          shift: { value: this.shift },
          toWorld: { value: this.toWorld },
          bank: seen.bank,
          air: seen.air,
          weatherMap: seen.weatherMap,
          drift: seen.drift,
        }),
        ...(wet && sea.uniforms),
      },
      defines: { ...(night && { NIGHT: 1 }), ...(bank && { BANK: 1 }), ...(wet && { SEA: 1 }) },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE,
    });

    this.aoQuad = new FullScreenQuad(this.aoMaterial);
    this.screen = new FullScreenQuad(this.compositeMaterial);

    this.target.texture.minFilter = LinearFilter;
    this.target.texture.magFilter = LinearFilter;
  }

  /** How far off everything drawn last is, for what is drawn over it. */
  get depths() {
    return this.target.depthTexture!;
  }

  draw(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, sun: DirectionalLight, focus = 0) {
    const { width, height } = gl.domElement;
    const scale = Math.min(0.5, 448 / width);
    const hw = Math.max(1, Math.round(width * scale));
    const hh = Math.max(1, Math.round(height * scale));
    this.target.setSize(width, height);
    this.half.setSize(hw, hh);
    this.halfPixel.set(1 / hw, 1 / hh);
    const p = camera.projectionMatrix.elements;
    this.shift.set(p[8], p[9]);
    this.compositeMaterial.uniforms.focus.value = focus;
    unprojection(camera, this.unproj);

    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, camera);

    this.toSun.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    this.toWorld.copy(camera.matrixWorld);
    const e = this.toSun.elements;
    this.sunDir.set(-e[2], -e[6], -e[10]).normalize();
    if (camera.reversedDepth) this.sunDir.negate();
    this.aoMaterial.uniforms.shadow.value = sun.shadow.map!.depthTexture;

    gl.setRenderTarget(this.half);
    gl.clear(true, false, false);
    this.aoQuad.render(gl);

    gl.setRenderTarget(null);
    gl.clear(true, true, false);
    this.screen.render(gl);
  }
  /**
   * Three chooses a linear output program for every offscreen pass. Borrow the small target only while submitting the
   * programs, never across an await.
   */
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
    return this.compileOffscreen(gl, () =>
      Promise.all([screen, gl.compileAsync(new Mesh(quadGeo, this.aoMaterial), quadCamera)]),
    );
  }
  /**
   * Gives back the memory of its pictures while it isn't used. What it has compiled stays, so coming back to it is
   * quick.
   */
  rest() {
    this.target.dispose();
    this.half.dispose();
  }
  dispose() {
    this.target.dispose();
    this.half.dispose();
    this.aoMaterial.dispose();
    this.compositeMaterial.dispose();
    this.aoQuad.dispose();
    this.screen.dispose();
  }
}

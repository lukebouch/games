// Makes every material paint in the same light, and turns what they draw into a painting: brush strokes, soft bands of
// light, and ink.
import {
  DataTexture,
  DepthTexture,
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RedFormat,
  RepeatWrapping,
  Scene,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type MeshLambertMaterialParameters,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { LIGHT, SUN } from './look.ts';
import { SIZE, rng } from '../land.ts';

/** From light to what is seen. Everything does it as it is drawn, so what the brush works on is eight bits a color. */
export const TONE = `vec3 toned(vec3 x) { x *= ${LIGHT.exposure.toFixed(2)}; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return pow(clamp(x, 0., 1.), vec3(1. / 2.2)); }`;
/** The far plane, which the ink needs too. */
export const NEAR = 0.5;
export const FAR = 6000;
/** Shared by the scenery and the water: the noise the clouds are cut from, and how far they have drifted. */
export const weather = {
  cloudNoise: { value: null as Texture | null },
  drift: { value: 0 },
  toSun: { value: new Vector3(...SUN).normalize() },
  sky: { value: null as Texture | null },
  /** The planes nearest the camera, whose wash bends trees and washing: x, y, z, and 0 if there is none. */
  gusts: { value: [0, 1, 2, 3].map(() => new Vector4()) },
  /** Which way each of those points: how far east and how far south. */
  noses: { value: [0, 1, 2, 3].map(() => new Vector2()) },
};
/**
 * What the sky looks like that way, as seen. The sea is given its colors at the horizon and in the water, so nobody can
 * say where one ends.
 */
export const HEAVEN =
  'uniform sampler2D sky; vec3 heaven(vec3 v) { return textureLod(sky, vec2(atan(v.x, -v.z) / 6.28318 + .5, clamp((v.y + .05) / 1.05, 0., 1.)), 0.).rgb; }';
/**
 * How much of the sun a passing cloud keeps off a place, 0 to 1. Projected along the sunlight, so the shadow climbs the
 * slopes facing it.
 */
export const CLOUDS = `uniform sampler2D cloudNoise; uniform float drift; uniform vec3 toSun;
float clouded(vec3 at) {
  vec2 p = at.xz - at.y * toSun.xz / toSun.y + drift * vec2(9., 4.);
  float n = texture2D(cloudNoise, p * .0009).r * .7 + texture2D(cloudNoise, p * .0023 + .4).r * .3;
  return smoothstep(.5, .6, n);
}
/** Low air over the fjord and the valleys, thicker the further off. */
float valleyMist(vec3 at, float far) { return smoothstep(160., 1100., far) * (1. - smoothstep(6., 70., at.y)) * .32; }
/** A little warm air between the near slopes and the next. */
float aerial(float far) { float k = max(0., far / 350. - .25); return .2 * k / (2. + k); }`;
/**
 * How much of a plane's shadow falls on a place, 0 to 1, for something with `gusts` and `noses`, after CLOUDS. It is as
 * they are from above, with a brush's edge, and says how low they are: it comes to meet them as they come down, and is
 * gone once they are high.
 */
export const UNDER = `float under(vec3 at, float rough) {
  float most = 0.;
  for (int i = 0; i < 4; i++) {
    float up = gusts[i].y - at.y; vec2 o = at.xz - gusts[i].xz + toSun.xz / toSun.y * up;
    if (up < 0. || dot(o, o) > 42.) continue;
    float along = dot(o, noses[i]), across = abs(dot(o, vec2(-noses[i].y, noses[i].x)));
    float wings = max(across - 4.6, abs(along - .8) - 1.), body = max(across - .5, abs(along) - 3.1), tail = max(across - 1.6, abs(along + 2.8) - .6), soft = .25 + up * .02;
    most = max(most, smoothstep(soft, -soft, min(min(wings, body), tail) + rough) * smoothstep(55., 15., up) * gusts[i].w);
  }
  return most;
}`;
type Opts = MeshLambertMaterialParameters & {
  /** Drawn sharp, with a little warm light of its own so cream stays cream in the shade. */
  craft?: boolean;
  /**
   * Brushed like the scenery but without ink, its own or that of what is behind it: smoke, spray and foam. Cut it out
   * rather than fade it. Drawn after everything solid, by a renderOrder of 1.
   */
  soft?: boolean;
  /** Put after the vertex is placed and its normal known. They can use anything in `uniforms`. */
  head?: string;
  normal?: string;
  vertex?: string;
  uniforms?: Record<string, { value: unknown }>;
  /** Where the land's own shadow falls, by place. */
  shade?: { value: unknown };
  /** Put before and after a pixel's color is known, which can use `vAt`, where it is. */
  pixel?: string;
  tint?: string;
};
export function painted({
  craft,
  soft,
  head = '',
  normal = '',
  vertex = '',
  uniforms = {},
  shade,
  pixel = '',
  tint = '',
  ...o
}: Opts = {}) {
  const m = new MeshLambertMaterial(soft ? { depthWrite: false, ...o } : o);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    if (shade) s.uniforms.shade = shade;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${head}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${normal}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
    if (shade)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvec4 at4 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nat4 = instanceMatrix * at4;\n#endif\nvAt = (modelMatrix * at4).xyz;',
        );
    if (shade) Object.assign(s.uniforms, weather);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${TONE}${shade ? `varying vec3 vAt; uniform sampler2D shade;\n${CLOUDS}` : ''}${pixel}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tint}`)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n${shade ? `reflectedLight.directDiffuse *= smoothstep(.12, .88, texture2D(shade, vAt.xz / ${SIZE.toFixed(1)} + .5).r) * (1.06 - .5 * clouded(vAt));` : ''}`,
      )
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>\n${shade ? `#ifdef USE_FOG\nfloat far = length(vViewPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, aerial(far) + valleyMist(vAt, far));\n#endif` : ''}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `${craft ? 'outgoingLight += diffuseColor.rgb * vec3(.30, .20, .07);' : ''}\n#include <opaque_fragment>`,
      )
      .replace(
        '#include <dithering_fragment>',
        `gl_FragColor.rgb = toned(gl_FragColor.rgb);${o.transparent ? '' : craft ? 'gl_FragColor.a = 0.;' : soft ? 'gl_FragColor.a = .7;' : 'gl_FragColor.a = 1.;'}`,
      );
  };
  m.customProgramCacheKey = () =>
    [!!craft, !!soft, !!o.transparent, head, normal, vertex, !!shade, pixel, tint].join('|');
  return m;
}

/** Soft lumps that repeat, for water and brush strokes. */
export function grain(size = 256): DataTexture {
  const r = rng(77);
  const d = new Uint8Array(size * size);
  const cells = 8;
  const octaves = 5;
  const grids = Array.from({ length: octaves }, (_, o) => Float32Array.from({ length: (cells << o) ** 2 }, r));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let a = 0.5;
      let t = 0;
      for (let o = 0; o < octaves; o++) {
        const n = cells << o;
        const u = (x / size) * n;
        const v = (y / size) * n;
        const i = Math.floor(u);
        const j = Math.floor(v);
        const f = u - i;
        const g = v - j;
        const F = f * f * (3 - 2 * f);
        const G = g * g * (3 - 2 * g);
        const w = grids[o];
        const at = (p: number, q: number) => w[(q % n) * n + (p % n)];
        t +=
          a * ((at(i, j) * (1 - F) + at(i + 1, j) * F) * (1 - G) + (at(i, j + 1) * (1 - F) + at(i + 1, j + 1) * F) * G);
        a *= 0.5;
      }
      d[y * size + x] = Math.min(255, t * 255);
    }
  }
  const tex = new DataTexture(d, size, size, RedFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const quad =
  'precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const BRUSH = `precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; uniform sampler2D t, noise, depth; uniform vec2 px; uniform float rad;
// Each of six ways from here, how even the paint is. The evenest wins, which leaves flat strokes with clean edges.
void main() {
  // Near things are painted with a finer brush, or their edges fray.
  float far = texture(depth, u).r * 2. - 1.; far = smoothstep(25., 260., 2. * ${NEAR.toFixed(1)} * ${FAR.toFixed(1)} / (${(FAR + NEAR).toFixed(1)} - far * ${(FAR - NEAR).toFixed(1)}));
  float wide = rad * mix(.42, 1., far);
  vec2 p = u + far * (vec2(texture(noise, u * vec2(10., 5.6)).r, texture(noise, u * vec2(10., 5.6) + .37).r) - .5) * vec2(.0018, .0032);
  vec4 here = texture(t, p);
  vec3 best = here.rgb; float bv = 1e9, turn = texture(noise, u * vec2(20., 11.)).r * .75;
  // One sixth of the way round, and a third of that to either side.
  vec2 way = vec2(cos(turn), sin(turn)); const mat2 SIXTH = mat2(.50011, .86596, -.86596, .50011), ASIDE = mat2(.93937, .34290, -.34290, .93937);
  // Where all of it is one color already, as most of the sky and sea is, there is nothing to choose between.
  vec2 A = way * px * wide, B = (SIXTH * way) * px * wide, C = B - A;
  vec3 a0 = texture(t, p + A).rgb, a1 = texture(t, p - A).rgb, b0 = texture(t, p + B).rgb, b1 = texture(t, p - B).rgb, c0 = texture(t, p + C).rgb, c1 = texture(t, p - C).rgb;
  vec3 apart = max(here.rgb, max(max(max(a0, a1), max(b0, b1)), max(c0, c1))) - min(here.rgb, min(min(min(a0, a1), min(b0, b1)), min(c0, c1)));
  if (max(apart.r, max(apart.g, apart.b)) < .0125) { o = vec4((here.rgb + a0 + a1 + b0 + b1 + c0 + c1) / 7., 1.); return; }
  for (int k = 0; k < 6; k++) {
    vec3 m = here.rgb * 2., q = here.rgb * here.rgb * 2.;
    vec2 s = px * wide / 3., a = way * s, b = (ASIDE * way) * s, c = (way * ASIDE) * s;
    for (int i = 1; i < 4; i++) {
      float f = float(i); vec3 x = texture(t, p + a * f).rgb, y = texture(t, p + b * f).rgb, z = texture(t, p + c * f).rgb;
      m += x + y + z; q += x * x + y * y + z * z;
    }
    m /= 11.; q = q / 11. - m * m;
    float v = q.r + q.g + q.b;
    if (v < bv) { bv = v; best = m; }
    way = SIXTH * way;
  }
  o = vec4(best, 1.);
}`;
const INK = `precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; uniform sampler2D t, brush, depth, noise; uniform vec2 px, look; uniform float brushed, pen;
float D(vec2 p) { float d = texture(depth, p).r * 2. - 1.; return 2. * ${NEAR.toFixed(1)} * ${FAR.toFixed(1)} / (${(FAR + NEAR).toFixed(1)} - d * ${(FAR - NEAR).toFixed(1)}); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
// How far things are is compared as one over it, which is even across anything flat, however steeply it is seen.
// The near side of an edge is inked, which makes one line of anything thinner than the pen. The far side is too, but only by things wide enough to have an outline, or a mast would get a line of its own on either side.
// Rope and wings seen edge on are thin too, but pale: near enough to tell, those keep their color and have a line on either side.
float pale(vec2 p) { vec4 s = texture(t, p); return step(s.a, .9) * smoothstep(.36, .46, lum(s.rgb)); }
bool thin(vec2 a, float d) { return d < .96 * min(D(u + a), D(u - a)); }
float beside = 0.; // How much there is of one of those next to here, whose line shows even on the sky.
float edge(vec2 a, float w, float d, float slim) {
  float into = 2. - d / D(u + a * w) - d / D(u - a * w), p = D(u + a), q = D(u - a), n = min(p, q), over = max(0., d / p + d / q - 2.); vec2 to = p < q ? a : -a;
  if (over > .02) { float wide = step(D(u + to * 3.), (d + n) * .5), slip = pale(u + to) * smoothstep(190., 110., n); over *= max(wide, slip); beside = max(beside, slip * (1. - step(D(u + to * (1. + 3. * pen)), (d + n) * .5))); }
  return max(max(0., into) * (1. - slim), over);
}
void main() {
  vec4 sharp = texture(t, u); float d = D(u);
  float craft = 1. - step(.5, sharp.a);
  vec3 c = mix(sharp.rgb, texture(brush, u).rgb, brushed * (1. - craft));
  vec2 s = u * look; float g = texture(noise, s * vec2(.0022, .0062) + texture(noise, s * .00125).r * .5).r * 1.03;
  float l = lum(c) + (g - .5) * .05;
  float q = .14 + .17 * smoothstep(.17, .2, l) + .18 * smoothstep(.34, .38, l) + .2 * smoothstep(.53, .58, l) + .2 * smoothstep(.74, .79, l);
  c *= mix(1., q / max(l, .03), (abs(sharp.a - .95) < .02 ? smoothstep(700., 300., d) : smoothstep(3000., 1300., d)) * .6);
  c *= .95 + g * .1; c = mix(vec3(lum(c)), c, 1.15);
  float slim = 0.; if (sharp.a < .9 && d < 190. && (thin(vec2(px.x * pen * 3., 0.), d) || thin(vec2(0., px.y * pen * 3.), d))) slim = pale(u) * smoothstep(190., 110., d);
  float k = edge(vec2(px.x, 0.), pen, d, slim) + edge(vec2(0., px.y), pen, d, slim);
  // Smoke and foam have none. Where something sharp only covers part of a pixel it looks as they do from here, but has something sharp beside it, and there the line goes on.
  float soft = 0.;
  if (k > .02 && craft < .5 && sharp.a < .9) { vec2 X = vec2(px.x, 0.) * 1.5, Y = vec2(0., px.y) * 1.5; soft = step(.3, min(min(texture(t, u + X).a, texture(t, u - X).a), min(texture(t, u + Y).a, texture(t, u - Y).a))); }
  c = mix(c, vec3(.17, .09, .2), smoothstep(.02, .07, k / (1. + 1.4 * smoothstep(120., 500., d) + 1.6 * smoothstep(350., 900., d))) * max(smoothstep(2500., 1200., d), beside) * .8 * (1. - soft));
  c = min(c, 1.); o = vec4(c, mix(1., lum(c), brushed));
}`;
/** How many pixels further it looks for the end of an edge, each time. */
const REACH = [1, 1, 1.5, 2, 2, 3, 4, 8];
// Takes the steps out of slanting edges and ink lines, which would crawl as they move. It is FXAA: it finds how far
// along a step it is, and leans on the pixel across it by as much. How light each pixel is comes in its alpha.
const SMOOTH = `precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 px;
float L(vec2 p) { return textureLod(t, p, 0.).a; }
void main() {
  vec4 here = textureLod(t, u, 0.); vec2 X = vec2(px.x, 0.), Y = vec2(0., px.y);
  float m = here.a, n = L(u + Y), s = L(u - Y), e = L(u + X), w = L(u - X), hi = max(m, max(max(n, s), max(e, w))), range = hi - min(m, min(min(n, s), min(e, w)));
  if (range < max(.04, hi * .1)) { o = vec4(here.rgb, 1.); return; }
  float ne = L(u + X + Y), nw = L(u - X + Y), se = L(u + X - Y), sw = L(u - X - Y);
  bool level = abs(nw + sw - 2. * w) + 2. * abs(n + s - 2. * m) + abs(ne + se - 2. * e) >= abs(nw + ne - 2. * n) + 2. * abs(w + e - 2. * m) + abs(sw + se - 2. * s);
  float a = level ? s : w, b = level ? n : e; bool back = abs(a - m) >= abs(b - m);
  vec2 over = (level ? Y : X) * (back ? -1. : 1.), along = level ? X : Y;
  float mean = ((back ? a : b) + m) * .5, enough = max(abs(a - m), abs(b - m)) * .25;
  float A = 0., B = 0., da = 0., db = 0.; bool enda = false, endb = false;
  ${REACH.map(k => `if (!enda) { A += ${k.toFixed(1)}; da = L(u + over * .5 - along * A) - mean; enda = abs(da) >= enough; } if (!endb) { B += ${k.toFixed(1)}; db = L(u + over * .5 + along * B) - mean; endb = abs(db) >= enough; }`).join('\n  ')}
  float by = ((A < B ? da : db) < 0.) != (m < mean) ? .5 - min(A, B) / (A + B) : 0.;
  // Specks and single thin lines are softened a little as well.
  float lone = smoothstep(0., 1., abs(((n + s + e + w) * 2. + ne + nw + se + sw) / 12. - m) / range);
  o = vec4(textureLod(t, u + over * max(by, lone * lone * .5), 0.).rgb, 1.);
}`;
/** What the world is drawn into on its way to the screen. */
export class Painting {
  private view: WebGLRenderTarget;
  private strokes: WebGLRenderTarget;
  private inked = new WebGLRenderTarget(4, 4, { depthBuffer: false });
  private cam = new OrthographicCamera();
  private scene = new Scene();
  private quad: Mesh;
  private brush: RawShaderMaterial;
  private ink: RawShaderMaterial;
  private smooth: RawShaderMaterial;
  brushed = true;
  readonly noise: Texture;
  private gl: WebGLRenderer;
  constructor(gl: WebGLRenderer, noise: Texture, samples: number) {
    this.gl = gl;
    this.noise = noise;
    this.view = new WebGLRenderTarget(4, 4, { samples, depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
    this.strokes = new WebGLRenderTarget(4, 4, { depthBuffer: false });
    const make = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: quad,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        blending: NoBlending,
      });
    this.brush = make(BRUSH, {
      t: { value: this.view.texture },
      noise: { value: noise },
      depth: { value: this.view.depthTexture },
      px: { value: [1, 1] },
      rad: { value: 7 },
    });
    this.ink = make(INK, {
      t: { value: this.view.texture },
      brush: { value: this.strokes.texture },
      depth: { value: this.view.depthTexture },
      noise: { value: noise },
      px: { value: [1, 1] },
      pen: { value: 1 },
      look: { value: [1600, 900] },
      brushed: { value: 1 },
    });
    this.smooth = make(SMOOTH, { t: { value: this.inked.texture }, px: { value: [1, 1] } });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.brush);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  size(w: number, h: number) {
    this.view.setSize(w, h);
    this.inked.setSize(w, h);
    this.smooth.uniforms.px.value = [1 / w, 1 / h];
    this.strokes.setSize(Math.max(1, Math.round(w * 0.75)), Math.max(1, Math.round(h * 0.75)));
    // Strokes and ink are as wide on any screen as on one 900 tall.
    const k = h / 900;
    this.brush.uniforms.px.value = [1 / w, 1 / h];
    this.brush.uniforms.rad.value = 7 * Math.max(0.45, k);
    this.ink.uniforms.px.value = [1 / w, 1 / h];
    this.ink.uniforms.pen.value = 1.2 * Math.max(0.8, Math.min(1.4, k));
    this.ink.uniforms.look.value = [w / k, 900];
  }
  render(draw: () => void) {
    const { gl } = this;
    gl.setRenderTarget(this.view);
    gl.clear();
    draw();
    if (this.brushed) {
      this.quad.material = this.brush;
      gl.setRenderTarget(this.strokes);
      gl.render(this.scene, this.cam);
    }
    this.ink.uniforms.brushed.value = +this.brushed;
    // Whoever can't afford the brush gets the ink as it is.
    this.quad.material = this.ink;
    gl.setRenderTarget(this.brushed ? this.inked : null);
    gl.render(this.scene, this.cam);
    if (this.brushed) {
      this.quad.material = this.smooth;
      gl.setRenderTarget(null);
      gl.render(this.scene, this.cam);
    }
  }
  dispose() {
    this.view.depthTexture?.dispose();
    this.view.dispose();
    this.strokes.dispose();
    this.inked.dispose();
    this.brush.dispose();
    this.ink.dispose();
    this.smooth.dispose();
    this.quad.geometry.dispose();
  }
}

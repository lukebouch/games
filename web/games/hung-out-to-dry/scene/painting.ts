// Turns what is drawn into a painting: brush strokes, soft bands of light, and ink. paint.ts says in each pixel's alpha
// how to treat it.
import {
  DepthTexture,
  GLSL3,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  UnsignedIntType,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { clamp } from '../../../kit/math.ts';

/** How near and how far the camera sees, which the ink needs too. */
export const NEAR = 0.5;
export const FAR = 6000;
const QUAD = `precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; \
gl_Position = vec4(position.xy, 0., 1.); }`;
const BRUSH = `precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; \
uniform sampler2D t, noise, depth; uniform vec2 px; uniform float rad;
// Each of six ways from here, how even the paint is. The evenest wins, which leaves flat strokes with clean edges.
void main() {
  // Near things are painted with a finer brush, or their edges fray.
  float far = texture(depth, u).r * 2. - 1.; far = smoothstep(25., \
260., 2. * ${NEAR.toFixed(1)} * ${FAR.toFixed(1)} / (${(FAR + NEAR).toFixed(1)} - far * ${(FAR - NEAR).toFixed(1)}));
  float wide = rad * mix(.42, 1., far);
  vec2 p = u + far * (vec2(texture(noise, u * vec2(10., 5.6)).r, texture(noise, u * vec2(10., 5.6) + .37).r) - .5) * vec2(.0018, .0032);
  vec4 here = texture(t, p);
  vec3 best = here.rgb; float bv = 1e9, turn = texture(noise, u * vec2(20., 11.)).r * .75;
  // One sixth of the way round, and a third of that to either side.
  vec2 way = vec2(cos(turn), sin(turn)); const mat2 SIXTH = mat2(.50011, .86596, -.86596, .50011), \
ASIDE = mat2(.93937, .34290, -.34290, .93937);
  // Where all of it is one color already, as most of the sky and sea is, there is nothing to choose between.
  vec2 A = way * px * wide, B = (SIXTH * way) * px * wide, C = B - A;
  vec3 a0 = texture(t, p + A).rgb, a1 = texture(t, p - A).rgb, b0 = texture(t, p + B).rgb, b1 = texture(t, \
p - B).rgb, c0 = texture(t, p + C).rgb, c1 = texture(t, p - C).rgb;
  vec3 apart = max(here.rgb, max(max(max(a0, a1), max(b0, b1)), max(c0, c1))) - min(here.rgb, min(min(min(a0, a1), \
min(b0, b1)), min(c0, c1)));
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
const INK = `precision highp float; precision highp sampler2D; in vec2 u; out vec4 o; \
uniform sampler2D t, brush, depth, noise; uniform vec2 px, look; uniform float brushed, pen;
float D(vec2 p) { float d = texture(depth, p).r * 2. - 1.; \
return 2. * ${NEAR.toFixed(1)} * ${FAR.toFixed(1)} / (${(FAR + NEAR).toFixed(1)} - d * ${(FAR - NEAR).toFixed(1)}); }
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
// How far things are is compared as one over it, which is even across anything flat, however steeply it is seen.
// The near side of an edge is inked, which makes one line of anything thinner than the pen. The far side is too, \
but only by things wide enough to have an outline, or a mast would get a line of its own on either side.
// Rope and wings seen edge on are thin too, but pale: near enough to tell, those keep their color and have a line on either side.
float pale(vec2 p) { vec4 s = texture(t, p); return step(s.a, .9) * smoothstep(.36, .46, lum(s.rgb)); }
bool thin(vec2 a, float d) { return d < .96 * min(D(u + a), D(u - a)); }
float beside = 0.; // How much there is of one of those next to here, whose line shows even on the sky.
float edge(vec2 a, float w, float d, float slim) {
  float into = 2. - d / D(u + a * w) - d / D(u - a * w), p = D(u + a), q = D(u - a), n = min(p, q), over = max(0., \
d / p + d / q - 2.); vec2 to = p < q ? a : -a;
  if (over > .02) { float wide = step(D(u + to * 3.), (d + n) * .5), slip = pale(u + to) * smoothstep(190., 110., n); \
over *= max(wide, slip); beside = max(beside, slip * (1. - step(D(u + to * (1. + 3. * pen)), (d + n) * .5))); }
  return max(max(0., into) * (1. - slim), over);
}
void main() {
  vec4 sharp = texture(t, u); float d = D(u);
  float craft = 1. - step(.5, sharp.a);
  vec3 c = mix(sharp.rgb, texture(brush, u).rgb, brushed * (1. - craft));
  vec2 s = u * look; float g = texture(noise, s * vec2(.0022, .0062) + texture(noise, s * .00125).r * .5).r * 1.03;
  float l = lum(c) + (g - .5) * .05;
  float q = .14 + .17 * smoothstep(.17, .2, l) + .18 * smoothstep(.34, .38, l) + .2 * smoothstep(.53, .58, \
l) + .2 * smoothstep(.74, .79, l);
  c *= mix(1., q / max(l, .03), (abs(sharp.a - .95) < .02 ? smoothstep(700., 300., d) : smoothstep(3000., 1300., d)) * .6);
  c *= .95 + g * .1; c = mix(vec3(lum(c)), c, 1.15);
  float slim = 0.; if (sharp.a < .9 && d < 190. && (thin(vec2(px.x * pen * 3., 0.), d) || thin(vec2(0., \
px.y * pen * 3.), d))) slim = pale(u) * smoothstep(190., 110., d);
  float k = edge(vec2(px.x, 0.), pen, d, slim) + edge(vec2(0., px.y), pen, d, slim);
  // Smoke and foam have none. Where something sharp only covers part of a pixel it looks as they do from here, \
but has something sharp beside it, and there the line goes on.
  float soft = 0.;
  if (k > .02 && craft < .5 && sharp.a < .9) { vec2 X = vec2(px.x, 0.) * 1.5, Y = vec2(0., px.y) * 1.5; \
soft = step(.3, min(min(texture(t, u + X).a, texture(t, u - X).a), min(texture(t, u + Y).a, texture(t, u - Y).a))); }
  c = mix(c, vec3(.17, .09, .2), smoothstep(.02, .07, k / (1. + 1.4 * smoothstep(120., 500., \
d) + 1.6 * smoothstep(350., 900., d))) * max(smoothstep(2500., 1200., d), beside) * .8 * (1. - soft));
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
  float m = here.a, n = L(u + Y), s = L(u - Y), e = L(u + X), w = L(u - X), hi = max(m, max(max(n, s), max(e, w))), \
range = hi - min(m, min(min(n, s), min(e, w)));
  if (range < max(.04, hi * .1)) { o = vec4(here.rgb, 1.); return; }
  float ne = L(u + X + Y), nw = L(u - X + Y), se = L(u + X - Y), sw = L(u - X - Y);
  bool level = abs(nw + sw - 2. * w) + 2. * abs(n + s - 2. * m) + abs(ne + se - 2. * e) >= abs(nw + ne - 2. * n) + 2. \
* abs(w + e - 2. * m) + abs(sw + se - 2. * s);
  float a = level ? s : w, b = level ? n : e; bool back = abs(a - m) >= abs(b - m);
  vec2 over = (level ? Y : X) * (back ? -1. : 1.), along = level ? X : Y;
  float mean = ((back ? a : b) + m) * .5, enough = max(abs(a - m), abs(b - m)) * .25;
  float A = 0., B = 0., da = 0., db = 0.; bool enda = false, endb = false;
  ${REACH.map(
    k => `if (!enda) { A += ${k.toFixed(1)}; da = L(u + over * .5 - along * A) - mean; \
enda = abs(da) >= enough; } if (!endb) { B += ${k.toFixed(1)}; db = L(u + over * .5 + along * B) - mean; \
endb = abs(db) >= enough; }`,
  ).join('\n  ')}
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
  private gl: WebGLRenderer;
  constructor(gl: WebGLRenderer, noise: Texture, samples: number) {
    this.gl = gl;
    this.view = new WebGLRenderTarget(4, 4, { samples, depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
    this.strokes = new WebGLRenderTarget(4, 4, { depthBuffer: false });
    const make = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: QUAD,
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
  size(width: number, height: number) {
    this.view.setSize(width, height);
    this.inked.setSize(width, height);
    this.smooth.uniforms.px.value = [1 / width, 1 / height];
    this.strokes.setSize(Math.max(1, Math.round(width * 0.75)), Math.max(1, Math.round(height * 0.75)));
    // Strokes and ink are as wide on any screen as on one 900 tall.
    const scale = height / 900;
    this.brush.uniforms.px.value = [1 / width, 1 / height];
    this.brush.uniforms.rad.value = 7 * Math.max(0.45, scale);
    this.ink.uniforms.px.value = [1 / width, 1 / height];
    this.ink.uniforms.pen.value = 1.2 * clamp(scale, 0.8, 1.4);
    this.ink.uniforms.look.value = [width / scale, 900];
  }
  /** Begins to compile what each step is drawn with. */
  compile() {
    for (const material of [this.brush, this.ink, this.smooth]) {
      this.quad.material = material;
      this.gl.compile(this.scene, this.cam);
    }
  }
  /** Has `draw` draw, or compile, what is to be painted. */
  sketch(draw: () => void) {
    const { gl } = this;
    gl.setRenderTarget(this.view);
    gl.clear();
    draw();
    gl.setRenderTarget(null);
  }
  render(draw: () => void) {
    this.sketch(draw);
    if (this.brushed) this.step(this.brush, this.strokes);
    this.ink.uniforms.brushed.value = +this.brushed;
    // Whoever can't afford the brush gets the ink as it is.
    this.step(this.ink, this.brushed ? this.inked : null);
    if (this.brushed) this.step(this.smooth, null);
  }
  private step(material: RawShaderMaterial, to: WebGLRenderTarget | null) {
    this.quad.material = material;
    this.gl.setRenderTarget(to);
    this.gl.render(this.scene, this.cam);
  }
  /** Takes every step it ever may, one at a time, so that the graphics card is ready for them. */
  *rehearse(): Generator<void> {
    yield this.step(this.brush, this.strokes);
    yield this.step(this.ink, this.inked);
    yield this.step(this.smooth, null);
    yield this.step(this.ink, null);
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

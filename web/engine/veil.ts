// Something in the air with no surface to it, such as a cloud that stands on the ground. It is drawn over the finished
// field, at a few hundred pixels across, by going along every line of sight through it as far as whatever is there. A
// game that has one gives it to the field; without one, nothing here is ever made or drawn.
// What it looks like is written once, for WebGL and for Ultra (ultra/veil.ts), in the few words the two languages
// share.
import {
  AddEquation,
  CustomBlending,
  type Data3DTexture,
  type DataTexture,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { unprojection } from './field/depth.ts';

export interface Veil {
  /**
   * Has to have `vec4 veil(vec3 eye, vec3 way, float far, float dither)`: the light that comes from it along a line of
   * sight `far` metres long, in linear colours, and how much it hides of what is behind.
   * It is GLSL, but only as much as can be turned into WGSL word by word (`wgsl`): one variable to a line, each with a
   * value from the start; braces round every branch; no `?`, `inout` or writing to parts of a vector like `.xz`;
   * numbers are never without a point; nothing has a name either of them keeps for itself, such as `from`; pictures are
   * read with `textureLod`.
   */
  readonly code: string;
  readonly numbers: Readonly<Record<string, { value: Vector4 }>>;
  readonly pictures: Readonly<Record<string, { value: DataTexture | Data3DTexture }>>;
  /** Whether there is any of it to be seen. */
  on: boolean;
}
/**
 * Steps along each line of sight, for `STEPS`, and how many pixels across it is drawn at the most, by how good it
 * should look.
 */
export const FINE = {
  Medium: { steps: 30, wide: 400 },
  High: { steps: 52, wide: 720 },
  Ultra: { steps: 52, wide: 900 },
} as const;

const solid = (v: Veil, name: string) => (v.pictures[name].value as { isData3DTexture?: boolean }).isData3DTexture;
const GLSL = (v: Veil) => `${Object.keys(v.numbers)
  .map(n => `uniform vec4 ${n};`)
  .join('\n')}
${Object.keys(v.pictures)
  .map(n => `uniform highp ${solid(v, n) ? 'sampler3D' : 'sampler2D'} ${n};`)
  .join('\n')}
${v.code}`;

const WORDS: Record<string, string> = {
  float: 'f32',
  vec2: 'vec2f',
  vec3: 'vec3f',
  vec4: 'vec4f',
  int: 'i32',
  bool: 'bool',
};
/**
 * The same in WGSL: `all`, one function to call with the line of sight, then every number, then every picture and its
 * sampler, and `rest`, which has to come with it.
 */
export function wgsl(v: Veil, steps: number): { all: string; rest: string } {
  const type = Object.keys(WORDS).join('|');
  const numbers = Object.keys(v.numbers);
  const pictures = Object.keys(v.pictures);
  const taken = pictures.map(p => `${p}: ${solid(v, p) ? 'texture_3d' : 'texture_2d'}<f32>, ${p}_by: sampler`);
  const given = pictures.map(p => `${p}, ${p}_by`).join(', ');
  let code = v.code.replace(/\/\/.*$/gm, '');
  const own = [...code.matchAll(new RegExp(`^(?:${type}) (\\w+)\\(`, 'gm'))].map(m => m[1]);
  // Pictures can't be reached from everywhere, as numbers can, so every function hands them on to the next.
  if (own.length) {
    const calls = new RegExp(`\\b(${own.join('|')})\\(`, 'g');
    code = code.replace(calls, (_, f: string) => `${f}(${given}, `);
  }
  /** The first line of a function. What it takes can't be written to in WGSL, so it is copied. */
  const head = (_: string, back: string, f: string, list: string) => {
    const args = list
      .slice(given.length + 2)
      .split(',')
      .map(a => a.trim().split(' '));
    const takes = [...taken, ...args.map(([t, a]) => `${a}_: ${WORDS[t]}`)].join(', ');
    const copies = args.map(([, a]) => `  var ${a} = ${a}_;`).join('\n');
    return `fn ${f}(${takes}) -> ${WORDS[back]} {\n${copies}`;
  };
  code = code
    .replace(new RegExp(`^(${type}) (\\w+)\\(([^)]*)\\) \\{`, 'gm'), head)
    .replace(new RegExp(`\\bconst (${type}) (\\w+) =`, 'g'), (_, t: string, n: string) => `const ${n}: ${WORDS[t]} =`)
    .replace(new RegExp(`\\b(${type}) (\\w+) =`, 'g'), (_, t: string, n: string) => `var ${n}: ${WORDS[t]} =`)
    .replace(/\b(vec[234]|float|int)\(/g, (_, t: string) => `${WORDS[t]}(`)
    .replace(/\btextureLod\((\w+),/g, 'textureSampleLevel($1, $1_by,');
  const rest = `${numbers.map(n => `var<private> ${n}: vec4f;`).join('\n')}
const STEPS: i32 = ${steps};
${code}`;
  const extras = [...numbers.map(n => `${n}_: vec4f`), ...taken].join(', ');
  return {
    rest,
    all: `fn veiled(from_: vec3f, way_: vec3f, far_: f32, dither_: f32, ${extras}) -> vec4f {
${numbers.map(n => `  ${n} = ${n}_;`).join('\n')}
  return veil(${given}, from_, way_, far_, dither_);
}`,
  };
}

const VERT = `
out vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
/** Out along the line of sight for every metre away from the plane of the eye, and how far off a depth is. */
const VIEW = `
uniform sampler2D depths;
uniform vec4 unproj;
uniform vec2 shift;
float away(vec2 at) { return unproj.w / (unproj.z + textureLod(depths, at, 0.).x); }`;

/** Goes along every line of sight through the veil. */
const through = (veil: Veil) => `
in vec2 coord;
layout(location = 0) out vec4 seen;
uniform mat4 toWorld;
${VIEW}
${GLSL(veil)}
void main() {
  vec3 ray = vec3((coord * 2. - 1. + shift) * unproj.xy, -1.);
  float along = length(ray);
  // Sixteen different starts in every square of four by four, which are then evened out.
  ivec2 at = ivec2(gl_FragCoord.xy) & 3;
  int a = at.x ^ at.y, order = ((a & 1) << 3) | ((at.y & 1) << 2) | (a & 2) | (at.y >> 1);
  seen = veil(toWorld[3].xyz, mat3(toWorld) * (ray / along), away(coord) * along, (float(order) + .5) / 16.);
}`;

/**
 * The four taps are each in the middle of four pixels, and so take in the whole square, but for whatever is much nearer
 * or farther.
 */
const EVEN = `
in vec2 coord;
layout(location = 0) out vec4 seen;
uniform sampler2D small;
uniform vec2 size;
${VIEW}
void main() {
  float near = 1. / (1. + away(coord) * .12), weight = .0001;
  vec4 sum = vec4(0.);
  for (int i = 0; i < 4; i++) {
    vec2 at = coord + (vec2(i & 1, i >> 1) * 2. - .5) / size;
    float off = (1. / (1. + away(at) * .12) - near) * 60., w = 1. / (1. + off * off);
    sum += texture(small, at) * w; weight += w;
  }
  seen = sum / weight;
}`;

/** Lays it over the canvas at full size, without spilling over the edges of what is in front. */
const OVER = `
in vec2 coord;
layout(location = 0) out vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
uniform sampler2D small;
uniform vec2 size;
${VIEW}
void main() {
  float near = 1. / (1. + away(coord) * .12), weight = .0001;
  vec4 sum = vec4(0.);
  for (int i = 0; i < 4; i++) {
    vec2 at = coord + (vec2(i & 1, i >> 1) * 2. - 1.) * .5 / size;
    float off = (1. / (1. + away((floor(at * size) + .5) / size) * .12) - near) * 60., w = 1. / (1. + off * off);
    sum += texture(small, at) * w; weight += w;
  }
  sum /= weight;
  if (sum.a < .003) discard;
  gl_FragColor = vec4(sum.rgb / sum.a, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * sum.a, sum.a);
}`;

const small = () =>
  new WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    stencilBuffer: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    type: HalfFloatType,
  });

/** Draws one over the canvas, once the field is on it. */
export class VeilPass {
  readonly veil: Veil;
  private small = small();
  private smooth = small();
  private shared = {
    depths: { value: null as Texture | null },
    unproj: { value: new Vector4() },
    shift: { value: new Vector2() },
    size: { value: new Vector2() },
    toWorld: { value: new Matrix4() },
  };
  private through: ShaderMaterial;
  private even: ShaderMaterial;
  private over: ShaderMaterial;
  private throughQuad: FullScreenQuad;
  private evenQuad: FullScreenQuad;
  private overQuad: FullScreenQuad;
  constructor(veil: Veil) {
    this.veil = veil;
    this.through = new ShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      defines: { STEPS: FINE.High.steps },
      uniforms: { ...this.shared, ...veil.numbers, ...veil.pictures },
      vertexShader: VERT,
      fragmentShader: through(veil),
    });
    this.even = new ShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: { ...this.shared, small: { value: this.small.texture } },
      vertexShader: VERT,
      fragmentShader: EVEN,
    });
    this.over = new ShaderMaterial({
      glslVersion: GLSL3,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: { ...this.shared, small: { value: this.smooth.texture } },
      vertexShader: VERT,
      // It lies over what is there, and what is there stays as solid as it was.
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      fragmentShader: OVER,
    });
    this.throughQuad = new FullScreenQuad(this.through);
    this.evenQuad = new FullScreenQuad(this.even);
    this.overQuad = new FullScreenQuad(this.over);
  }
  draw(gl: WebGLRenderer, cam: PerspectiveCamera, depths: Texture, level: 'Medium' | 'High') {
    if (!this.veil.on) return;
    const { width, height } = gl.domElement;
    const { steps, wide } = FINE[level];
    const k = Math.min(0.5, wide / width);
    const w = Math.max(1, Math.round(width * k));
    const h = Math.max(1, Math.round(height * k));
    const p = cam.projectionMatrix.elements;
    const s = this.shared;
    this.small.setSize(w, h);
    this.smooth.setSize(w, h);
    s.depths.value = depths;
    s.size.value.set(w, h);
    s.shift.value.set(p[8], p[9]);
    unprojection(cam, s.unproj.value);
    s.toWorld.value.copy(cam.matrixWorld);
    if (this.through.defines.STEPS !== steps) {
      this.through.defines.STEPS = steps;
      this.through.needsUpdate = true;
    }
    gl.setRenderTarget(this.small);
    this.throughQuad.render(gl);
    gl.setRenderTarget(this.smooth);
    this.evenQuad.render(gl);
    gl.setRenderTarget(null);
    this.overQuad.render(gl);
  }
  /** Makes its shaders ready before there is anything to see. */
  compileAsync(gl: WebGLRenderer, level: 'Medium' | 'High') {
    const eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const flat = new PlaneGeometry(2, 2);
    const was = gl.getRenderTarget();
    this.through.defines.STEPS = FINE[level].steps;
    const over = gl.compileAsync(new Mesh(flat, this.over), eye);
    try {
      gl.setRenderTarget(this.small);
      return Promise.all([
        over,
        gl.compileAsync(new Mesh(flat, this.through), eye),
        gl.compileAsync(new Mesh(flat, this.even), eye),
      ]);
    } finally {
      gl.setRenderTarget(was);
    }
  }
  dispose() {
    for (const it of [
      this.small,
      this.smooth,
      this.through,
      this.even,
      this.over,
      this.throughQuad,
      this.evenQuad,
      this.overQuad,
    ])
      it.dispose();
  }
}

// The last pass: the scene with clean edges, and then the paper it is printed on, which has a little grain and whose first ink lies a hair out of line.
// Both stay where they are on the screen, as paper does, so nothing crawls.
import { DataTexture, DepthTexture, FloatType, NearestFilter, RedFormat, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector2, WebGLRenderTarget } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Ctx, Frame } from './layer.ts';

/** Somewhere to draw to that keeps colours as they are seen on the screen, so that what is see-through mixes there as it does on the canvas, and with the same programs. */
export function sheetOf(width: number, height: number, samples = 0, reversed = false) {
  // Reversed, depths have to be kept as floats: those are finest near nothing, which is then what is far, so two things a hair apart are told apart right across the island.
  const t = new WebGLRenderTarget(width, height, { samples, colorSpace: SRGBColorSpace, generateMipmaps: false, resolveDepthBuffer: false, ...(reversed ? { depthTexture: new DepthTexture(width, height, FloatType) } : {}) });
  // Three only leaves colours as they are for a screen, and this is how it tells one.
  (t as { isXRRenderTarget?: boolean }).isXRRenderTarget = true;
  // The picture has to be kept just as the samples it is made from are.
  t.texture.internalFormat = 'RGBA8';
  return t;
}
/** Pixels of paper before it comes again. */
const SIZE = 256;
function paper() {
  const at = new Uint8Array(SIZE * SIZE), rnd = (x: number, y: number, n: number) => { const v = Math.sin((x & 255) * 127.1 + (y & 255) * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  // Fibres a few pixels long, over specks as fine as there can be.
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) at[y * SIZE + x] = 255 * (0.45 * rnd(x, y, 1) + 0.3 * (rnd(x >> 1, y >> 1, 2) + rnd(x + 1 >> 1, y >> 1, 2)) / 2 + 0.25 * (rnd(x >> 2, y, 3) + rnd(x, y >> 2, 4)) / 2);
  const t = new DataTexture(at, SIZE, SIZE, RedFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = t.minFilter = NearestFilter; t.needsUpdate = true;
  return t;
}
export function finish({ gl, scene, cam }: Ctx) {
  const grain = paper(), map = { value: null as WebGLRenderTarget['texture'] | null }, one = { value: new Vector2() }, much = { value: 1 };
  const material = (defines: Record<string, number>) => new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map, one, much, grain: { value: grain } }, defines,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 at; uniform sampler2D map, grain; uniform vec2 one; uniform float much;
float lum(vec3 c) { return dot(c, vec3(.35, .5, .15)); }
void main() {
#ifdef FAST
  // Steps along edges are smoothed over afterwards, which costs less than drawing more of them.
  vec3 c = texture2D(map, at).rgb; float m = lum(c), a = lum(texture2D(map, at + vec2(-.5, -.5) * one).rgb), b = lum(texture2D(map, at + vec2(.5, -.5) * one).rgb), d = lum(texture2D(map, at + vec2(-.5, .5) * one).rgb), e = lum(texture2D(map, at + .5 * one).rgb);
  float lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e)));
  if (hi - lo > .05) {
    vec2 way = vec2(d + e - a - b, a + d - b - e); way = clamp(way / (min(abs(way.x), abs(way.y)) + .02), -6., 6.) * one;
    vec3 near = .5 * (texture2D(map, at - way * .1667).rgb + texture2D(map, at + way * .1667).rgb), wide = near * .5 + .25 * (texture2D(map, at - way * .5).rgb + texture2D(map, at + way * .5).rgb); float l = lum(wide);
    c = l < lo || l > hi ? near : wide;
  }
#else
  vec3 c = texture2D(map, at).rgb;
#endif
#ifdef PAPER
  c.r += texture2D(map, at + vec2(.55, -.35) * one * much).r - texture2D(map, at).r;
  float g = texture2D(grain, gl_FragCoord.xy / ${SIZE}.).r - .5;
  c += g * .042 * much;
#endif
  gl_FragColor = vec4(c, 1.);
}` });
  // Medium has its edges smoothed afterwards as Low does, as more samples of them are half of what a frame costs without a good graphics card.
  const fine = new FullScreenQuad(material({ PAPER: 1 })), middling = new FullScreenQuad(material({ FAST: 1, PAPER: 1 })), fast = new FullScreenQuad(material({ FAST: 1 })), size = new Vector2();
  let sheet: WebGLRenderTarget | null = null;
  return {
    show(f: Frame) {
      gl.getDrawingBufferSize(size);
      const high = !f.low && f.level === 'High', samples = high ? 4 : 0;
      if (!sheet || sheet.width !== size.x || sheet.height !== size.y || sheet.samples !== samples) { sheet?.dispose(); sheet = sheetOf(size.x, size.y, samples, gl.capabilities.reversedDepthBuffer); map.value = sheet.texture; one.value.set(1 / size.x, 1 / size.y); }
      gl.setRenderTarget(sheet); gl.clear(true, true, false); gl.render(scene, cam); f.hands?.();
      gl.setRenderTarget(null); (f.low ? fast : high ? fine : middling).render(gl);
    },
    dispose() { sheet?.dispose(); grain.dispose(); for (const q of [fine, middling, fast]) { q.material.dispose(); q.dispose(); } },
  };
}

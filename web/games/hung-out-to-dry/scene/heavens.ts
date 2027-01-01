// The sky, painted once onto a strip that goes all the way round.
import {
  BackSide,
  Color,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderTarget,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import * as look from './look.ts';
import { TONE, weather } from './paint.ts';
import { V } from '../plane/parts.ts';

const NOISE = `float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); \
return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn(p); \
p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;

export class Heavens {
  private dome: Mesh;
  private strip: WebGLRenderTarget;
  private paint: ShaderMaterial;
  /** What the strip is painted from, and with. */
  private sheet = new Scene();
  private quad: Mesh;
  private cam = new OrthographicCamera();
  private gl: WebGLRenderer;
  constructor(gl: WebGLRenderer, scene: Scene, strong: boolean) {
    this.gl = gl;
    this.strip = new WebGLRenderTarget(strong ? 2048 : 1024, strong ? 768 : 384, { depthBuffer: false });
    this.strip.texture.wrapS = RepeatWrapping;
    weather.sky.value = this.strip.texture;
    const u = {
      sun: { value: V(...look.SUN).normalize() },
      sc: { value: new Color(look.LIGHT.sun) },
      haze: { value: new Color(look.LIGHT.haze) },
      rose: { value: new Color(look.LIGHT.rose) },
      top: { value: new Color(look.LIGHT.top) },
      cl: { value: new Color(look.CLOUD.lit) },
      cs: { value: new Color(look.CLOUD.shade) },
    };
    // Painted once onto a strip that goes all the way round, and blended where its ends meet.
    this.paint = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      vertexShader:
        'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `${NOISE}${TONE}varying vec2 u; uniform vec3 sun, sc, haze, rose, top, cl, cs;
void main() {
  float a = (u.x - .5) * 6.28318, y = u.y * 1.05 - .05, r = sqrt(max(0., 1. - y * y)); \
vec3 v = vec3(sin(a) * r, y, -cos(a) * r); y = max(y, 0.);
  vec3 c = mix(haze, rose, smoothstep(.02, .22, y)); c = mix(c, top, smoothstep(.12, .6, y)); \
float s = max(dot(v, sun), 0.); c += sc * (pow(s, 6.) * .34 + pow(s, 40.) * .3 + pow(s, 900.) * 4.);
  vec2 q = vec2(a * 3.2, y * 9.), q2 = q - vec2(20.106, 0.); float k = smoothstep(2.5, 3.14, a) * .5, k2 = smoothstep(-2.5, -3.14, a) * .5;
  q2 = a > 0. ? q - vec2(20.106, 0.) : q + vec2(20.106, 0.); k = max(k, k2);
  float n = mix(fbm(q * 1.3 + 3.), fbm(q2 * 1.3 + 3.), k), n2 = mix(fbm(q * 1.3 + vec2(3.12, 3.25)), fbm(q2 * 1.3 + vec2(3.12, 3.25)), k);
  float b = smoothstep(0., .06, y) * smoothstep(.62, .12, y), m = smoothstep(.655, .685, \
n + b * .12 - .3 * smoothstep(.29, .42, y)) * b; // None high up, where the strip is squeezed together and they would be thin columns.
  c = mix(c, mix(cs, cl, smoothstep(.35, .5, .55 + (n - n2) * 4.5)), m);
  // Other islands, a long way off, that come up out of the haze.
  for (float i = 0.; i < 2.; i++) {
    vec2 w = vec2(sin(a), cos(a)); float g = smoothstep(.42, .7, vn(w * 2.6 + 9. + i * 17.)), \
n = fbm(w * (15. + i * 9.) + 30. * i + 40.), t = g * (.004 + (.25 - i * .11) * n * n * n * g);
    c = mix(c, mix(rose, top, .42 + i * .12) * (1.05 - .15 * i), smoothstep(t + .0008, t - .0008, y) * smoothstep(0., \
.008, y) * (.34 + i * .16) * step(.001, g));
  }
  gl_FragColor = vec4(toned(c), 1.);
}`,
    });
    const mat = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: { t: { value: this.strip.texture } },
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww; }',
      fragmentShader: `varying vec3 d; uniform sampler2D t; void main() { vec3 v = normalize(d); \
gl_FragColor = vec4(textureLod(t, vec2(atan(v.x, -v.z) / 6.28318 + .5, clamp((v.y + .05) / 1.05, 0., 1.)), 0.).rgb, 1.); }`,
    });
    this.dome = new Mesh(new SphereGeometry(5000, 32, 24), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 0.5;
    scene.add(this.dome);
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.paint);
    this.quad.frustumCulled = false;
    this.sheet.add(this.quad);
  }
  /** Begins to compile what it is painted with. */
  compile() {
    this.gl.setRenderTarget(this.strip);
    this.gl.compile(this.sheet, this.cam);
    this.gl.setRenderTarget(null);
  }
  /** Once, before anything is drawn, and again when the graphics card has lost it. */
  repaint() {
    this.gl.setRenderTarget(this.strip);
    this.gl.render(this.sheet, this.cam);
    this.gl.setRenderTarget(null);
  }
  /** It goes wherever the camera does. */
  update(cam: Vector3) {
    this.dome.position.copy(cam);
  }
  dispose() {
    this.paint.dispose();
    this.quad.geometry.dispose();
    (this.dome.material as ShaderMaterial).dispose();
    this.dome.geometry.dispose();
    this.strip.dispose();
  }
}

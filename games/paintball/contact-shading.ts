import { DepthTexture, type DirectionalLight, LinearFilter, Matrix4, type PerspectiveCamera, type Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FULLSCREEN_VERT = `
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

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

  private aoMaterial = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      depths: { value: this.target.depthTexture },
      shadow: { value: null }, toSun: { value: this.toSun }, sunDir: { value: this.sunDir },
      halfPixel: { value: this.halfPixel }, unproj: { value: this.unproj },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D depths;
uniform mat4 toSun;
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
  return pointAt(uv, texture2D(depths, uv).x);
}
float shade(vec3 p, float phase) {
  if (p.z < -110.0) return 1.0;
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  float scale = min(20.0, 0.85 / (-p.z * unproj.y * halfPixel.y));
  float sum = 0.0;
  // A 6-tap spiral at reduced resolution. Round to texel centres to avoid false slopes on flats.
  float angle = phase * 0.74;
  vec2 ray = vec2(cos(angle), sin(angle));
  for (int i = 0; i < 6; i++) {
    float t = (float(i) + 0.5) * (1.0 / 6.0);
    vec2 uv = coord + round(ray * (1.0 + scale * t * t)) * halfPixel;
    vec3 d = point(uv) - p;
    float r = length(d);
    sum += max(0.0, dot(n, d) / max(r, 0.0001) - 0.06) * (1.0 - smoothstep(0.1, 1.65, r));
    ray = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * ray;
  }
  return 1.0 - min(0.63, sum * 0.357) * (1.0 - smoothstep(45.0, 110.0, -p.z));
}
void main() {
  float d0 = texture2D(depths, coord).x;
  vec3 p = pointAt(coord, d0);
  float phase = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  float ao = shade(p, phase);
  // Sample the cached sunlight along the first few metres of the line of sight.
  float lenP = length(p);
  vec3 direction = p / max(lenP, 0.0001);
  float reach = min(30.0, lenP);
  float forward = max(0.0, dot(direction, sunDir));
  float f2 = forward * forward;
  float scatter = 0.000024 + 0.00066 * (f2 * f2 * forward);
  float glow = 0.0;
  if (reach * scatter > 0.0002) {
    vec3 start = toSun[3].xyz;
    vec3 delta = mat3(toSun) * direction * reach;
    float lit = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 pos = start + delta * ((float(i) + phase) * 0.25);
      lit += texture(shadow, pos);
    }
    glow = min(1.0, reach * (lit * 2.0) * scatter * 4.0);
  }
  gl_FragColor = vec4(ao, glow, 0.0, 1.0);
}`,
  });

  private compositeMaterial = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      frame: { value: this.target.texture },
      aoMap: { value: this.half.texture },
    },
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D frame, aoMap;
void main() {
  vec3 col = texture2D(frame, coord).rgb;
  vec2 ag = texture2D(aoMap, coord).rg;
  col = col * ag.x * 1.055 + (ag.y * 0.25) * vec3(1.0, 0.75, 0.42);
  vec2 edge = coord - 0.5;
  col *= 1.0 - 0.42 * dot(edge, edge);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });

  private aoQuad = new FullScreenQuad(this.aoMaterial);
  private screen = new FullScreenQuad(this.compositeMaterial);

  constructor() {
    this.target.texture.minFilter = LinearFilter;
    this.target.texture.magFilter = LinearFilter;
  }

  draw(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, sun: DirectionalLight) {
    const { width, height } = gl.domElement;
    const scale = Math.min(0.5, 640 / width);
    const hw = Math.max(1, Math.round(width * scale)), hh = Math.max(1, Math.round(height * scale));
    this.target.setSize(width, height);
    this.half.setSize(hw, hh);
    this.halfPixel.set(1 / hw, 1 / hh);
    const p = camera.projectionMatrix.elements;
    this.unproj.set(1 / p[0], 1 / p[5], p[10], p[14]);

    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, camera);

    this.toSun.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    const e = this.toSun.elements;
    this.sunDir.set(-e[2], -e[6], -e[10]).normalize();
    this.aoMaterial.uniforms.shadow.value = sun.shadow.map!.depthTexture;

    gl.setRenderTarget(this.half);
    this.aoQuad.render(gl);

    gl.setRenderTarget(null);
    this.screen.render(gl);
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

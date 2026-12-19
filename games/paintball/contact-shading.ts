import { DepthTexture, type DirectionalLight, Matrix4, type PerspectiveCamera, type Scene, ShaderMaterial, SRGBColorSpace, Vector2, type WebGLRenderer, WebGLRenderTarget } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Small-scale occlusion for the feet of props, wall seams and moving objects.
 * Draw hands separately afterwards so the marker cannot darken the field. */
export class ContactShading {
  private target = new WebGLRenderTarget(1, 1, { samples: 4, colorSpace: SRGBColorSpace, depthTexture: new DepthTexture(1, 1) });
  private pixel = new Vector2();
  private toSun = new Matrix4();
  private material = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      frame: { value: this.target.texture }, depths: { value: this.target.depthTexture },
      shadow: { value: null }, toSun: { value: this.toSun },
      pixel: { value: this.pixel }, unproject: { value: null },
    },
    vertexShader: `
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D frame, depths;
uniform mat4 unproject, toSun;
uniform highp sampler2DShadow shadow;
uniform vec2 pixel;
vec3 point(vec2 p) {
  vec4 v = unproject * vec4(vec3(p, texture2D(depths, p).x) * 2.0 - 1.0, 1.0);
  return v.xyz / v.w;
}
// Use the neighbour on the same surface at silhouettes.
vec3 tangent(vec3 p, vec2 stepUV) {
  vec3 a = point(coord + stepUV) - p, b = p - point(coord - stepUV);
  return abs(a.z) < abs(b.z) ? a : b;
}
float shade(vec3 p, float phase) {
  if (p.z < -110.0) return 1.0;
  vec3 n = normalize(cross(tangent(p, vec2(pixel.x, 0.0)), tangent(p, vec2(0.0, pixel.y))));
  float scale = min(52.0, 0.85 / (-p.z * unproject[1].y * pixel.y));
  float sum = 0.0;
  // A spiral in screen space. Round to texel centres to avoid a false slope on flat surfaces.
  float angle = phase * 0.74;
  vec2 ray = vec2(cos(angle), sin(angle));
  for (int i = 0; i < 16; i++) {
    float t = (float(i) + 0.5) / 16.0;
    vec2 uv = coord + round(ray * (1.0 + scale * t * t)) * pixel;
    vec3 d = point(uv) - p;
    float r = length(d);
    sum += max(0.0, dot(n, d) / max(r, 0.0001) - 0.06) * (1.0 - smoothstep(0.1, 1.65, r));
    ray = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * ray;
  }
  return 1.0 - min(0.63, sum * 0.134) * (1.0 - smoothstep(45.0, 110.0, -p.z));
}
void main() {
  vec3 col = texture2D(frame, coord).rgb;
  vec3 p = point(coord);
  float phase = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  col *= shade(p, phase);
  // Sample the cached sunlight along the first few metres of the line of sight.
  // Only light up dust in open air, with stronger scattering towards the sun.
  vec3 direction = normalize(p);
  float reach = min(30.0, length(p));
  vec3 start = toSun[3].xyz;
  vec3 delta = mat3(toSun) * direction * reach;
  float lit = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 pos = start + delta * ((float(i) + phase) * 0.125);
    lit += texture(shadow, pos);
  }
  float forward = max(0.0, dot(direction, -normalize(vec3(toSun[0].z, toSun[1].z, toSun[2].z))));
  float glow = reach * lit * (0.000024 + 0.00066 * pow(forward, 5.0));
  col = col * 1.055 + glow * vec3(1.0, 0.75, 0.42);
  vec2 edge = coord - 0.5;
  col *= 1.0 - 0.42 * dot(edge, edge);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
  private screen = new FullScreenQuad(this.material);

  draw(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, sun: DirectionalLight) {
    const { width, height } = gl.domElement;
    this.target.setSize(width, height);
    this.pixel.set(1 / width, 1 / height);
    this.material.uniforms.unproject.value = camera.projectionMatrixInverse;
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    this.toSun.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld);
    this.material.uniforms.shadow.value = sun.shadow.map!.depthTexture;
    this.screen.render(gl);
  }
  dispose() {
    this.target.dispose();
    this.material.dispose();
    this.screen.dispose();
  }
}

import {
  FramebufferTexture,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { angle } from '../kit/math.ts';
import { lit } from './shading.ts';
import { style } from './style.ts';

const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new PlaneGeometry(2, 2);

/**
 * The turn blur's reach this frame, in the units of `TurnBlur.radius` before the aspect is applied. Ultra draws its own
 * blur from it.
 */
export const turning = new Vector2();

/** The field has already been drawn, with or without lighting effects. Sample that
 * one frame along the turn, before the gun and HUD. Never blend in an old frame. */
export class TurnBlur {
  private yaw = 0;
  private pitch = 0;
  private tracking = false;
  private radius = new Vector2();
  private frame = new FramebufferTexture(1, 1);
  private material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { frame: { value: this.frame }, radius: { value: this.radius } },
    vertexShader: `
varying vec2 coord;
void main() {
  coord = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`,
    fragmentShader: `
varying vec2 coord;
uniform sampler2D frame;
uniform vec2 radius;
void main() {
  // Keep the sight line clear. The copied canvas is already in display colours.
  vec2 d = radius * smoothstep(.12, .53, length(coord - .5)) / 3.;
  vec3 col = texture2D(frame, coord).rgb * 4.;
  for (int i = 1; i <= 3; i++) {
    vec2 offset = float(i) * d;
    col += (4. - float(i)) * (texture2D(frame, coord + offset).rgb + texture2D(frame, coord - offset).rgb);
  }
  gl_FragColor = vec4(col / 16., 1.);
}`,
  });
  private quad = new FullScreenQuad(this.material);

  update(yaw: number, pitch: number, dt: number, strength: number) {
    const dx = angle(yaw - this.yaw) * Math.cos(pitch);
    const dy = this.pitch - pitch;
    const was = this.tracking;
    this.yaw = yaw;
    this.pitch = pitch;
    this.tracking = strength > 0;
    this.radius.set(0, 0);
    turning.set(0, 0);
    if (!was || !this.tracking || dt <= 0 || dt > 0.1) return;
    // Ignore camera cuts and fine adjustments. Full strength at about a turn a second.
    const distance = Math.hypot(dx, dy);
    const speed = distance / dt;
    if (distance > 0.75 || speed <= 1.5) return;
    this.radius.set(dx, dy).multiplyScalar((0.008 * strength * Math.min(1, (speed - 1.5) / 4.5)) / distance);
    turning.copy(this.radius);
  }

  draw(gl: WebGLRenderer) {
    const { width, height } = gl.domElement;
    if (this.radius.length() * height < 0.5) return;
    if (this.frame.image.width !== width || this.frame.image.height !== height) {
      this.frame.dispose();
      this.frame = new FramebufferTexture(width, height);
      this.frame.minFilter = this.frame.magFilter = LinearFilter;
      this.material.uniforms.frame.value = this.frame;
    }
    this.radius.x *= height / width;
    gl.copyFramebufferToTexture(this.frame);
    this.quad.render(gl);
  }

  compileAsync(gl: WebGLRenderer) {
    return gl.compileAsync(new Mesh(quadGeo, this.material), quadCamera);
  }
  dispose() {
    this.frame.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}

/** The ball flies along local -Z. Fade and taper a translucent box behind it. */
export function streakMaterial() {
  const m = lit(new MeshLambertMaterial({ transparent: true, depthWrite: false, opacity: style.now ? 0.6 : 0.46 }));
  // Another look's are flat paper all along, in shapes of their own.
  if (style.now) return m;
  const before = m.onBeforeCompile;
  m.userData.ultra = { kind: 'streak' };
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.vertexShader =
      'varying float fade;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
fade = .5 - position.z;
transformed.xy *= .35 + .65 * fade;`,
      );
    s.fragmentShader =
      'varying float fade;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `diffuseColor.a *= fade;
#include <opaque_fragment>`,
      );
  };
  return m;
}

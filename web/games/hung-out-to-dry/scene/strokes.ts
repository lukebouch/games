// Brush strokes: air streaming off a wing, the slash where a line was cut, and foam on the sea. Filled again every
// frame.
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector3,
  ZeroFactor,
  type Material,
  type Scene,
} from 'three';
import * as look from './look.ts';
import { tint } from './puffs.ts';
import { clamp } from '../../../kit/math.ts';

/** Corners there is room for in each, and points in one stroke. */
const ROOM = 15000;
const LONG = 160;
/**
 * Something solid has ink round it. Air has none, or it would look like rope. Foam lies flat on the water and is
 * painted along with it.
 */
export type Kind = 'solid' | 'air' | 'foam';
const LENS = [6, 13] as const;
class Paper {
  private pos = new Float32Array(ROOM * 3);
  private col = new Uint8Array(ROOM * 4);
  private geo = new BufferGeometry();
  readonly mesh: Mesh;
  n = 0;
  constructor(scene: Scene, air: boolean) {
    const { geo, pos, col } = this;
    geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
    geo.setAttribute('tone', new BufferAttribute(col, 4, true).setUsage(DynamicDrawUsage));
    // The colors are what is seen, and not lit. How see-through it is does for the air, and how far it is to be brushed
    // for the rest.
    this.mesh = new Mesh(
      geo,
      new ShaderMaterial({
        side: DoubleSide,
        uniforms: { haze: { value: new Color().copyLinearToSRGB(new Color(look.LIGHT.haze)) } },
        ...(air
          ? {
              transparent: true,
              depthWrite: false,
              blending: CustomBlending,
              blendEquation: AddEquation,
              blendSrc: SrcAlphaFactor,
              blendDst: OneMinusSrcAlphaFactor,
              blendSrcAlpha: ZeroFactor,
              blendDstAlpha: OneMinusSrcAlphaFactor,
            }
          : {}),
        vertexShader:
          'attribute vec4 tone; varying vec4 c; varying float far; void main() { c = tone; vec4 v = modelViewMatrix * vec4(position, 1.); far = -v.z; gl_Position = projectionMatrix * v; }',
        fragmentShader: `varying vec4 c; varying float far; uniform vec3 haze; void main() { gl_FragColor = vec4(mix(c.rgb, haze, smoothstep(${look.FOG[0].toFixed(1)}, ${look.FOG[1].toFixed(1)}, far)), c.a); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = air ? 2 : 0;
    scene.add(this.mesh);
  }
  corner(x: number, y: number, z: number, r: number, g: number, b: number, a: number) {
    const { pos, col } = this;
    const i = this.n * 3;
    const j = this.n * 4;
    pos[i] = x;
    pos[i + 1] = y;
    pos[i + 2] = z;
    col[j] = r;
    col[j + 1] = g;
    col[j + 2] = b;
    col[j + 3] = a;
    this.n++;
  }
  end() {
    const { geo, n } = this;
    this.mesh.visible = n > 0;
    geo.setDrawRange(0, Math.max(3, n));
    if (n) {
      for (const [k, w] of [
        ['position', 3],
        ['tone', 4],
      ] as const) {
        const a = geo.attributes[k] as BufferAttribute;
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * w);
        a.needsUpdate = true;
      }
    }
  }
}
export class Strokes {
  private solid: Paper;
  private air: Paper;
  private p = new Float32Array(LONG * 5);
  private k = 0;
  private cam: Vector3;
  private c = new Color();
  constructor(scene: Scene, cam: Vector3) {
    this.cam = cam;
    this.solid = new Paper(scene, false);
    this.air = new Paper(scene, true);
  }
  begin() {
    this.solid.n = this.air.n = 0;
    this.k = 0;
  }
  /** The next place a stroke goes through, how wide it is there, and for air how much of it is left, 0 to 1. */
  to(x: number, y: number, z: number, w: number, a = 1) {
    if (this.k >= LONG) return;
    const { p } = this;
    const i = this.k++ * 5;
    p[i] = x;
    p[i + 1] = y;
    p[i + 2] = z;
    p[i + 3] = w;
    p[i + 4] = a;
  }
  /**
   * Draws it through everywhere it was sent. It turns its face to the camera, or lies flat if it is foam, or stands the
   * way it is told to, which is `ax`, `ay`, `az` and goes for up.
   */
  draw(kind: Kind, color: string, alpha = 1, ax = 0, ay = 0, az = 0) {
    const { p, cam, k } = this;
    const on = kind === 'air' ? this.air : this.solid;
    this.k = 0;
    if (k < 2 || on.n + (k - 1) * 6 > ROOM) return;
    const { r, g, b } = this.c.copyLinearToSRGB(tint(color));
    const R = Math.round(r * 255);
    const G = Math.round(g * 255);
    const B = Math.round(b * 255);
    const thick = (i: number) => (kind === 'air' ? Math.round(alpha * p[i * 5 + 4] * 255) : kind === 'foam' ? 255 : 0);
    let lx = 0;
    let ly = 0;
    let lz = 0;
    let rx = 0;
    let ry = 0;
    let rz = 0;
    let was = 0;
    for (let i = 0; i < k; i++) {
      const j = i * 5;
      const A = thick(i);
      const a = Math.max(0, i - 1) * 5;
      const c = Math.min(k - 1, i + 1) * 5;
      const dx = p[c] - p[a];
      const dy = p[c + 1] - p[a + 1];
      const dz = p[c + 2] - p[a + 2];
      const x = p[j];
      const y = p[j + 1];
      const z = p[j + 2];
      const ex = cam.x - x;
      const ey = cam.y - y;
      const ez = cam.z - z;
      let sx = dy * ez - dz * ey;
      let sy = dz * ex - dx * ez;
      let sz = dx * ey - dy * ex;
      if (kind === 'foam') {
        sx = dz;
        sy = 0;
        sz = -dx;
      } else if (ay) {
        sx = ax;
        sy = ay;
        sz = az;
      }
      const w =
        (p[j + 3] * (kind === 'foam' ? 1 : clamp((Math.hypot(ex, ey, ez) - LENS[0]) / (LENS[1] - LENS[0]), 0, 1))) /
        (Math.hypot(sx, sy, sz) || 1);
      sx *= w;
      sy *= w;
      sz *= w;
      if (i) {
        on.corner(lx, ly, lz, R, G, B, was);
        on.corner(rx, ry, rz, R, G, B, was);
        on.corner(x + sx, y + sy, z + sz, R, G, B, A);
        on.corner(x + sx, y + sy, z + sz, R, G, B, A);
        on.corner(rx, ry, rz, R, G, B, was);
        on.corner(x - sx, y - sy, z - sz, R, G, B, A);
      }
      was = A;
      lx = x + sx;
      ly = y + sy;
      lz = z + sz;
      rx = x - sx;
      ry = y - sy;
      rz = z - sz;
    }
  }
  end() {
    this.solid.end();
    this.air.end();
  }
  get hidden() {
    return [this.solid.mesh, this.air.mesh];
  }
  dispose() {
    for (const { mesh } of [this.solid, this.air]) {
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
    }
  }
}

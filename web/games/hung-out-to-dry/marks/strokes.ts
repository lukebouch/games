// Brush strokes: air streaming off a wing, the slash where a line was cut, and foam on the sea. Filled again every
// frame.
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Mesh,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector3,
  ZeroFactor,
  type Material,
  type Scene,
} from 'three';
import * as look from '../scene/look.ts';
import { live } from '../scene/many.ts';
import { tint } from './tint.ts';
import { clamp } from '../../../kit/math.ts';

/** Corners there is room for in each, and points in one stroke. */
const ROOM = 15000;
const LONG = 160;
/** What is kept of a point: where it is, how wide the stroke is there, and how much of it is left. */
const POINT = 5;
/** A stroke is gone by the first of these from the camera, and whole from the second. */
const GONE = 6;
const WHOLE = 13;
/**
 * Something solid has ink round it. Air has none, or it would look like rope. Foam lies flat on the water and is
 * painted along with it.
 */
type Kind = 'solid' | 'air' | 'foam';
/** Air is seen through, and nothing behind it is hidden. */
const SEE_THROUGH = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
} as const;

class Paper {
  readonly mesh: Mesh;
  /** How many corners are drawn. */
  n = 0;
  private position = new Float32Array(ROOM * 3);
  private tone = new Uint8Array(ROOM * 4);
  private shape = new BufferGeometry();
  constructor(scene: Scene, air: boolean) {
    const { shape, position, tone } = this;
    shape.setAttribute('position', live(new BufferAttribute(position, 3)));
    shape.setAttribute('tone', live(new BufferAttribute(tone, 4, true)));
    // The colors are what is seen, and not lit. How see-through it is does for the air, and how far it is to be brushed
    // for the rest.
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        side: DoubleSide,
        uniforms: { haze: { value: new Color().copyLinearToSRGB(new Color(look.LIGHT.haze)) } },
        ...(air ? SEE_THROUGH : {}),
        vertexShader:
          'attribute vec4 tone; varying vec4 c; varying float far; void main() { c = tone; vec4 v = modelViewMatrix * vec4(position, 1.); far = -v.z; gl_Position = projectionMatrix * v; }',
        fragmentShader: `varying vec4 c; varying float far; uniform vec3 haze; void main() { gl_FragColor = vec4(mix(c.rgb, haze, smoothstep(${look.FOG[0].toFixed(1)}, ${look.FOG[1].toFixed(1)}, far)), c.a); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = air ? 2 : 0;
    scene.add(this.mesh);
  }
  /** Of a color, 0 to 255 each. */
  corner(x: number, y: number, z: number, r: number, g: number, b: number, a: number) {
    const { position, tone } = this;
    const i = this.n * 3;
    const j = this.n * 4;
    position[i] = x;
    position[i + 1] = y;
    position[i + 2] = z;
    tone[j] = r;
    tone[j + 1] = g;
    tone[j + 2] = b;
    tone[j + 3] = a;
    this.n++;
  }
  end() {
    const { shape, n } = this;
    this.mesh.visible = n > 0;
    shape.setDrawRange(0, Math.max(3, n));
    if (!n) return;
    for (const name of ['position', 'tone'] as const) {
      const numbers = shape.attributes[name] as BufferAttribute;
      numbers.clearUpdateRanges();
      numbers.addUpdateRange(0, n * numbers.itemSize);
      numbers.needsUpdate = true;
    }
  }
}

export class Strokes {
  private solid: Paper;
  private air: Paper;
  /** The stroke being made, and how many points it has. */
  private points = new Float32Array(LONG * POINT);
  private n = 0;
  private cam: Vector3;
  private color = new Color();
  constructor(scene: Scene, cam: Vector3) {
    this.cam = cam;
    this.solid = new Paper(scene, false);
    this.air = new Paper(scene, true);
  }
  begin() {
    this.solid.n = this.air.n = 0;
    this.n = 0;
  }
  /** The next place a stroke goes through, how wide it is there, and for air how much of it is left, 0 to 1. */
  to(x: number, y: number, z: number, wide: number, left = 1) {
    if (this.n >= LONG) return;
    const { points } = this;
    const i = this.n++ * POINT;
    points[i] = x;
    points[i + 1] = y;
    points[i + 2] = z;
    points[i + 3] = wide;
    points[i + 4] = left;
  }
  /**
   * Draws it through everywhere it was sent. It turns its face to the camera, or lies flat if it is foam, or stands the
   * way it is told to, which is `ax`, `ay`, `az` and goes for up. It runs for every stroke of every frame, so it is all
   * in one piece and makes nothing.
   */
  draw(kind: Kind, color: string, alpha = 1, ax = 0, ay = 0, az = 0) {
    const { points, cam, n } = this;
    const on = kind === 'air' ? this.air : this.solid;
    this.n = 0;
    if (n < 2 || on.n + (n - 1) * 6 > ROOM) return;
    const { r, g, b } = this.color.copyLinearToSRGB(tint(color));
    const red = Math.round(r * 255);
    const green = Math.round(g * 255);
    const blue = Math.round(b * 255);
    const foam = kind === 'foam';
    // The two edges at the last point, and how thick it was there.
    let lx = 0;
    let ly = 0;
    let lz = 0;
    let rx = 0;
    let ry = 0;
    let rz = 0;
    let was = 0;
    for (let i = 0; i < n; i++) {
      const at = i * POINT;
      const last = Math.max(0, i - 1) * POINT;
      const next = Math.min(n - 1, i + 1) * POINT;
      const dx = points[next] - points[last];
      const dy = points[next + 1] - points[last + 1];
      const dz = points[next + 2] - points[last + 2];
      const x = points[at];
      const y = points[at + 1];
      const z = points[at + 2];
      const ex = cam.x - x;
      const ey = cam.y - y;
      const ez = cam.z - z;
      // Which way its edges are.
      let sx = dy * ez - dz * ey;
      let sy = dz * ex - dx * ez;
      let sz = dx * ey - dy * ex;
      if (foam) {
        sx = dz;
        sy = 0;
        sz = -dx;
      } else if (ay) {
        sx = ax;
        sy = ay;
        sz = az;
      }
      const shown = foam ? 1 : clamp((Math.hypot(ex, ey, ez) - GONE) / (WHOLE - GONE), 0, 1);
      const half = (points[at + 3] * shown) / (Math.hypot(sx, sy, sz) || 1);
      sx *= half;
      sy *= half;
      sz *= half;
      let thick = foam ? 255 : 0;
      if (kind === 'air') thick = Math.round(alpha * points[at + 4] * 255);
      if (i) {
        on.corner(lx, ly, lz, red, green, blue, was);
        on.corner(rx, ry, rz, red, green, blue, was);
        on.corner(x + sx, y + sy, z + sz, red, green, blue, thick);
        on.corner(x + sx, y + sy, z + sz, red, green, blue, thick);
        on.corner(rx, ry, rz, red, green, blue, was);
        on.corner(x - sx, y - sy, z - sz, red, green, blue, thick);
      }
      was = thick;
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

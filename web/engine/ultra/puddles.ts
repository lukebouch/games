// The mirror in the wet streets of Lantern Express (rain.ts).
import { texture, uniform } from 'three/tsl';
import {
  DataTexture,
  HalfFloatType,
  Matrix4,
  Node,
  PerspectiveCamera,
  RenderTarget,
  Vector2,
  Vector3,
  Vector4,
  WebGPUCoordinateSystem,
  type NodeFrame,
  type Object3D,
  type Scene,
  type Texture,
  type WebGPURenderer,
} from 'three/webgpu';
import type { Lights } from './light.ts';
import { state } from './uniforms.ts';

const blank = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
blank.needsUpdate = true;

/**
 * The streets of Lantern Express mirrored in the sea-level plane, drawn once a frame by the first wet surface that
 * needs it.
 * Its value is 1 while the mirror holds this frame's image.
 */
export class Puddles extends Node {
  private target = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true });
  private cam = new PerspectiveCamera();
  private plane = new Vector4();
  private corner = new Vector4();
  private forward = new Vector3();
  private size = new Vector2();
  private eye = new Vector3();
  private due = false;
  private drawing = false;
  readonly on = uniform(0);
  readonly projection = uniform(new Matrix4());
  readonly image = texture(blank as Texture);
  private lights: Lights;
  private hide: Object3D[];
  constructor(lights: Lights, hide: Object3D[]) {
    super('float');
    // Materials with their own MRT outputs (`mrtNode`) find their colour by this name.
    this.target.texture.name = 'output';
    this.lights = lights;
    this.hide = hide;
    this.updateBeforeType = 'render';
  }
  /** Before each frame: the field's eye, which the mirror follows. */
  next(eye: Vector3) {
    this.eye.copy(eye);
    this.due = true;
  }
  override setup() {
    return this.on;
  }
  override updateBefore(frame: NodeFrame) {
    const camera = frame.camera as PerspectiveCamera | null;
    const renderer = frame.renderer as WebGPURenderer | null;
    const scene = frame.scene as Scene | null;
    if (
      !this.due ||
      this.drawing ||
      !camera?.isPerspectiveCamera ||
      !renderer ||
      !scene ||
      camera.position.distanceToSquared(this.eye) > 1e-4
    )
      return undefined;
    this.due = false;
    this.on.value = 0;
    if (!this.aim(camera)) return undefined;
    renderer.getDrawingBufferSize(this.size);
    const scale = Math.min(0.35, 512 / Math.max(1, this.size.x));
    this.target.setSize(Math.max(1, Math.round(this.size.x * scale)), Math.max(1, Math.round(this.size.y * scale)));
    const mirroring = state.mirroring;
    const target = renderer.getRenderTarget();
    const mrt = renderer.getMRT();
    const autoClear = renderer.autoClear;
    // The shadows were drawn for the field's eye. The mirror reuses them.
    const shadows = [this.lights.sun.shadow].map(s => [s, s.autoUpdate, s.needsUpdate] as const);
    const hidden = this.hide.filter(o => o.visible);
    this.drawing = true;
    try {
      for (const [s] of shadows) {
        s.autoUpdate = false;
        s.needsUpdate = false;
      }
      for (const o of hidden) o.visible = false;
      // Wet streets inside the mirror don't read it: a texture can't be drawn and read at once.
      this.image.value = blank;
      renderer.setMRT(null);
      renderer.setRenderTarget(this.target);
      renderer.autoClear = true;
      state.mirroring = 1;
      renderer.render(scene, this.cam);
      this.image.value = this.target.texture;
      this.on.value = 1;
    } finally {
      state.mirroring = mirroring;
      this.drawing = false;
      for (const [s, auto, needs] of shadows) {
        s.autoUpdate = auto;
        s.needsUpdate = needs;
      }
      for (const o of hidden) o.visible = true;
      renderer.setRenderTarget(target);
      renderer.setMRT(mrt);
      renderer.autoClear = autoClear;
    }
    return undefined;
  }
  /**
   * The eye reflected in y = 0, with an oblique near plane that clips away what lies under the street (reflection.ts).
   */
  private aim(eye: PerspectiveCamera) {
    if (eye.position.y <= 0.05) return false;
    const cam = this.cam;
    cam.coordinateSystem = WebGPUCoordinateSystem;
    cam.position.copy(eye.position);
    cam.position.y = -eye.position.y;
    eye.getWorldDirection(this.forward);
    this.forward.y *= -1;
    cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion);
    cam.up.y *= -1;
    cam.lookAt(this.forward.add(cam.position));
    cam.updateMatrixWorld();
    cam.near = eye.near;
    cam.far = eye.far;
    cam.projectionMatrix.copy(eye.projectionMatrix);
    const e = cam.projectionMatrix.elements;
    e[8] = -e[8];
    const n = new Vector3(0, 1, 0).transformDirection(cam.matrixWorldInverse);
    const c = this.plane.set(n.x, n.y, n.z, -new Vector3().applyMatrix4(cam.matrixWorldInverse).dot(n));
    const q = this.corner.set(-Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(eye.projectionMatrixInverse);
    q.x = -q.x;
    if (c.dot(q) <= 0.001) return false;
    // Depth runs 0 to 1 here: the street is the near plane, the far corner stays on the far plane.
    c.multiplyScalar(1 / c.dot(q));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = c.z;
    e[14] = c.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.projection.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return true;
  }
  override dispose() {
    this.target.dispose();
    super.dispose();
  }
}

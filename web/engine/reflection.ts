import {
  type Frustum,
  Matrix4,
  type Mesh,
  type Object3D,
  PerspectiveCamera,
  Plane,
  type Scene,
  Sphere,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { ABOVE, sea } from './sea.ts';
import { seen } from './shading.ts';
import { sees, type World } from './world.ts';

export type WaterPlane = { y: number; meshes: Mesh[] };
const cell = new Sphere();

/** Only mirror a plane if a patch is in view and the eye can see some water.
 * Test nearby cells individually, sampling larger, distant patches more sparsely. */
export function visibleWater(w: World, eye: PerspectiveCamera, frustum: Frustum, plane: WaterPlane) {
  const { x, y, z } = eye.position;
  const height = y - plane.y;
  if (height <= 0.05) return false;
  const zoom = eye.projectionMatrix.elements[5];
  for (const m of plane.meshes) {
    const g = m.geometry;
    const box = g.boundingBox!;
    if (!m.visible || !frustum.intersectsBox(box)) continue;
    const distance = Math.max(height, box.distanceToPoint(eye.position));
    const index = g.index!;
    // An upper estimate of projected area. Skip distant slivers even in an open valley.
    const area = index.count / 6;
    if (area * height * zoom * zoom < 0.001 * distance ** 3) continue;
    // Each six indices in waterPatches start at the low x,z corner of a metre square.
    const p = g.getAttribute('position');
    const baseStride = distance < 8 ? 1 : area > 1000 ? 13 : 5;
    const stride = Math.max(baseStride, Math.ceil(area / (distance < 8 ? 48 : 24)));
    cell.radius = 0.75;
    for (let i = 0; i < index.count; i += 6 * stride) {
      const v = index.getX(i);
      const at = cell.center.set(p.getX(v) + 0.5, plane.y + 0.08, p.getZ(v) + 0.5);
      if (frustum.intersectsSphere(cell) && sees(w, x, y, z, at.x, at.y, at.z)) return true;
    }
  }
  return false;
}

/** One half-resolution mirror per waterline. Clip away the bed. */
export class Reflection {
  private camera = new PerspectiveCamera();
  private target = new WebGLRenderTarget(1, 1, { stencilBuffer: false });
  private plane = new Plane();
  private clip = new Vector4();
  private corner = new Vector4();
  private forward = new Vector3();
  private hidden: Object3D[] = [];
  readonly projection = { value: new Matrix4() };
  readonly map = { value: this.target.texture };
  readonly enabled = { value: false };
  /**
   * What the mirror leaves out besides the water, for Ultra, which draws its own mirrors (ultra/water.ts) without
   * `draw`.
   */
  skip: Object3D[] = [];

  draw(
    gl: WebGLRenderer,
    scene: Scene,
    eye: PerspectiveCamera,
    frustum: Frustum,
    w: World,
    plane: WaterPlane,
    water: Mesh[],
    actors: Object3D[],
  ) {
    this.enabled.value = false;
    this.skip = actors;
    if (!visibleWater(w, eye, frustum, plane)) return;
    this.drawPlane(gl, scene, eye, plane.y, water, actors, 384);
  }
  drawPlane(
    gl: WebGLRenderer,
    scene: Scene,
    eye: PerspectiveCamera,
    y: number,
    water: Mesh[],
    actors: Object3D[],
    limit: number,
  ) {
    this.enabled.value = false;
    if (eye.position.y <= y + 0.05) return;
    const cam = this.camera;
    cam.position.copy(eye.position);
    cam.position.y = 2 * y - eye.position.y;
    eye.getWorldDirection(this.forward);
    this.forward.y *= -1;
    cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion);
    cam.up.y *= -1;
    cam.lookAt(this.forward.add(cam.position));
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(eye.projectionMatrix);
    // Reflecting both the look and up vectors reverses camera-right. Mirror
    // the horizontal lens shift too, or an off-centre shot crops the water.
    const e = cam.projectionMatrix.elements;
    e[8] = -e[8];
    // Oblique near-plane projection. Keep the far corner opposite the water on the far plane.
    const p = this.plane;
    p.normal.set(0, 1, 0);
    p.constant = -y;
    p.applyMatrix4(cam.matrixWorldInverse);
    const c = this.clip.set(p.normal.x, p.normal.y, p.normal.z, p.constant);
    // Flip X on both sides of the eye's inverse to unproject the mirrored corner.
    const q = this.corner.set(-Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(eye.projectionMatrixInverse);
    q.x = -q.x;
    if (c.dot(q) <= 0.001) return;
    c.multiplyScalar(2 / c.dot(q));
    e[2] = c.x;
    e[6] = c.y;
    e[10] = c.z + 1;
    e[14] = c.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.projection.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const scale = Math.min(0.3, limit / gl.domElement.width);
    this.target.setSize(
      Math.max(1, Math.round(gl.domElement.width * scale)),
      Math.max(1, Math.round(gl.domElement.height * scale)),
    );
    // Keep opponents and their shadows out of reflections, including those behind the viewer.
    for (const group of [water, actors]) {
      for (const m of group) {
        if (m.visible) {
          m.visible = false;
          this.hidden.push(m);
        }
      }
    }
    const previous = gl.getRenderTarget();
    const prevShadow = seen.shadowMode.value;
    const prevDetail = seen.detail.value;
    const prevFinish = seen.finish.value;
    const prevSea = sea.mode.value;
    try {
      sea.mode.value = ABOVE;
      seen.shadowMode.value = 0;
      seen.detail.value = 0;
      seen.finish.value = 0;
      gl.setRenderTarget(this.target);
      gl.clear();
      gl.render(scene, cam);
      this.enabled.value = true;
    } finally {
      sea.mode.value = prevSea;
      seen.shadowMode.value = prevShadow;
      seen.detail.value = prevDetail;
      seen.finish.value = prevFinish;
      gl.setRenderTarget(previous);
      for (const m of this.hidden) m.visible = true;
      this.hidden.length = 0;
    }
  }
  dispose() {
    this.enabled.value = false;
    this.target.dispose();
  }
}

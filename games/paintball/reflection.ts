import { Matrix4, type Mesh, type Object3D, PerspectiveCamera, Plane, type Scene, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget } from 'three';

/** Half-resolution mirror for the lake. Clip the reflected camera at the waterline to keep the lake bed out. */
export class Reflection {
  private camera = new PerspectiveCamera();
  private target = new WebGLRenderTarget(1, 1);
  private plane = new Plane();
  private clip = new Vector4();
  private corner = new Vector4();
  private forward = new Vector3();
  private hidden: Object3D[] = [];
  readonly projection = { value: new Matrix4() };
  readonly map = { value: this.target.texture };
  readonly enabled = { value: false };

  draw(gl: WebGLRenderer, scene: Scene, eye: PerspectiveCamera, y: number, water: Mesh[], actors: Object3D[]) {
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
    // Oblique near-plane projection. Keep the far corner opposite the lake on the far plane.
    const p = this.plane;
    p.normal.set(0, 1, 0); p.constant = -y;
    p.applyMatrix4(cam.matrixWorldInverse);
    const c = this.clip.set(p.normal.x, p.normal.y, p.normal.z, p.constant);
    const q = this.corner.set(Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(eye.projectionMatrixInverse);
    if (c.dot(q) <= 0.001) return;
    c.multiplyScalar(2 / c.dot(q));
    const e = cam.projectionMatrix.elements;
    e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    this.projection.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const scale = Math.min(0.5, 960 / gl.domElement.width);
    this.target.setSize(Math.max(1, Math.round(gl.domElement.width * scale)), Math.max(1, Math.round(gl.domElement.height * scale)));
    // Keep opponents and their shadows out of reflections, including those behind the viewer.
    for (const group of [water, actors]) for (const m of group) if (m.visible) { m.visible = false; this.hidden.push(m); }
    const previous = gl.getRenderTarget();
    try {
      gl.setRenderTarget(this.target);
      gl.clear();
      gl.render(scene, cam);
      this.enabled.value = true;
    } finally {
      gl.setRenderTarget(previous);
      for (const m of this.hidden) m.visible = true;
      this.hidden.length = 0;
    }
  }
  dispose() { this.enabled.value = false; this.target.dispose(); }
}

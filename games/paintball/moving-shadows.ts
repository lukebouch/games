import { DepthTexture, type DirectionalLight, DoubleSide, LessEqualCompare, LinearFilter, Mesh, MeshBasicMaterial, Scene, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer } from 'three';

const center = new Vector3();

// Keep the large static shadow cached. Only the moving scenery needs to be redrawn.
// The same light camera lets both maps use the coordinates already computed for the sun.
export class MovingShadows {
  private scene = new Scene();
  private material = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  private casters: Mesh[] = [];
  private target;
  readonly map;
  readonly bounds = { value: new Vector4(1, 1, 0, 0) };

  constructor(sun: DirectionalLight, movers: Mesh[]) {
    const size = Math.min(1024, Math.max(512, sun.shadow.mapSize.x >> 2));
    const depth = new DepthTexture(size, size);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(size, size, { depthTexture: depth, stencilBuffer: false });
    this.map = { value: depth };
    for (const mesh of movers) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const caster = new Mesh(mesh.geometry, this.material);
      caster.matrixAutoUpdate = false;
      caster.matrix = mesh.matrix;
      this.casters.push(caster);
      this.scene.add(caster);
    }
  }
  draw(gl: WebGLRenderer, sun: DirectionalLight) {
    sun.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    const m = sun.shadow.matrix;
    const span = Math.max(1, sun.shadow.camera.right - sun.shadow.camera.left);
    const pad = 2 / this.target.width;
    let minX = 1, minY = 1, maxX = 0, maxY = 0;
    for (const caster of this.casters) {
      const s = caster.geometry.boundingSphere!;
      center.copy(s.center).applyMatrix4(caster.matrix).applyMatrix4(m);
      const r = s.radius / span + pad;
      if (center.x - r < minX) minX = center.x - r;
      if (center.y - r < minY) minY = center.y - r;
      if (center.x + r > maxX) maxX = center.x + r;
      if (center.y + r > maxY) maxY = center.y + r;
    }
    this.bounds.value.set(Math.max(0, minX), Math.max(0, minY), Math.min(1, maxX), Math.min(1, maxY));
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(this.target);
    gl.clear(false, true, false);
    gl.render(this.scene, sun.shadow.camera);
    gl.setRenderTarget(previous);
  }
  compileAsync(gl: WebGLRenderer, sun: DirectionalLight) {
    return gl.compileAsync(this.scene, sun.shadow.camera);
  }
  dispose() {
    this.material.dispose();
    this.target.dispose();
  }
}

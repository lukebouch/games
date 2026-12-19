import { DepthTexture, type DirectionalLight, DoubleSide, LessEqualCompare, LinearFilter, Mesh, MeshBasicMaterial, Scene, WebGLRenderTarget, type WebGLRenderer } from 'three';

// Keep the large static shadow cached. Only the moving scenery needs to be redrawn.
// The same light camera lets both maps use the coordinates already computed for the sun.
export class MovingShadows {
  private scene = new Scene();
  private material = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  private target;
  readonly map;

  constructor(sun: DirectionalLight, movers: Mesh[]) {
    const size = Math.min(2048, sun.shadow.mapSize.x);
    const depth = new DepthTexture(size, size);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(size, size, { depthTexture: depth });
    this.map = { value: depth };
    for (const mesh of movers) {
      const caster = new Mesh(mesh.geometry, this.material);
      caster.matrixAutoUpdate = false;
      caster.matrix = mesh.matrix;
      this.scene.add(caster);
    }
  }
  draw(gl: WebGLRenderer, sun: DirectionalLight) {
    sun.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(this.target);
    gl.clear(false, true, false);
    gl.render(this.scene, sun.shadow.camera);
    gl.setRenderTarget(previous);
  }
  dispose() {
    this.material.dispose();
    this.target.dispose();
  }
}

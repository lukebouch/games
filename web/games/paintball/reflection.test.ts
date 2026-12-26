import assert from 'node:assert/strict';
import test from 'node:test';
import { Frustum, Matrix4, Mesh, Object3D, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { FILES } from './maps/files.ts';
import { worldOf } from './maps/index.ts';
import { Reflection, visibleWater } from '../../engine/reflection.ts';
import { waterPatches } from '../../engine/water.ts';

for (const file of ['mill-creek', 'castle-creek', 'alpine-pass'])
  test(file + ' shares a mirror only between patches at the same height', () => {
    const w = worldOf(FILES.indexOf(file));
    const planes = waterPatches(w);
    assert.deepEqual(
      planes.map(p => p.y),
      [...new Set(w.water.map(q => q.y))],
    );
    for (const { y, patches } of planes) {
      assert.ok(patches.length);
      for (const g of patches) {
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) assert.equal(pos.getY(i), Math.fround(y));
      }
    }
  });

test('a mirror draws scenery once, hiding actors and all water, and resets when out of view', () => {
  const w = worldOf(FILES.indexOf('mill-creek'));
  const planes = waterPatches(w).map(({ y, patches }) => ({ y, meshes: patches.map(g => new Mesh(g)) }));
  const water = planes.flatMap(p => p.meshes);
  const actors = [new Object3D(), new Object3D()];
  actors[1].visible = false;
  const eye = new PerspectiveCamera(74, 1.5, 0.06, 1600);
  const scene = new Scene();
  const mirror = new Reflection();
  eye.position.set(41, 2, 8);
  eye.updateMatrixWorld();
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
  );
  const heights: number[] = [];
  const gl = {
    domElement: { width: 800, height: 600 },
    getRenderTarget: () => null,
    setRenderTarget() {},
    clear() {},
    render(_: Scene, camera: PerspectiveCamera) {
      heights.push(camera.position.y);
      assert.ok([...actors, ...water].every(m => !m.visible));
    },
  } as unknown as WebGLRenderer;
  for (const { y, meshes } of planes) {
    mirror.draw(gl, scene, eye, frustum, w, { y, meshes }, water, actors);
    assert.equal(mirror.enabled.value, true);
    assert.ok(water.every(m => m.visible));
    assert.deepEqual(
      actors.map(a => a.visible),
      [true, false],
    );
  }
  assert.deepEqual(
    heights,
    planes.map(p => 2 * p.y - eye.position.y),
  );
  const { y, meshes } = planes[0];
  eye.position.y = y;
  mirror.draw(gl, scene, eye, frustum, w, { y, meshes }, water, actors);
  assert.equal(mirror.enabled.value, false);
  eye.position.set(41, 2, -100);
  eye.updateMatrixWorld();
  frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
  mirror.draw(gl, scene, eye, frustum, w, { y, meshes }, water, actors);
  assert.equal(mirror.enabled.value, false);
  assert.equal(heights.length, planes.length);
  mirror.dispose();
});

test('an off-centre view keeps both edges of the water inside the mirror', () => {
  const eye = new PerspectiveCamera(50, 1.6, 0.06, 1600);
  const mirror = new Reflection();
  eye.position.set(-20, 8, 14);
  eye.lookAt(0, 0, -2);
  eye.setViewOffset(1440, 900, 235, 38, 1440, 900);
  eye.updateMatrixWorld();
  const gl = {
    domElement: { width: 1440, height: 900 },
    getRenderTarget: () => null,
    setRenderTarget() {},
    clear() {},
    render() {},
  } as unknown as WebGLRenderer;
  const y = -0.6;
  mirror.drawPlane(gl, new Scene(), eye, y, [], [], 512);
  assert.ok(mirror.enabled.value);
  for (const x of [-0.95, 0, 0.95]) {
    const ray = new Vector3(x, -0.4, 0).unproject(eye).sub(eye.position);
    const onWater = ray.multiplyScalar((y - eye.position.y) / ray.y).add(eye.position);
    const reflected = onWater.applyMatrix4(mirror.projection.value);
    assert.ok(Math.abs(reflected.x + x) < 1e-6);
    assert.ok(Math.abs(reflected.y + 0.4) < 1e-6);
    assert.ok(Math.abs(reflected.z + 1) < 1e-6);
  }
  mirror.dispose();
});

test('a street hides the Old Town cistern even when it falls inside the camera view', () => {
  const w = worldOf(FILES.indexOf('old-town'));
  const [{ y, patches }] = waterPatches(w);
  const meshes = patches.map(g => new Mesh(g));
  const eye = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
  eye.position.set(4.5, 2.15, 14.5);
  eye.lookAt(0, 4.7, 0);
  eye.updateMatrixWorld();
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
  );
  assert.ok(patches.some(g => frustum.intersectsBox(g.boundingBox!)));
  assert.equal(visibleWater(w, eye, frustum, { y, meshes }), false);
});

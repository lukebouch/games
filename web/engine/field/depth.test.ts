import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, Vector3, Vector4, type WebGLRenderer } from 'three';
import { Kit } from '../kit.ts';
import { Reflection } from '../reflection.ts';
import { unprojection } from './depth.ts';
import { clearNear, fieldCamera } from './sight.ts';

test('fixed depth uses open space and regains its close view near roofs, walls, ground and water', () => {
  const k = new Kit({ name: 'Drop', w: 64, d: 64 });
  k.zone(0, 0, 0, 2, 2);
  k.box(4, 16, 4, '#668888', 16, 0, 0);
  k.water(-28, -8, -12, 8, 20);
  const w = k.done();
  const eye = fieldCamera(true, false);
  const close = eye.near;
  const near = (x: number, y: number) => {
    eye.position.set(x, y, 0);
    return clearNear(w, eye);
  };
  const open = near(0, 1.65);
  assert.ok(near(0, 105) > open && open > close);
  assert.equal(near(0, 0.4), close);
  assert.equal(near(16, 16.4), close);
  assert.equal(near(13.65, 10), close);
  assert.equal(near(-20, 22), close);
  assert.equal(near(-20, 24), open);
  assert.equal(near(13.2, 10), open);
  eye.aspect = 3;
  assert.equal(near(13.2, 10), close);
  w.surge = () => 15;
  assert.equal(near(0, 16), close);
});

for (const reversed of [false, true]) {
  const mode = reversed ? 'reversed' : 'ordinary';
  test(`fog and contact shadows read the same distances with ${mode} depth`, () => {
    const eye = fieldCamera(true, reversed);
    const p = new Vector4();
    unprojection(eye, p);
    const depth = (d: number) => {
      const z = new Vector3(0, 0, -d).project(eye).z;
      return reversed ? z : (1 + z) / 2;
    };
    for (const d of [eye.near, 1, 45, 300, eye.far]) {
      const distance = p.w / (p.z + depth(d));
      assert.ok(Math.abs(distance - d) < 1e-7, `${distance} instead of ${d}`);
    }
    if (reversed) assert.ok(Math.fround(depth(700)) > Math.fround(depth(700.02)));
  });

  test(`the mirror clips the seabed and keeps the shore with ${mode} depth`, () => {
    const eye = fieldCamera(true, reversed);
    eye.position.set(-8, 4, 10);
    eye.lookAt(0, 0, 0);
    eye.setViewOffset(1440, 900, 165, 30, 1440, 900);
    eye.updateMatrixWorld();
    const mirror = new Reflection();
    const gl = {
      domElement: { width: 1440, height: 900 },
      getRenderTarget: () => null,
      setRenderTarget() {},
      clear() {},
      render() {},
    } as unknown as WebGLRenderer;
    mirror.drawPlane(gl, new Scene(), eye, 0, [], [], 384);
    assert.ok(mirror.enabled.value);
    const z = (y: number) => new Vector3(0, y, 0).applyMatrix4(mirror.projection.value).z;
    assert.ok(Math.abs(z(0) - (reversed ? 1 : -1)) < 1e-6);
    assert.ok(reversed ? z(-1) > 1 : z(-1) < -1);
    assert.ok(z(1) < 1 && z(1) > (reversed ? 0 : -1));
    mirror.dispose();
  });
}

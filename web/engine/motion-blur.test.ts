import assert from 'node:assert/strict';
import test from 'node:test';
import type { Mesh, ShaderMaterial, WebGLRenderer } from 'three';
import { TurnBlur } from './motion-blur.ts';

test('only quick, continuous turns sample the field, at the same strength across frame rates', () => {
  const blur = new TurnBlur();
  const radii: number[] = [];
  let copies = 0;
  const gl = {
    domElement: { width: 1600, height: 900 },
    copyFramebufferToTexture() {
      copies++;
    },
    render(mesh: Mesh) {
      radii.push((mesh.material as ShaderMaterial).uniforms.radius.value.x);
    },
  } as unknown as WebGLRenderer;
  function turn(yaw: number, dt = 1 / 60, strength = 0.4) {
    blur.update(yaw, 0, dt, strength);
    blur.draw(gl);
  }
  turn(Math.PI - 0.005);
  turn(-Math.PI + 0.005); // Fine aim across the wrap.
  turn(0); // Camera cut.
  turn(0.1, 1 / 60, 0);
  turn(0.2); // First frame out of scope.
  assert.equal(copies, 0);
  turn(0.25);
  turn(0.275, 1 / 120);
  turn(0.275); // No afterimage when the turn stops.
  assert.equal(copies, 2);
  assert.equal(radii.length, 2);
  assert.ok(radii[0] > 0 && Math.abs(radii[0] - radii[1]) < 1e-9);
  blur.dispose();
});

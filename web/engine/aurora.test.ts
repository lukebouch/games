import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, DirectionalLight, HemisphereLight, Vector3 } from 'three';
import { auroraAt, illuminatePass } from './aurora.ts';

test('auroral bursts light the pass without a hard cut in exposure', () => {
  const phase = new Vector3();
  const sky = new HemisphereLight();
  const moon = new DirectionalLight();
  const fog = new Color();
  let min = Infinity;
  let max = 0;
  let last = 0;
  let crests = 0;
  for (let frame = 0; frame < 60 * 60; frame++) {
    const t = frame / 60;
    auroraAt(phase, t, false);
    assert.equal(phase.x, t);
    assert.ok(phase.y >= 0 && phase.y <= 1);
    illuminatePass(phase, sky, moon, fog.set('#131e36'), 0.036, 0.07);
    const fill = sky.color.g * sky.intensity;
    if (frame) assert.ok(Math.abs(fill - last) < 0.006);
    if (last < 0.11 && fill >= 0.11) crests++;
    min = Math.min(fill, min);
    max = Math.max(fill, max);
    last = fill;
  }
  assert.ok(max > 3 * min && crests >= 6);
  assert.ok(min > 0 && max < 0.2);
});

test('a steady display freezes the sky and the light it throws at the same instant', () => {
  const held = auroraAt(new Vector3(), 0, true);
  const sample = new Vector3();
  let total = 0;
  for (let i = 0; i < 600; i++) total += auroraAt(sample, i / 10, false).y;
  assert.ok(Math.abs(held.y - total / 600) < 0.025);
  assert.deepEqual(auroraAt(new Vector3(), 293.72, true), held);
  assert.deepEqual(auroraAt(new Vector3(), held.x, false), held);
});

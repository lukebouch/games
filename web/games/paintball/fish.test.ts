import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { Rig } from '../../kit/three/rig.ts';
import { FlyingFish } from '../../engine/fish.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { Ripples } from '../../engine/water.ts';
import { groundAt, waterAt } from '../../engine/world.ts';

const map = (name: string) => worldOf(MAPS.findIndex(m => m.name === name));

test('the schools clear the beds, bridges and boats throughout each jump', () => {
  for (const name of ['Pirate Cove', 'Lakeside Camp', 'Harbour Town', 'Lantern Express']) {
    const w = map(name);
    const fish = new FlyingFish(w);
    assert.ok(fish.passes.length);
    for (const [index, { x, y, z }] of fish.passes.entries()) {
      const eye = new Vector3(x + 8, y + 2, z);
      const spot = `${name} at ${x}, ${z}`;
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      let boxes = 0;
      // Project each tilted box onto the three world axes, including the tail and spray.
      const rig = new Rig((m, width, height, depth) => {
        boxes++;
        for (let a = 0; a < 3; a++) {
          const reach = (Math.abs(m[a]) * width + Math.abs(m[a + 3]) * height + Math.abs(m[a + 6]) * depth) / 2;
          lo[a] = Math.min(lo[a], m[a + 9] - reach);
          hi[a] = Math.max(hi[a], m[a + 9] + reach);
        }
      });
      for (let frame = 0; frame < 2 * 60; frame++) {
        boxes = 0;
        fish.draw(rig, eye, index * FlyingFish.interval + frame / 60);
        assert.ok(boxes <= 40, spot);
      }
      assert.ok(lo[1] < y && hi[1] > y + 0.75, spot);
      for (let u = Math.floor(lo[0]); u < hi[0]; u++) {
        for (let v = Math.floor(lo[2]); v < hi[2]; v++) {
          assert.equal(waterAt(w, u + 0.5, y, v + 0.5), y, spot);
          assert.ok(groundAt(w, u + 0.5, v + 0.5) < lo[1], spot);
        }
      }
      assert.ok(
        !w.boxes.some(
          b => !b.hide && b.x0 < hi[0] && b.x1 > lo[0] && b.y0 < hi[1] && b.y1 > lo[1] && b.z0 < hi[2] && b.z1 > lo[2],
        ),
        spot,
      );
    }
  }
});

test('wakes and shadows follow the jumps, skip nearby eyes and disappear with the scenery', () => {
  const water = new Ripples();
  const fish = new FlyingFish(map('Pirate Cove'), water);
  const { x, y, z } = fish.passes[0];
  let boxes = 0;
  const rig = new Rig(() => boxes++);
  const eye = new Vector3(x + 8, y + 2, z);
  fish.draw(rig, eye, 0.93);
  assert.ok(boxes > 0);
  assert.equal(water.count.value, 3, 'three takeoffs');
  const shadows = water.fishShadows.value;
  for (let i = 0; i < 12; i += 4) {
    assert.ok(shadows[i + 3] > 0, 'a shadow under every airborne fish');
    assert.equal(water.rings.value[i], shadows[i]);
    assert.ok(Math.abs(water.rings.value[i + 1] - shadows[i + 1]) > 0.4);
  }
  const dt = 0.96 - water.rings.value[2];
  water.advance(dt);
  fish.draw(rig, eye, 0.93 + dt);
  assert.equal(water.count.value, 4, 'one fish has landed');
  assert.deepEqual([...shadows.slice(-4)], [0, 0, 0, 0]);
  water.clear();
  boxes = 0;
  for (const point of [new Vector3(x, y + 1, z), new Vector3(x, y + 1, z + 60), new Vector3(x, y - 2, z + 8)]) {
    fish.draw(rig, point, 0.93);
  }
  assert.equal(boxes, 0);
  assert.equal(water.count.value, 0);
  assert.ok(shadows.every(v => v === 0));
});

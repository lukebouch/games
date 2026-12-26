import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOV, framing } from './camera.ts';

const lot = { w: 28, h: 18 }, player = { x: 28, y: 18, z: 0 };
const slope = Math.tan(FOV * Math.PI / 360), tilt = 52 * Math.PI / 180;
test('the front kerb and high back wall both fit on TV and while watching', () => {
  for (const [w, h] of [[640, 420], [735, 535], [1479, 990], [900, 700], [1920, 800], [390, 844]]) {
    const a = framing(lot, w, h);
    if (w >= 640 && h >= 420) assert.deepEqual(framing(lot, w, h, player), a);
    for (const [y, z] of [[0, 4.5], [18, 0], [18, 3]]) {
      const d = a.distance - (y - a.y) * Math.cos(tilt) - (z - a.z) * Math.sin(tilt);
      assert.ok(d * slope * w / h > 14);
      assert.ok(d * slope > Math.abs((y - a.y) * Math.sin(tilt) - (z - a.z) * Math.cos(tilt)));
    }
  }
});
test('phones follow inside the lot and show at least fourteen metres', () => {
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const a = framing(lot, w, h, player);
    assert.ok(a.distance * slope * w / h >= 6.999);
    assert.ok(a.x > 14 && a.x < lot.w && a.y > 0 && a.y < lot.h);
  }
});

test('the clipboard does not shrink the street and portrait leaves little mat below it', () => {
  for (const [w, h] of [[735, 535], [1479, 990]]) {
    const a = framing(lot, w, h);
    const d = a.distance - (18 - a.y) * Math.cos(tilt) + a.z * Math.sin(tilt);
    assert.ok(Math.abs(14 * h / (d * slope * w) - .92) < .001);
  }
  const a = framing(lot, 390, 844, player);
  const d = a.distance - (18 - a.y) * Math.cos(tilt) + a.z * Math.sin(tilt);
  const kerb = ((18 - a.y) * Math.sin(tilt) + a.z * Math.cos(tilt)) / (d * slope);
  assert.ok(Math.abs(kerb - .7) < .001);
});

test('landscape looks up the stairs until the mover has something to deliver', () => {
  const house = { ...lot, truck: { x: 20, y: 15 } };
  const mover = { x: 14, y: 14.2, z: 0 };
  const empty = framing(house, 834, 330, mover);
  const carrying = framing(house, 834, 330, { ...mover, hold: 1 });
  assert.ok(empty.y < 9 && carrying.y > empty.y && carrying.x > empty.x);
});

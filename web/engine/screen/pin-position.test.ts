import assert from 'node:assert/strict';
import test from 'node:test';
import { pinOnScreen } from './pin-position.ts';

test('a call in view stays at the spot and a phone leaves the loadout clear', () => {
  assert.deepEqual(pinOnScreen(190, 460, 720, 640, false), { sx: 190, sy: 460, shift: 0 });
  assert.deepEqual(pinOnScreen(160, 240, 320, 480, true), { sx: 160, sy: 240, shift: 0 });
  assert.ok(pinOnScreen(160, 990, 320, 568, true).sy < 568 - 224);
});

test('on either side a whole name and range fit between the touch controls', () => {
  for (const [w, h, clear] of [
    [480, 320, 158],
    [568, 320, 184],
    [667, 240, 218],
    [844, 390, 224],
  ]) {
    for (const x of [-500, 0, 160, w / 2, w - 90, w, w + 500]) {
      const { sx, shift, sy } = pinOnScreen(x, h / 2, w, h, true);
      assert.ok(sx + shift - 65 >= clear);
      assert.ok(sx + shift + 65 <= w - clear);
      assert.ok(sy >= h / 2 && sy <= h - 60);
      if (x < 0) assert.ok(x < sx && sx < w / 2);
      if (x > w) assert.ok(x > sx && sx > w / 2);
    }
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOOK, lookPrefs } from './prefs.ts';

test('old or unknown crosshair preferences keep the standard white lines and the other settings', () => {
  const original = { ...LOOK, sens: 1.6, reverseScroll: true };
  for (const color of [undefined, 'yellow', 'toString', '__proto__', 5, null]) {
    assert.deepEqual(lookPrefs({ sens: 1.6, reverseScroll: true, crosshair: color, boldCrosshair: 1 }), original);
  }
  assert.equal(LOOK.crosshair, 'White');
  assert.equal(LOOK.boldCrosshair, false);
  const chosen = { ...original, crosshair: 'Cyan', boldCrosshair: true };
  assert.deepEqual(lookPrefs(chosen), chosen);
});

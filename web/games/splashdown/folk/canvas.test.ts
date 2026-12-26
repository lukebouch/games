import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexWorld } from '../../../engine/world.ts';
import { ACROSS, Canvas, DOWN } from './canvas.ts';

const x = 0;
const y = 0;
const z = 8;
const at = { x, y, z, yaw: 0 };
const wall = { x0: 6, y0: 0, z0: -20, x1: 14, y1: 6, z1: -16, c: '#c0503e' };
const WORLD = indexWorld({
  name: '',
  w: 64,
  d: 64,
  terrain: { h: new Float64Array(64 * 64), cap: Array(64 * 64).fill('#8fcb57'), w: 64, d: 64 },
  boxes: [wall],
  ladders: [],
  water: [],
  lamps: [],
  flags: [],
  palette: { azimuth: 0, elevation: 45, sky: '#5fa8ff', fog: '#d8f0ff', shallow: '#4fc3e0' },
} as never);
const picture = (sitters: { x: number; y: number; z: number; c: string }[] = [], light = 1) => {
  const c = new Canvas();
  c.paint(WORLD, at, sitters, light, ACROSS * DOWN);
  return c.dabs;
};
const bright = (dabs: string[]) =>
  dabs.reduce((a, c) => a + parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16), 0);

test('she paints all of what is in front of her, in more than one colour', () => {
  const dabs = picture();
  assert.equal(dabs.length, ACROSS * DOWN);
  assert.ok(dabs.every(c => /^#[0-9a-f]{6}$/.test(c)));
  assert.ok(new Set(dabs).size > 3);
});

test('somebody who stands in front of her is in it, and somebody behind her is not', () => {
  const alone = picture();
  const front = picture([{ x, y, z: z - 5, c: '#ff0000' }]);
  const back = picture([{ x, y, z: z + 5, c: '#ff0000' }]);
  const moved = front.flatMap((c, i) => (c !== alone[i] ? [i % ACROSS] : []));
  assert.ok(moved.length > 8);
  assert.ok(
    moved.every(c => c > ACROSS * 0.3 && c < ACROSS * 0.7),
    'and in the middle, where they are',
  );
  assert.deepEqual(back, alone);
});

test('her pictures are darker at night', () => {
  assert.ok(bright(picture([], 0.55)) < bright(picture()));
});

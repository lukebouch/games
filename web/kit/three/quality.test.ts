import assert from 'node:assert/strict';
import test from 'node:test';
import { ease } from '../canvas/battery.ts';
import { Quality, drawing, type Lighting } from './quality.ts';

function run(q: Quality, fps: number, seconds: number, setting: Lighting = 'Auto', saver = false) {
  for (let i = 0; i < fps * seconds; i++) q.frame(1 / fps, setting, saver, 2);
}

test('Auto waits for steady frames, then drops shafts and glow before resolution', () => {
  const q = new Quality();
  run(q, 60, 3);
  assert.equal(q.level, 'Medium');
  run(q, 60, 1);
  assert.equal(q.level, 'High');
  run(q, 25, 1);
  assert.equal(q.level, 'Medium');
  run(q, 25, 1);
  assert.equal(q.level, 'Low');
  assert.equal(q.ratio, 1.75);
  run(q, 25, 1);
  assert.ok(q.ratio < 1.75);
  run(q, 60, 16);
  assert.equal(q.ratio, 1.75);
  assert.equal(q.level, 'Low');
  run(q, 60, 16);
  assert.equal(q.level, 'Medium');
});

test('a single stutter and uneven frames around 55 FPS do not keep switching tiers', () => {
  const q = new Quality();
  run(q, 60, 5);
  q.frame(0.5, 'Auto', false, 2);
  run(q, 60, 2);
  assert.equal(q.level, 'High');
  run(q, 45, 1);
  assert.equal(q.level, 'Medium');
  run(q, 55, 20);
  assert.equal(q.level, 'Medium');
});

test('battery saver overrides manual lighting and tolerates half-speed rendering', () => {
  const q = new Quality();
  run(q, 45, 3, 'High');
  assert.equal(q.level, 'High');
  run(q, 30, 5, 'High', true);
  assert.equal(q.level, 'Low');
  assert.equal(q.ratio, 1);
  run(q, 60, 1, 'High');
  assert.equal(q.level, 'High');
  assert.equal(q.ratio, 1.75);
  run(q, 60, 12, 'Low');
  assert.equal(q.level, 'Low');
});

test('Auto can start higher, and the sharpest can be sharper', () => {
  const q = new Quality({ start: 'High', most: 2 });
  run(q, 60, 1);
  assert.equal(q.level, 'High');
  assert.equal(q.ratio, 2);
  run(q, 25, 2);
  assert.equal(q.level, 'Low');
  run(q, 30, 3, 'Auto', true);
  assert.equal(q.ratio, 1);
});

test("frame rates name a game's tier above High, unless the battery saver drops it", () => {
  const q = new Quality();
  q.above = 'Ultra';
  run(q, 60, 1, 'High');
  assert.equal(drawing()?.level, 'Ultra');
  run(q, 60, 1, 'High', true);
  assert.equal(drawing()?.level, 'Low');
});

test('a frame rate held down by the FPS cap is no reason to lower the lighting', async () => {
  const { setCap } = await import('../canvas/battery.ts');
  setCap(30);
  try {
    const q = new Quality();
    run(q, 30, 20);
    assert.equal(q.level, 'High');
    assert.equal(q.ratio, 1.75);
  } finally {
    setCap(0);
  }
});

/**
 * A machine whose frames take `fixed` ms however sharp they are, and `drawn` ms more at one pixel to each CSS pixel.
 */
function play(q: Quality, fixed: number, drawn: number, seconds: number, setting: Lighting = 'High', density = 1) {
  const sharp: number[] = [];
  for (let t = 0; t < seconds;) {
    const dt = Math.max(1 / 60, (fixed + drawn * q.ratio ** 2) / 1000);
    q.frame(dt, setting, false, density);
    t += dt;
    sharp.push(q.ratio);
  }
  return sharp;
}
const share = (sharp: number[], of: (r: number) => boolean) => sharp.filter(of).length / sharp.length;

test("a slow start doesn't leave the picture blurry at a steady 40 to 57 FPS", () => {
  for (const setting of ['Auto', 'High'] as const) {
    for (const fixed of [18, 20, 24]) {
      const q = new Quality();
      play(q, 5, 200, 8, setting);
      assert.ok(q.ratio < 0.6);
      play(q, fixed, 0.5, 30, setting);
      assert.equal(q.ratio, 1, `${setting}, ${fixed} ms`);
    }
  }
});

test("pixels are kept when giving them up wouldn't make frames quicker", () => {
  const q = new Quality();
  const sharp = play(q, 33, 1, 180);
  assert.ok(share(sharp, r => r === 1) > 0.9);
  assert.ok(Math.min(...sharp) >= 0.8);
});

test('a graphics card that is short of time still gets fewer pixels, and is seldom asked for more', () => {
  const q = new Quality();
  const sharp = play(q, 4, 60, 300);
  assert.ok(q.ratio < 0.65);
  assert.ok(share(sharp.slice((sharp.length / 2) | 0), r => r > 0.65) < 0.1);
});

test("one long frame, as when the canvas is resized, doesn't undo a cut that helped", () => {
  const q = new Quality();
  for (let i = 0; i < 31; i++) q.frame(1 / 30, 'High', false, 1);
  const cut = q.ratio;
  assert.ok(cut < 1);
  q.frame(0.1, 'High', false, 1);
  for (let i = 0; i < 32; i++) q.frame(1 / 35, 'High', false, 1);
  assert.ok(q.ratio <= cut);
});

test('a cut starts from what the game draws, if it draws less than it might', () => {
  const q = new Quality();
  for (let i = 0; i < 31; i++) q.frame(1 / 30, 'High', false, 2, 0.8);
  assert.ok(q.ratio < 0.8);
});

test('a machine too slow for its frames to be told apart still gives up pixels', () => {
  const q = new Quality();
  play(q, 5, 1000, 30);
  assert.equal(q.ratio, 0.5);
});

test('a game that asks first keeps the pixels of a lighting they chose, and says when it is too slow', () => {
  const q = new Quality();
  q.asks = true;
  play(q, 5, 60, 3);
  assert.equal(q.slow, false);
  assert.ok(play(q, 5, 60, 30).every(r => r === 1));
  assert.equal(q.slow, true);
  play(q, 10, 1, 12);
  assert.equal(q.slow, false);
  play(q, 5, 60, 10, 'Low');
  assert.equal(q.slow, false);
  assert.ok(q.ratio < 1, 'there is nothing lower than Low to offer');
  play(q, 5, 60, 10, 'Auto');
  assert.equal(q.slow, false);
  assert.ok(q.ratio < 1, 'and Auto has already lowered it');
});

test('going from Ultra to High starts judging it afresh', () => {
  const q = new Quality();
  q.asks = true;
  q.above = 'Ultra';
  play(q, 5, 60, 10);
  assert.equal(q.slow, true);
  q.above = undefined;
  play(q, 5, 60, 1);
  assert.equal(q.slow, false);
});

test('eased by an admin, it draws as cheaply as it can whatever was chosen, and goes back after', () => {
  const q = new Quality();
  run(q, 60, 2, 'High');
  try {
    ease(true);
    run(q, 60, 10, 'High');
    assert.deepEqual([q.level, q.ratio], ['Low', 1]);
  } finally {
    ease(false);
  }
  run(q, 60, 1, 'High');
  assert.deepEqual([q.level, q.ratio], ['High', 1.75]);
});

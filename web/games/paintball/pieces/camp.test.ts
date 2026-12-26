import assert from 'node:assert/strict';
import test from 'node:test';
import { FLOOR, Kit, STAIR_L, STAIR_W } from '../../../engine/kit.ts';
import { TALL } from '../../../engine/numbers.ts';
import { pieceOf } from './index.ts';

function build(name: string, set?: Record<string, unknown>) {
  const k = new Kit({ name, w: 60, d: 60 });
  pieceOf(name).build(k, set);
  return k;
}

test('racing equipment keeps the original cover, ladders and lighting', () => {
  const play = (k: Kit) => ({ solids: k.boxes.filter(b => !b.deco), ladders: k.ladders, lamps: k.lamps });
  assert.deepEqual(play(build('regatta-bridge')), play(build('bridge', { w: 3, l: 30 })));
  assert.deepEqual(play(build('camp-lookout')), play(build('lookout-tower', { h: 6, roof: '#2f7de0' })));
  assert.deepEqual(play(build('camp-cooler')), play(build('cover-block', { c: '#ffcf3f' })));
  for (const upturned of [false, true]) {
    const set = { upturned, c: '#ffcf3f' };
    assert.deepEqual(play(build('racing-canoe', set)), play(build('canoe', set)));
  }
  for (const raft of [false, true]) {
    const k = build('regatta-dock', { raft });
    const plain = build('platform', { w: raft ? 3 : 10, d: raft ? 3 : 2.6, h: 1.6, c: raft ? '#f4ecd6' : '#c98d4d' });
    assert.deepEqual(play(k), play(plain));
    // Only the corner moorings rise above the boards. Leave room down the middle for the ladder.
    assert.ok(k.boxes.filter(b => b.y1 > 1.64).every(b => b.z0 >= 0.86 || b.z1 <= -0.86));
  }
});

test('the lodge flags clear a standing player and the painted compass stays off the roof hatch', () => {
  const trim = build('regatta-colours').boxes;
  const cloth = trim.filter(b => b.breeze);
  assert.ok(cloth.length && cloth.every(b => b.y0 > FLOOR + TALL));
  const deck = trim.filter(b => b.y0 <= FLOOR && b.y1 > FLOOR && b.z0 > -4 && b.z1 < 4 && b.x0 > -5 && b.x1 < 5);
  assert.ok(deck.length && deck.every(b => b.y1 < FLOOR + 0.05));
  assert.ok(deck.every(b => b.z0 > -3.6 + STAIR_W || b.x0 > STAIR_L / 2 || b.x1 < -STAIR_L / 2));
});

test('the flags, panels and cabin badges add no cover or lighting and leave every doorway clear', () => {
  const cabin = build('camp-insignia');
  const boathouse = build('camp-insignia', { look: 'boathouse' });
  const hall = build('camp-insignia', { look: 'hall' });
  for (const k of [
    cabin,
    boathouse,
    hall,
    build('regatta-colours'),
    build('regatta-signal'),
    build('canoe-mural'),
    build('camp-festival'),
  ]) {
    assert.ok(k.boxes.every(b => b.deco));
    assert.equal(k.lamps.length, 0);
  }
  for (const b of cabin.boxes.filter(b => b.y0 < 2.3)) {
    assert.ok(b.x0 >= 0.85 || b.x1 <= -0.85);
    assert.ok(b.z0 >= 0.85 || b.z1 <= -0.85);
  }
  assert.ok(boathouse.boxes.every(b => b.y0 >= 2.3 || b.x0 >= 1.85 || b.x1 <= 0.15));
  assert.ok(hall.boxes.every(b => b.y0 >= 2.3 || b.z0 >= 1.2 || b.z1 <= -1.2));
});

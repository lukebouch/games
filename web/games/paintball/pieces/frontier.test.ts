import assert from 'node:assert/strict';
import test from 'node:test';
import { FLOOR, Kit } from '../../../engine/kit.ts';
import { EYE, TALL } from '../../../engine/numbers.ts';
import { pieceOf } from './index.ts';

function build(id: string, set?: Record<string, unknown>) {
  const k = new Kit({ name: id, w: 60, d: 60 });
  pieceOf(id).build(k, set);
  return k;
}

function cover(k: Kit) {
  return k.boxes.filter(b => !b.deco).map(b => [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.off, b.see]);
}

test('the saddled horses keep the original body as their only cover, with the head and tail on separate pegs', () => {
  const body = build('block', { w: 1.7, h: 0.85, d: 0.7, standable: false });
  for (const b of body.boxes) {
    b.y0 += 0.65;
    b.y1 += 0.65;
  }
  for (const coat of ['#b5693f', '#e8dcc8']) {
    const horse = build('saddled-horse', { coat });
    assert.deepEqual(cover(horse), cover(body));
    const pegs = new Set(horse.boxes.map(b => b.axle).filter(Boolean));
    assert.equal(pegs.size, 2);
    for (const pivot of pegs) assert.ok(pivot?.kind === 'rock' && pivot.swing < 0.25 && Number.isFinite(pivot.phase));
    assert.ok(horse.boxes.every(b => !b.axle || b.deco));
  }
});

test('shop colours, signs and the turning barber pole preserve the same cover and porch access', () => {
  const plain = build('frontier-shop');
  for (const sign of ['BARBER', 'GAZETTE', 'DOC', 'TELEGRAPH', 'LIVERY', 'SMITHY']) {
    const shop = build('frontier-shop', { sign });
    assert.deepEqual(cover(shop), cover(plain), sign);
    assert.deepEqual(shop.lamps, plain.lamps, sign);
    const pole = shop.boxes.filter(b => b.axle?.kind === 'carousel');
    assert.equal(!!pole.length, sign === 'BARBER');
    assert.ok(pole.every(b => b.deco && b.y0 > 3 && b.z0 > 5));
    assert.ok(!shop.boxes.some(b => b.x0 < -1.26 && b.x1 > -2.74 && b.z1 > 4 && b.y0 < TALL && b.y1 > 0.1), sign);
  }
});

test('the saloon and hotel leave the same high and low lanes open behind the new signs and awnings', () => {
  const bar = build('saloon');
  const hotel = build('saloon', { look: 'hotel' });
  assert.deepEqual(cover(bar), cover(hotel));
  for (const { boxes } of [bar, hotel]) {
    for (const x of [-4, 4]) {
      const inWindow = boxes.filter(
        b => b.x0 < x + 0.65 && b.x1 > x - 0.65 && b.y0 < FLOOR + EYE + 0.2 && b.y1 > FLOOR + EYE - 0.45,
      );
      assert.ok(!inWindow.some(b => b.z0 < -5.5 || b.z1 > 5.5), 'through the front and rear upstairs windows');
    }
    assert.ok(!boxes.some(b => b.x1 > 6.5 && b.z0 < 1.73 && b.z1 > 0.27 && b.y0 < TALL), 'side door');
    assert.ok(!boxes.some(b => b.z0 < -5.5 && b.x0 < 4.73 && b.x1 > 3.27 && b.y0 < TALL), 'rear door');
    assert.ok(
      !boxes.some(
        b => b.z1 > 5.5 && b.z0 < 7.25 && b.x0 < 0.7 && b.x1 > -0.7 && b.y0 < FLOOR + TALL && b.y1 > FLOOR + 0.01,
      ),
      'balcony door',
    );
  }
});

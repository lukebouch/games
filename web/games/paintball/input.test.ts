import test from 'node:test';
import assert from 'node:assert/strict';
import { heldOf } from './held.ts';
import { Command, sector } from './command.ts';
import { ORDERS } from './protocol.ts';
import { read } from './wire.ts';

test('letting go of one of two keys that do the same leaves it held', () => {
  const keys = new Set(['KeyC', 'ShiftLeft', 'KeyW', 'ArrowUp']);
  keys.delete('ShiftLeft');
  keys.delete('KeyW');
  assert.deepEqual([...heldOf(keys)].sort(), ['crouch', 'u']);
});
test('Ctrl does nothing, as Ctrl and W closes the tab', () => {
  assert.ok(!heldOf(['ControlLeft', 'ControlRight']).has('crouch'));
});

test('relative mouse movement accumulates and losing eligibility cancels a pending order', () => {
  const wheel = new Command();
  const sent: string[] = [];
  wheel.send = order => sent.push(order);
  wheel.open('keys');
  assert.equal(wheel.source, null);
  wheel.enabled = true;
  wheel.open('keys');
  wheel.point('keys', 0, -10);
  assert.equal(wheel.selected, -1);
  wheel.point('keys', 0, -10);
  assert.equal(wheel.selected, ORDERS.indexOf('Follow me'));
  wheel.point('keys', 0, 20);
  wheel.close('keys', true);
  wheel.open('touch');
  wheel.point('touch', 40, -10);
  wheel.enabled = false;
  wheel.close('touch', true);
  assert.deepEqual(sent, []);
});

test('every sector accepts mouse, touch and stick, with a neutral centre and cancellation', () => {
  const wheel = new Command();
  const sent: string[] = [];
  wheel.send = order => sent.push(order);
  wheel.enabled = true;
  for (const source of ['keys', 'touch', 'pad'] as const) {
    const d = source === 'pad' ? 1 : 40;
    for (const [i, order] of ORDERS.entries()) {
      wheel.open(source);
      wheel.point(source, d * Math.sin(i * sector), -d * Math.cos(i * sector));
      wheel.close(source, true);
      assert.equal(sent.pop(), order);
    }
    wheel.open(source);
    wheel.point(source, 0, 0);
    wheel.close(source, true);
    wheel.open(source);
    wheel.point(source, 0, -d);
    wheel.close(source);
    assert.deepEqual(sent, []);
  }
});

test('orders accept only the five commands and ignore client-supplied coordinates', () => {
  assert.equal(read({ a: 'order', order: 'anything' }), null);
  assert.deepEqual(read({ a: 'order', order: 'Regroup', x: 15 }), { a: 'order', order: 'Regroup' });
});

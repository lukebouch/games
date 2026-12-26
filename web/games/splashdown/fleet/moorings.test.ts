import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLevel } from '../level.ts';
import * as K from '../fight/messages.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { coast, moveOn, parked, type Craft, type Drive } from './drive.ts';
import { room, waterAt } from './solid.ts';

/** One piece in the middle of an empty field, or `over` its bed in a sea that comes to 0.6 under it. */
const yard = (piece: string, set?: Record<string, unknown>, over = 0): World => {
  const w = buildLevel({
    name: 'Yard',
    w: 90,
    d: 90,
    pieces: [
      { piece, x: 0, z: 0, set, ...(over ? { y: over } : {}) },
      { piece: 'hill-zone', x: 38, z: -38 },
    ],
  });
  return over ? { ...w, water: [{ x0: -45, z0: -45, x1: 45, z1: 45, y: over - 0.6, deep: true }] } : w;
};
const waiting = (w: World) =>
  w
    .marks!.filter(q => q.kind === 'craft')
    .map(m => {
      let q = parked(0, m.is as Craft, m.x, m.y, m.z, m.yaw);
      for (let i = 0; i < 90; i++) q = coast(w, q);
      return [m, q] as const;
    });
const drive = (w: World, q: Drive, secs: number, k: Partial<K.Control>) => {
  for (let i = 0; i < secs * 60; i++) q = moveOn(w, q, { ...K.IDLE, ...k });
  return q;
};

const LANDS: [string, World][] = [
  ...[1, 2, 3].map((n): [string, World] => [`Golf cart stand for ${n}`, yard('golf-cart-stand', { n })]),
  ['Buggy shed', yard('buggy-shed')],
  ...['mixed', 'jetskis', 'speedboat', 'pedalos', 'sub'].map((boats): [string, World] => [
    `Boat dock with ${boats}`,
    yard('boat-dock', { boats }, 9),
  ]),
  ['Boat dock at its shortest', yard('boat-dock', { l: 8 }, 9)],
];
for (const [name, w] of LANDS)
  test(`${name}: everything waiting there stays put, and goes off without a scrape`, () => {
    const all = waiting(w);
    assert.ok(all.length);
    for (const [m, q] of all) {
      assert.ok(Math.hypot(q.x - m.x, q.z - m.z) < 0.05, `${q.kind} drifted`);
      assert.ok(Math.abs(q.y - (waterAt(w, q.x, q.z)?.y ?? groundAt(w, q.x, q.z))) < 0.35, `${q.kind} rests at ${q.y}`);
      assert.ok(room(w, q.kind, q.x, q.y, q.z, q.yaw), `${q.kind} has no room`);
      const off = drive(w, q, 3, { fwd: 1 });
      // Its nose is to the south, and nothing is in its way.
      assert.ok(
        off.z - q.z > (q.kind === 'pedalo' ? 5 : 10) && Math.abs(off.x - q.x) < 0.3,
        `${q.kind} got to ${off.x - q.x}, ${off.z - q.z}`,
      );
    }
  });

test('No boat pushes up onto a dock or goes through it, though a jet ski at speed may leap it', () => {
  const w = yard('boat-dock', { boats: 'mixed' }, 9);
  for (const kind of ['speedboat', 'jetski', 'pedalo'] as const) {
    for (const s of [-1, 1]) {
      for (const b of [0, K.JUMP]) {
        let q = parked(0, kind, s * 12, 8.4, 1, (s * Math.PI) / 2);
        for (let i = 0; i < 300; i++) {
          q = moveOn(w, q, { ...K.IDLE, fwd: 1, b });
          assert.ok(q.x * s > 1.4 || (kind === 'jetski' && (q.y > 8.7 || q.x * s < -1.4)), `${kind} at ${q.x}, ${q.y}`);
        }
      }
    }
  }
});

test('A buggy takes off from a stunt ramp, a cart goes up it without a bump, and neither gets in from the back', () => {
  for (const h of [1, 2, 4]) {
    const w = yard('stunt-ramp', { w: 5, h });
    for (const kind of ['buggy', 'cart'] as const) {
      let q = parked(0, kind, 0, 0, h + 20, 0);
      let up = 0;
      let slowest = 99;
      for (let i = 0; i < 300 && q.z > -h + 0.3; i++) {
        q = moveOn(w, q, { ...K.IDLE, fwd: 1 });
        up = Math.max(up, q.y);
        if (q.z < h && q.z > -h) slowest = Math.min(slowest, -q.vz);
      }
      assert.ok(up > h - 0.4, `${kind} got ${up} up a ramp of ${h}`);
      assert.ok(slowest > (kind === 'cart' ? 3.5 : 6), `${kind} slowed to ${slowest} on ${h}`);
      for (let i = 0; i < 40; i++) {
        q = moveOn(w, q, { ...K.IDLE, fwd: 1 });
        up = Math.max(up, q.y);
      }
      if (kind === 'buggy' && h > 1) assert.ok(up > h + 0.25, `buggy only got to ${up} off ${h}`);
    }
    if (h > 1) {
      const q = drive(w, parked(0, 'buggy', 0, 0, -h - 8, Math.PI), 1, { fwd: 1 });
      assert.ok(q.z < -h + 0.3 && q.y < 0.5, `buggy at ${q.y}, ${q.z}`);
    }
  }
});

test('Water rising round a cart under a low roof lifts it no further than the roof', () => {
  const dry = yard('golf-cart-stand', { n: 1 });
  const w: World = { ...dry, water: [{ x0: -45, z0: -45, x1: 45, z1: 45, y: 1.4 }] };
  for (const [, q] of waiting(w)) assert.ok(q.y > 0.2 && q.y < 1, `floats at ${q.y}`);
});

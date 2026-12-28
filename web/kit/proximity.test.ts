import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_SETTINGS, defaultsOf, type RoomSettings } from '../shared/protocol.ts';
import { hear, type Body, type Ear } from './proximity.ts';

const on = defaultsOf(ROOM_SETTINGS) as RoomSettings;
const ear = (o: Partial<Ear> = {}): Ear => ({ x: 0, y: 0, z: 0, yaw: 0, team: 0, ...o });
const at = (x: number, z: number, o: Partial<Body> = {}): Body => ({ x, y: 0, z, team: 1, ...o });
const gain = (h: ReturnType<typeof hear>) => (typeof h === 'number' ? h : h.gain);

test('everyone hears everyone with proximity off, and while nobody listens from the field', () => {
  assert.equal(hear({ ...on, proximity: 0 }, ear({ out: true }), null), 1);
  assert.equal(hear(on, null, at(500, 0)), 1);
});
test('voices fade with distance, to nothing as far as they carry', () => {
  const g = [0, 5, 12, 20, 29, 31].map(d => gain(hear(on, ear(), at(d, 0))));
  assert.deepEqual(g.slice(0, 2), [1, 1]);
  for (let i = 1; i < g.length; i++) assert.ok(g[i] <= g[i - 1], String(g));
  assert.equal(g.at(-1), 0);
  assert.ok(gain(hear({ ...on, carry: 50 }, ear(), at(29, 0))) > 0.2);
});
test('nobody out hears or is heard, radio or not', () => {
  assert.equal(hear(on, ear({ out: true }), at(1, 0)), 0);
  assert.equal(hear(on, ear({ out: true }), at(1, 0, { team: 0 })), 0);
  assert.equal(hear(on, ear(), at(1, 0, { out: true })), 0);
  assert.equal(hear(on, ear(), null), 0);
});
test('a speaker waiting to respawn reaches only teammates with radio on', () => {
  const waiting = { team: 0, radioOnly: true } as const;
  assert.equal(hear(on, ear(), waiting), 1);
  assert.equal(hear({ ...on, radio: 0 }, ear(), waiting), 0);
  assert.equal(hear(on, ear({ team: 1 }), waiting), 0);
  assert.equal(hear(on, ear({ team: -1 }), { ...waiting, team: -1 }), 0);
  assert.equal(hear({ ...on, proximity: 0 }, ear(), waiting), 1);
});
test('teammates sound the same near, far and through walls with radio on', () => {
  for (const d of [0, 2, 20, 200])
    assert.equal(
      hear(on, ear(), at(d, 0, { team: 0 }), () => 1),
      1,
    );
  assert.equal(hear({ ...on, radio: 0 }, ear(), at(200, 0, { team: 0 })), 0);
  assert.ok(gain(hear({ ...on, radio: 0 }, ear(), at(20, 0, { team: 0 }))) < 1);
  assert.equal(hear(on, ear({ team: -1 }), at(200, 0, { team: -1 })), 0); // no teams
});
test('walls muffle and quieten, and are only asked about those in earshot', () => {
  let asked = 0;
  const walls = () => {
    asked++;
    return 1;
  };
  const h = hear(on, ear(), at(3, 0), walls) as { gain: number; muffle: number };
  assert.equal(h.muffle, 1);
  assert.ok(h.gain < 1 && h.gain > 0);
  hear(on, ear(), at(100, 0), walls);
  assert.equal(asked, 1);
});
test('someone to the right is heard more on the right, whichever way you face', () => {
  const pan = (e: Ear, b: Body) => (hear(on, e, b) as { pan: number }).pan;
  assert.ok(pan(ear(), at(5, 0)) > 0.5);
  assert.ok(pan(ear(), at(-5, 0)) < -0.5);
  assert.ok(pan(ear({ yaw: Math.PI }), at(5, 0)) < -0.5);
  assert.equal(pan(ear(), at(0.5, 0)), 0);
});

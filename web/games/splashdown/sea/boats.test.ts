// Where swimming meets what floats: in from the water, out into it, and dry inside.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import { defaults } from '../rules.ts';
import { CROUCH, DROP, GADGET, IDLE, JUMP, pack, tidy, type Control } from '../fight/messages.ts';
import { COUNTDOWN } from '../fight/numbers.ts';
import { eyeOf } from '../fight/guns.ts';
import { indexWorld, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { EACH } from '../fleet/told.ts';
import { CRAFT, type Craft } from '../fleet/drive.ts';
import { HOOK_ON, JETS_ON, KEY_ON, LINE } from '../gadgets/tools.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { BREATH } from './swim.ts';

const SEA = -0.6;
const X = 175;
const Z = 10;
/**
 * The island with a bay dug deep and cleared, so that this goes on working as the island changes, and one craft in it.
 */
const bay = (() => {
  const w = island();
  const h = w.terrain.h.slice();
  const on = (x: number, z: number, r: number) => Math.abs(x - X) < r && Math.abs(z - Z) < r;
  for (let i = 0; i < h.length; i++) {
    if (on((i % w.w) - w.w / 2 + 0.5, Math.floor(i / w.w) - w.d / 2 + 0.5, 40)) h[i] = -13;
  }
  return indexWorld({
    ...w,
    terrain: { ...w.terrain, h },
    water: w.water.filter(q => q.deep),
    boxes: w.boxes.filter(b => !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 44)),
  });
})();
function setup(is: Craft) {
  const world: World = { ...bay, marks: [{ kind: 'craft', is, x: X, y: SEA, z: Z, yaw: 0 }] };
  const all = [{ id: 1, name: 'P1', color: 0, connected: true }];
  let r = 77;
  let seq = 0;
  const m = new Splashdown(
    {
      settings: { ...defaults(), fill: 0 },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    () => (r = (r * 16807) % 2147483647) / 2147483647,
    world,
  );
  const go = (seconds: number, k: Partial<Control> = {}) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      m.input(1, { a: 'run', k: [pack(++seq, tidy({ ...IDLE, ...k }))] } as never);
      m.tick();
    }
  };
  go(COUNTDOWN + 0.2);
  const b = m.find(1)!.body as Jumper;
  delete b.aboard;
  delete b.air;
  Object.assign(b, { x: X - 2, y: SEA - 1.3, z: Z, vx: 0, vy: 0, vz: 0, ground: false });
  return {
    m,
    b: () => m.find(1)!.body as Jumper,
    go,
    tap: () => {
      go(TICK, { b: DROP });
      go(0.1);
    },
    seats: () => m.view().fleet.slice(10, EACH),
  };
}

test('a swimmer climbs into every boat with G, and out again into the water, where they swim at the surface', () => {
  for (const is of CRAFT) {
    if (is === 'buggy' || is === 'cart' || is === 'carpet') continue;
    const { m, b, go, tap, seats } = setup(is);
    go(1);
    assert.ok(b().swim && !b().swim!.under, is);
    tap();
    assert.ok(b().drive && !b().swim, `${is}: in from the water`);
    assert.equal(seats()[0], 1);
    assert.deepEqual(m.view().swimmers, []);
    go(2, { fwd: 1, b: is === 'sub' ? 0 : JUMP });
    tap();
    assert.ok(!b().drive, `${is}: out`);
    let low = 9;
    for (let i = 0; i < 20; i++) {
      go(0.1);
      low = Math.min(low, b().y);
    }
    assert.ok(b().swim && !b().swim!.under && eyeOf(b()) > SEA, `${is}: swims at ${b().y}`);
    assert.ok(low > SEA - 3.2, `${is}: went down to ${low}`);
  }
});
test('the submarine is dry inside, however deep, and lets them out to float up', () => {
  const { m, b, go, tap } = setup('sub');
  go(0.5);
  b().breath = BREATH / 3;
  tap();
  assert.ok(b().drive);
  assert.equal(b().breath, undefined);
  let deep = 0;
  for (let i = 0; i < 80; i++) {
    go(0.1, { fwd: 1, b: CROUCH });
    deep = Math.min(deep, b().y);
    assert.equal(b().breath, undefined);
    assert.ok(!b().swim);
  }
  assert.ok(deep < -7, `dived to ${deep}`);
  assert.deepEqual(m.view().swimmers, []);
  assert.deepEqual(m.view().divers, []);
  tap();
  assert.ok(!b().drive && b().swim?.under, 'out into the deep');
  go(1);
  assert.ok(b().breath! < BREATH);
  assert.ok(b().vy > 1, 'on their way up');
  go(6);
  assert.ok(b().swim && !b().swim!.under && eyeOf(b()) > SEA);
  assert.equal(b().breath, undefined);
});
test('everyone is told whose jetpack burns, where hooks are and who has what, and taking the wheel puts both away', () => {
  const { m, b, go, tap } = setup('speedboat');
  go(0.5);
  assert.deepEqual(m.view().kit, []);
  b().jets = b().hook = b().key = true;
  go(TICK);
  assert.deepEqual(m.view().kit, [1, JETS_ON + HOOK_ON + KEY_ON]);
  go(0.3, { b: JUMP });
  assert.deepEqual(m.view().jetting, [1]);
  go(3);
  assert.deepEqual(m.view().jetting, []);
  Object.assign(b(), { x: X - 2, y: SEA - 1.3, z: Z, vx: 0, vz: 0 });
  go(0.5);
  go(TICK, { b: GADGET, pitch: 1 });
  go(0.1, { pitch: 1 });
  const l = m.view().lines;
  assert.equal(l.length, LINE);
  assert.equal(l[0], 1);
  assert.ok(l[2] > 2 && l[4] === 0, `${l}`);
  tap();
  assert.ok(b().drive);
  go(TICK);
  assert.deepEqual(m.view().lines, []);
  assert.ok(!b().line);
});

// The same controls as play. Only skip the wait for each phase of an event to arrive.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groundAt, overlaps, sunk } from '../../../engine/world.ts';
import { Tracker } from '../../../shared/delta.ts';
import { TICK } from '../../../shared/protocol.ts';
import { bare } from '../bare.ts';
import { step, type Jumper } from '../drop.ts';
import { fits, newBody, newWeapon } from '../fight/guns.ts';
import { DROP, IDLE, JUMP } from '../fight/messages.ts';
import { HALF, TALL, ticks } from '../fight/numbers.ts';
import { island } from '../island.ts';
import { CINDER, ISLAND, PARROT } from '../maps.ts';
import { gushAt, ridesOf } from '../rides/lines.ts';
import { SOLO } from '../rules.ts';
import { claim, release } from '../tempest/great.ts';
import { setup } from '../testing.ts';
import { bedOf } from '../wave/bed.ts';
import { ANNOUNCE, CLOSING, LASTS, NOTICE } from './islands.ts';
import { BARS, FALL, TREASURE } from './keys.ts';
import { midwayAt, PADS, TRIP } from './midway.ts';
import { Eruption, FLOWS } from './peak.ts';

function room(map: number, people = 1) {
  const it = setup({ map, fill: 0, party: SOLO, minutes: 7, sky: 3 }, people, 5, true);
  const { m, go } = it;
  bare(m, 'signature');
  m.phase.enter('play', ticks(7 * 60));
  m.phase.t = ticks(ANNOUNCE) - 2;
  go(TICK);
  assert.deepEqual(m.view().islandEvent, []);
  go(TICK);
  const start = m.ticks + ticks(NOTICE);
  assert.deepEqual(m.view().islandEvent, [start, 0]);
  const at = (age: number) => {
    m.ticks = start + ticks(age) - 1;
    m.phase.t = ticks(ANNOUNCE + NOTICE + age) - 1;
    go(TICK);
  };
  return { ...it, start, at };
}

function stand(b: Jumper, { x, y, z }: { x: number; y: number; z: number }) {
  delete b.aboard;
  delete b.air;
  delete b.swim;
  Object.assign(b, { x, y, z, ground: true, vx: 0, vy: 0, vz: 0 });
}

test('both carnival cars clear the park for the whole trip, including their landing', () => {
  const w = island(ISLAND);
  for (const [n, p] of PADS.entries()) {
    const b: Jumper = { ...newBody(p.x, p.y, p.z), rail: { on: 'fair', n, t: 0, start: 375 } };
    const gun = newWeapon();
    let high = 0;
    for (let t = 0; t <= ticks(TRIP); t++) {
      const { x, y, z } = midwayAt(n, t);
      if (t > 0) {
        step(w, b, gun, IDLE, false);
        assert.deepEqual([b.x, b.y, b.z], [x, y, z], p.name + ' in the browser on tick ' + t);
      }
      high = Math.max(high, y);
      assert.ok(
        !overlaps(w, x - HALF, y, z - HALF, x + HALF, y + TALL, z + HALF),
        p.name + ' hits something on tick ' + t,
      );
    }
    assert.ok(high > 35);
    assert.deepEqual(midwayAt(n, 0), midwayAt(n, ticks(TRIP)));
  }
});

test('one rider per pad, a prize for each complete ride, and no second prize for a repeat', () => {
  const { m, body, at, press, go } = room(ISLAND, 2);
  const other = m.find(2)!.body as Jumper;
  at(0);
  stand(body, PADS[0]);
  stand(other, PADS[0]);
  go(0.1);
  assert.equal(m.viewFor(1).use, 'island-event');
  press(2, { b: DROP });
  go(TICK, { b: DROP });
  assert.equal(body.rail?.on, 'fair');
  assert.equal(other.rail, undefined);
  const riders = m.view().riders;
  go(2);
  assert.deepEqual(m.view().riders, riders, 'no new public ride data each tick');
  assert.ok(body.y > 30);
  assert.equal(m.viewFor(1).tickets, undefined);
  // Even when the browser sends nothing more, the car must land and free the pad.
  for (let i = 0; i < ticks(TRIP - 2); i++) m.tick();
  assert.ok(body.ground && !body.rail);
  assert.equal(m.viewFor(1).tickets, 1);
  assert.equal(m.viewFor(2).tickets, undefined);
  assert.equal(m.finds.dropped.at(-1)?.kind, PADS[0].prize);
  go(0.2);
  assert.ok(body.jets);
  go(TICK, { b: DROP });
  assert.equal(m.view().riders[0], 1);
  go(TRIP);
  assert.equal(m.viewFor(1).tickets, 1);
  assert.ok(!m.finds.dropped.some(p => p.kind === PADS[0].prize && p.p[0] === PADS[0].x));
  stand(body, PADS[1]);
  go(TICK, { b: DROP });
  go(TRIP);
  assert.equal(m.viewFor(1).tickets, 3);
  assert.equal(m.finds.dropped.at(-1)?.kind, PADS[1].prize);
});

test('leaving a ride opens the parachute at altitude and forfeits the prize, and the last ride must fit', () => {
  const { m, body, at, go } = room(ISLAND);
  at(0);
  stand(body, PADS[1]);
  go(TICK, { b: DROP });
  go(2.5);
  assert.ok(body.y > 60);
  go(TICK, { b: JUMP });
  assert.ok(body.air && !body.rail);
  at(LASTS - TRIP);
  stand(body, PADS[1]);
  go(TICK, { b: DROP });
  assert.ok(!body.rail);
  assert.equal(m.viewFor(1).tickets, undefined);
  at(LASTS);
  assert.deepEqual(m.view().islandEvent, []);
});

test('low tide uncovers both grottoes and the sandbars, then restores the water for the wave', () => {
  const { m, at } = room(PARROT);
  const fresh = island(PARROT);
  const rest = fresh.deeps![0].y;
  const other = room(PARROT);
  const sent = new Tracker();
  const change = () => sent.update({ islandEvent: m.view().islandEvent });
  assert.ok(change());
  at(CLOSING / 2);
  assert.equal(change(), undefined, 'the changing water needs no network updates');
  assert.equal(m.land.deeps![0].y, rest - FALL / 2);
  at(CLOSING);
  assert.equal(m.world.deeps![0].y, rest - FALL);
  assert.equal(change(), undefined);
  assert.equal(bedOf(m.land).sea, rest);
  for (const { x, y, z } of TREASURE) {
    assert.equal(groundAt(m.land, x, z), y);
    assert.equal(groundAt(m.land, x + 0.75, z), y);
    assert.ok(!overlaps(m.land, x - 1, y, z - 1, x + 1, y + 1, z + 1), 'room for the whole chest and both prizes');
    assert.ok(sunk(fresh, x, y, z) > 0 && sunk(other.m.land, x, y, z) > 0);
    assert.equal(sunk(m.land, x, y, z), 0);
  }
  // Walk both ways with ordinary controls. Catch a tall last step out of the water or a low roof.
  const paths = [
    ...BARS,
    [
      [-178.5, 5.5],
      [-179, -6],
      [-179, -14],
      [-177, -21],
      [TREASURE[3].x, TREASURE[3].z],
    ],
    [
      [154.5, -50.5],
      [152, -58],
      [154, -66],
      [156, -73],
      [TREASURE[4].x, TREASURE[4].z],
    ],
  ] as const;
  for (const path of paths)
    for (const way of [path, [...path].reverse()]) {
      const [x, z] = way[0];
      const b: Jumper = { ...newBody(x, groundAt(m.land, x, z), z), ground: true };
      const gun = newWeapon();
      assert.ok(fits(m.land, x, b.y, z));
      let t = 0;
      for (const [a, c] of way.slice(1)) {
        const far = () => Math.hypot(b.x - a, b.z - c) > 0.6;
        while (t < ticks(10) && far()) {
          step(m.land, b, gun, { ...IDLE, fwd: 1, yaw: Math.atan2(b.x - a, b.z - c) }, false, ++t);
          assert.ok(!b.swim && !b.wade);
        }
        assert.ok(!far(), 'blocked at ' + b.x + ', ' + b.z + ' walking to ' + a + ', ' + c);
      }
    }
  at(LASTS - CLOSING / 2);
  assert.equal(m.land.deeps![0].y, rest - FALL / 2);
  at(LASTS);
  assert.equal(m.land.deeps![0].y, rest);
  assert.deepEqual(m.view().islandEvent, []);
  at(LASTS + 1);
  assert.deepEqual(m.view().islandEvent, []);
});

test('only one person digs each treasure, only from beside it, and only at low water', t => {
  const { m, body, at, press, go, start } = room(PARROT, 2);
  const laid = t.mock.method(m.finds, 'lay');
  const other = m.find(2)!.body as Jumper;
  at(0);
  stand(body, TREASURE[0]);
  go(TICK, { b: DROP });
  assert.deepEqual(m.view().islandEvent, [start, 0]);
  at(CLOSING);
  stand(body, { ...TREASURE[3], y: 6 });
  go(TICK, { b: DROP });
  assert.deepEqual(m.view().islandEvent, [start, 0]);
  for (const [i, p] of TREASURE.entries()) {
    stand(body, p);
    stand(other, p);
    go(0.1);
    assert.equal(m.viewFor(1).use, 'island-event');
    press(2, { b: DROP });
    go(TICK, { b: DROP });
    assert.deepEqual(m.view().islandEvent, [start, (2 << i) - 1]);
    const here = laid.mock.calls.filter(({ arguments: [, pos] }) => pos[0] === p.x && pos[2] === p.z);
    assert.deepEqual(
      here.map(c => c.arguments[0]),
      [p.prize],
    );
    go(0.1);
    assert.notEqual(m.viewFor(1).use, 'island-event');
  }
});

test('a flow lifts anyone on the road, closes all three crossings for this match and clears them again', () => {
  const { m, at, body, go } = room(CINDER);
  const fresh = island(CINDER);
  const ordinary = ridesOf(fresh).geysers;
  const vents = ridesOf(m.land).geysers;
  const [x, z] = FLOWS[0].cross;
  const y = groundAt(fresh, x, z);
  stand(body, { x: x + 0.5, y, z: z + 0.5 });
  at(0);
  assert.equal(claim(m.land, {}), false);
  assert.equal(groundAt(m.land, x, z), y);
  for (const [i, g] of vents.entries()) {
    assert.ok(g.h > ordinary[i].h && g.v > ordinary[i].v && g.every < ordinary[i].every);
    assert.equal(gushAt(g, m.ticks + ticks(2 * i), { warn: 0, up: 0, since: 0 }).since, 0);
  }
  at(7);
  go(7);
  assert.ok(body.y >= y + 3 && fits(m.land, body.x, body.y, body.z));
  at(28);
  for (const {
    cross: [a, c],
  } of FLOWS) {
    const base = groundAt(fresh, a, c);
    assert.ok(groundAt(m.world, a, c) > base + 3);
    assert.ok(overlaps(m.land, a + 0.2, base + 0.1, c + 0.2, a + 0.8, base + TALL, c + 0.8));
  }
  const g = vents[0];
  stand(body, g);
  at(36);
  go(2.5);
  assert.equal(body.rail?.on, 'flung');
  assert.ok(body.y > g.y + ordinary[0].up);
  at(LASTS);
  assert.deepEqual(vents, ordinary);
  assert.equal(m.world.high, undefined);
  assert.equal(m.land.high, undefined);
  const next = {};
  assert.ok(claim(m.land, next));
  release(m.land, next);
});

test('a late view of the eruption builds the same roadblocks and restores the snow underneath', () => {
  const fresh = island(CINDER);
  const w = { ...fresh };
  const late = new Eruption(w, 100);
  late.step(28);
  const snow = Float64Array.from(fresh.terrain.h, h => h + 0.5);
  w.high = snow;
  late.step(29);
  const [x, z] = FLOWS[0].cross;
  assert.ok(groundAt(w, x, z) > groundAt(fresh, x, z) + 3.5);
  late.end();
  assert.equal(w.high, snow);
});

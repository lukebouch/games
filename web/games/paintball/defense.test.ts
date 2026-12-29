import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { worldOf } from './maps/index.ts';
import { GUARD, RAID, defenseAt } from './maps/defense.ts';
import { exposed } from './spawns.ts';
import { cast, inZone, type Place } from '../../engine/world.ts';
import { fits, newBody, step } from './physics.ts';
import { buildNav, flood, nodeAt, type Nav, Walker } from '../../engine/nav.ts';
import { PaintballMatch, paintball } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

/** Defenders return without a shield. Check what an attacker holding the point can see. */
function checkReturn(nav: Nav, start: Place) {
  const w = nav.world;
  const q = w.zone;
  const where = JSON.stringify(start);
  for (let x = q.x - q.w / 2 + 0.5; x < q.x + q.w / 2; x++) {
    for (let z = q.z - q.d / 2 + 0.5; z < q.z + q.d / 2; z++) {
      if (fits(w, x, q.y, z))
        assert.ok(!exposed(w, start, { x, y: q.y, z, crouch: false }), `${where} visible from ${x}, ${z}`);
    }
  }

  // Someone already running back can contest. Losing the last guard just as the hold starts costs the point.
  const walker = new Walker(nav);
  const b = newBody(start.x, start.y, start.z);
  assert.ok(walker.go(b, q.x, q.y, q.z), where);
  let ticks = 0;
  while (!inZone(q, b.x, b.y, b.z) && ticks < G.ticks(G.CAPTURE_SECONDS)) {
    step(w, b, walker.control(b));
    ticks++;
  }
  assert.ok(ticks < G.ticks(G.CAPTURE_SECONDS), 'too far from ' + where);
  assert.ok(ticks + G.ticks(G.defenseRespawn(1)) >= G.ticks(G.CAPTURE_SECONDS), 'too near from ' + where);
}

for (const name of G.DEFENSE_ONLY)
  test(`${name} has covered approaches and guard posts for both rounds`, () => {
    const map = G.MAP_NAMES.indexOf(name);
    const w = worldOf(map);
    const zone = w.zone;
    assert.ok(defenseAt(name));
    assert.equal(w.bases.length, 0);
    const flag = w.flags.find(f => f.hill)!;
    assert.deepEqual([flag.x, flag.y, flag.z], [zone.x, zone.y, zone.z]);
    const nav = buildNav(w);
    const point = nodeAt(nav, zone.x, zone.y, zone.z);
    assert.ok(point >= 0);
    const reaches = flood(nav, [point], { back: true });
    // The outer posts at the Keep start on and under the wall walk, one courtyard ahead of the throne.
    const guardRange = name === 'Dragon’s Keep' ? 23 : 18;
    const guards = w.spawns.filter(s => s.side === GUARD);
    assert.ok(w.scattered.length >= guards.length);
    for (const s of [...w.spawns, ...w.scattered]) {
      const { x, y, z } = s;
      const where = JSON.stringify(s);
      assert.ok(fits(w, x, y, z) && !fits(w, x, y - 0.02, z), where);
      assert.ok(!cast(w, x, y + G.EYE, z, -Math.sin(s.yaw), 0, -Math.cos(s.yaw), 2), 'facing a wall at ' + where);
      assert.ok(reaches[nodeAt(nav, x, y, z, 0.75)], where);
      const distance = Math.hypot(x - zone.x, z - zone.z);
      if (!('side' in s)) {
        assert.ok(distance >= 19 && distance <= 30, where);
        checkReturn(nav, s);
        continue;
      }
      assert.ok(s.side === GUARD ? distance < guardRange : distance > 35, where);
      if (s.side === RAID) {
        for (const guard of guards) {
          assert.ok(!exposed(w, s, { ...guard, crouch: false }) && !exposed(w, guard, { ...s, crouch: false }), where);
        }
      }
    }

    const t = testMatch(
      { ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }) },
      G.SEATS[map],
      { map, mode: G.ATTACK_DEFEND, fill: 0 },
    );
    const m = t.m;
    for (const attack of [G.RED, G.BLUE]) {
      assert.equal(m.round!.attack, attack);
      const starts = new Set();
      for (const p of m.players) {
        const { x, y, z } = p.body;
        const spawn = w.spawns.find(s => s.x === x && s.y === y && s.z === z);
        assert.equal(spawn?.side, p.team === attack ? RAID : GUARD);
        assert.equal(p.shield, p.team === attack ? G.ticks(G.SHIELD) : 0);
        assert.ok(!starts.has(spawn), 'two players at ' + JSON.stringify(spawn));
        starts.add(spawn);
      }
      t.run(G.COUNTDOWN);
      assert.equal(m.view().left, G.playSeconds(m.settings));
      const defender = m.players.find(p => p.team !== attack)!;
      defender.alive = false;
      defender.back = 1;
      t.tick();
      assert.ok(defender.alive);
      assert.equal(defender.shield, 0);
      assert.ok(w.scattered.some(s => s.x === defender.body.x && s.z === defender.body.z));
      m.phase.enter('play', 1);
      t.tick(1 + G.ticks(G.ROUND_BREAK));
    }
  });

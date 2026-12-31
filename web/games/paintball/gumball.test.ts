import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import type { Field } from '../../engine/scene.ts';
import { sees } from '../../engine/world.ts';
import { Rig } from '../../kit/three/rig.ts';
import { RAID } from './maps/defense.ts';
import { worldOf } from './maps/index.ts';
import { ATTACK_DEFEND, EYE, MAP_NAMES, ROUND_BREAK } from './rules.ts';
import { jackpot } from './screen/gumball.ts';
import { approach, besideTally, TALLY_SIZES } from './testing/defense.ts';
import { setup } from './testing/match.ts';

const map = MAP_NAMES.indexOf('Gumball Grove');
const w = worldOf(map);
const { zone } = w;

test('Gumball Grove reaches the point by road, biscuit bridge and mint tunnel', () => {
  for (const start of w.spawns.filter(p => p.side === RAID)) {
    const direct = approach(w, start, 17);
    const lane = direct.find(p => p.z <= 6)!;
    assert.equal(lane.y, 0);
    const path = approach(w, start, 17, true);
    const crossing = path.find(p => p.z <= 6)!;
    if (start.x < 0) {
      assert.ok(Math.abs(crossing.x + 17) < 2.7);
      assert.equal(crossing.y, 4);
    } else {
      assert.ok(Math.abs(crossing.x - 19) < 2);
      assert.equal(crossing.y, -3);
    }
  }
});

test('Gumball Grove offers a view from the bridge and screened ways into the square', () => {
  assert.ok(sees(w, -17, 4 + EYE, 6, zone.x, EYE, zone.z));
  // From the street and the mouth of the tunnel a guard can see part of the square, but not its centre.
  for (const [x, z, tx, tz] of [
    [3, 12, 3, -9],
    [15, -12, 3, -15],
    [-14, -7, -3, -15],
  ]) {
    assert.ok(sees(w, x, EYE, z, tx, EYE, tz));
    assert.ok(!sees(w, x, EYE, z, zone.x, EYE, zone.z));
  }
});

test('Gumball Grove spills sweets between the wafers and holds a still frame with reduced motion', () => {
  const view = setup(2, { mode: ATTACK_DEFEND, map }, w).m.view();
  function sweets(t: number, calm = false) {
    const positions: number[][] = [];
    const rig = new Rig((f, width) => {
      if (width === 1.98) positions.push([f[9], f[10], f[11]]);
    });
    jackpot.draw({ things: { rig } } as Field, zone, t, view, calm);
    return positions;
  }
  assert.deepEqual(sweets(0), []);
  assert.ok(sweets(1).some(([, y]) => y > 3));
  assert.ok(sweets(ROUND_BREAK).length > 50);
  assert.deepEqual(sweets(0, true), sweets(ROUND_BREAK, true));
  for (let tick = 0; tick <= ROUND_BREAK * 30; tick++) {
    for (const [x, y, z] of sweets(tick / 30)) {
      assert.ok(Math.abs(x) < 4.5 && y > 0 && z >= -16.52 && z < -3.2);
    }
  }
  const cam = new PerspectiveCamera();
  for (const [width, height] of TALLY_SIZES)
    for (const left of [0, ROUND_BREAK / 2, ROUND_BREAK]) {
      jackpot.camera(cam, zone, { ...view, left }, false, width, height);
      cam.updateMatrixWorld();
      for (const [x, y, z] of [
        [0, 5.95, -16.43],
        [0, 2.44, -16.52],
        [3.75, 0.5, -11],
        [-3.75, 0.5, -11],
      ])
        besideTally(cam, x, y, z);
    }
});

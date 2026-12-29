import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { countryOf } from '../../engine/land.ts';
import type { Field } from '../../engine/scene.ts';
import { sees } from '../../engine/world.ts';
import { Rig } from '../../kit/three/rig.ts';
import { GUARD, RAID } from './maps/defense.ts';
import { worldOf } from './maps/index.ts';
import { fits } from './physics.ts';
import * as G from './rules.ts';
import { deepFreeze } from './screen/deep-freeze.ts';
import { exposed } from './spawns.ts';
import { approach, besideTally, TALLY_SIZES } from './testing/defense.ts';
import { setup } from './testing/match.ts';

const map = G.MAP_NAMES.indexOf('Deep Freeze');
const w = worldOf(map);
const { zone } = w;
const guards = w.spawns.filter(s => s.side === GUARD);

// Record the crossings of the ice and the hull as a robot makes for the wheel.
function board(x: number, flank = false) {
  const start = w.spawns.find(s => s.side === RAID && s.x === x)!;
  const path = approach(w, start, 20, flank);
  const ice = path.find(p => p.z <= 5);
  const hull = path.find(p => p.z <= -8);
  assert.ok(ice && hull);
  return { ice, hull, ticks: path.length };
}

test('Deep Freeze has three routes on foot over the bow gangway, through the hold and up the supply pier', () => {
  const bow = board(-27, true);
  const hold = board(4);
  const pier = board(28, true);
  assert.ok(bow.ice.x < -19 && bow.ice.y > 0 && bow.hull.x < -19 && bow.hull.y === zone.y);
  assert.ok(Math.abs(hold.ice.x) < 3 && hold.ice.y < -3 && Math.abs(hold.hull.x) < 3.5 && hold.hull.y === 0);
  assert.ok(pier.ice.x > 20 && pier.ice.y === 3 && pier.hull.x > 20 && pier.hull.y === zone.y);
  const times = [bow.ticks, hold.ticks, pier.ticks];
  assert.ok(Math.max(...times) - Math.min(...times) < G.ticks(3));
});

test('Deep Freeze shelters the bow landing and the crevasse, with standing and crouching cover at the wheel', () => {
  for (const [x, y, z] of [
    [-22, 6, -8],
    [0, -3.5, 10],
    [0, 0, -8],
  ]) {
    assert.ok(fits(w, x, y, z));
    for (const guard of guards) assert.ok(!exposed(w, { x, y, z, yaw: 0 }, { ...guard, crouch: false }));
  }
  const seen = (x: number, z: number, height: number) => sees(w, zone.x, zone.y + G.EYE, z, x, zone.y + height, z);
  assert.ok(!seen(-8, -17, G.EYE));
  assert.ok(seen(7, -19, G.EYE));
  assert.ok(!seen(7, -19, G.EYE_LOW));
});

test('Deep Freeze whales breach in succession over open water, clear of both score layouts', () => {
  const sea = w.backdrop.land!.water;
  const coast = countryOf(w)!;
  const view = setup(2, { map, mode: G.ATTACK_DEFEND }, w).m.view();
  for (const [width, height] of TALLY_SIZES) {
    const camera = new PerspectiveCamera();
    const peaks: number[] = [];
    const frame = (t: number, calm = false) => {
      const v = { ...view, left: G.ROUND_BREAK - t };
      deepFreeze.camera(camera, zone, v, calm, width, height);
      camera.updateMatrixWorld();
      let boxes = 0,
        airborne = 0;
      const rig = new Rig((p, wide, tall) => {
        const [x, y, z] = [p[9], p[10], p[11]];
        boxes++;
        assert.ok(z < -w.d / 2 && coast.height(x, z) < sea);
        if (y <= sea) return;
        // Each whale has one broad trunk. Count it once, ignoring fins and the spray.
        if (wide > 5 && tall > 2) {
          airborne++;
          if (!calm && y > 3) peaks.push(x);
        }
        if (wide >= 1.5) besideTally(camera, x, y, z);
      });
      deepFreeze.draw({ things: { rig } } as Field, zone, t, v, calm);
      assert.ok(boxes > 0 && boxes <= 200);
      return airborne;
    };
    for (let sample = 0; sample < G.ROUND_BREAK * 10; sample++) frame(sample / 10);
    assert.ok(peaks[0] < -9 && peaks.some(x => Math.abs(x) < 2) && peaks.at(-1)! > 10);
    assert.equal(frame(0, true), 3);
  }
});

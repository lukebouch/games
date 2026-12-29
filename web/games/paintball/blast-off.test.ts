import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import type { Field } from '../../engine/scene.ts';
import { Rig } from '../../kit/three/rig.ts';
import { captureScene } from './capture-scene.ts';
import { GUARD, RAID } from './maps/defense.ts';
import { worldOf } from './maps/index.ts';
import * as G from './rules.ts';
import { exposed } from './spawns.ts';
import { approach, besideTally, TALLY_SIZES } from './testing/defense.ts';
import { idsOf, setup } from './testing/match.ts';

const map = G.MAP_NAMES.indexOf('Blast Off');
const w = worldOf(map);
const { zone } = w;

test('Blast Off gives walkers a sheltered trench and two flanks at different heights', () => {
  const guards = w.spawns.filter(g => g.side === GUARD).map(g => ({ ...g, crouch: false }));
  const sample = G.ticks(0.1);
  for (const start of w.spawns.filter(s => s.side === RAID)) {
    for (const direct of [true, false]) {
      const path = approach(w, start, 16, !direct);
      const crossing = path.find(p => p.z <= 10);
      const route = direct ? 'trench' : start.x < 0 ? 'road' : 'gantry';
      const where = route + ' from ' + start.x;
      assert.ok(crossing, where);
      if (direct) {
        assert.ok(Math.abs(crossing.x) < 4 && crossing.y < -4, where);
        let covered = 0,
          longest = 0;
        for (let i = sample - 1; i < path.length; i += sample) {
          const here = path[i];
          const seen = guards.some(g => exposed(w, here, g));
          covered = here.y <= -4 && !seen ? covered + sample : 0;
          longest = Math.max(covered, longest);
        }
        assert.ok(path.length < G.ticks(13) && longest >= G.ticks(1.5), where);
      } else if (start.x < 0) assert.ok(crossing.x < -13 && crossing.y === 0, where);
      else assert.ok(crossing.x > 16 && crossing.y === 5, where);
    }
  }
});

test('Blast Off screens the far side of the console from the upper gantry', () => {
  const guard = w.spawns.find(g => g.side === GUARD && g.y > 4)!;
  const fromAbove = (x: number) => exposed(w, { x, y: zone.y, z: zone.z, yaw: 0 }, { ...guard, crouch: false });
  assert.ok(fromAbove(zone.x + 3));
  assert.ok(!fromAbove(zone.x - 3));
});

test('Blast Off releases the rocket from its resting pose and follows it clear of the tally', () => {
  const { m, put, go } = setup(2, { map, mode: G.ATTACK_DEFEND }, w);
  put(idsOf(m, G.RED)[0], zone.x, zone.z, zone.y);
  go({}, G.ticks(G.CAPTURE_SECONDS));
  const view = m.view();
  const scene = captureScene(view)!;

  let top = 0;
  const rig = new Rig((frame, _w, h) => {
    top = Math.max(top, frame[10] + h / 2);
  });
  scene.landmark!(rig, 0);
  const resting = top;
  const camera = new PerspectiveCamera();
  const field = { things: { rig } } as Field;
  for (let frame = 0; frame <= G.ROUND_BREAK * 10; frame++) {
    const elapsed = frame / 10;
    const v = { ...view, left: G.ROUND_BREAK - elapsed };
    const previous = top;
    top = 0;
    scene.draw(field, zone, elapsed, v, false);
    if (elapsed < 0.5) assert.equal(top, resting, 'the clamps must open first');
    if (elapsed >= 0.7) assert.ok(top > previous, 'rocket stopped at ' + elapsed);
    for (const [width, height] of TALLY_SIZES) {
      scene.camera(camera, zone, v, false, width, height);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      // Follow the nose and both fin tips.
      for (const dx of [-7, 0, 7]) besideTally(camera, dx, dx ? top - resting + 4 : top, -26);
    }
  }
  assert.ok(top > resting + 40);
});

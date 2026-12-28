import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { buildNav, Walker } from '../../engine/nav.ts';
import { inZone, overlaps, sees } from '../../engine/world.ts';
import { Rig } from '../../kit/three/rig.ts';
import { captureScene } from './capture-scene.ts';
import { circling, KEEP, nest } from './dragon.ts';
import { RAID } from './maps/defense.ts';
import { newBody, step } from './physics.ts';
import * as G from './rules.ts';
import { worldNamed } from './testing.ts';
import { setup } from './testing/match.ts';

const map = G.MAP_NAMES.indexOf(KEEP);
const w = worldNamed(KEEP);
const q = w.zone;

test('Dragon’s Keep walkers use all three crossings on foot and return through screened doors', () => {
  const nav = buildNav(w);
  const paths = new Set<string>();
  const doors = new Set<number>();
  const travel: number[] = [];
  for (const s of [...w.spawns.filter(s => s.side === RAID), ...w.scattered]) {
    const raid = 'side' in s;
    if (!raid) {
      for (const x of [-4, -2, 0, 2, 4])
        for (const z of [-29, -26, -23])
          assert.ok(!sees(w, x, G.EYE, z, s.x, s.y + G.EYE, s.z), JSON.stringify({ x, z, spawn: s }));
    }
    const b = newBody(s.x, s.y, s.z);
    const walker = new Walker(nav);
    assert.ok(walker.go(b, q.x, q.y, q.z));
    let ticks = 0,
      entered = 0;
    while (!walker.arrived && ticks < G.ticks(20)) {
      const before = b.z;
      step(w, b, walker.control(b));
      ticks++;
      if (!entered && inZone(q, b.x, b.y, b.z)) entered = ticks;
      if (raid && before >= 9 && b.z < 9) {
        if (Math.abs(b.x + 16) <= 3 && b.y >= 8) paths.add('tower');
        else if (Math.abs(b.x) <= 4.5 && b.y >= 0) paths.add('bridge');
        else if (b.x >= 27 && b.x <= 31) paths.add('passage');
        else assert.fail('fell into the gorge from ' + JSON.stringify(s));
      }
      if (!raid && before <= -35 && b.z > -35) doors.add(Math.sign(b.x));
    }
    assert.ok(walker.arrived && inZone(q, b.x, b.y, b.z), JSON.stringify(s));
    if (raid) travel.push(entered);
    else {
      // A clear-out gives the attackers time to take the egg. Guards already on their way can still contest.
      assert.ok(entered + G.ticks(G.defenseRespawn(1)) >= G.ticks(G.CAPTURE_SECONDS), JSON.stringify(s));
      assert.ok(entered < G.ticks(G.CAPTURE_SECONDS), JSON.stringify(s));
    }
  }
  assert.deepEqual(paths, new Set(['tower', 'bridge', 'passage']));
  assert.ok(Math.max(...travel) - Math.min(...travel) < G.ticks(3));
  assert.ok(doors.has(-1) && doors.has(1));
});

test('Dragons clear the walls and the hatchling flies out during the capture break', () => {
  const { m, put, go } = setup(2, { map, mode: G.ATTACK_DEFEND }, w);
  const attacker = m.players.find(p => p.team === G.RED)!;
  put(attacker.id, q.x, q.z);
  go({}, G.ticks(G.CAPTURE_SECONDS) - 1);
  assert.ok(!captureScene(m.view()));
  go();
  const view = m.view();
  const scene = captureScene(view);
  assert.ok(scene);
  assert.equal(captureScene({ ...view, map: 0 }), undefined);
  let top = 0;
  const rig = new Rig((m, width, height, depth) => {
    const [a, b, c] = [0, 1, 2].map(
      i => (Math.abs(m[i] * width) + Math.abs(m[i + 3] * height) + Math.abs(m[i + 6] * depth)) / 2,
    );
    const x = m[9],
      y = m[10],
      z = m[11];
    assert.ok(!overlaps(w, x - a, y - b, z - c, x + a, y + b, z + c), JSON.stringify({ x, y, z }));
    top = Math.max(top, y);
  });
  for (let frame = 0; frame < 280; frame++) circling(rig, frame / 10);
  top = 0;
  const cam = new PerspectiveCamera();
  for (let frame = 0; frame < G.ROUND_BREAK * 30; frame++) {
    const t = frame / 30;
    const state = { ...view, left: G.ROUND_BREAK - t };
    nest(rig, q, t, state, false);
    scene.camera(cam, q, state, false, 1200, 800);
    const { x, y, z } = cam.position;
    assert.ok(!overlaps(w, x - 0.1, y - 0.1, z - 0.1, x + 0.1, y + 0.1, z + 0.1), JSON.stringify({ x, y, z }));
  }
  assert.ok(top > 25);
  scene.camera(cam, q, view, true, 390, 844);
  const still = cam.position.clone();
  scene.camera(cam, q, { ...view, left: 0.1 }, true, 390, 844);
  assert.deepEqual(cam.position, still);
  go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
  assert.equal(m.round!.attack, G.BLUE);
  m.phase.enter('play', 1);
  go();
  assert.equal(m.view().round?.result?.reason, 'time');
  assert.ok(!captureScene(m.view()));
});

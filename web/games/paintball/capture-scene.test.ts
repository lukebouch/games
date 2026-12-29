import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import type { Field } from '../../engine/scene.ts';
import { AIR } from '../../engine/screen/lights.ts';
import { overlaps } from '../../engine/world.ts';
import { Rig } from '../../kit/three/rig.ts';
import { captureScene } from './capture-scene.ts';
import { worldOf } from './maps/index.ts';
import * as G from './rules.ts';
import { TALLY_SIZES } from './testing/defense.ts';
import { idsOf, setup } from './testing/match.ts';

for (const name of G.DEFENSE_ONLY)
  test(`${name} shows its scene only after capture and holds the shot for reduced motion`, () => {
    const map = G.MAP_NAMES.indexOf(name);
    const w = worldOf(map);
    const { zone } = w;
    const { m, go, put } = setup(2, { mode: G.ATTACK_DEFEND, map }, w);
    const guard = w.scattered[0];
    put(idsOf(m, G.BLUE)[0], guard.x, guard.z, guard.y);
    put(idsOf(m, G.RED)[0], zone.x, zone.z, zone.y);
    go({}, G.ticks(G.CAPTURE_SECONDS) - 1);
    assert.equal(captureScene(m.view()), undefined);
    go();
    const view = m.view();
    const scene = captureScene(view);
    assert.ok(scene);
    const drawing = (elapsed: number, calm: boolean) => {
      const boxes: (number | string)[] = [];
      const rig = new Rig((frame, a, b, c, colour) => boxes.push(...frame, a, b, c, colour));
      const field = { things: { rig, light: AIR } } as Field;
      field.inView = () => true;
      scene.draw(field, zone, elapsed, { ...view, left: G.ROUND_BREAK - elapsed }, calm);
      assert.equal(field.things.light, AIR);
      return boxes;
    };
    assert.notDeepEqual(drawing(1, false), drawing(2, false));
    assert.deepEqual(drawing(0.5, true), drawing(G.ROUND_BREAK - 0.1, true));
    for (const [width, height] of TALLY_SIZES) {
      const camera = new PerspectiveCamera();
      const pose = (elapsed: number, calm: boolean) => {
        const v = { ...view, left: G.ROUND_BREAK - elapsed };
        const focus: number = scene.camera(camera, zone, v, calm, width, height);
        const { x, y, z } = camera.position;
        assert.ok(Number.isFinite(focus) && focus > 0);
        assert.ok(!overlaps(w, x - 0.1, y - 0.1, z - 0.1, x + 0.1, y + 0.1, z + 0.1), `camera at ${elapsed}s`);
        if (!calm) return;
        return [camera.position.toArray(), camera.quaternion.toArray(), camera.projectionMatrix.toArray(), focus];
      };
      for (let frame = 0; frame < G.ROUND_BREAK * 30; frame++) pose(frame / 30, false);
      assert.deepEqual(pose(0.5, true), pose(G.ROUND_BREAK - 0.1, true));
    }
    go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
    assert.equal(captureScene(m.view()), undefined);
    m.phase.enter('play', 1);
    go();
    assert.equal(m.view().round?.result?.reason, 'time');
    assert.equal(captureScene(m.view()), undefined);
  });

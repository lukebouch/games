import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { IDLE, tidy } from '../../engine/control.ts';
import { yawTo } from '../../engine/kit.ts';
import type { Field } from '../../engine/scene.ts';
import { sees, type Place } from '../../engine/world.ts';
import { Rig } from '../../kit/three/rig.ts';
import { RAID } from './maps/defense.ts';
import { worldOf } from './maps/index.ts';
import { newBody, step } from './physics.ts';
import * as G from './rules.ts';
import { soundcheck } from './screen/soundcheck.ts';
import { approach, besideTally, TALLY_SIZES } from './testing/defense.ts';
import { setup } from './testing/match.ts';

const map = G.MAP_NAMES.indexOf('Soundcheck');
const w = worldOf(map);
const { zone } = w;

function cross(start: Place, flank = false) {
  const crossing = approach(w, start, 17, flank).find(p => p.z <= 10);
  assert.ok(crossing);
  return crossing;
}

test('Soundcheck robots split between loading dock, lighting bridge and lawn on their way to the flag', () => {
  const starts = w.spawns.filter(s => s.side === RAID);
  const routes = starts.map(s => cross(s));
  assert.ok(routes.some(p => p.x < -15 && p.y === 0));
  assert.ok(routes.some(p => Math.abs(p.x - zone.x) < 2 && p.y > zone.y + zone.h));
  assert.ok(routes.some(p => p.x > 6 && p.y === 0));
  // The two closest to the desk can peel off in opposite directions.
  const flanks = starts.filter(s => Math.abs(s.x - zone.x) <= 2).map(s => cross(s, true));
  assert.ok(flanks.some(p => p.x < -15 && p.y === 0));
  assert.ok(flanks.some(p => p.x > 6 && p.y === 0));
});

test('Soundcheck leaves a firing angle from each approach and screens the middle of the point', () => {
  // The amp facing the catwalk leaves a sightline to the back of the stage.
  // The wing and the lawn see narrow slices at the apron instead.
  for (const [x, y, z, tx, tz] of [
    [-5, 5, 10, -8, -14],
    [-12, 1.5, -7, -2, -11],
    [15, 0, -7, -2, -12],
  ]) {
    assert.ok(sees(w, x, y + G.EYE, z, tx, zone.y + G.EYE, tz));
    assert.ok(!sees(w, x, y + G.EYE, z, zone.x, zone.y + G.EYE, zone.z));
  }
});

test('Soundcheck lets players follow the cables under the stage and out through the loading dock without jumping', () => {
  const b = newBody(-11, 0, 20);
  for (const [x, y, z] of [
    [-11, -3.5, 7],
    [-11, -3.5, -14],
    [-18, -3.5, -14],
    [-28, 0, -14],
  ]) {
    const distance = () => Math.hypot(b.x - x, b.z - z);
    for (let tick = 0; tick < G.ticks(5) && distance() > 0.15; tick++) {
      step(w, b, tidy({ ...IDLE, fwd: 1, yaw: yawTo(b.x, b.z, x, z) }));
    }
    assert.ok(distance() <= 0.15 && b.ground && Math.abs(b.y - y) < 0.01, JSON.stringify(b));
    if (y < 0) assert.ok(!sees(w, b.x, b.y + G.EYE, b.z, zone.x, zone.y + G.EYE, zone.z));
  }
});

test('Soundcheck throws confetti over the stage and keeps both guitars in sight beside the tally', () => {
  const view = setup(2, { mode: G.ATTACK_DEFEND, map }, w).m.view();
  const confetti = (time: number) => {
    const strips: number[] = [];
    const rig = new Rig((frame, width, height, depth) => {
      if (frame[9] > 4 && Math.max(width, height, depth) < 0.5) strips.push(frame[10]);
    });
    soundcheck.draw({ things: { rig } } as Field, zone, time, view, false);
    return strips;
  };
  assert.equal(confetti(0).length, 0);
  assert.ok(confetti(1.6).some(y => y > 17));
  assert.equal(confetti(G.ROUND_BREAK).length, 0);
  const cam = new PerspectiveCamera();
  for (const [width, height] of TALLY_SIZES) {
    for (const left of [G.ROUND_BREAK, G.ROUND_BREAK / 2, 0]) {
      soundcheck.camera(cam, zone, { ...view, left }, false, width, height);
      cam.updateMatrixWorld();
      for (const [x, y, z] of [
        [4.5, 18, 3],
        [4.5, 18, -31],
        [-13, 10.5, -14],
        [4, 1.5, -14],
      ]) {
        besideTally(cam, x, y, z);
      }
    }
  }
});

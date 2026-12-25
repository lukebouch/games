import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, PerspectiveCamera, Ray, Vector3 } from 'three';
import { arrival, safeToVisit, visitFor, VISITS } from './arrival.ts';
import { worldOf } from './maps/index.ts';
import { MAP_NAMES } from './rules.ts';
import { ticks } from '../../engine/numbers.ts';
import { groundAt } from '../../engine/world.ts';

test('the opening shot yields to threats, urgent warnings and spectating', () => {
  const bare = { ack: 1 }, shielded = { ...bare, shield: ticks(2) };
  assert.ok(safeToVisit('ready', bare, false));
  assert.ok(safeToVisit('play', bare, true));
  assert.ok(safeToVisit('play', shielded, false));
  assert.ok(!safeToVisit('play', { ...bare, shield: ticks(1) }, false));
  assert.ok(!safeToVisit('play', bare, false));
  for (const state of [{ out: 'late' }, { out: 'ring' }, { back: 0 }, { outside: 90 }] as const) {
    assert.ok(!safeToVisit('play', { ...shielded, ...state }, true));
  }
  assert.ok(!safeToVisit('over', shielded, true));
});

test('every camera path stays clear of the ground, walls and scenery', () => {
  assert.deepEqual(Object.keys(VISITS).sort(), [...MAP_NAMES].sort());
  const camera = new PerspectiveCamera(), ray = new Ray(), box = new Box3(), hit = new Vector3();
  for (const [id, name] of MAP_NAMES.entries()) {
    const world = worldOf(id), day = visitFor(name, false), night = visitFor(name, true);
    for (const visit of night.shots === day.shots ? [day] : [day, night]) {
      for (let i = 0; i < 60; i++) {
        const time = i * .5 + .005, where = `${name} ${visit.light} at ${time}s`;
        const { focus } = arrival(camera, visit, time, 1440, 844, false);
        const p = camera.position;
        ray.origin.copy(p); camera.getWorldDirection(ray.direction);
        assert.ok(p.y > groundAt(world, p.x, p.z) + .5, where);
        // A roof, canopy or a support pole between the lens and the subject
        // can cover the whole picture even if the eye itself is unobstructed.
        for (const b of world.boxes) {
          if (b.axle || b.hide) continue;
          box.min.set(b.x0, b.y0, b.z0); box.max.set(b.x1, b.y1, b.z1);
          if (box.containsPoint(p) || ray.intersectBox(box, hit) && hit.distanceTo(p) < focus * .4) {
            assert.fail(`${where} looks into the box at ${box.min.toArray()}`);
          }
        }
      }
    }
  }
});

test('reduced motion holds a single shot clear of the menu in both layouts', () => {
  const camera = new PerspectiveCamera(), look = new Vector3();
  const visit = visitFor('Alpine Pass', true);
  for (const [width, height] of [[1440, 840], [740, 450], [390, 780], [344, 322], [384, 233]]) {
    const shot = arrival(camera, visit, 0, width, height, true);
    const at = camera.position.clone();
    assert.deepEqual(arrival(camera, visit, 29.9, width, height, true), shot);
    assert.equal(shot.dip, 0);
    assert.deepEqual(camera.position, at);
    camera.updateMatrixWorld();
    look.fromArray(visit.shots[0][2]).project(camera);
    if (width === 390 || width === 344) assert.ok(Math.abs(look.x) < .001 && look.y > .49 && look.y < .65);
    else assert.ok(look.x < -.3 && look.x > -.65 && Math.abs(look.y) < .15);
    camera.clearViewOffset();
    assert.equal(camera.projectionMatrix.elements[8], 0);
    assert.equal(camera.projectionMatrix.elements[9], 0);
  }
});

test('the first view is immediately visible and subsequent cuts fall at the bottom of a dip', () => {
  const camera = new PerspectiveCamera();
  const dip = (seconds: number) => arrival(camera, VISITS['Old Town'], seconds, 960, 540, false).dip;
  assert.equal(dip(0), 0);
  assert.equal(dip(14), 0);
  assert.equal(dip(15), 1);
  assert.equal(dip(16), 0);
  assert.equal(dip(30), 1);
});

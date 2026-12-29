import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { guideOf, Walker } from '../../engine/nav.ts';
import type { Field } from '../../engine/scene.ts';
import { inZone, sees, type Place } from '../../engine/world.ts';
import { Rig } from '../../kit/three/rig.ts';
import { Room } from '../../shared/server/room.ts';
import { captureScene } from './capture-scene.ts';
import { defenseAt, GUARD, RAID } from './maps/defense.ts';
import { worldOf } from './maps/index.ts';
import { paintball } from './match.ts';
import { fits, newBody, step } from './physics.ts';
import * as G from './rules.ts';
import { SANDCASTLE } from './screen/sandcastle.ts';
import { exposed } from './spawns.ts';
import { idsOf, setup } from './testing/match.ts';

const map = G.MAP_NAMES.indexOf(SANDCASTLE);
const w = worldOf(map);
const { zone } = w;

test('Operation Sandcastle clears when the host changes mode and cannot be set again in that mode', () => {
  const room = new Room('SEA', [paintball]);
  const host = room.join('p0', 't0', () => {});
  assert.ok(typeof host !== 'string');
  room.pick(host, 'paintball', { mode: G.ATTACK_DEFEND, map });
  assert.equal(room.settings.map, map);
  room.configure(host, 'mode', G.CAPTURE_FLAG);
  assert.equal(room.settings.map, -1);
  room.configure(host, 'map', map);
  assert.equal(room.settings.map, -1);
});

// Follow the robot's controls at rifle pace, with no wings, all the way onto the point.
function assault(s: Place, flank = false) {
  const walker = new Walker(guideOf(w, Infinity)!.nav);
  const b = newBody(s.x, s.y, s.z);
  const via = flank && defenseAt(w.name)!.flank!(s);
  let ticks = 0;
  let crossing;
  for (const goal of via ? [via, zone] : [zone]) {
    assert.ok(walker.go(b, goal.x, goal.y, goal.z));
    while (!walker.arrived && ticks < G.ticks(26)) {
      step(w, b, walker.control(b));
      ticks++;
      if (!crossing && b.z <= 15 && s.z > 15) crossing = { x: b.x, y: b.y };
    }
    assert.ok(walker.arrived, JSON.stringify(s));
  }
  assert.ok(inZone(zone, b.x, b.y, b.z));
  return { ticks, crossing };
}

test('Operation Sandcastle has three distinct approaches on foot, over and under the moat', () => {
  const boat = (x: number) => w.spawns.find(s => s.side === RAID && s.x === x)!;
  const gate = assault(boat(4));
  const side = assault(boat(-24), true);
  const tunnel = assault(boat(37), true);
  assert.ok(gate.crossing && Math.abs(gate.crossing.x) < 3 && gate.crossing.y >= 0);
  assert.ok(side.crossing && side.crossing.x < -20 && side.crossing.y >= 0);
  assert.ok(tunnel.crossing && tunnel.crossing.x > 20 && tunnel.crossing.y <= -4);
  assert.ok(gate.ticks < G.ticks(15) && gate.ticks < side.ticks && side.ticks < tunnel.ticks);
  const guards = w.spawns.filter(s => s.side === GUARD);
  const seen = (x: number, y: number, z: number) =>
    guards.some(g => exposed(w, { x, y, z, yaw: 0 }, { ...g, crouch: false }));
  assert.ok(seen(0, 0, 26));
  assert.ok(!seen(side.crossing.x, 0, 26) && !seen(tunnel.crossing.x, tunnel.crossing.y, 15));
});

test('Operation Sandcastle lets attackers hold behind the west wall and duck behind the east one', () => {
  const { x, y, z } = zone;
  const fromDoor = (door: number, height: number, dx = 0, dz = 0) =>
    sees(w, door, y + G.EYE, z, x + dx, y + height, z + dz);
  assert.ok(!fromDoor(-16, G.EYE));
  assert.ok(fromDoor(-16, G.EYE, -3, 2));
  assert.ok(fromDoor(16, G.EYE));
  assert.ok(!fromDoor(16, G.EYE_LOW));
});

test('Operation Sandcastle crabs have a clear, flat run along the sand', () => {
  const crabs = w.marks?.filter(m => m.kind === 'crab') ?? [];
  assert.ok(crabs.length);
  for (const { x, y, z } of crabs) {
    for (let i = -8; i <= 8; i++) {
      const at = x + i / 4;
      assert.ok(fits(w, at, y, z) && !fits(w, at, y - 0.02, z), JSON.stringify({ at, y, z }));
    }
  }
});

test('Operation Sandcastle screens the returning guards from the throne on both sides and at the rear', () => {
  const routes = new Set();
  for (const s of w.scattered) {
    for (const x of [-3.5, 0, 3.5])
      for (const z of [-2.5, 0, 2.5]) {
        assert.ok(!exposed(w, s, { x: zone.x + x, y: zone.y, z: zone.z + z, crouch: false }), JSON.stringify(s));
      }
    const { ticks } = assault(s);
    assert.ok(ticks >= G.ticks(4) && ticks <= G.ticks(8));
    routes.add(s.z < -30 ? 'rear' : s.x < 0 ? 'west' : 'east');
  }
  assert.equal(routes.size, 3);
});

test('Operation Sandcastle sends a wave inland only during a successful capture break', () => {
  const { m, put, go } = setup(2, { map, mode: G.ATTACK_DEFEND, elytra: 0 }, w);
  const wave = (calm = false) => {
    const zs: number[] = [];
    const v = m.view();
    const rig = new Rig(frame => zs.push(frame[11]));
    captureScene(v)?.draw({ things: { rig } } as Field, zone, G.ROUND_BREAK - v.left, v, calm);
    return zs;
  };
  put(idsOf(m, G.RED)[0], zone.x, zone.z, zone.y);
  go({}, G.ticks(G.CAPTURE_SECONDS) - 1);
  assert.equal(wave().length, 0);
  go({}, 1 + G.ticks(G.ROUND_BREAK / 4));
  const beach = wave();
  assert.ok(beach.length > 0 && beach.length <= 200 && Math.min(...beach) > 0);
  assert.equal(wave(true).length, 0);
  const view = m.view();
  const scene = captureScene(view)!;
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const cam = new PerspectiveCamera();
    scene.camera(cam, zone, view, false, width, height);
    cam.updateMatrixWorld();
    // Keep the entrance, both front towers and the crown clear of the tally.
    for (const point of [
      [0, 2, 0],
      [-11, 11, 0],
      [11, 11, 0],
      [0, 23, -18],
    ]) {
      const { x, y } = new Vector3(...point).project(cam);
      assert.ok(x > -1 && y < 1 && (width > height ? x < 0.16 && y > -1 : x < 1 && y > -0.08));
    }
  }
  go({}, G.ticks(G.ROUND_BREAK / 2));
  const inland = wave();
  assert.ok(inland.length > 0 && Math.max(...inland) < zone.z);
  go({}, G.ticks(G.ROUND_BREAK / 4 + G.COUNTDOWN));
  m.phase.enter('play', 1);
  go({}, 1 + G.ticks(G.ROUND_BREAK / 2));
  assert.equal(m.view().round?.result?.reason, 'time');
  assert.equal(wave().length, 0);
});

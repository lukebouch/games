import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../../kit/three/rig.ts';
import { hands, muzzle, handFov } from './models.ts';
import { HAND_BOXES } from './guns.ts';
import { GUNS, MACHINE, PISTOL, RIFLE, RPG, SNIPER, THING } from './rules.ts';

test('first-person shots line up with the barrel even looking straight down in flight', () => {
  for (const item of [MACHINE, RIFLE, PISTOL, SNIPER, RPG] as const) for (const pitch of [-1.5, 0, 1.4]) for (const tall of [false, true]) {
    const hold = { item, tall, c: '#ffffff', outfit: 0, ammo: 4, reload: -1, kick: 0.8, bobX: 0, bobY: 0, lagX: 0.02, lagY: 0.05, draw: 0, aim: 0 };
    // The bore at the front of the barrel is the furthest box forward.
    let front = Infinity, x = 0, y = 0;
    const rig = new Rig((m, _w, _h, depth) => {
      const z = m[11] - m[8] * depth / 2;
      if (z < front) { front = z; x = m[9] - m[6] * depth / 2; y = m[10] - m[7] * depth / 2; }
    });
    hands(rig, hold);
    const yaw = 1.2, fov = 85, m = muzzle(rig, hold, item, yaw, pitch, fov);
    const right = m[9] * Math.cos(yaw) - m[11] * Math.sin(yaw), forward = -m[9] * Math.sin(yaw) - m[11] * Math.cos(yaw);
    const up = m[10] * Math.cos(pitch) - forward * Math.sin(pitch), distance = forward * Math.cos(pitch) + m[10] * Math.sin(pitch);
    const scale = distance * Math.tan(fov * Math.PI / 360), near = -front * Math.tan(handFov(tall) * Math.PI / 360);
    assert.ok(distance > 0 && Math.abs(right / scale - x / near) < 1e-8 && Math.abs(up / scale - y / near) < 1e-8);
  }
});

test('a full hopper and reload fit the first-person mesh for every gun', () => {
  for (const item of [MACHINE, RIFLE, PISTOL, SNIPER, RPG] as const) {
    let n = 0;
    const r = new Rig(() => n++);
    const hold = { item, tall: false, c: '#ffffff', outfit: 0, ammo: GUNS[item].hopper, reload: .75, kick: 0, bobX: 0, bobY: 0, lagX: 0, lagY: 0, draw: 0, aim: 0, torch: true };
    hands(r, hold);
    assert.ok(n <= HAND_BOXES, `${GUNS[item].name} needs ${n} boxes`);
  }
});

test('something carried is drawn in the hand, which is empty once there is nothing to draw, and the rig is left as it was', () => {
  const drawn = (thing?: (r: Rig, c: string) => void) => {
    let n = 0;
    const r = new Rig(() => n++);
    r.move(1, 2, 3).ry(0.5);
    const was = [...r.m];
    r.push();
    hands(r, { item: THING, thing, tall: false, c: '#ffffff', outfit: 0, ammo: 0, reload: -1, kick: 0, bobX: 0, bobY: 0, lagX: 0, lagY: 0, draw: 0, aim: 0 });
    r.pop();
    assert.deepEqual([...r.m], was);
    return n;
  };
  const empty = drawn();
  assert.ok(empty > 0, 'the hand is still there');
  assert.equal(drawn((r, c) => { r.box(1, 1, 1, c); }), empty + 1);
});

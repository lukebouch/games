import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { Eye } from './camera.ts';
import * as land from '../land.ts';
import { Parade } from './parade.ts';
import * as physics from '../physics.ts';
import { Puffs } from '../marks/puffs.ts';
import { Wreck } from '../plane/wreck.ts';

test('the camera never jumps as a plane goes through the hoop, or just past it', () => {
  for (const hoop of land.spots()) {
    for (const aside of [-20, -15, -9, 0, 12, 15, 18]) {
      for (const up of [-9, 0, 9]) {
        const eye = new Eye(new PerspectiveCamera(57, 1.8, 0.5, 4000));
        const s = Math.sin(hoop.yaw);
        const c = Math.cos(hoop.yaw);
        const b = physics.newBody(hoop.x + s * 80 + c * aside, hoop.y + up, hoop.z + c * 80 - s * aside, hoop.yaw);
        let was: number[] | null = null;
        for (let i = 0; i < 180; i++) {
          if (physics.step(b, physics.IDLE, 1 / 60)) break;
          eye.look(1 / 60, {
            who: 1,
            plane: { ...b, flags: 0, on: true, life: 1, trail: null!, hang: [] },
            fast: false,
            hoop,
            shot: 'chase',
            others: new Map(),
            fallen: null,
            left: 0,
            lap: 0,
          });
          const now = [eye.at.x - b.x, eye.at.y - b.y, eye.at.z - b.z];
          const then = was ?? now;
          const slip = Math.hypot(...now.map((v, k) => v - then[k]));
          assert.ok(slip < 1.5, `${slip.toFixed(1)} m in a frame, ${aside} m to the side and ${up} m up`);
          was = now;
        }
      }
    }
  }
});

test('on a phone held upright your plane stays in the picture as the camera goes round the hoop', () => {
  for (const hoop of land.spots()) {
    for (const aside of [-20, -15, -9, 9, 12, 15, 18]) {
      for (const up of [-9, 0, 9]) {
        const cam = new PerspectiveCamera(57, 0.46, 0.5, 4000);
        const eye = new Eye(cam);
        const s = Math.sin(hoop.yaw);
        const c = Math.cos(hoop.yaw);
        const b = physics.newBody(hoop.x + s * 80 + c * aside, hoop.y + up, hoop.z + c * 80 - s * aside, hoop.yaw);
        for (let i = 0; i < 180 && !physics.step(b, physics.IDLE, 1 / 60); i++) {
          eye.look(1 / 60, {
            who: 1,
            plane: { ...b, flags: 0, on: true, life: 1, trail: null!, hang: [] },
            fast: false,
            hoop,
            shot: 'chase',
            others: new Map(),
            fallen: null,
            left: 0,
            lap: 0,
          });
          cam.updateProjectionMatrix();
          const at = new Vector3(b.x, b.y, b.z).project(cam);
          assert.ok(
            Math.abs(at.x) < 0.8 && Math.abs(at.y) < 0.8,
            `${at.x.toFixed(2)} across, ${aside} m to the side and ${up} m up`,
          );
        }
      }
    }
  }
});
test('whoever looks on sees them all the way through the hoop, and the hoop too, also on a phone held upright', () => {
  for (const aspect of [1.8, 1, 0.46]) {
    for (const [n, hoop] of land.spots().entries()) {
      for (const from of [0, Math.PI, 0.9, -0.9, Math.PI - 0.9, -1.2]) {
        // From so far to the side only a wide screen has to see them, and at the last of the hoops the cliffs leave no
        // place to.
        if (from === -1.2 && (aspect < 1.8 || n === 7)) continue;
        const cam = new PerspectiveCamera(57, aspect, 0.5, 4000);
        const eye = new Eye(cam);
        const yaw = hoop.yaw + from;
        const b = physics.newBody(hoop.x + Math.sin(yaw) * 150, hoop.y, hoop.z + Math.cos(yaw) * 150, yaw);
        for (let i = 0; i < 150; i++) {
          b.x -= Math.sin(yaw);
          b.z -= Math.cos(yaw);
          eye.look(1 / 60, {
            who: 1,
            plane: { ...b, flags: 0, on: true, life: 1, trail: null!, hang: [] },
            fast: false,
            hoop,
            shot: 'hoop',
            others: new Map(),
            fallen: null,
            left: 0,
            lap: 0,
          });
          cam.updateProjectionMatrix();
          for (const [what, q] of [
            ['the hoop', hoop],
            ['the plane', b],
          ] as const) {
            const at = new Vector3(q.x, q.y, q.z).project(cam);
            assert.ok(
              at.z < 1 && Math.abs(at.x) < 0.9 && Math.abs(at.y) < 0.9,
              `${what} is out of sight ${150 - i} m from the hoop at ${Math.round(hoop.x)}, ${Math.round(hoop.z)}, ` +
                `from ${from.toFixed(1)}, ${aspect} wide`,
            );
          }
        }
      }
    }
  }
});
test('all who won fly in view beside the result', () => {
  for (const n of [1, 2, 3, 4]) {
    const all = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, score: 40 - i, team: i < n ? 0 : 1, color: i }));
    const lap = new Parade(all, n > 1 ? [9, 5] : []);
    const cam = new PerspectiveCamera(50, 1.72, 0.5, 4000);
    const eye = new Eye(cam);
    for (const { id } of all.slice(0, n)) {
      let seen = 0;
      for (let i = 0; i < 900; i++) {
        eye.look(1 / 30, {
          who: lap.lead,
          plane: {
            ...lap.at(lap.lead, i / 30),
            v: 30,
            roll: 0,
            side: 1,
            flags: 0,
            on: true,
            life: 1,
            trail: null!,
            hang: [],
          },
          fast: false,
          hoop: land.spots()[0],
          shot: 'chase',
          others: new Map(),
          fallen: null,
          left: 0,
          lap: lap.front,
        });
        cam.updateProjectionMatrix();
        // The result covers the right of the picture.
        const { x, y, z } = lap.at(id, i / 30);
        const at = new Vector3(x, y, z).project(cam);
        if (at.x > -1 && at.x < 0.25 && Math.abs(at.y) < 0.9) seen++;
      }
      assert.ok(seen > 900 * 0.85, `number ${id} of ${n} for ${Math.round(seen / 9)}% of the time`);
    }
  }
});
test('a pilot who crashes under the bridge is seen coming down', () => {
  const { x, deck, z, reach, tower } = land.BRIDGE;
  const time = { value: 0 };
  const scene = new Scene();
  const wreck = new Wreck(scene, new Puffs(scene, time), time);
  const hoop = land.spots()[0];
  const still = { who: 1, fast: false, hoop, shot: 'chase' as const, others: new Map(), left: 0, lap: 0 };
  for (const from of [-70, 20, 70]) {
    for (const up of [6, 9]) {
      for (const slant of [0, -0.12, 0.12]) {
        for (const way of [1, -1]) {
          const eye = new Eye(new PerspectiveCamera(57, 1.78, 0.5, 4000));
          const b = physics.newBody(x + from, deck - up, z, (way * Math.PI) / 2 + slant);
          const was = `from ${from} m along it, ${up} m under it, ${slant} to the side`;
          for (let i = 0; i < 400 && !physics.step(b, physics.IDLE, 1 / 60); i++)
            eye.look(1 / 60, {
              ...still,
              plane: { ...b, flags: 0, on: true, life: 1, trail: null!, hang: [] },
              fallen: null,
            });
          if (Math.abs(b.x - x) > reach + 4 || Math.abs(b.z - z) > 6 || Math.abs(b.x - x) < tower - 4) continue;
          wreck.crash(1, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, body: '#ff0000', wings: '#ffffff' });
          let hidden = 0;
          for (let i = 0; i < 132; i++) {
            wreck.update(1 / 60);
            const p = wreck.pilot(1)!;
            const { at } = eye;
            eye.look(1 / 60, { ...still, plane: undefined, fallen: p });
            if (
              i > 40 &&
              Array.from({ length: 24 }, (_, k) => k / 24).some(f =>
                land.blocked(at.x + (p.x - at.x) * f, at.y + (p.y - 4 - at.y) * f, at.z + (p.z - at.z) * f, 0),
              )
            )
              hidden++;
          }
          assert.ok(hidden < 45, `hidden for ${hidden} of 91 frames, ${was}`);
        }
      }
    }
  }
});
test('the camera is not thrown by a sharp rock that goes by between it and the plane', () => {
  for (const aspect of [1.8, 0.46]) {
    for (const [x, y, z] of [
      [121, 175, -29],
      [-164, 114, 80],
      [116, 220, -188],
      [-205, 126, 199],
    ]) {
      for (let k = 0; k < 24; k++) {
        for (const aside of [-12, 0, 12]) {
          for (const turn of [0, 0.1, -0.1]) {
            const yaw = (k / 12) * Math.PI;
            const s = Math.sin(yaw);
            const c = Math.cos(yaw);
            const eye = new Eye(new PerspectiveCamera(57, aspect, 0.5, 4000));
            const b = physics.newBody(x + s * 110 + c * aside, y, z + c * 110 - s * aside, yaw);
            const slips: number[] = [];
            let was: number[] | null = null;
            let down = false;
            for (let i = 0; i < 260 && !down; i++) {
              down = physics.step(b, { ...physics.IDLE, x: turn }, 1 / 60);
              eye.look(1 / 60, {
                who: 1,
                plane: { ...b, flags: 0, on: true, life: 1, trail: null!, hang: [] },
                fast: false,
                hoop: land.spots()[0],
                shot: 'chase',
                others: new Map(),
                fallen: null,
                left: 0,
                lap: 0,
              });
              const now = [eye.at.x - b.x, eye.at.y - b.y, eye.at.z - b.z];
              const then = was ?? now;
              slips.push(i > 45 ? Math.hypot(...now.map((v, n) => v - then[n])) : 0);
              was = now;
            }
            // Somebody about to hit the rock themselves has other worries.
            const worst = Math.max(...slips.slice(0, down ? -45 : undefined));
            assert.ok(
              worst < 1.5,
              `${worst.toFixed(1)} m in a frame, at ${x}, ${z}, ${k} of 24, ${aside} m to the side, turning ${turn}, ${aspect} wide`,
            );
          }
        }
      }
    }
  }
});
test('a look round goes round the plane, stays out of the ground, and ends where it would have been', () => {
  const cam = new PerspectiveCamera(57, 1.8, 0.5, 4000);
  const eye = new Eye(cam);
  const plain = new Eye(new PerspectiveCamera(57, 1.8, 0.5, 4000));
  // Low over the sea, along the fjord.
  const b = physics.newBody(land.fjord(420), 9, 420, 0);
  const plane = { ...b, flags: 0, on: true, life: 1, trail: null!, hang: [] };
  const [hoop] = land.spots();
  const seen = { who: 1, fast: false, hoop, shot: 'chase' as const, others: new Map(), left: 0, lap: 0 };
  const see = () => {
    for (const e of [eye, plain]) e.look(1 / 60, { ...seen, plane, fallen: null });
  };
  for (let i = 0; i < 60; i++) see();
  eye.glance.held = true;
  const ahead = plain.at.z - b.z;
  for (let i = 0; i < 157; i++) {
    eye.glance.turn(5, i % 40 < 20 ? 30 : -45);
    see();
    const { at } = eye;
    assert.ok(at.y > land.surface(at.x, at.z) + 1, `${at.y.toFixed(1)} m up`);
    cam.updateProjectionMatrix();
    const spot = new Vector3(b.x, b.y, b.z).project(cam);
    assert.ok(Math.abs(spot.x) < 0.8 && Math.abs(spot.y) < 0.8 && spot.z < 1, `${spot.x}, ${spot.y}`);
  }
  assert.ok((eye.at.z - b.z) * ahead < 0, 'it sees the plane from in front');
  eye.glance.held = false;
  for (let i = 0; i < 120; i++) see();
  assert.deepEqual(eye.at, plain.at);
});

import assert from 'node:assert/strict';
import { type PerspectiveCamera, Vector3 } from 'three';
import { guideOf, Walker } from '../../../engine/nav.ts';
import { inZone, type Place, type World } from '../../../engine/world.ts';
import { defenseAt } from '../maps/defense.ts';
import { newBody, step } from '../physics.ts';
import { ticks } from '../rules.ts';

/** Follow the robot's controls at rifle pace with no wings. Record one position per tick. */
export function approach(w: World, start: Place, seconds: number, flank = false) {
  const walker = new Walker(guideOf(w, Infinity)!.nav);
  const b = newBody(start.x, start.y, start.z);
  const via = flank && defenseAt(w.name)?.flank?.(start);
  const where = w.name + ' from ' + JSON.stringify(start);
  if (flank) assert.ok(via, 'no flank on ' + where);
  const path: Place[] = [];
  for (const goal of via ? [via, w.zone] : [w.zone]) {
    assert.ok(walker.go(b, goal.x, goal.y, goal.z), where);
    while (!walker.arrived && path.length < ticks(seconds)) {
      const control = walker.control(b);
      step(w, b, control);
      path.push({ x: b.x, y: b.y, z: b.z, yaw: control.yaw });
    }
    assert.ok(walker.arrived, where);
  }
  assert.ok(inZone(w.zone, b.x, b.y, b.z), where);
  return path;
}

export const TALLY_SIZES = [
  [1280, 720],
  [390, 844],
] as const;

/** The left 58% of the screen in landscape and the top 54% in portrait are clear of the score. */
export function besideTally(camera: PerspectiveCamera, x: number, y: number, z: number) {
  const p = new Vector3(x, y, z).project(camera);
  const inside = Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) < 1;
  const clear = camera.aspect >= 1 ? p.x < 0.16 : p.y > -0.08;
  assert.ok(inside && clear, 'out of shot at ' + [x, y, z].join(', '));
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../../../kit/three/rig.ts';
import { HAND_BOXES, gunModel } from '../screen/guns.ts';
import { HELD } from '../arms/held.ts';
import { hands } from '../screen/models.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, specOf } from '../fight/numbers.ts';

const FIVE = [RIFLE, SNIPER, PISTOL, MACHINE, RPG] as const;
const HOLD = { c: '#ffffff', tall: false, kick: 0.5, bobX: 0, bobY: 0, lagX: 0, lagY: 0, draw: 0, aim: 0, torch: true };

test('water guns fit in the hands, however full, all the way through a refill', () => {
  for (const item of FIVE) {
    for (let ammo = 0; ammo <= specOf(item).hopper; ammo++) {
      for (let reload = -0.05; reload < 1; reload += 0.05) {
        let n = 0;
        hands(new Rig(() => n++), { ...HOLD, item, ammo, reload: reload < 0 ? -1 : reload });
        assert.ok(n <= HAND_BOXES, `${item} needs ${n} boxes with ${ammo} left, ${reload} through`);
      }
    }
  }
});

test('water leaves the end of the barrel', () => {
  for (const gun of FIVE) {
    for (const kick of [0, 0.5, 1]) {
      const boxes: number[][] = [];
      gunModel(
        new Rig((m, _w, _h, d) => boxes.push([m[9], m[10], m[11] - (Math.abs(m[8]) * d) / 2])),
        gun,
        '#ffffff',
        undefined,
        kick,
      );
      const front = Math.min(...boxes.map(b => b[2]));
      const ends = boxes.filter(b => b[2] < front + 1e-6);
      const mean = (i: number) => ends.reduce((a, b) => a + b[i], 0) / ends.length;
      assert.ok(
        Math.abs(front + HELD[gun].barrel) < 0.02 && Math.abs(mean(0)) < 1e-6 && Math.abs(mean(1) - 0.03) < 1e-6,
        `${gun} ends at ${front}, ${mean(0)}, ${mean(1)}`,
      );
    }
  }
});

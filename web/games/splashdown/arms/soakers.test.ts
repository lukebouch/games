import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../../../kit/three/rig.ts';
import { HAND_BOXES, HELD, gunModel, skin } from '../../paintball/guns.ts';
import { grenade, hands } from '../../paintball/models.ts';
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, specOf } from '../../paintball/rules.ts';
import { SOAKERS, WATER } from './soakers.ts';

const FIVE = [RIFLE, SNIPER, PISTOL, MACHINE, RPG] as const, HOLD = { c: '#ffffff', outfit: 0, tall: false, kick: 0.5, bobX: 0, bobY: 0, lagX: 0, lagY: 0, draw: 0, aim: 0, torch: true };
/** With the water guns out, and Paintball's back afterwards. */
const wet = (f: () => void) => { const was = skin(SOAKERS); try { f(); } finally { skin(was); } };

test('water guns fit in the hands, however full, all the way through a refill', () => wet(() => {
  for (const item of FIVE) for (let ammo = 0; ammo <= specOf(item).hopper; ammo++) for (let reload = -0.05; reload < 1; reload += 0.05) {
    let n = 0;
    hands(new Rig(() => n++), { ...HOLD, item, ammo, reload: reload < 0 ? -1 : reload });
    assert.ok(n <= HAND_BOXES, `${item} needs ${n} boxes with ${ammo} left, ${reload} through`);
  }
}));

test('water leaves the end of the barrel', () => wet(() => {
  for (const gun of FIVE) for (const kick of [0, 0.5, 1]) {
    const boxes: number[][] = [];
    gunModel(new Rig((m, _w, _h, d) => boxes.push([m[9], m[10], m[11] - Math.abs(m[8]) * d / 2])), gun, '#ffffff', undefined, kick);
    const front = Math.min(...boxes.map(b => b[2])), ends = boxes.filter(b => b[2] < front + 1e-6), mean = (i: number) => ends.reduce((a, b) => a + b[i], 0) / ends.length;
    assert.ok(Math.abs(front + HELD[gun].barrel) < 0.02 && Math.abs(mean(0)) < 1e-6 && Math.abs(mean(1) - 0.03) < 1e-6, `${gun} ends at ${front}, ${mean(0)}, ${mean(1)}`);
  }
}));

test('Paintball keeps its own guns and grenade once the water guns are put away', () => {
  const colours = () => { const all: string[] = [], r = new Rig((_m, _w, _h, _d, c) => all.push(String(c))); for (const g of FIVE) gunModel(r, g, '#123456'); grenade(r, '#123456'); hands(r, { ...HOLD, item: RIFLE, ammo: 3, reload: 0.6 }); return all; };
  const before = colours(); let during: string[] = [];
  wet(() => { during = colours(); });
  assert.ok(during.includes(WATER) && !before.includes(WATER));
  assert.deepEqual(colours(), before);
});

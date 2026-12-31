import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { HOUSES } from './houses/index.ts';
import { movingDay } from './match.ts';
import { newItem } from './physics.ts';
import { kindOf } from './items.ts';
import { entry, location, packingOrder, pointer } from './packing.ts';

test('the list keeps the most valuable jobs at the top even when someone drops a piece', () => {
  const { m } = testMatch(movingDay, 2, { house:0, notes:0, robots:0 });
  const w = m.world;
  const a = newItem(1,kindOf('vase'),3,2);
  const b = newItem(2,kindOf('piano'),6,8);
  const c = newItem(3,kindOf('vase'),11,11);
  w.items = [b,a,c];
  w.mods.vase = c.id;
  c.hp = 15;
  assert.deepEqual(packingOrder(w).map(i=>i.id),[3,2,1]);
  w.movers[0].hold=c.id;
  assert.deepEqual(entry(HOUSES[0],w,c),{ name:'Grandma’s vase', price:135, room:location(HOUSES[0],c), status:'In hand' });
  c.aboard = b.aboard = true;
  assert.deepEqual(packingOrder(w).map(i=>i.id),[1]);
  b.aboard = false;
  assert.deepEqual(packingOrder(w).map(i=>i.id),[2,1]);
});

test('a label follows its piece through rooms, down the stairs and out to the ramp, on either side of a pair', () => {
  const h = HOUSES[0], both = HOUSES.find(h=>h.second !== undefined)!;
  const i = newItem(1, kindOf('sofa'),3,2);
  assert.equal(location(h,i),'Study');
  assert.equal(location(both,i),'Left · Study');
  i.x=25;
  assert.equal(location(both,i),'Right · Study');
  i.x=11; i.y=7.5;
  assert.equal(location(h,i),'Stairs');
  i.x=8; i.y=15;
  assert.equal(location(h,i),'Street');
  i.x=19;
  assert.equal(location(h,i),'Truck ramp');
  i.wet=2;
  assert.equal(location(h,i),'In the water');
});

test('a marker stays in the usable part of the phone and points toward a piece beyond it', () => {
  assert.deepEqual(pointer({x:160,y:230},320,568),{x:160,y:230,arrow:''});
  assert.ok(pointer({x:120,y:-50},375,668,128).y>=270);
  assert.ok(pointer({x:590,y:100},1180,840,50).y>=190);
  for (const [x,y,dir] of [[-400,284,'←'],[1000,284,'→'],[160,-500,'↑'],[160,1100,'↓']] as const) {
    const p = pointer({x,y},320,568);
    assert.equal(p.arrow,dir);
    assert.ok(p.x>=76 && p.x<=244 && p.y>=60 && p.y<=510,JSON.stringify(p));
  }
});

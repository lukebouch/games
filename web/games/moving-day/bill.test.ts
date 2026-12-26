import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bill, cargo, tally } from './bill.ts';
import { newItem, newMover, type World } from './physics.ts';
import { kindOf } from './items.ts';

function setup(): World {
  return { items:[newItem(1,kindOf('vase'),0,0),newItem(2,kindOf('gnome'),0,0)],movers:[newMover(1,1,0,0),newMover(2,2,0,0)],
    panels:[],pet:null,truck:{x:0,go:0},mods:{note:'vase',vase:1,neighbour:0} };
}
test('face value earns speed even when damaged, but only condition is paid',()=>{
  const w=setup(), [vase,gnome]=w.items;
  vase.aboard=true; vase.hp=50; w.movers[0].cab=true;
  assert.deepEqual(cargo(w),{worth:930,loaded:900,goods:450});
  const b=bill(w,999,'saved',40,100);
  assert.equal(b.total,450+93-465+150-50);
  assert.ok(b.record); assert.deepEqual(b.leftBehind,[2]);
  vase.hp=0; gnome.aboard=true;
  assert.equal(bill(w,0,'lost',0,null).total,90+30-150-50);
  vase.aboard=false;
  assert.equal(bill(w,0,'loose',99,null).total,-20);
});
test('collector requires the complete set and speed doubles for a tipper',()=>{
  const w=setup();
  w.mods.vase=0; w.mods.note='collector';
  w.items[0].aboard=true;
  assert.equal(bill(w,0,'loose',0,null).total,120);
  w.items[1].aboard=true;
  assert.equal(bill(w,0,'loose',0,null).total,300);
  w.mods.note='tip';
  const b=bill(w,0,'loose',80,250);
  assert.equal(b.total,250); assert.equal(b.stars,5); assert.ok(!b.record);
});
test('a mover gets at most one title',()=>{
  const w=setup();
  const stats=new Map([[1,{...tally(),holes:2,flat:1,pets:1}],[2,{...tally(),flat:2}]]);
  const b=bill(w,80,'saved',0,null,stats);
  assert.deepEqual(b.awards.map(a=>a.id),[1,2]); assert.match(b.review,/taxi/);
});

test('only people pay for missing the truck',()=>{
  const w=setup();
  w.movers[1].id=-1;
  assert.equal(bill(w,0,'loose',0,null).total,-50);
});

import { money } from './rules.ts';
test('a wreck never pays more than a damaged piece, and refunds have the sign first',()=>{
  const w=setup(), vase=w.items[0];
  vase.aboard=true;
  for (const hp of [10,5,1,0]) { vase.hp=hp; assert.equal(cargo(w).goods,90); }
  assert.equal(money(-1234),'−$1,234');
  assert.equal(money(-0),'$0');
});

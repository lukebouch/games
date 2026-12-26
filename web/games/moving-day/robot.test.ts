import assert from 'node:assert/strict';
import { test } from 'node:test';
import { housePanels } from './house.ts';
import { number9 as h } from './houses/number-9.ts';
import { kindOf } from './items.ts';
import { newMover, newItem, type World } from './physics.ts';
import { think } from './robot.ts';

function job(): World {
  return {
    movers:[newMover(-1,1,13,15),newMover(-2,2,13,15),newMover(1,3,12,15)],
    items:[newItem(1,kindOf('box'),14,15),newItem(2,kindOf('lamp'),11,15),newItem(3,kindOf('sofa'),13,16.7)],
    truck:{ x:20,go:0 }, mods:{ note:null,vase:0,neighbour:0 }, panels:housePanels(h).map(() => 0), pet:null,
  };
}
const key = (w: World, id = -1, left = 120) => think(w,h,id,left,1/30);

test('split the errands and release grab between presses', () => {
  const w = job(), a = key(w), b = key(w,-2);
  assert.ok(a.dx>0 && a.grab && b.dx<0);
  w.movers[0].grab = true;
  assert.ok(!key(w).grab);
});
test('lend a hand, follow the person, then let go when they do', () => {
  const w = job(), [m,,person] = w.movers;
  person.hold = 3;
  assert.ok(key(w).dy>.9);
  m.hold = 3; person.dx = -.7; person.dy = -.4;
  const k = key(w);
  assert.equal(k.dx,person.dx); assert.equal(k.dy,person.dy);
  person.hold = 0;
  assert.ok(key(w).grab);
});
test('a disconnected carrier keeps their grip and never winds up a vase', () => {
  const w = job(), m = w.movers[2];
  w.items[0].kind = kindOf('vase'); m.hold = 1;
  const k = key(w,1);
  assert.ok(k.dx>0 && !k.grab && !k.heave);
});
test('back out of a blocked approach, heave a stuck sofa and board at the whistle', () => {
  const w = job(), m = w.movers[0];
  m.dx = 1;
  key(w);
  assert.ok(think(w,h,-1,120,2).dx<0);
  m.hold = 3; w.items[2].stuck = 1;
  assert.ok(think(w,h,-1,120,.5).heave);
  m.hold = 0;
  assert.ok(key(w,-1,9).dx>0);
  m.aboard = true;
  assert.equal(key(w,-1,9).dx,0);
});
test('leave the truck after delivery and approach indoor cargo through the front door', () => {
  const w = job(), m = w.movers[0];
  m.x = 22; m.aboard = true;
  assert.ok(key(w).dx<0);
  m.x = 15; m.aboard = false;
  w.items = [newItem(1,kindOf('chair'),17,9)];
  assert.ok(key(w).dx<0);
});

test('board early when the pet is settled and only a human load remains',()=>{
  const w=job(), [m,,person]=w.movers;
  person.hold=3; w.items[0].aboard=w.items[1].aboard=true;
  assert.ok(key(w).dx>0);
  m.aboard=true; m.x=21;
  assert.deepEqual([key(w).dx,key(w).dy],[0,0]);
});
test('a stalled team waits for the last holder before heaving',()=>{
  const w=job(), [a,b]=w.movers;
  a.hold=b.hold=3; w.items[2].stuck=1;
  b.rest=.1;
  assert.ok(!key(w,a.id).heave && !key(w,b.id).heave);
  b.rest=0;
  assert.ok(key(w,a.id).heave && key(w,b.id).heave);
});

test('three robots back the piano out together and align for a fresh approach',()=>{
  const w=job();
  const i=newItem(1,kindOf('piano'),7.26,10.8,0,-.22);
  w.items=[i]; w.movers[2].id=-3;
  for (const [n,m] of w.movers.entries()) {
    Object.assign(m,{x:7.35,y:10.65+n*.15,hold:1,hx:n===0?-.8:.8,hy:0});
  }
  const controls=()=>w.movers.map(m=>key(w,m.id));
  assert.ok(controls().every(k=>k.dx>0));
  for (let n=0;n<95;n++) controls();
  const back=controls();
  assert.ok(back.every(k=>k.dx<0));
  assert.ok(back[0].dy<back[1].dy);
  i.x=6.6; i.a=0;
  assert.ok(controls().every(k=>k.dx>0));
});

import { step, IDLE } from './physics.ts';
import { TICK } from '../../shared/protocol.ts';

test('a robot at the other end keeps up with a human through two doors and onto the truck',()=>{
  function carry(helper:number) {
    const w=job(), person=newMover(1,0,7.5,10.8), other=newMover(helper,1,4.5,10.8);
    const sofa=newItem(1,kindOf('sofa'),6,10.8);
    w.movers=[person,other]; w.items=[sofa];
    person.face=Math.PI; other.face=0;
    const grab={...IDLE,grab:true};
    step(w,h,()=>grab,TICK);
    let ticks=0;
    for (const [x,y] of [[11,10.8],[11,15],[23,15]]) {
      while (Math.hypot(x-person.x,y-person.y)>.12 && ticks++<900) {
        const d=Math.max(.35,Math.hypot(x-person.x,y-person.y));
        const k={...IDLE,dx:.85*(x-person.x)/d,dy:.85*(y-person.y)/d};
        const c=Math.cos(sofa.a), s=Math.sin(sofa.a), v=k.dx*c+k.dy*s;
        const second=helper<0?think(w,h,helper,100,TICK):{...IDLE,dx:v*c,dy:v*s};
        step(w,h,id=>id===1?k:second,TICK);
        assert.ok(!sofa.stuck && person.hold && other.hold,JSON.stringify({helper,sofa,person,other}));
      }
    }
    assert.ok(sofa.x>20 && !w.panels.some(Boolean),JSON.stringify({helper,sofa,person,other}));
    return ticks*TICK;
  }
  const pair=carry(2), assisted=carry(-1);
  console.log('sofa seconds',pair,assisted);
  assert.ok(assisted<pair*1.4);
});

test('the route through the house costs more walking time than the straight line',()=>{
  const w=job(), m=w.movers[0];
  Object.assign(m,{ x:3,y:2,z:2.4,hold:3 });
  Object.assign(w.items[2],{ x:4.5,y:2,z:2.4 });
  assert.ok(key(w,m.id,10.2).grab);
  m.hold=0;
  assert.ok(key(w,m.id,10).dx>0);
});

test('a helper can take the next box alone',()=>{
  const w=job(), [m,,person]=w.movers;
  m.hold=person.hold=3; person.dy=-1;
  assert.equal(key(w).dy,-1);
  person.hold=0; assert.ok(key(w).grab);
  m.hold=0; key(w);
  m.hold=1;
  const k=key(w);
  assert.ok(!k.grab && k.dx>0);
});
test('two disconnected carriers steer instead of copying one another at rest',()=>{
  const w=job(), [a,b]=w.movers;
  a.id=2; b.id=3; a.hold=b.hold=3;
  for (const m of [a,b]) {
    const k=think(w,h,m.id,120,1/60,id=>id===1);
    assert.ok(!k.grab && Math.hypot(k.dx,k.dy)>.1);
  }
});

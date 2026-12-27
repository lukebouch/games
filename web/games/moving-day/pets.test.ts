import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clear, housePanels, truck, type House } from './house.ts';
import { HOUSES } from './houses/index.ts';
import { kindOf } from './items.ts';
import { newItem, newMover, type World } from './physics.ts';
import { thinkPet } from './pets.ts';

function job(h: House): World {
  return {
    movers:[newMover(1,0,11,15),newMover(2,1,13,15)],
    items:[newItem(1,kindOf('box'),11,15),newItem(2,kindOf('piano'),13,15)],
    pet:{ kind:h.pet,x:12,y:15,z:0,vx:0,vy:0,face:0,mood:'sleep',by:0,timer:0,hold:0 },
    truck:{ x:h.truck.x,go:0 }, mods:{ note:null,vase:0,neighbour:0 }, panels:housePanels(h).map(() => 0),
  };
}
const [home,thin,boat] = HOUSES;
test('a crash wakes the cat, an open bedroom window gives it a way out', () => {
  const w = job(home), p = w.pet!;
  p.x = 19; p.y = 3.5; p.z = 2.4;
  const outside = { x:22,y:3.5 };
  assert.ok(!clear(home,p,outside,w.panels));
  w.panels[home.panels.findIndex(r => r.kind==='window' && r.x0>20 && r.z0>0)] = -1;
  assert.ok(clear(home,p,outside,w.panels) && !clear(home,outside,p,w.panels));
  thinkPet(w,home,[{ e:'thud',speed:7,x:18,y:3,id:0,item:1 }],.05);
  assert.equal(p.mood,'run'); assert.equal(p.vx,0);
  thinkPet(w,home,[],.5);
  assert.ok(p.vx>0);
});
test('a cat wriggles loose and can be lost', () => {
  const w = job(home), p = w.pet!;
  p.by = 1; p.timer = 6;
  thinkPet(w,home,[],5.9);
  assert.equal(p.by,1);
  thinkPet(w,home,[],.15);
  assert.equal(p.by,0);
  p.x = -.1;
  assert.deepEqual(thinkPet(w,home,[],.1).map(e => e.e==='pet' && e.action),['lost']);
  assert.equal(w.pet,null);
});
test('dog telegraphs a theft, then gives up the cargo if a mover grabs it', () => {
  const w = job(thin), p = w.pet!;
  p.x = 11;
  thinkPet(w,thin,[],.1);
  assert.equal(p.hold,0);
  thinkPet(w,thin,[],.5);
  assert.equal(p.hold,1);
  w.movers[0].hold = 1;
  thinkPet(w,thin,[],.1);
  assert.equal(p.hold,0);
});
test('goose warns and bites the more valuable carrier unless driven away', () => {
  const w = job(boat), p = w.pet!;
  p.x = 12.5;
  w.movers[0].hold = 1; w.movers[1].hold = 2;
  thinkPet(w,boat,[],.1);
  assert.equal(p.face,0); assert.equal(w.movers[1].hold,2);
  thinkPet(w,boat,[],.6);
  assert.equal(w.movers[1].hold,0);
  thinkPet(w,boat,[{ e:'heave',x:13,y:15,id:2,item:0,n:1 }],.1);
  assert.equal(p.timer,8);
});
for (const h of HOUSES) test('one mover can save the '+h.pet, () => {
  const w = job(h), m = w.movers[0], { door } = truck(h);
  m.x = 11.5; m.grab = true;
  thinkPet(w,h,[],.1);
  assert.equal(w.pet?.by,1);
  m.x = door.x; m.y = door.y+.6;
  assert.deepEqual(thinkPet(w,h,[],.1).map(e => e.e==='pet' && e.action),['saved']);
  assert.equal(w.pet,null);
});

for (const h of [thin,boat]) test('catch the '+h.pet+' after trouble and take it to the cab',()=>{
  const w=job(h), m=w.movers[0], p=w.pet!;
  p.x=m.x;
  if (p.kind==='goose') m.hold=1;
  thinkPet(w,h,[],.1);
  const start=thinkPet(w,h,[],.6);
  if (p.kind==='goose') assert.ok(start.some(e=>e.e==='pet' && e.action==='bite'));
  else assert.equal(p.hold,1);
  m.grab=true;
  thinkPet(w,h,[],.05);
  assert.equal(p.by,m.id);
  assert.equal(p.hold,0);
  const {door}=truck(h);
  m.x=door.x; m.y=door.y+.55;
  assert.ok(thinkPet(w,h,[],.05).some(e=>e.e==='pet' && e.action==='saved'));
  assert.equal(w.pet,null);
});

test('a sleeping cat and other stowaways ride with the furniture',()=>{
  for (const h of HOUSES) {
    const w=job(h);
    w.truck.go=.01; w.truck.x=h.w+1;
    Object.assign(w.pet!,{x:w.truck.x+1,y:h.truck.y,z:.9});
    Object.assign(w.items[1],{x:w.pet!.x,y:w.pet!.y,z:.9,aboard:true});
    assert.ok(thinkPet(w,h,[],.02).some(e=>e.e==='pet' && e.action==='saved'));
    assert.equal(w.pet,null);
  }
});
test('a dog waits for a thrown box to land and slow down',()=>{
  const w=job(thin), p=w.pet!, i=w.items[0];
  p.kind='dog'; p.x=i.x; p.y=i.y;
  for (const [z,vz,vx] of [[.8,0,0],[0,2,0],[0,0,3],[0,0,0]]) {
    Object.assign(i,{z,vz,vx});
    for(let j=0;j<80;j++) thinkPet(w,thin,[],.02);
    assert.equal(p.hold,z || vz || vx ? 0 : i.id);
  }
});

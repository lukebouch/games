import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { movingDay } from './match.ts';
import { AWAY, CAB_REACH, DRIVE, OVER, READY } from './rules.ts';

test('the crew gets a count-in, a move, a getaway and an invoice', () => {
  const t = testMatch(movingDay, 1, { house: 0, time: 2, notes: 0, robots: -1 });
  assert.equal(t.view().phase, 'ready');
  assert.equal(t.view().world.movers.length, 3);
  assert.ok(t.until(m => m.phase.is('play'), READY + 1));
  t.input(1, { seq: 1, dx: 1, dy: 0, grab: false, heave: false, turn: 0 });
  t.tick();
  assert.equal(t.own(1).ack, 1);
  assert.ok(t.until(m => m.phase.is('away'), 121));
  assert.ok(t.until(m => m.phase.is('over'), AWAY + 1));
  assert.ok(t.view().invoice);
  t.run(OVER + 1);
  assert.match(t.m.result!, /★/);
});

import { deal, furnish, pack } from './match.ts';
import { HOUSES } from './houses/index.ts';
import { HOUSE_NAMES, JOB_NAMES } from './houses/names.ts';
import { apart, IDLE, overlaps, RADIUS, REACH, type Mover } from './physics.ts';
import { LENGTH, WIDTH, truck } from './house.ts';
import { SHOWPIECES, spec } from './items.ts';

test('deals use distinct spots, fit in the bed and honour the note',()=>{
  const t=testMatch(movingDay,1);
  for(const h of HOUSES.slice(0,HOUSE_NAMES.length)) for(const n of [1,3,5,8]) for(const note of ['collector','vase',null] as const) {
    const items=t.lucky(()=>deal(h,n,note));
    assert.equal(items.length,Math.min(28,6+n*3),h.name);
    assert.equal(items.filter(i=>SHOWPIECES.includes(spec(i).name)).length,Math.ceil(n/2));
    assert.ok(items.every(i=>!items.some(j=>i!==j && overlaps(i,j))));
    assert.ok(items.reduce((a,i)=>a+(spec(i).small?0:spec(i).l*spec(i).d),0)<=LENGTH*WIDTH);
    if(note==='collector') assert.equal(items.filter(i=>spec(i).name==='gnome').length,2);
    if(note==='vase') assert.equal(spec(items[0]).name,'vase');
  }
});
test('the cab unlocks late, ejection locks out the driver, a new driver can leave',()=>{
  const t=testMatch(movingDay,2,{house:0,robots:0}), {m}=t;
  const [a,b]=m.world.movers, {door}=truck(HOUSES[0]);
  const stand=()=>{ Object.assign(a,{x:door.x-.38,y:door.y+.45}); Object.assign(b,{x:door.x+.38,y:door.y+.45}); };
  let seq=0;
  function grab(id:number) {
    t.input(id,{...IDLE,grab:true,seq:++seq}); t.tick();
    t.input(id,{...IDLE,seq:++seq}); t.tick();
  }
  m.phase.enter('play',48); stand(); grab(1); assert.ok(!a.cab);
  t.run(4); grab(1); assert.ok(a.cab);
  grab(2); assert.ok(!a.cab && a.lock>9);
  grab(2); assert.ok(b.cab);
  t.run(5.5); assert.equal(t.view().phase,'away');
  assert.ok(m.world.truck.x>HOUSES[0].truck.x);
  t.run(17); assert.deepEqual(m.invoice?.leftBehind,[1]);
  const lines=m.journal().trim().split('\n').map(s=>JSON.parse(s));
  assert.ok(lines.every(l=>l.k in lines[0].legend));
  assert.equal(lines.at(-1).result,m.result);
});
test('a person takes over a robot, disconnects, returns and leaves',()=>{
  const t=testMatch(movingDay,1,{robots:-1}), {m}=t;
  const bot=m.seats.robots[0], {id}=t.join();
  assert.equal(m.seats.find(id),bot);
  t.leave(id); assert.ok(!m.seats.connected(id));
  t.join(id); assert.equal(m.seats.find(id),bot);
  t.remove(id); assert.equal(m.seats.robots.length,2);
  assert.equal(m.world.movers.length,3);
});
test('surprise skips the previous house in the same room',()=>{
  const first=testMatch(movingDay,1), next=testMatch(movingDay,1,{}, {music:first.music});
  assert.notEqual(first.m.house,next.m.house);
});
test('when everyone and the load are in, departure preserves the cargo',()=>{
  const t=testMatch(movingDay,1,{house:0,robots:0,notes:0}), {m}=t;
  m.phase.enter('play',80);
  const w=m.world;
  w.items=w.items.slice(0,1);
  Object.assign(w.items[0],{x:23,y:15,z:.9,aboard:true});
  Object.assign(w.movers[0],{x:21,y:15,z:.9,aboard:true});
  t.tick();
  assert.equal(t.view().phase,'away');
  t.run(4);
  assert.ok(w.items[0].aboard && Math.abs(w.items[0].x-w.truck.x-3)<.001);
  t.run(4);
  assert.ok(m.invoice!.total>m.invoice!.worth);
});
test('a nudge and quick repack produce a single load price and one delivery credit',()=>{
  const t=testMatch(movingDay,2,{house:0,robots:0,notes:0}), {m}=t;
  m.phase.enter('play',90);
  const w=m.world, i=w.items[0];
  w.pet=null;
  Object.assign(i,{x:22,y:15,z:.9,asleep:false,by:1});
  const stickers=()=>m.view().events.filter(e=>e.e==='price' && e.label===spec(i).name);
  t.tick(); assert.equal(stickers().length,1);
  i.vx=1.5;
  t.tick(); assert.ok(i.aboard); assert.equal(stickers().length,0);
  const b=w.movers[1];
  Object.assign(b,{x:i.x-spec(i).l/2-.45,y:i.y,z:.9,face:0});
  function grab(seq:number) {
    t.input(2,{...IDLE,seq,grab:true}); t.tick();
    t.input(2,{...IDLE,seq:seq+1}); t.tick();
  }
  grab(1); assert.ok(!i.aboard);
  grab(3); t.run(1.2);
  assert.ok(i.aboard); assert.equal(stickers().length,0);
  assert.deepEqual(m.monitor().players.map(p=>p.stats.Delivered),[0,spec(i).worth]);
});

test('50 deals at every crew size in every house are varied and fit the truck',()=>{
  const notes=['vase','collector',null] as const;
  for(let seed=1;seed<=50;seed++) {
    const t=testMatch(movingDay,1,{}, {seed});
    for(const h of HOUSES.slice(0,HOUSE_NAMES.length)) for(let crew=1;crew<=8;crew++) {
      const items=t.lucky(()=>deal(h,crew,notes[seed%3])), kinds=items.map(spec);
      const label=h.name+' crew '+crew+' seed '+seed;
      assert.equal(items.length,Math.min(28,6+crew*3),label);
      assert.ok(kinds.some(k=>k.soft),label);
      assert.equal(kinds.filter(k=>SHOWPIECES.includes(k.name)).length,Math.ceil(crew/2),label);
      assert.ok(kinds.filter(k=>k.small).length<=Math.ceil(items.length/3),label);
      assert.ok(kinds.every(k=>kinds.filter(j=>k===j).length<=(k.name==='box'?3:2)),label);
      const layout=pack(items);
      assert.ok(layout && layout.length===kinds.filter(k=>!k.small).length,label);
      for (const r of layout) {
        assert.ok(r.x>=0 && r.y>=0 && r.x+r.l<LENGTH+1e-7 && r.y+r.d<WIDTH+1e-7,label);
        assert.ok(layout.every(q=>q===r || r.x+r.l<=q.x+1e-7 || q.x+q.l<=r.x+1e-7 ||
          r.y+r.d<=q.y+1e-7 || q.y+q.d<=r.y+1e-7),label);
      }
      assert.ok(kinds.reduce((n,k)=>n+(k.small?0:k.l*k.d),0)<=LENGTH*WIDTH,label);
      assert.ok(items.every(i=>items.every(j=>i===j || !overlaps(i,j))),label);
    }
  }
});

test('a locked driver can get up, walk back and pull out a replacement before departure',()=>{
  const t=testMatch(movingDay,2,{house:0,robots:0}), {m}=t, {door}=truck(HOUSES[0]);
  m.phase.enter('play',30); t.tick();
  const [a,b]=m.world.movers;
  let seq=0;
  function grab(id:number) {
    t.input(id,{...IDLE,grab:true,seq:++seq}); t.tick();
    t.input(id,{...IDLE,seq:++seq}); t.tick();
  }
  function walk(p:Mover,x:number,y:number) {
    assert.ok(t.until(()=>{
      const dx=x-p.x, dy=y-p.y;
      if (Math.abs(dx)<.07 && Math.abs(dy)<.07) return true;
      const south=Math.abs(dy)>=.07;
      t.input(p.id,{...IDLE,seq:++seq,dx:south?0:Math.sign(dx),dy:south?Math.sign(dy):0});
      return false;
    },4));
    t.input(p.id,{...IDLE,seq:++seq}); t.run(.12);
  }
  walk(b,door.x+.75,door.y+.72);
  walk(a,door.x-.75,door.y+.72);
  assert.ok(apart(a,door)>REACH && apart(a,door)<=CAB_REACH);
  grab(1); assert.ok(a.cab);
  grab(1); assert.ok(!a.cab && !a.flat && !a.lock && apart(a,door)<CAB_REACH);
  grab(1); assert.ok(a.cab);
  grab(2);
  assert.ok(a.flat>.5 && a.flat<=.6 && a.lock>9 && a.x<door.x);
  assert.ok(Math.abs(apart(a,door)-1.5)<.01 && apart(a,b)>2*RADIUS);
  assert.ok(apart(b,door)<=CAB_REACH);
  grab(2); assert.ok(b.cab);
  const started=m.time;
  assert.ok(t.until(()=>!a.flat,.7));
  walk(a,door.x-.75,door.y+.72);
  assert.ok(b.cab && a.lock && apart(a,door)<=CAB_REACH);
  grab(1);
  assert.ok(m.time-started<DRIVE);
  assert.ok(a.lock && b.lock && !a.cab && !b.cab);
  grab(1); assert.equal(t.view().driver,0);
  assert.ok(m.monitor().players.every(p=>!p.stats.Flattened));
});
test('a new face keeps its own tally, the original crew stay on the invoice',()=>{
  const t=testMatch(movingDay,1,{house:0,robots:1,notes:0}), {m}=t;
  m.phase.enter('play',10);
  const bot=m.seats.robots[0], old=bot.id, name=m.seats.name(old);
  const w=m.world;
  w.pet=null; w.items=w.items.slice(0,1);
  Object.assign(w.items[0],{x:22,y:15,z:.9,aboard:true,by:old});
  t.tick();
  const person=t.join();
  assert.equal(w.items[0].by,old);
  assert.equal(m.monitor().players.find(p=>p.id===person.id)!.stats.Delivered,0);
  const i=w.items[0];
  i.by=person.id; t.tick(); t.remove(person.id); assert.equal(i.by,person.id);
  i.by=old;
  t.until(q=>q.phase.is('away'),11);
  const late=t.join();
  t.run(8);
  const b=m.invoice!;
  assert.ok(b.awards.some(a=>a.id===old));
  assert.equal(b.crew.find(p=>p.id===old)?.name,name);
  assert.ok(!b.leftBehind.includes(late.id));
  const saved=structuredClone(b.crew);
  t.remove(1); t.join(); assert.deepEqual(b.crew,saved);
  const rows=m.journal().trim().split('\n').map(s=>JSON.parse(s));
  assert.ok(rows.some(r=>r.k==='robot' && r.plan));
  assert.ok(rows.every(r=>r.k in rows[0].legend));
});
test('the clipboard charges the cap and credits the complete collection',()=>{
  const t=testMatch(movingDay,1,{house:0,robots:0,notes:0}), {m}=t;
  const w=m.world;
  w.items=w.items.filter(i=>spec(i).name==='gnome'); w.mods.note='collector';
  const i=w.items[0];
  Object.assign(i,{x:22,y:15,z:.9,aboard:true});
  m.phase.enter('play',.01);
  Object.assign(m,{damage:900});
  Object.assign(w.movers[0],{x:21,y:15,z:.9,aboard:true});
  w.pet=null;
  t.tick();
  const v=t.view();
  assert.equal(v.damage,15); assert.equal(v.total,165);
  t.run(8); assert.equal(m.invoice!.total,v.total);
});

test('the house the crew picks agrees with the one on the TV and in the journal',()=>{
  assert.deepEqual(HOUSES.map(h=>h.name),JOB_NAMES);
  for (const [i, name] of HOUSE_NAMES.entries()) {
    assert.equal(HOUSES[i].name,name);
    assert.ok(HOUSES[i+HOUSE_NAMES.length].second);
  }
});
test('a crew of nine or more gets a pair of houses, with a job each and a truck for both',()=>{
  for (const house of HOUSE_NAMES.keys()) for (const people of [8,9,16]) {
    const {m}=testMatch(movingDay,people,{house,robots:0}), big=people>8, h=HOUSES[m.house];
    assert.equal(m.house,big?house+HOUSE_NAMES.length:house);
    assert.equal(new Set(m.world.movers.map(p=>p.color)).size,people);
    assert.ok(m.world.movers.every((a,i)=>m.world.movers.every((b,j)=>i===j || apart(a,b)>2*RADIUS)));
    if (big) assert.ok(m.world.items.some(i=>i.x>h.second!) && m.world.items.some(i=>i.x<h.second!));
  }
  assert.equal(testMatch(movingDay,2,{house:0,robots:15}).m.world.movers.length,16);
  assert.equal(testMatch(movingDay,1,{house:0,robots:7}).m.house,0);
});
test('a pair of houses deals two packable jobs, with one vase of Grandma’s',()=>{
  for (let seed=1;seed<=10;seed++) {
    const t=testMatch(movingDay,1,{}, {seed});
    for (const h of HOUSES.slice(HOUSE_NAMES.length)) for (let crew=9;crew<=16;crew++) {
      const items=t.lucky(()=>furnish(h,crew,'vase'));
      assert.equal(items.length,Math.min(28,6+3*Math.ceil(crew/2))+6+3*Math.floor(crew/2)-(crew===16?2:0));
      assert.deepEqual(items.map(i=>i.id),items.map((_,n)=>n+1));
      assert.equal(spec(items[0]).name,'vase');
      for (const east of [false,true]) assert.ok(pack(items.filter(i=>(i.x>=h.second!)===east)));
      assert.ok(items.every(i=>items.every(j=>i===j || !overlaps(i,j))));
    }
  }
});
test('sixteen movers keep to the lot, and latecomers fill a match that began small',()=>{
  const t=testMatch(movingDay,3,{house:2,robots:0,notes:0}), {m}=t;
  m.phase.enter('play',60);
  while (t.people.length<16) t.join();
  assert.equal(m.house,2); assert.equal(m.world.movers.length,16);
  t.run(5);
  assert.ok(m.world.movers.every(p=>Number.isFinite(p.x) && p.x>0 && p.x<28));
});

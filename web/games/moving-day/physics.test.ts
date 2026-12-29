import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../shared/protocol.ts';
import { tidy } from '../../kit/math.ts';
import { dice } from '../../kit/testing/match.ts';
import { type House, housePanels } from './house.ts';
import { dims, kindOf, type ItemKind } from './items.ts';
import * as P from './physics.ts';

function setup(kind: ItemKind='sofa', crew=1, a=0) {
  const h: House = { w:30,h:18,truck:{ x:18,y:6 },panels:[],ground:[],rooms:[],spots:[],starts:[],nav:[],name:'Test',pet:'cat' };
  const i = P.newItem(1,kindOf(kind),5,6,0,a), m = P.newMover(1,0,3.5,6), q = P.newMover(2,1,6.5,6);
  m.face=0; q.face=Math.PI;
  const w: P.World = { movers:crew===1?[m]:[m,q],items:[i],pet:null,mods:{ note:null,vase:0,neighbour:0 },panels:[0,0,0,0,0],truck:{ x:18,go:0 } };
  function run(n:number,k:Partial<P.Control>={}) {
    const hits:P.Hit[]=[];
    for(let j=0;j<n;j++) hits.push(...P.step(w,h,()=>({...P.IDLE,...k}),TICK));
    return hits;
  }
  function door() {
    for(const [y0,y1] of [[0,5.45],[6.55,18]]) h.panels.push({ x0:8,x1:8.1,y0,y1,z0:0,z1:2.4,kind:'brick' });
  }
  return { h,w,i,m,q,run,door };
}
test('two movers carry a sofa end first through a door and up the ramp',()=>{
  const { i,m,q,run,door }=setup('sofa',2);
  door(); run(1,{grab:true});
  assert.ok(m.hold && q.hold);
  let n=0;
  while(i.x<19 && n++<500) run(1,{dx:1});
  console.log('14 m sofa carry',n*TICK,i.hp);
  assert.ok(n<320 && n>200);
  run(1,{grab:true}); run(60);
  assert.ok(i.aboard && i.hp===100);
});
test('one person can tow, slower when a second pair is available',()=>{
  for(const crew of [1,2]) {
    const { i,m,q,run }=setup('sofa',crew);
    q.x=14; m.x=6.5; m.face=Math.PI;
    run(1,{grab:true}); run(120,{dx:1});
    assert.equal(m.hold,1);
    assert.ok(crew===1?i.x>10:i.x>6 && i.x<8);
  }
});
test('a sideways sofa jams, backs out or comes through on a second heave',()=>{
  for(const back of [true,false]) {
    const { i,m,door,run }=setup('sofa',1,Math.PI/2);
    m.x=4.1; door(); run(1,{grab:true}); run(120,{dx:1});
    assert.ok(i.stuck && i.x<8);
    if(back) { run(80,{dx:-1}); assert.ok(!i.stuck && i.x<6); }
    else {
      run(1,{heave:true,dx:1}); run(35,{dx:1});
      assert.ok(run(1,{heave:true,dx:1}).some(e=>e.e==='free'),JSON.stringify({i,m}));
      assert.ok(i.x>8 && i.hp<100);
    }
  }
});
test('a full wind-up throws a box about seven metres',()=>{
  const { i,m,run }=setup('box');
  m.x=4.3; run(1,{grab:true}); run(50,{heave:true});
  const x=i.x;
  run(1); while(i.vz>0) run(1);
  for(let j=0;j<60 && i.vz<0;j++) run(1);
  console.log('range',i.x-x);
  assert.ok(i.x-x>6.4 && i.x-x<7.6);
});
test('a fridge gathers speed down stairs and a chair grips',()=>{
  for(const name of ['fridge','chair'] as const) {
    const { i,h,run }=setup(name);
    h.ground.push({ x0:4,x1:6,y0:6,y1:9.2,z:2.4,z2:0,kind:'stairs',paint:0 });
    i.z=2.4;
    for(let j=0;j<100 && i.y<=9.2;j++) run(1);
    console.log(name,i.vy);
    assert.ok(name==='chair'?i.y===6:i.vy>5);
  }
});
test('falling on a mattress saves the TV',()=>{
  for(const pad of [true,false]) {
    const { i,w,run }=setup('tv'); i.z=2.4;
    if(pad) w.items.push(P.newItem(2,kindOf('mattress'),5,6));
    run(60);
    assert.equal(i.hp,pad?100:0);
  }
});
test('sleeping cargo is still and stacks over furniture',()=>{
  const { i,w,run }=setup('box');
  i.x=21; i.z=.9; i.asleep=false;
  const sofa=P.newItem(2,0,21,6,.9); sofa.aboard=true; w.items.push(sofa);
  run(120); assert.ok(i.aboard && i.z>1.6 && i.asleep);
  const was=structuredClone(w.items); run(120); assert.deepEqual(w.items,was);
});
test('a group heave breaks cracked plaster, ordinary walking leaves it sound',()=>{
  const { w,h,i,m,q,run }=setup('bath',2);
  m.x=3.7; q.x=5; q.y=5.15; q.face=Math.PI/2;
  h.panels.push({ x0:7,x1:7.1,y0:0,y1:12,z0:0,z1:2.4,kind:'plaster' });
  w.panels[0]=2;
  run(1,{grab:true}); run(60,{dx:1});
  assert.equal(w.panels[0],2);
  const hits=run(12,{dx:1,heave:true});
  assert.ok(hits.some(e=>e.e==='heave' && e.n===2));
  assert.equal(w.panels[0],-1);
  assert.ok(i.x>6);
});
test('a walked chair survives a wall and a long rest',()=>{
  const { h,i,m,run }=setup('chair');
  m.x=4.3;
  h.panels.push({x0:7,x1:7.1,y0:0,y1:10,z0:0,z1:2,kind:'brick'});
  run(1,{grab:true}); run(100,{dx:1}); run(1,{grab:true}); run(200);
  assert.ok(i.x<7 && i.hp===100,JSON.stringify(i));
});
test('a minute of controls is deterministic after a wire snapshot',()=>{
  const { h,w }=setup();
  const roll=dice(99);
  w.movers=Array.from({length:8},(_,n)=>P.newMover(n+1,n,2+n*2,10));
  w.items=Array.from({length:28},(_,n)=>P.newItem(n+1,n%18,2+n%7*2.5,2+Math.floor(n/7)*2));
  for(let j=0;j<60;j++) h.panels.push({kind:'brick',x0:j%20+1,x1:j%20+2,y0:12+Math.floor(j/20),y1:12.1+Math.floor(j/20),z0:0,z1:2});
  w.panels=housePanels(h).map(()=>0);
  const b=structuredClone(w), snapshots:{world:P.World;tick:number}[]=[];
  let keys:P.Control[]=[],cost=0, worst=0;
  for(let n=0;n<3600;n++){
    if(n%23===0) keys=w.movers.map(()=>({dx:roll()*2-1,dy:roll()*2-1,grab:roll()<.2,heave:roll()<.14,turn:0}));
    if(n%2===0) snapshots.push({world:JSON.parse(JSON.stringify({...w,items:w.items.map(i=>tidy(i)),movers:w.movers.map(m=>tidy(m))})),tick:n});
    const read=(id:number)=>keys[id-1];
    P.step(w,h,read,TICK);
    P.step(b,h,read,TICK);
    for (const ghost of snapshots) {
      P.step(ghost.world,h,read,TICK);
      for (const [index,i] of ghost.world.items.entries()) worst=Math.max(worst,P.apart(i,w.items[index]));
      for (const [index,m] of ghost.world.movers.entries()) worst=Math.max(worst,P.apart(m,w.movers[index]));
    }
    if ((n+1-snapshots[0].tick)*TICK>=.2) snapshots.shift();
    if(n%60===0) assert.deepEqual(w,b);
    for(const p of [...w.items,...w.movers]) {
      assert.ok(Object.values(p).every(x=>typeof x!=='number'||Number.isFinite(x)));
      let X=P.RADIUS,Y=P.RADIUS;
      if ('kind' in p) {
        const k=dims(p), c=Math.abs(Math.cos(p.a)), s=Math.abs(Math.sin(p.a));
        X=(c*k.l+s*k.d)/2; Y=(s*k.l+c*k.d)/2;
      }
      if(p.x<X-.001 || p.x>h.w-X+.001 || p.y<Y-.001 || p.y>h.h-Y+.001) assert.fail(JSON.stringify(p));
      // The first row of adjacent bricks forms a continuous horizontal wall.
      if(p.x>=1 && p.x<=21 && p.z<1.7 && p.y+Y>12.06 && p.y-Y<12.04) assert.fail(JSON.stringify(p));
    }
  }
  console.log('max 200 ms replay error',worst);
  assert.ok(worst<1);
  for (let n=0;n<1200;n++) {
    for (const i of w.items) { i.asleep=false; i.quiet=0; }
    const start=performance.now();
    P.step(w,h,id=>keys[id-1],TICK); cost+=performance.now()-start;
  }
  console.log('awake ms/step',cost/1200);
  assert.ok(cost/1200<1);
});
test('through an upstairs window, a mattress below saves the clock',()=>{
  for (const pad of [false,true]) {
    const { w,h,i,run }=setup('clock');
    h.panels=[{ kind:'window',x0:5.4,x1:5.5,y0:4,y1:8,z0:2.4,z1:4.8 }];
    h.ground.push({ kind:'floor',paint:0,x0:0,y0:0,x1:5.5,y1:12,z:2.4 });
    i.z=2.4; i.vx=4; i.boost=.2;
    if(pad) w.items.push(P.newItem(2,kindOf('mattress'),8.5,6));
    run(70);
    assert.equal(w.panels[0],-1);
    assert.ok(i.x>5.5 && i.z<1);
    assert.ok(pad?i.hp>95:i.hp<40);
  }
});
test('a submerged mover climbs out first, followed by the soaked load',()=>{
  const { h,m,i,run }=setup('vase');
  h.ground.push({ kind:'water',paint:0,x0:0,x1:7,y0:0,y1:10,z:0 });
  h.slipway={ x:9,y:6 };
  run(130); assert.ok(m.x>8 && i.wet>0);
  run(60); assert.ok(i.x>8 && !i.wet && i.hp===40);
});
test('a wet road carries a released chair further',()=>{
  const slide=(wet:boolean)=>{
    const { h,w,i,run }=setup('chair');
    h.ground.push({ kind:'road',paint:0,x0:0,x1:15,y0:0,y1:12,z:0 });
    if(wet) w.mods.note='rain';
    i.vx=3; run(60); return i.x;
  };
  assert.ok(slide(true)>slide(false)+1);
});
test('a paper wall opens on a single ordinary bump',()=>{
  for (const paper of [true,false]) {
    const { h,w,i,run }=setup('bath');
    h.panels.push({kind:'plaster',x0:6,x1:6.1,y0:0,y1:10,z0:0,z1:2.4});
    if(paper) w.mods.note='paper';
    i.vx=3; run(30);
    assert.equal(w.panels[0],paper?-1:0);
  }
});
test('holding a fragile load against the same wall charges one impact',()=>{
  const { h,m,run }=setup('lamp');
  m.x=4.35;
  h.panels.push({x0:7,x1:7.1,y0:0,y1:12,z0:0,z1:2.4,kind:'brick'});
  run(1,{grab:true});
  const hits=run(160,{dx:1});
  assert.equal(hits.filter(e=>e.e==='thud').length,1);
});
test('holding a fragile load in a corner charges one impact a wall, and coming back later another',()=>{
  const { h,i,m,run }=setup('lamp');
  m.x=4.35;
  h.panels.push({x0:7,x1:7.1,y0:0,y1:12,z0:0,z1:2.4,kind:'brick'},{x0:0,x1:12,y0:8,y1:8.1,z0:0,z1:2.4,kind:'brick'});
  run(1,{grab:true});
  const thuds=(hits:P.Hit[])=>hits.filter(e=>e.e==='thud').length;
  const first=thuds(run(240,{dx:1,dy:1})), { hp }=i;
  assert.ok(first>=1 && first<=3,`${first} impacts`);
  assert.ok(hp>30,`${hp} left`);
  run(40,{dx:-1,dy:-1});
  assert.ok(thuds(run(120,{dx:1,dy:1}))>=1);
});
test('however a light load is taken hold of and turned, nobody slides about and everyone goes where they steer',()=>{
  for (const kind of ['rug','mattress','tv','chair'] as const) for (let n=0;n<16;n++) for (let f=0;f<8;f++) for (const turns of [0,1,2]) {
    const { i,m,w,run }=setup(kind), { l,d }=dims(i), where=`${kind} ${n} ${f} ${turns}`;
    w.items[0].x=15; w.items[0].y=9;
    const a=n*Math.PI/8, c=Math.cos(a), s=Math.sin(a);
    const flat=d*Math.abs(c)>l*Math.abs(s), k=flat ? l/2/Math.abs(c) : d/2/Math.abs(s);
    m.x=15+c*k+(flat ? .45*Math.sign(c) : 0); m.y=9+s*k+(flat ? 0 : .45*Math.sign(s)); m.face=f*Math.PI/4;
    run(1,{grab:true});
    if (!m.hold) continue;
    for (let j=0;j<turns;j++) { run(1,{turn:1}); run(1); }
    run(45);
    const { x,y }=m;
    run(30);
    assert.ok(Math.hypot(m.x-x,m.y-y)<.02,`${where} slid ${Math.hypot(m.x-x,m.y-y)}`);
    run(40,{dx:-1});
    assert.ok(m.hold && x-m.x>1.5 && Math.abs(m.y-y)<.2,`${where} went ${m.x-x}, ${m.y-y}`);
  }
});

import { route, heightAt } from './house.ts';
import { HOUSES } from './houses/index.ts';
import { spec } from './items.ts';

test('solo end tow from the longest eligible route, easing off at the rails',()=>{
  for (const h of HOUSES) for (const name of ['piano','sofa','fridge'] as const) {
    const goal={x:h.truck.x+2,y:h.truck.y};
    const options=h.spots.filter(s=>s.for.includes(name)).map(s=>{
      const way=route(h,s,goal);
      way.splice(-2,2,goal);
      const length=way.reduce((n,p,j)=>n+P.apart(j?way[j-1]:s,p),0);
      return {s,way,length};
    });
    const {s,way,length}=options.sort((a,b)=>b.length-a.length)[0];
    const i=P.newItem(1,kindOf(name),s.x,s.y,heightAt(h,s.x,s.y)), k=spec(i);
    const side=Math.sign(way[0].x-s.x)||Math.sign(way[1].x-s.x)||1;
    const m=P.newMover(1,0,i.x+side*(k.l/2+.44),i.y,i.z);
    m.face=side>0?Math.PI:0;
    const w:P.World={movers:[m],items:[i],pet:null,panels:housePanels(h).map(()=>0),mods:{note:null,vase:0,neighbour:0},truck:{x:h.truck.x,go:0}};
    const go=(key:Partial<P.Control>)=>P.step(w,h,()=>({...P.IDLE,...key}),TICK);
    go({grab:true});
    const pace=name==='piano' && length>32?.75:.65;
    for (let n=0;n<Math.max(25,length*.8)/TICK && m.hold;n++) {
      if (P.apart(m,way[0])<.12) way.shift();
      if (!way.length) break;
      const near=h.panels.some(q=>q.kind==='rail' && i.z>=q.z0 && i.z<q.z1 && Math.abs(i.y-q.y0)<(k.l>1?1.25:.8) && i.x>q.x0-1.4 && i.x<q.x1+1.4);
      const p=way[0], v=(near?.25:pace)/Math.max(.18,P.apart(m,p));
      go({dx:(p.x-m.x)*v,dy:(p.y-m.y)*v});
    }
    go({grab:true});
    for(let j=0;j<90;j++) go({});
    assert.ok(i.aboard && i.hp===100 && !w.panels.some(Boolean),h.name+" "+name+" "+JSON.stringify({length,s,way,i,m}));
  }
});

test('hands cannot reach through intact walls, rails, windows or the truck sides',()=>{
  const {w,h,i,m}=setup('box');
  m.x=4.1;
  for(const kind of ['brick','window','rail','plaster'] as const) {
    h.panels=[{x0:4.5,x1:4.6,y0:5,y1:7,z0:0,z1:1,kind}];
    w.panels[0]=0; assert.equal(P.target(w,m,h),undefined);
    w.panels[0]=-1; assert.equal(P.target(w,m,h),i);
  }
  h.panels=[]; w.panels[0]=0;
  Object.assign(i,{x:21,y:5,z:.9}); Object.assign(m,{x:21,y:4.25,face:Math.PI/2});
  assert.equal(P.target(w,m,h),undefined);
});
test('a toppled wardrobe offers its new edge and low top',()=>{
  const {w,h,i,m,run}=setup('wardrobe');
  Object.assign(m,{x:5,y:4.4,face:Math.PI/2});
  assert.equal(P.target(w,m,h),undefined);
  i.toppled=true;
  assert.equal(P.target(w,m,h),i);
  Object.assign(i,{x:22,z:.9,aboard:true});
  const box=P.newItem(2,kindOf('box'),22,6.85,.9); box.asleep=false; w.items.push(box);
  run(40); assert.ok(Math.abs(box.z-1.55)<.01);
});
test('boarding with a box deposits it in the moving bed',()=>{
  const {w,i,m,run}=setup('box');
  Object.assign(m,{x:17.94,z:.9,hold:1,hx:-.25,vx:4});
  Object.assign(i,{x:18.64,z:1.75}); w.truck.go=.04;
  run(20,{dx:1});
  assert.ok(m.aboard && !m.hold && i.aboard && i.x>w.truck.x && i.z===.9,JSON.stringify({i,m}));
});
test('two adjoining bricks are not a doorway',()=>{
  const {i,m,h,run,door}=setup('sofa',1,Math.PI/2);
  m.x=4.1; door(); h.panels[0].y1=h.panels[1].y0=6;
  run(1,{grab:true}); run(120,{dx:1});
  assert.ok(!i.stuck && i.x<8);
});
test('only the server frees a sofa, along the opening and never through another wall',()=>{
  const {i,m,w,h,run,door}=setup('sofa',1,Math.PI/2);
  m.x=4.1; door(); run(1,{grab:true}); run(120,{dx:1});
  run(1,{heave:true,dx:1}); run(35,{dx:1});
  const k={...P.IDLE,dy:1,heave:true}, ahead=structuredClone(w);
  P.step(ahead,h,()=>k,TICK,true);
  assert.ok(ahead.items[0].x<8 && ahead.movers[0].hold);
  const blocked=structuredClone(w);
  const wall={...h.panels[0],x0:8.35,x1:8.45,y1:18};
  P.step(blocked,{...h,panels:[...h.panels,wall]},()=>k,TICK);
  assert.ok(blocked.items[0].x<8 && blocked.movers[0].hold);
  run(1,k);
  assert.ok(!m.hold && i.x>8 && Math.abs(i.y-6)<.1);
});

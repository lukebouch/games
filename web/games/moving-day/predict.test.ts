import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lagged } from '../../kit/testing/lag.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { TICK } from '../../shared/protocol.ts';
import { movingDay } from './match.ts';
import { predict } from './predict.ts';
import { apart, IDLE, newItem, type World } from './physics.ts';
import type { View, Own } from './rules.ts';

test('two browsers on one sofa agree after a jittery round trip',()=>{
  const t=testMatch(movingDay,2,{house:0,robots:0,notes:0}), {m}=t;
  m.phase.enter('play',120);
  const w=m.world;
  w.pet=null; w.items=[newItem(1,0,6,15)];
  Object.assign(w.movers[0],{x:4.5,y:15,face:0}); Object.assign(w.movers[1],{x:7.5,y:15,face:Math.PI});
  function client(id:number) {
    const p=predict(id);
    let n=0, prev:World|undefined, ready=false, jump=0;
    return {
      view(v:View,o:Own) { ready=true; p.snap(v,o); },
      tick() {
        if(!ready) return;
        const sent=p.send({...IDLE,grab:n===0,dx:n>10 && n<110 ? 1:0}); n++;
        const now=p.frame(TICK);
        if(prev) jump=Math.max(jump,apart(prev.items[0],now.items[0]),...now.movers.map((q,i)=>apart(q,prev!.movers[i])));
        prev=now;
        return sent;
      },
      check() {
        assert.ok(jump<.3,String(jump)); assert.ok(apart(prev!.items[0],w.items[0])<.02);
        assert.ok(prev!.movers.every((q,i)=>q.hold===1 && apart(q,w.movers[i])<.02));
      },
    };
  }
  const a=client(1),b=client(2);
  lagged(t,{1:a,2:b},{delay:.08,jitter:.02}).run(4);
  assert.ok(w.items[0].x>10);
  a.check(); b.check();
});
test('prediction cannot buy a window or damage a chair',()=>{
  const t=testMatch(movingDay,1,{house:0,robots:0,notes:0}), {m}=t;
  m.phase.enter('play',100);
  const w=m.world;
  w.items=[newItem(1,11,5,12)];
  w.items[0].vy=9; w.items[0].boost=.2;
  const p=predict(1);
  p.snap(t.view(),t.own(1));
  for(let n=0;n<15;n++) p.send(IDLE);
  const frame=p.frame(TICK);
  assert.deepEqual(frame.panels,w.panels);
  assert.equal(frame.items[0].hp,100);
  assert.ok(frame.items[0].y<12.5);
  t.tick(15); p.snap(t.view(),t.own(1));
  assert.ok(p.frame(TICK).panels.includes(-1));
});

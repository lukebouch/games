import { pressing } from '../../kit/net/ahead.ts';
import { Predictor } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';
import { TICK } from '../../shared/protocol.ts';
import { HOUSES } from './houses/index.ts';
import { step, IDLE, type Control, type World } from './physics.ts';
import type { View, Own } from './rules.ts';

export function predict(me: number) {
  const keys = new Predictor<Control>();
  const movers = new Smooth({ axes: ['x','y','z','face'], angles: ['face'], rate: 14, jump: 3 });
  const items = new Smooth({ axes: ['x','y','z','a'], angles: ['a'], rate: 14, jump: 3 });
  const tail = new Smooth({ axes: ['x'], rate: 14 });
  let world: World, house: number, age = 0, active = false;
  function run(k: Control) {
    step(world,HOUSES[house],pressing(me,k,IDLE,world.movers),TICK,true);
  }
  function frame(dt: number): World {
    movers.fade(dt); items.fade(dt); tail.fade(dt);
    age = active ? Math.min(age+dt,.08) : 0;
    const truck = { ...world.truck, x: world.truck.x+tail.get(0).x };
    const motion = (b: World['items'][number] | World['movers'][number], off: {x:number;y:number;z:number}) => {
      const riding = world.truck.go && (b.aboard || 'cab' in b && b.cab);
      return { x:b.x+off.x+(riding ? 0 : b.vx*age), y:b.y+off.y+(riding ? 0 : b.vy*age), z:b.z+off.z+b.vz*age };
    };
    return { ...world, truck,
      movers:world.movers.map(m => {
        const off=movers.get(m.id);
        return { ...m,...motion(m,off),face:m.face+off.face };
      }),
      items:world.items.map(i => {
        const off=items.get(i.id);
        return { ...i,...motion(i,off),a:i.a+off.a+i.w*age };
      }),
    };
  }
  return {
    snap(v: View, own: Own) {
      const old = world && frame(0);
      world = structuredClone(v.world); house = v.house;
      active = v.phase==='play' || v.phase==='away';
      if (!active) keys.clear();
      keys.snap(own.ack,active ? run : null);
      age = 0;
      if (old) {
        // The old frame includes the part of the last correction that hasn't faded yet.
        movers.clear(); items.clear(); tail.clear();
        movers.shiftAll(old.movers,world.movers);
        items.shiftAll(old.items,world.items);
        tail.shift(0,old.truck,world.truck);
      }
    },
    send(k: Control) {
      const sent = keys.send(k);
      if (active && !keys.full) { run(k); age = Math.max(0,age-TICK); }
      return sent;
    },
    frame,
    restart() { keys.restart(); movers.clear(); items.clear(); tail.clear(); age=0; active=false; },
  };
}

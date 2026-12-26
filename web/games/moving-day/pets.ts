import { clear, inside, groundAt, heightAt, route, toward, truck, type House, type Point } from './house.ts';
import { dims, spec } from './items.ts';
import { apart, type Hit, type Pet, type World } from './physics.ts';
import { CAT_ESCAPE, CAT_RANGE, GOOSE_REST, VASE, type Event } from './rules.ts';

const escapes = new WeakMap<Pet, Point[]>();
const pressed = new WeakMap<Pet, Set<number>>();
const legs = new WeakMap<Pet, number>();
const lap = [{ x: 1, y: 15 }, { x: 1, y: 1 }, { x: 19.4, y: 1 }, { x: 19.4, y: 14.6 }, { x: 16, y: 16 }];

function escape(h: House, w: World, p: Pet) {
  const exits = h.nav.filter(n => groundAt(h,n.x,n.y)?.kind === 'path' || n.y === 15 && n.x < 16);
  const goals: Point[] = [...exits];
  for (const [i,r] of h.panels.entries()) if (w.panels[i] === -1) {
    const x = (r.x0+r.x1)/2, y = (r.y0+r.y1)/2;
    for (const q of [{ x:x-.6,y }, { x:x+.6,y }, { x,y:y-.6 }, { x,y:y+.6 }]) {
      if (['grass','path','road'].includes(groundAt(h,q.x,q.y)?.kind ?? '') && clear(h,p,q,w.panels,.2)) goals.push(q);
    }
  }
  let best = Infinity, goal: Point = h.starts[0];
  for (const q of goals) {
    let d = 0, prev: Point = p;
    for (const n of clear(h,p,q,w.panels,.2) ? [q] : route(h,p,q,w.panels)) { d += apart(prev,n); prev = n; }
    if (d < best) { best = d; goal = q; }
  }
  const edges = [{ x:0,y:goal.y }, { x:h.w,y:goal.y }, { x:goal.x,y:0 }, { x:goal.x,y:h.h }];
  const edge = edges.filter(q => clear(h,goal,q,w.panels,.2)).sort((a,b) => apart(a,goal)-apart(b,goal))[0];
  return edge ? [goal,edge] : [goal];
}

// After step, mutate world in place. On saved/lost clear world.pet and return the corresponding event.
export function thinkPet(w: World, h: House, hits: readonly Hit[], dt: number): Event[] {
  const p = w.pet;
  if (!p) return [];
  const event = (action: Extract<Event,{e:'pet'}>['action'], id = 0): Event[] => [{ e:'pet', action, id, x:p.x, y:p.y }];
  if (w.truck.go && inside(truck(h,w.truck.x).bed,p.x,p.y)) {
    w.pet = null;
    return event('saved',p.by);
  }
  const cat = p.kind === 'cat', dog = p.kind === 'dog';
  const near = (m: Point & { z:number }, d: number) => apart(p,m) <= d && Math.abs(p.z-m.z)<1.6 && clear(h,p,m,w.panels,.12);
  const stop = (mood: Pet['mood'], timer: number) => { p.mood = mood; p.timer = timer; p.vx = p.vy = 0; };
  const previous = pressed.get(p);
  pressed.set(p,new Set(w.movers.filter(m => m.grab).map(m => m.id)));
  if (p.by) {
    const m = w.movers.find(m => m.id === p.by);
    if (m && !m.flat && !m.wet && !m.cab) {
      p.x = m.x; p.y = m.y; p.z = m.z+.9; p.face = m.face;
      if (apart(p,truck(h,w.truck.x).door) < 1.15) { w.pet = null; return event('saved',m.id); }
      if (!cat || (p.timer -= dt) > 0) return [];
    }
    const id = p.by;
    p.by = 0; p.z = heightAt(h,p.x,p.y); stop(cat ? 'run' : 'rest',.35); escapes.delete(p);
    return event('loose',id);
  }
  if (p.x <= 0 || p.y <= 0 || p.x >= h.w || p.y >= h.h) { w.pet = null; return event('lost'); }
  const barge = hits.find(e => e.e === 'heave' && !e.item && apart(p,e)<1.45 && clear(h,p,e,w.panels,.12));
  if (barge && p.kind === 'goose') { stop('rest',GOOSE_REST); return []; }
  const hand = w.movers.find(m => !m.flat && !m.cab && !m.wet && !m.hold && (m.id===barge?.id || m.grab && !previous?.has(m.id) && near(m,.95)));
  if (hand && !(p.mood==='run' && p.timer>0 && cat)) {
    p.by = hand.id; p.hold = 0; stop('held',CAT_ESCAPE);
    return event('caught',hand.id);
  }
  p.timer = Math.max(0,p.timer-dt);
  if (p.mood === 'rest' && p.timer) return [];
  let goal: Point, speed = 3.3;
  if (cat) {
    if (p.mood !== 'run') {
      const perch = w.items.find(i => !i.wet && apart(p,i)<.8);
      if (perch) { p.x = perch.x; p.y = perch.y; p.z = perch.z+dims(perch).h; }
      if (!hits.some(e => apart(p,e)<=CAT_RANGE && (e.e==='break' || e.e==='crack' || 'speed' in e && e.speed>3))) return [];
      stop('run',.4);
    }
    const path = escapes.get(p) ?? escape(h,w,p);
    if (path.length>1 && apart(p,path[0])<.15) path.shift();
    goal = path[0];
    escapes.set(p,path);
    speed = 4.6;
  } else if (dog) {
    const free = w.items.filter(i => !i.wet && !i.aboard && spec(i).small && !w.movers.some(m => m.hold===i.id));
    const cargo = free.find(i => i.id===p.hold);
    if (p.hold && !cargo) { p.hold = 0; stop('rest',40); return []; }
    if (cargo) {
      const leg = legs.get(p) ?? 0;
      goal = lap[leg];
      if (apart(p,goal)<.3) legs.set(p,(leg+1)%lap.length);
      speed = 3.7;
    } else {
      const item = free.filter(i=>!i.vz && Math.abs(i.z-heightAt(h,i.x,i.y,w.truck.x))<.04 && Math.hypot(i.vx,i.vy)<.55).sort((a,b) => apart(a,p)-apart(b,p))[0];
      if (!item) { stop('rest',.5); return []; }
      goal = item;
      if (p.mood!=='chase') stop('chase',.45);
      if (!p.timer && near(item,.5)) { p.hold = item.id; stop('run',.5); return []; }
    }
  } else {
    let worth = 0;
    const victim = w.movers.reduce<typeof w.movers[number] | undefined>((best,m) => {
      const i = w.items.find(i => i.id===m.hold);
      const value = i ? (w.mods.vase===i.id ? VASE : spec(i).worth)*i.hp : 0;
      if (value <= worth) return best;
      worth = value; return m;
    },undefined);
    if (!victim) { stop('rest',0); return []; }
    goal = victim;
    if (p.mood!=='chase') stop('chase',.55);
    if (!p.timer && near(victim,.78)) {
      victim.hold = victim.wind = 0; stop('rest',42);
      return event('bite',victim.id);
    }
  }
  const q = clear(h,p,goal,w.panels,.21) ? goal : toward(h,p,goal,w.panels);
  p.face = Math.atan2(q.y-p.y,q.x-p.x);
  if (p.timer && !p.hold) return [];
  const v = Math.min(speed,apart(p,q)/Math.max(.001,dt));
  p.vx = v*Math.cos(p.face); p.vy = v*Math.sin(p.face);
  const next = { x:p.x+dt*p.vx, y:p.y+dt*p.vy };
  if (clear(h,p,next,w.panels,.2)) { p.x = next.x; p.y = next.y; }
  if (p.x <= 0 || p.y <= 0 || p.x >= h.w || p.y >= h.h) { w.pet = null; return event('lost'); }
  p.z = heightAt(h,p.x,p.y);
  const item = w.items.find(i => i.id===p.hold);
  if (item) {
    item.x = p.x; item.y = p.y; item.z = p.z+.35;
    item.vx = item.vy = item.vz = item.w = 0; item.asleep = false;
  }
  return [];
}

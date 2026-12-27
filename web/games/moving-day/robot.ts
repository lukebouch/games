import { turn } from '../../kit/math.ts';
import { clear, groundAt, inside, route, toward, truck, type House, type Point } from './house.ts';
import { dims, need, spec } from './items.ts';
import { CAB_REACH } from './rules.ts';
import { apart, IDLE, SPEED, target, type Control, type Item, type Mover, type World } from './physics.ts';

type Mind = {
  claim: number; leader: number; last: Point; stalled: number; back: number; avoid: number; wait: number;
  returning: boolean; pause: number; carrying: number; way: Point[]; reverse: Control;
};
const minds = new WeakMap<Mover,Mind>();
type Attempt = { last: Point; time: number; tries: number; retreat?: Point; aim: Point; lead: number };
const attempts = new WeakMap<Item,Attempt>();
const walk = (a: Point, b: Point): Control => {
  const d = Math.max(.12,apart(a,b));
  return { ...IDLE, dx:(b.x-a.x)/d, dy:(b.y-a.y)/d };
};

// The way onto whichever boat is at p.
const gangplank = (h: House, p: Point) => h.slipway &&
  h.ground.filter(g=>g.kind==='deck' && g.x1-g.x0<2)[+(p.x>=(h.second ?? Infinity))];
const ashore = (h: House, p: Point) => ['path','road'].includes(groundAt(h,p.x,p.y)?.kind ?? '');

type Connected = (id:number)=>boolean;
function choose(w: World, h: House, m: Mover, mind: Mind, connected: Connected) {
  let best: Item | undefined, cost = Infinity;
  for (const i of w.items) {
    if (i.aboard || i.wet || i.id===mind.avoid) continue;
    const hands = w.movers.filter(q => q.hold===i.id), wanted = need(i,w.movers.length);
    const coming = w.movers.filter(q => q!==m && !q.hold && minds.get(q)?.claim===i.id);
    if (hands.length+coming.length >= wanted) continue;
    const help = hands.some(q => connected(q.id)), pair = hands.length || coming.length;
    const stranded = h.slipway && i.x>h.slipway.x-1.5 && i.y<13.65 && ashore(h,i);
    const score = (stranded && !pair ? 240 : 0) + (help ? 0 : wanted===1 ? 100 : pair ? 200 : 300) + apart(m,i) -
      (i.id===mind.claim ? 3 : 0) - Math.min(5,spec(i).worth/65);
    if (score<cost) { cost = score; best = i; }
  }
  mind.claim = best?.id ?? 0;
  return best;
}

// Reserve the tail for walking. Try the two sides independently, ignoring the other stacking layer.
function space(w: World, h: House, i: Item) {
  const { bed } = truck(h,w.truck.x), k = dims(i);
  let x = bed.x0+.45, y = h.truck.y;
  for (const side of [-1,1]) {
    const lane = h.truck.y+side*Math.max(0,1.13-k.d/2);
    let end = bed.x1-.12;
    for (const j of w.items) {
      if (j===i || !j.aboard || k.small!==spec(j).small) continue;
      const b = dims(j), c = Math.abs(Math.cos(j.a)), s = Math.abs(Math.sin(j.a));
      if (Math.abs(j.y-lane)<(b.l*s+b.d*c+k.d)/2+.08) end = Math.min(end,j.x-(b.l*c+b.d*s)/2-.1);
    }
    if (end-k.l/2>x) { x = end-k.l/2; y = lane; }
  }
  return { x,y };
}

// Track the load. A mover shuffling against a jamb can cover metres without the piano advancing.
function retry(w: World,h: House,i: Item,m: Mover,aim: Point,dt: number) {
  const team = w.movers.filter(q=>q.hold===i.id);
  let a = attempts.get(i);
  if (!a || !team.some(q=>q.id===a!.lead)) {
    a = { last:{x:i.x,y:i.y}, time:0, tries:0, aim, lead:team[0].id };
    attempts.set(i,a);
  }
  if (team[0]===m) {
    a.time += dt;
    if (a.retreat) {
      if (apart(i,a.retreat)<.22 || a.time>2) {
        a.retreat = undefined; a.time = 0; a.last = {x:i.x,y:i.y};
        for (const q of team) {
          const brain = minds.get(q);
          if (brain) brain.way = route(h,i,h.truck,w.panels);
        }
      }
    } else if (apart(i,a.last)>.5) {
      a.last = {x:i.x,y:i.y}; a.time = a.tries = 0;
    } else if (a.time>1.5) {
      a.time = 0;
      if (++a.tries>=2) {
        const dx = aim.x-i.x, dy = aim.y-i.y, d = Math.max(.01,apart(i,aim));
        const back = {x:i.x-1.5*dx/d,y:i.y-1.5*dy/d};
        const nodes = h.nav.filter(n=>(n.x-i.x)*dx+(n.y-i.y)*dy<-.5*d && clear(h,i,n,w.panels,.32));
        a.retreat = nodes.sort((l,r)=>apart(l,back)-apart(r,back))[0] ?? back;
        a.aim = aim; a.tries = 0;
      }
    }
  }
  return a;
}

function carry(w: World, h: House, m: Mover, i: Item, mind: Mind, dt: number, connected: Connected): Control {
  const { bed,ramp } = truck(h,w.truck.x), k = dims(i);
  const leader = w.movers.find(q => q!==m && q.hold===i.id && connected(q.id));
  if (leader) {
    mind.leader = leader.id;
    // When trailing a long load, let the leading end turn first. Copying both axes carries it broadside.
    if (k.l>1 && Math.abs(m.hx-leader.hx)>k.l*.7) {
      const c=Math.cos(i.a), s=Math.sin(i.a), v=leader.dx*c+leader.dy*s;
      if (v*(leader.hx-m.hx)>=-.1) return { ...IDLE, dx:v*c, dy:v*s, heave:leader.heave && !m.heave };
    }
    return { ...IDLE, dx:leader.dx, dy:leader.dy, heave:!k.small && leader.heave && !m.heave };
  }
  if (mind.leader) {
    mind.avoid = i.id; mind.wait = 2;
    return { ...IDLE, grab:!m.grab };
  }
  const grip = { x:i.x+m.hx*Math.cos(i.a)-m.hy*Math.sin(i.a), y:i.y+m.hx*Math.sin(i.a)+m.hy*Math.cos(i.a) };
  if (!clear(h,m,grip,w.panels,.01)) return { ...IDLE, grab:!m.grab };
  const goal = space(w,h,i), aboard = inside(bed,i.x,i.y);
  if (aboard && (i.x>=goal.x-.2 || mind.stalled>.55)) return { ...IDLE, grab:!m.grab };
  if (mind.carrying!==i.id) {
    mind.carrying = i.id;
    mind.way = route(h,i,h.truck,w.panels);
    // Use a newly made hole only if the whole load clears it, with room for a walking partner.
    if (w.panels.includes(-1)) {
      const r = Math.max(.4,Math.hypot(k.l,k.d)/2);
      for (let j=mind.way.length-1; j>0; j--) {
        const n = mind.way[j];
        if (clear(h,i,n,w.panels,r) && !clear(h,i,n,undefined,r)) { mind.way.splice(0,j); break; }
      }
    }
  }
  const way = mind.way;
  // Steer the load through the middle of each frame, leaving the carrier free to pivot.
  while (way.length>1 && (apart(i,way[0])<.32 ||
    apart(i,way[1])<apart(way[0],way[1]) && clear(h,i,way[1],w.panels,Math.min(.48,k.d/2)))) way.shift();
  const atRamp = inside(ramp,i.x,i.y);
  let aim = aboard || atRamp ? goal : way[0] ?? goal;
  if (h.slipway && i.x>h.truck.x-.6 && i.y<bed.y0 && !aboard && ashore(h,i)) {
    aim = { x:h.truck.x-1.2, y:bed.y0-.65 };
  }
  const bridge = gangplank(h,i);
  const crossing = bridge && i.y>bridge.y0-1.6 && i.y<bridge.y1+.4 && Math.abs(i.x-(bridge.x0+bridge.x1)/2)<2;
  if (crossing) {
    const x = (bridge.x0+bridge.x1)/2;
    aim = { x, y: Math.abs(i.x-x)>.35 && i.y<bridge.y0 ? bridge.y0-1.35 : bridge.y1+.6 };
  }
  const attempt = retry(w,h,i,m,aim,dt);
  if (attempt.retreat && (attempt.time>1.9 || apart(i,attempt.retreat)<.42 && k.need>1 && Math.abs(m.hy)>=k.d*.45)) {
    mind.avoid = i.id; mind.wait = 1.8;
    return { ...IDLE, grab:!m.grab };
  }
  const key = walk(i,attempt.retreat ?? aim);
  if (k.l>1 && k.need===1 && !m.turn && !w.items.some(j=>i!==j && apart(i,j)<1.8)) {
    const diff = turn(m.twist*2)/2;
    if (Math.abs(diff)>Math.PI/8) key.turn = -Math.sign(diff);
  }
  // Opposite ends steer in opposite directions until the long axis points down the passage.
  if (k.l>1 && k.need>1 && !i.stuck) {
    const axis = attempt.retreat ? walk(attempt.retreat,attempt.aim) : key;
    const error = turn(2*(Math.atan2(axis.dy,axis.dx)-i.a))/2;
    const spin = Math.max(-.75,Math.min(.75,error*m.hx*1.5));
    key.dx -= spin*Math.sin(i.a); key.dy += spin*Math.cos(i.a);
    const scale = Math.max(1,Math.hypot(key.dx,key.dy));
    key.dx /= scale; key.dy /= scale;
  }
  const corner = Math.abs(turn(Math.atan2(key.dy,key.dx)-m.face))>.45;
  const packing = (aboard || atRamp) && apart(i,goal)<1;
  // A welded piece sweeps its far corner through a wide arc. Turn gradually in a furnished room.
  const crowded = w.items.some(j=>j!==i && !j.wet && !j.aboard && apart(i,j)<.8+(k.l+dims(j).l)/2) ||
    w.movers.some(q=>q!==m && q.hold!==i.id && apart(i,q)<1.2+k.l/2);
  const pace = crowded ? .38 : crossing || packing || corner ? .4 : k.frail>=16 ? .48 : .85;
  if (crowded && corner && k.need===1) {
    const angle = m.face + Math.sign(turn(Math.atan2(key.dy,key.dx)-m.face))*dt*2.5;
    key.dx = .3*Math.cos(angle); key.dy = .3*Math.sin(angle);
  }
  key.dx *= pace; key.dy *= pace;
  key.heave = !k.small && !aboard && !attempt.retreat && !!i.stuck &&
    w.movers.every(q=>q.hold!==i.id || !q.heave && !q.rest);
  return key;
}

// Called once per robot per tick, including disconnected people still holding their end.
export function think(w: World, h: House, id: number, left: number, dt: number, connected: Connected = id=>id>0): Control {
  const m = w.movers.find(q => q.id===id);
  if (!m || m.flat || m.cab || m.wet) return IDLE;
  let mind = minds.get(m);
  if (!mind) {
    mind = { claim:0, leader:0, last:{ x:m.x,y:m.y }, stalled:0, back:0, avoid:0, wait:0, returning:false, pause:0, carrying:0, way:[], reverse:IDLE };
    minds.set(m,mind);
  }
  const { door, bed } = truck(h,w.truck.x);
  const go = (to: Point) => {
    // Aim inside the gangplank before turning north. Cutting its corner puts a foot in the water.
    const bridge = gangplank(h,to);
    if (bridge && to.y<bridge.y1 && m.y>=bridge.y0-.45 && (to.x<h.slipway!.x-1 || to.x>=h.second!) &&
        (m.y>=bridge.y1 || gangplank(h,m)===bridge)) {
      const x = (bridge.x0+bridge.x1)/2;
      if (m.y>=bridge.y1 && Math.abs(m.x-x)>.3) return walk(m,toward(h,m,{x,y:bridge.y1+.45},w.panels));
      return walk(m,{x,y:bridge.y0-.55});
    }
    return walk(m,toward(h,m,to,w.panels));
  };
  const item = w.items.find(i => i.id===m.hold);
  if (apart(mind.last,m)>.32) { mind.last = { x:m.x,y:m.y }; mind.stalled = 0; }
  else mind.stalled += dt;
  if ((mind.wait -= dt)<=0) mind.avoid = 0;
  if (!item) mind.leader = 0;
  if (!item && mind.carrying) {
    mind.pause = .6 + Math.abs(id*17+mind.carrying*13)%10/10;
    mind.carrying = 0;
  }
  const done = !item && !w.pet && w.items.every(i=>i.aboard || w.movers.some(q=>connected(q.id) && q.hold===i.id));
  const dest = { x:bed.x0+1.5, y:h.truck.y };
  if (!mind.returning && left<20) {
    const way = route(h,m,h.truck,w.panels);
    const distance = way.reduce((d,p,n)=>d+apart(n?way[n-1]:m,p),0)+1.5;
    mind.returning = left<=3+distance/SPEED || left<=10 && !item;
  }
  if (done || mind.returning) {
    mind.claim = 0;
    if (item) return { ...IDLE, grab:!m.grab };
    if (m.aboard) return IDLE;
    return w.truck.go ? { ...walk(m,dest), heave:m.x>=bed.x0-2 && !m.heave && !m.rest } : go(dest);
  }
  if (w.pet?.by===id) return go({ x:door.x,y:door.y+.65 });
  if (item && (mind.leader || w.movers.some(q => connected(q.id) && q!==m && q.hold===item.id))) return carry(w,h,m,item,mind,dt,connected);
  if (!item && (mind.pause-=dt)>0) return IDLE;
  if ((mind.back -= dt)>0) return mind.reverse;
  if (!item && mind.stalled>=2) {
    mind.stalled = 0; mind.back = .42;
    mind.reverse = { ...IDLE, dx:-m.dx, dy:-m.dy, heave:!!m.wind };
    mind.avoid = mind.claim; mind.wait = 3; mind.claim = 0;
    return mind.reverse;
  }
  if (item) {
    mind.claim = 0;
    const key = carry(w,h,m,item,mind,dt,connected);
    // Releasing a disconnected player's wind-up would throw the cargo. Grab to set it down first.
    if (m.wind && spec(item).small && !key.grab) key.heave = true;
    return key;
  }
  // Once the pet has made trouble, take the chance to catch it on the way past.
  const pet=w.pet;
  if (pet && !pet.by && apart(m,pet)<1.4 && clear(h,m,pet,w.panels,.12)) {
    if (pet.kind==='dog' && pet.hold && !m.heave && !m.rest) return { ...walk(m,pet), heave:true };
    if (pet.kind==='goose' && pet.mood==='rest' && pet.timer>0) return { ...walk(m,pet), grab:!m.grab };
  }
  if (w.pet?.kind==='goose' && w.pet.mood==='chase' && apart(m,w.pet)<1.3 && !m.rest && !m.heave) return { ...walk(m,w.pet), heave:true };
  if (inside(bed,m.x,m.y)) return walk(m,{ x:bed.x0-2.4,y:h.truck.y });
  const i = choose(w,h,m,mind,connected);
  if (i) {
    const first = w.movers.find(q=>q.hold===i.id);
    if (dims(i).l>1 && spec(i).need>1 && (!first || !connected(first.id)) && apart(m,i)<3) {
      // Approach the unoccupied end instead of gathering three abreast at the leading edge.
      const sign = first ? -Math.sign(first.hx || 1) : Math.sign((m.x-i.x)*Math.cos(i.a)+(m.y-i.y)*Math.sin(i.a)) || 1;
      const end = sign*(dims(i).l/2+.43);
      const rear = { x:i.x+end*Math.cos(i.a), y:i.y+end*Math.sin(i.a) };
      if (apart(m,rear)>.55 && clear(h,i,rear,w.panels,.33)) {
        const side = (m.y-i.y)*Math.cos(i.a)-(m.x-i.x)*Math.sin(i.a)<0 ? -1 : 1;
        const gap = side*(dims(i).d/2+.55);
        const around = { x:i.x-gap*Math.sin(i.a), y:i.y+gap*Math.cos(i.a) };
        if (apart(m,around)>.32 && apart(m,rear)>Math.abs(end)+.1 && clear(h,m,around,w.panels)) return walk(m,around);
        return go(rear);
      }
    }
    const key = go(i);
    if (!first || !connected(first.id)) { key.dx *= .58; key.dy *= .58; }
    // Give loaded movers the passage, even if that means backing into the room.
    const oncoming = w.movers.find(q => q.hold && q.hold!==i.id && apart(q,m)<1.8 &&
      (q.x-m.x)*key.dx+(q.y-m.y)*key.dy>.4 && q.dx*key.dx+q.dy*key.dy<-.4);
    if (oncoming) {
      for (const side of [1,-1]) {
        const exit = { x:m.x-key.dy*side, y:m.y+key.dx*side };
        if (clear(h,m,exit,w.panels)) return walk(m,exit);
      }
      return { ...IDLE, dx:-key.dx, dy:-key.dy };
    }
    if (!m.grab && apart(m,door)>CAB_REACH && clear(h,m,i,w.panels,.1) &&
      target(w,{ ...m, face:Math.atan2(key.dy,key.dx) },h)===i) key.grab = true;
    return key;
  }
  if (w.pet && !w.pet.by) {
    const key = go(w.pet);
    key.grab = !m.grab && apart(m,w.pet)<.9 && apart(m,door)>CAB_REACH;
    return key;
  }
  const home = h.starts[Math.abs(id)%h.starts.length];
  return apart(m,home)>.35 ? go(home) : IDLE;
}

export function decision(m: Mover,w: World,k: Control) {
  const mind = minds.get(m);
  if (!mind || m.flat || m.wet || m.cab) return 'wait';
  if (mind.returning || m.aboard && !m.hold && !k.dx && !k.dy) return 'board';
  if (w.pet?.by===m.id) return 'deliver pet';
  if (m.hold) {
    if (k.grab) return 'drop '+m.hold;
    if (mind.leader) return 'follow '+mind.leader;
    return (attempts.get(w.items.find(i=>i.id===m.hold)!)?.retreat?'back out ':'carry ')+m.hold;
  }
  if (mind.back>0) return 'back up';
  if (mind.claim) return 'fetch '+mind.claim;
  return k.dx || k.dy ? w.pet && !w.pet.by ? 'catch pet' : 'return' : 'wait';
}

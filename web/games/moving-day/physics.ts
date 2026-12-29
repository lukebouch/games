import { clamp, turn } from '../../kit/math.ts';
import { BED, RAMP, crosses, groundAt, heightAt, housePanels, inside, truck, type House, type Point } from './house.ts';
import { dims, need, spec } from './items.ts';
import type { Mods } from './rules.ts';

export type Control = { dx: number; dy: number; grab: boolean; heave: boolean; turn: number };
type Body = Point & { id: number; z: number; vx: number; vy: number; vz: number; aboard: boolean };
export type Mover = Body & Control & {
  color: number; face: number; hold: number; hx: number; hy: number; wind: number; flat: number; rest: number; cab: boolean; lock: number; wet: number; twist: number; shove: number;
};
// bumps is how much longer a touch of each surface or thing counts as the same bump. The server alone keeps it.
export type Item = Body & { bumps?: Record<number,number>; kind: number; a: number; w: number; hp: number; stuck: number; asleep: boolean; wet: number; by: number; quiet: number; jam: number; jx: number; jy: number; tries: number; boost: number; toppled: boolean };
export type Pet = Point & {
  kind: House['pet']; z: number; vx: number; vy: number; face: number; mood: 'sleep' | 'run' | 'held' | 'chase' | 'rest';
  by: number; timer: number; hold: number;
};
export type World = {
  movers: Mover[]; items: Item[]; panels: number[]; pet: Pet | null; truck: { x: number; go: number }; mods: Mods;
};
// id is the mover responsible, item the item involved. Zero means neither is known for that field.
export type Hit = Point & { id: number; item: number } & (
  | { e: 'thud' | 'fall'; speed: number }
  | { e: 'crack' | 'break'; panel: number }
  | { e: 'grab' | 'drop' | 'throw' | 'stuck' | 'free' | 'flat' | 'splash' }
  | { e: 'heave'; n: number }
);
export const RADIUS = .35, SPEED = 4.2, REACH = .9, STEP = .3, GRAVITY = 9.81;
export const WIND = .7, TOGETHER = .35, FLAT = 1.2, GRIP = .6, DRAG = .35;
export const IDLE: Control = { dx: 0, dy: 0, grab: false, heave: false, turn: 0 };
const body = (id: number, x: number, y: number, z: number): Body => ({ id, x, y, z, vx: 0, vy: 0, vz: 0, aboard: false });
export const newMover = (id: number, color: number, x: number, y: number, z = 0): Mover => ({
  ...body(id, x, y, z), ...IDLE, color, face: -Math.PI / 2, hold: 0, hx: 0, hy: 0, wind: 0, flat: 0, rest: 0, cab: false, lock: 0, wet: 0, twist: 0, shove: 0,
});
export const newItem = (id: number, kind: number, x: number, y: number, z = 0, a = 0): Item => ({
  ...body(id, x, y, z), kind, a, w: 0, hp: 100, stuck: 0, asleep: true, wet: 0, by: 0, quiet: 0, jam: 0, jx: x, jy: y, tries: 0, boost: 0, toppled: false,
});
export const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const cos = Math.cos, sin = Math.sin, abs = Math.abs, max = Math.max, min = Math.min;
function edge(i: Item, p: Point) {
  const c = cos(i.a), s = sin(i.a), dx = p.x - i.x, dy = p.y - i.y, k = dims(i);
  const u = c * dx + s * dy, v = c * dy - s * dx;
  const x = clamp(u, -k.l / 2, k.l / 2), y = clamp(v, -k.d / 2, k.d / 2);
  return { x, y, d: Math.hypot(u - x, v - y) };
}
export function target(world: World, m: Mover, h: House): Item | undefined {
  let best: Item | undefined, score = Infinity;
  for (const i of world.items) {
    if (i.wet || abs(i.z - m.z) > 1.25 || (world.truck.go && i.aboard) || apart(m, i) > 2.3) continue;
    const d = edge(i, m).d, ahead = ((i.x - m.x) * cos(m.face) + (i.y - m.y) * sin(m.face)) / max(.01, apart(m, i));
    if (d > REACH || ahead < -.25 || d - ahead * .34 >= score) continue;
    const { x,y } = edge(i,m), c = cos(i.a), s = sin(i.a);
    const grip = { x:i.x+c*x-s*y,y:i.y+s*x+c*y };
    if (housePanels(h,world.truck.x).some((p,n)=>world.panels[n]!==-1 && p.z1>m.z+STEP && p.z0<m.z+1.2 && crosses(m,grip,p))) continue;
    best = i; score = d - ahead * .34;
  }
  return best;
}

// Solver scratch. A disc has zero half-extents and uses radius instead.
type Shape = {
  b: Body; i?: Item; m?: Mover; panel: number; u: number; v: number; c: number; s: number;
  r: number; X: number; Y: number; top: number; inv: number; spin: number; contacts: number; last: number;
};
function shape(b: Body, u: number, v: number, top: number, mass: number, i?: Item, m?: Mover, panel = -1): Shape {
  const c = i ? cos(i.a) : 1, s = i ? sin(i.a) : 0, r = m ? RADIUS : 0, inv = mass ? 1 / mass : 0;
  return { b, u, v, top, c, s, r, inv, spin: i ? 3 * inv / (u*u + v*v) : 0, i, m, panel,
    X: r + abs(c)*u + abs(s)*v, Y: r + abs(s)*u + abs(c)*v, contacts: 0, last: -1 };
}
function box(i: Item) {
  const k = dims(i);
  return shape(i,k.l/2,k.d/2,i.z+k.h,k.mass,i);
}
const span = (a: Shape, x: number, y: number) => a.r + abs(a.c*x + a.s*y)*a.u + abs(a.c*y - a.s*x)*a.v;
type Contact = { a: Shape; b: Shape; x: number; y: number; depth: number; ra: number; rb: number; speed: number };
function contact(a: Shape, b: Shape): Contact | undefined {
  const dx = b.b.x - a.b.x, dy = b.b.y - a.b.y;
  if (abs(dx) >= a.X + b.X || abs(dy) >= a.Y + b.Y) return;
  let depth = Infinity, x = 0, y = 0;
  function axis(u: number, v: number) {
    const dot = dx*u + dy*v, d = span(a,u,v) + span(b,u,v) - abs(dot);
    if (d < depth) { depth = d; x = dot < 0 ? -u : u; y = dot < 0 ? -v : v; }
    return d > 0;
  }
  if (!a.r && (!axis(a.c,a.s) || !axis(-a.s,a.c))) return;
  if (!b.r && (!axis(b.c,b.s) || !axis(-b.s,b.c))) return;
  if (a.r || b.r) {
    const q = a.r ? b : a;
    const u = clamp(dx*q.c + dy*q.s,-q.u,q.u), v = clamp(dy*q.c - dx*q.s,-q.v,q.v);
    const X = dx - u*q.c + v*q.s, Y = dy - u*q.s - v*q.c, d = Math.hypot(X,Y);
    if (d > 1e-8 ? !axis(X/d,Y/d) : q.r && !axis(1,0)) return;
  }
  // Centre of the overlapping support faces, or the corner against the face.
  const t = dy*x - dx*y;
  function support(q: Shape, sign: number, base: number) {
    const u = q.c*x + q.s*y, v = q.c*y - q.s*x;
    return base + sign * ((abs(v) < .015 ? 0 : Math.sign(v)*q.v*u) - (abs(u) < .015 ? 0 : Math.sign(u)*q.u*v));
  }
  const A = span(a,-y,x), B = span(b,-y,x);
  const flat = (q: Shape) => !q.r && min(abs(q.c*x+q.s*y),abs(q.c*y-q.s*x)) < .015;
  const ra = !flat(a) ? support(a,1,0) : !flat(b) ? support(b,-1,t) : (max(-A,t-B)+min(A,t+B))/2;
  const rb = ra - t;
  const speed = (a.b.vx-b.b.vx)*x + (a.b.vy-b.b.vy)*y - ra*(a.i?.w ?? 0) + rb*(b.i?.w ?? 0);
  return { a,b,x,y,depth,ra,rb,speed };
}
export const overlaps = (a: Item, b: Item) => !!contact(box(a),box(b));
function solve(c: Contact, first: boolean) {
  const { a,b,x,y,ra,rb } = c, A = a.b, B = b.b;
  if (first) {
    const d = max(0,c.depth-.001)*.94/(a.inv+b.inv);
    A.x -= x*d*a.inv; A.y -= y*d*a.inv; B.x += x*d*b.inv; B.y += y*d*b.inv;
  }
  const v = (A.vx-B.vx)*x + (A.vy-B.vy)*y - ra*(a.i?.w ?? 0) + rb*(b.i?.w ?? 0);
  if (v <= 0) return;
  const j = v*(first && c.speed > 3 ? 1.17 : 1)/(a.inv+b.inv+ra*ra*a.spin+rb*rb*b.spin);
  A.vx -= j*x*a.inv; A.vy -= j*y*a.inv; B.vx += j*x*b.inv; B.vy += j*y*b.inv;
  if (a.i) a.i.w += ra*j*a.spin;
  if (b.i) b.i.w -= rb*j*b.spin;
}

function drop(m: Mover, hits: Hit[]) {
  if (m.hold) hits.push({ e:'drop', id:m.id, item:m.hold, x:m.x, y:m.y });
  m.hold = m.wind = 0;
}
function flat(m: Mover, hits: Hit[]) {
  if (m.flat) return;
  hits.push({ e:'flat', id:m.id, item:m.hold, x:m.x, y:m.y });
  drop(m,hits); m.flat = FLAT;
}
// Seconds without touching something before touching it again is another bump.
const BUMP = .22;
function hurt(i: Item, speed: number, hits: Hit[], e: 'thud' | 'fall' = 'thud', against = 0) {
  const bumps = i.bumps ??= {};
  if (e === 'thud' && bumps[against]) { bumps[against] = BUMP; return; }
  if (speed < .8) return;
  const k = spec(i);
  if (e === 'thud') bumps[against] = BUMP;
  hits.push({ e, speed, item:i.id, id:i.by, x:i.x, y:i.y });
  i.hp = max(0,i.hp - Math.round(max(0,speed-k.tough)*k.frail));
  if (k.name === 'wardrobe' && speed > 6) i.toppled = true;
}
function impact(w: World, h: House, c: Contact, hits: Hit[], predict: boolean) {
  const { a,b,speed } = c, i = a.i, m = a.m, n = b.panel, p = h.panels[n];
  const against = b.i?.id ?? -1-n;
  if (p && p.kind !== 'brick' && p.kind !== 'riser' && !(i?.bumps?.[against] || m?.rest)) {
    const momentum = speed * (i ? spec(i).mass : 2);
    const paper = w.mods.note === 'paper';
    const count = p.kind === 'window' ? +(speed >= 1.4) :
      p.kind === 'rail' ? momentum >= 15 ? 2 : +(momentum >= 6) : +(paper ? momentum >= 4 : momentum >= 32 && speed >= 4.5);
    if (count && !predict) {
      if (m) m.rest = .24;
      const broken = w.panels[n]+count >= (p.kind === 'rail' ? 2 : p.kind === 'plaster' && !paper ? 3 : 1);
      w.panels[n] = broken ? -1 : w.panels[n]+count;
      hits.push({ e:broken ? 'break' : 'crack', panel:n, x:a.b.x, y:a.b.y, id:i?.by ?? m!.id, item:i?.id ?? 0 });
      if (broken) { if (i) hurt(i,speed*.45,hits,'thud',against); return true; }
    }
  }
  if (i && !predict) {
    // The pin solver can briefly drive a corner faster than its carrier when closing a grip.
    const carrier = !b.inv && !i.boost && w.movers.find(m=>m.hold===i.id);
    hurt(i,carrier ? min(speed,SPEED*(.98-.032*spec(i).mass)*min(1,Math.hypot(carrier.dx,carrier.dy))) : speed,hits,'thud',against);
  }
  if (b.i && !predict && m?.hold!==b.i.id) hurt(b.i,speed,hits,'thud',i?.id ?? 1000+a.b.id);
  if (m && b.i && m.hold!==b.i.id && speed > 5 && spec(b.i).mass >= 5) flat(m,hits);
  if (m && b.m && speed > 4) {
    if (m.shove) drop(b.m,hits);
    if (b.m.shove) drop(m,hits);
  }
  return false;
}
// The normals on a broadside sofa point the same way. Look for the two opposing
// inner jamb faces, allowing for the separation introduced by the contact solver.
function frame(i:Item,w:World,fixed:Shape[]) {
  const q=box(i);
  const pad=i.stuck?.13:.04;
  q.X+=2*pad; q.Y+=2*pad; q.u+=pad; q.v+=pad;
  const touching=fixed.filter(p=>w.panels[p.panel]>=0 && p.top>i.z+STEP && p.b.z<q.top && contact(q,p));
  for (const a of touching) for (const b of touching) {
    if (a===b) continue;
    const x=b.b.x-a.b.x-a.u-b.u, y=b.b.y-a.b.y-a.v-b.v;
    if (x>=.68 && abs(a.b.y-b.b.y)<min(a.v,b.v) && a.b.x+a.u<i.x && b.b.x-b.u>i.x)
      return {a,b,x:a.b.x+a.u+x/2,y:a.b.y,vertical:true};
    if (y>=.68 && abs(a.b.x-b.b.x)<min(a.u,b.u) && a.b.y+a.v<i.y && b.b.y-b.v>i.y)
      return {a,b,x:a.b.x,y:a.b.y+a.v+y/2,vertical:false};
  }
}
function escape(i:Item,w:World,h:House,hands:Mover[],hits:Hit[]) {
  const fixed=walls(h,w), gap=frame(i,w,fixed);
  if (!gap) return;
  const {a,b,x,y,vertical}=gap;
  const sign=(vertical?y-i.y:x-i.x)>=0?1:-1, angle=vertical?sign*Math.PI/2:sign>0?0:Math.PI;
  const d=dims(i).l/2+.04+(vertical?max(a.v,b.v):max(a.u,b.u));
  const dx=x+cos(angle)*d-i.x, dy=y+sin(angle)*d-i.y, da=turn(2*(angle-i.a))/2;
  const probe={...i}, obstacles=fixed.filter(p=>p!==a && p!==b && w.panels[p.panel]!==-1);
  for (const j of w.items) if (j!==i && !j.wet) obstacles.push(box(j));
  for (const m of w.movers) if (!m.wet && !m.cab && !m.flat && !hands.includes(m)) obstacles.push(shape(m,0,0,m.z+1.2,4,undefined,m));
  const steps=Math.ceil((Math.hypot(dx,dy)+abs(da)*1.5)/.035);
  for (let j=1;j<=steps;j++) {
    probe.x=i.x+dx*j/steps; probe.y=i.y+dy*j/steps; probe.a=turn(i.a+da*j/steps);
    const q=box(probe);
    if (probe.x<q.X || probe.y<q.Y || probe.x>h.w-q.X || probe.y>h.h-q.Y ||
        obstacles.some(p=>p.top>i.z+(p.inv?0:STEP) && p.b.z<q.top && contact(q,p))) return;
  }
  i.x=probe.x; i.y=probe.y; i.a=probe.a;
  i.hp=max(0,i.hp-5); i.jam=i.stuck=i.tries=i.w=0;
  hits.push({e:'free',id:i.by,item:i.id,x:i.x,y:i.y});
  for (const q of hands) drop(q,hits);
  return angle;
}
function controls(w: World, h: House, read: (id:number)=>Control, dt: number, hits: Hit[], predict: boolean) {
  for (const m of w.movers) {
    const { dx,dy,grab,heave,turn:twist } = read(m.id);
    m.flat = max(0,m.flat-dt); m.lock = max(0,m.lock-dt); m.rest = max(0,m.rest-dt); m.shove = max(0,m.shove-dt);
    if (m.cab || m.wet || m.flat || (w.truck.go && m.aboard)) continue;
    if (dx || dy) {
      const a = Math.atan2(dy,dx);
      m.face = m.hold ? turn(m.face+clamp(turn(a-m.face),-8*dt,8*dt)) : a;
    }
    if (grab && !m.grab && w.pet?.by !== m.id) {
      if (m.hold) {
        const held = w.items.find(j=>j.id===m.hold);
        if (held && spec(held).small && !held.vz) held.z = max(heightAt(h,held.x,held.y,w.truck.x),held.z-.85);
        drop(m,hits);
      }
      else {
        const i = target(w,m,h);
        if (i) {
          const p = edge(i,m);
          m.hold = i.id; m.hx = p.x; m.hy = p.y; m.twist = turn(i.a-m.face);
          i.asleep = false; i.by = m.id;
          hits.push({ e:'grab', id:m.id, item:i.id, x:m.x,y:m.y });
        }
      }
    }
    const i = w.items.find(j=>j.id===m.hold);
    if (i && twist && m.turn !== twist) m.twist = turn(m.twist + twist*Math.PI/4);
    if (i && spec(i).small) {
      if (heave) m.wind = min(WIND,m.wind+dt);
      else if (m.wind) {
        const v = 3+4*m.wind/WIND;
        i.vx = v*cos(m.face); i.vy = v*sin(m.face); i.vz = 4.15; i.w = 4; i.by = m.id;
        for (const q of w.movers) if (q.hold===i.id) q.hold = q.wind = 0;
        hits.push({ e:'throw', id:m.id, item:i.id, x:i.x,y:i.y });
      }
    } else if (heave && !m.heave && !m.rest) {
      m.rest = .48; m.shove = i ? TOGETHER : .18;
      const hands = i ? w.movers.filter(q=>q.hold===i.id) : [m], n = hands.filter(q=>q.shove).length;
      hits.push({ e:'heave', id:m.id, item:i?.id ?? 0, x:m.x,y:m.y,n });
      if (i) {
        let a = dx || dy ? Math.atan2(dy,dx) : Math.atan2(i.y-m.y,i.x-m.x);
        i.by = m.id; i.boost = .24; delete i.bumps;
        if (!predict && i.stuck && (hands.length===1 ? ++i.tries>=2 : n===hands.length)) a = escape(i,w,h,hands,hits) ?? a;
        const v = i.stuck ? 0 : 5.6+2.4*(n-1);
        i.vx = cos(a)*v; i.vy = sin(a)*v;
        for (const q of hands) { q.vx = i.vx; q.vy = i.vy; }
      } else {
        m.vx = 9*cos(m.face); m.vy = 9*sin(m.face);
        if (w.truck.go && m.x >= w.truck.x-2 && abs(m.y-h.truck.y)<1.25) m.vz = 4.8;
      }
    }
    Object.assign(m,{ dx,dy,grab,heave,turn:twist });
  }
}
function walls(h: House,w: World) {
  return housePanels(h,w.truck.x).map((p,n)=>shape(body(0,(p.x0+p.x1)/2,(p.y0+p.y1)/2,p.z0),(p.x1-p.x0)/2,(p.y1-p.y0)/2,p.z1,0,undefined,undefined,n));
}

// Where whoever holds a light item alone stands, in the item's own frame: an arm's length back from their hands, and
// clear of it however they took hold or turned it. Any overlap and the item would shove them along for good.
function stand(m: Mover, q: Shape) {
  let x = m.hx-.45*cos(m.twist), y = m.hy+.45*sin(m.twist);
  const u = q.u+RADIUS+.02, v = q.v+RADIUS+.02;
  if (abs(x)<u && abs(y)<v) {
    // Out by the side their hands are on.
    if (q.u-abs(m.hx) < q.v-abs(m.hy)) x = m.hx<0 ? -u : u;
    else y = m.hy<0 ? -v : v;
  }
  return { x,y };
}
// A hand drives the velocity of its own attachment point. The lever arm lets the far end lag behind.
function pin(m: Mover, q: Shape, weld: boolean, hits: Hit[]) {
  const i = q.i!, c = q.c, s = q.s;
  let x = m.hx*c-m.hy*s, y = m.hx*s+m.hy*c;
  let dx = m.x-i.x-x, dy = m.y-i.y-y;
  const d = Math.hypot(dx,dy);
  if (d > GRIP+RADIUS+.1 || abs(i.z-m.z)>1.7) { drop(m,hits); return; }
  if (weld) {
    const p = stand(m,q);
    x = p.x*c-p.y*s; y = p.x*s+p.y*c;
    dx = m.x-i.x-x; dy = m.y-i.y-y;
    i.w = clamp(12*turn(m.face+m.twist-i.a),-7,7);
  } else {
    const f = 1-.44/max(.01,d);
    dx *= f; dy *= f;
  }
  const vx = m.vx-i.vx+i.w*y+clamp(dx*14,-5,5), vy = m.vy-i.vy-i.w*x+clamp(dy*14,-5,5);
  const spin = weld ? 0 : q.spin, inv = q.inv+.14;
  const torque = (x*vy-y*vx)/(inv+spin*(x*x+y*y));
  const jx = (vx+spin*y*torque)/inv, jy = (vy-spin*x*torque)/inv;
  i.vx += jx*q.inv; i.vy += jy*q.inv; i.w += torque*spin;
  m.vx -= jx*.14; m.vy -= jy*.14;
}
function vertical(w: World,h: House,q: Shape,dt: number,hits: Hit[],held: boolean,predict: boolean, geometry: ReturnType<typeof truck>) {
  const { bed,ramp } = geometry;
  const { b,i,m } = q, tail = w.truck.x;
  const g = groundAt(h,b.x,b.y), onRamp = inside(ramp,b.x,b.y) && b.x<tail, inBed = inside(bed,b.x,b.y);
  let z = w.truck.go && onRamp ? g?.z ?? 0 : heightAt(h,b.x,b.y,tail);
  let soft = '';
  if (i && !held && (b.vz<0 || (inBed && spec(i).small))) {
    for (const j of w.items) {
      if (j===i || j.wet || apart(b,j)>1.6) continue;
      const k = dims(j), top = j.z+k.h, stack = inBed && spec(i).small && !k.small && j.aboard;
      if (top<=z || (!stack && (!k.soft || b.z<top-.12)) || !contact(q,box(j))) continue;
      z = top; soft = k.name;
    }
  }
  if (held && i) z += spec(i).small ? .85 : .14;
  if (!b.vz && (b.z-z<=STEP || held && b.z-z<1.1 || onRamp && !w.truck.go || g?.z2!==undefined)) b.z = z;
  else {
    b.vz -= GRAVITY*dt; b.z += b.vz*dt;
    if (b.z<=z) {
      const v = -b.vz;
      b.z = z; b.vz = 0;
      if (v>1 && g?.kind!=='water') {
        if (i && !predict) hurt(i,soft==='mattress'?0:soft==='sofa'?v/2:v,hits,'fall');
        if (m && v>5 && !soft) flat(m,hits);
        if (v>3) b.vz = v*(soft==='mattress'?.43:.13);
      }
    }
  }
  if (g?.kind==='water' && !inBed && !onRamp && b.z<=g.z+.02 && h.slipway) {
    const o = (i ?? m)!;
    o.wet = i ? 3 : 2;
    if (m) drop(m,hits);
    if (i) for (const r of w.movers) if (r.hold===i.id) drop(r,hits);
    hits.push({ e:'splash', id:i?.by ?? b.id, item:i?.id ?? 0,x:b.x,y:b.y });
  }
  b.aboard = inBed && (i ? !w.movers.some(q=>q.hold===i.id) && (i.aboard || !i.vz && Math.hypot(b.vx,b.vy)<.55) : !b.vz);
}

function board(w:World,h:House,hits:Hit[]) {
  const {bed}=truck(h,w.truck.x);
  for (const m of w.movers) if (m.aboard && m.hold) {
    const i=w.items.find(i=>i.id===m.hold);
    drop(m,hits);
    if (!i || !spec(i).small) continue;
    const q=box(i);
    i.x=clamp(i.x,bed.x0+q.X,bed.x1-q.X); i.y=clamp(i.y,bed.y0+q.Y,bed.y1-q.Y);
    i.vx=i.vy=i.vz=i.w=0; i.z=BED; i.aboard=i.asleep=true;
    for (const j of w.items) if (j!==i && j.aboard && overlaps(i,j)) i.z=max(i.z,j.z+dims(j).h);
    for (const other of w.movers) if (other.hold===i.id) drop(other,hits);
  }
}
export function step(w: World,h: House,control: (id:number)=>Control,dt: number,predict=false): Hit[] {
  const hits: Hit[] = [], t = dt/2, tr = w.truck;
  controls(w,h,control,dt,hits,predict);
  if (tr.go) {
    board(w,h,hits);
    const move = dt*min(6,tr.go*1.25);
    tr.go += dt; tr.x += move;
    for (const b of [...w.items,...w.movers]) if (b.aboard || ('cab' in b && b.cab)) b.x += move;
  }
  const fixed = walls(h,w), hands = new Map<number,Mover[]>(), bodies: Shape[] = [];
  if (w.mods.neighbour>0) {
    const p = neighbour(h);
    fixed.push(shape(body(0,p.x,p.y,0),.31,.31,1.6,0,undefined,undefined,w.panels.length));
  }
  for (const b of [...w.movers,...w.items]) {
    if (b.wet) {
      b.wet = max(0,b.wet-dt);
      if (!b.wet && h.slipway) {
        b.x = h.slipway.x; b.y = h.slipway.y; b.z = heightAt(h,b.x,b.y);
        b.vx = b.vy = b.vz = 0;
        if ('hp' in b && !predict) b.hp = Math.round(b.hp*.4);
      }
      continue;
    }
    if ('cab' in b && b.cab || tr.go && b.aboard) continue;
    if ('kind' in b) {
      for (const n of Object.keys(b.bumps ?? {}).map(Number)) if ((b.bumps![n]!-=dt)<=0) delete b.bumps![n];
      b.boost = max(0,b.boost-dt);
      if (b.vx || b.vy || b.vz || b.w || hands.has(b.id) || b.aboard && spec(b).small ||
        (b.asleep && (abs(b.z-heightAt(h,b.x,b.y,tr.x))>.01 || groundAt(h,b.x,b.y)?.kind==='water' ||
          spec(b).wheels && (groundAt(h,b.x,b.y)?.z2!==undefined || inside(truck(h,tr.x).ramp,b.x,b.y))))) b.asleep = false;
      bodies.push(box(b));
    } else {
      if (b.hold) {
        const list = hands.get(b.hold) ?? [];
        list.push(b); hands.set(b.hold,list);
      }
      if (!b.flat) bodies.push(shape(b,0,0,b.z+1.2,4,undefined,b));
    }
  }
  const geometry = truck(h,tr.x), { bed,ramp } = geometry;
  for (let sub=0;sub<2;sub++) {
    for (const q of bodies) {
      const { b,m,i } = q;
      if (i?.asleep) continue;
      const g = groundAt(h,b.x,b.y), slick = w.mods.note==='mop' && g?.kind==='floor' || w.mods.note==='rain' && (g?.kind==='grass'||g?.kind==='road');
      if (m) {
        const j = m.hold && w.items.find(o=>o.id===m.hold);
        if (!(j ? j.boost : m.shove)) {
          let v = SPEED*(tr.go ? 1.32 : 1)/max(1,Math.hypot(m.dx,m.dy));
          if (j) v *= (.98-.032*spec(j).mass)*DRAG**max(0,need(j,w.movers.length)-(hands.get(j.id)?.length ?? 0));
          const k = min(1,t*(slick ? 3 : 36));
          m.vx += (m.dx*v-m.vx)*k; m.vy += (m.dy*v-m.vy)*k;
        }
      } else if (i && !i.vz && !i.boost) {
        const held = hands.has(i.id), wheels = spec(i).wheels && !held, onRamp = inside(ramp,i.x,i.y) && i.x<tr.x && !tr.go;
        const slope = g?.z2!==undefined, drag = held ? .6 : slick ? .65 : wheels ? slope || onRamp ? .26 : 2 : 8;
        i.vx *= 1-t*drag; i.vy *= 1-t*drag; i.w *= 1-t*(held ? 5 : 7);
        if (wheels && onRamp) i.vx -= t*GRAVITY*BED/RAMP;
        else if (wheels && slope) {
          const f = t*GRAVITY*(g.z-g.z2!);
          if (g.along==='x') i.vx += f/(g.x1-g.x0); else i.vy += f/(g.y1-g.y0);
        }
      }
    }
    for (const q of bodies) {
      const { i,b } = q;
      if (i?.asleep) continue;
      if (i) {
        const list = hands.get(i.id);
        if (list) for (const m of list) if (m.hold===i.id) pin(m,q,list.length===1 && spec(i).need===1,hits);
        i.w = clamp(i.w,-10,10); i.a = turn(i.a+i.w*t);
        q.c = cos(i.a); q.s = sin(i.a); q.X = span(q,1,0); q.Y = span(q,0,1);
      }
      b.x += clamp(b.vx,-14,14)*t; b.y += clamp(b.vy,-14,14)*t;
      const before = b.z;
      vertical(w,h,q,t,hits,!!i && (hands.get(i.id)?.length ?? 0)>=need(i,w.movers.length),predict,geometry);
      q.top += b.z-before;
    }
    const contacts: Contact[] = [];
    for (let j=0;j<bodies.length;j++) {
      const a = bodies[j];
      for (let k=j+1;k<bodies.length+(a.i?.asleep ? 0 : fixed.length);k++) {
        const b = bodies[k] ?? fixed[k-bodies.length];
        if (a.i?.asleep && (b.i?.asleep || !b.inv) || abs(a.b.x-b.b.x)>=a.X+b.X || abs(a.b.y-b.b.y)>=a.Y+b.Y) continue;
        if (b.inv) {
          if (a.top<=b.b.z || b.top<=a.b.z) continue;
          if (b.i && inside(bed,b.b.x,b.b.y) && (!a.i || spec(a.i).small!==spec(b.i).small)) continue;
          if (a.i && inside(bed,a.b.x,a.b.y) && b.i && spec(a.i).small!==spec(b.i).small) continue;
        } else if (w.panels[b.panel]<0 || b.top<=a.b.z+STEP || b.b.z>=a.top) continue;
        const c = contact(a,b);
        if (!c || impact(w,h,c,hits,predict)) continue;
        if (a.i) {
          a.i.asleep = false;
          if (!b.inv && a.last!==b.panel) { a.contacts++; a.last=b.panel; }
        }
        if (b.i) b.i.asleep = false;
        contacts.push(c);
      }
    }
    for (let pass=0;pass<4;pass++) for (const c of contacts) solve(c,pass===0);
    for (const q of bodies) {
      const { b,i } = q;
      if (i?.asleep) continue;
      b.x = clamp(b.x,q.X,h.w-q.X); b.y = clamp(b.y,q.Y,h.h-q.Y);
      if (!i) continue;
      const list = hands.get(i.id), v = Math.hypot(i.vx,i.vy);
      if (list && (q.contacts || i.jam) && list.some(m=>m.dx||m.dy) && frame(i,w,fixed)) {
        if (!i.jam || Math.hypot(i.x-i.jx,i.y-i.jy)>(i.stuck ? .3 : .1)) {
          i.jx = i.x; i.jy = i.y;
          if (!i.boost) i.jam = i.stuck = i.tries = 0;
        }
        i.jam += t;
        if (i.jam>=.5) {
          if (!i.stuck) hits.push({ e:'stuck',item:i.id,id:i.by,x:i.x,y:i.y });
          i.stuck += t;
        }
      } else if (!i.boost && (!list || Math.hypot(i.x-i.jx,i.y-i.jy)>(i.stuck?.3:.1))) i.jam = i.stuck = i.tries = 0;
      if (!list && !i.vz && v+abs(i.w)<.035) {
        if ((i.quiet+=t)>.25) { i.asleep = true; i.quiet = .25; i.vx = i.vy = i.w = 0; }
      } else i.quiet = 0;
    }
  }
  if (tr.go) board(w,h,hits);
  return hits;
}
export function neighbour(h: House) {
  const path = h.ground.findLast(g=>g.kind==='path');
  return path ? { x:(path.x0+path.x1)/2,y:(path.y0+path.y1)/2 } : { x:h.truck.x-3,y:h.truck.y };
}

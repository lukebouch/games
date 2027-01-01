import './music.ts';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { read } from './input.ts';
import { crosses, heightAt, inside, housePanels, truck, LENGTH, WIDTH, type House } from './house.ts';
import { HOUSES } from './houses/index.ts';
import { HOUSE_NAMES } from './houses/names.ts';
import { dims, kindOf, spec, SHOWPIECES, type ItemKind } from './items.ts';
import { decision, think } from './robot.ts';
import { thinkPet } from './pets.ts';
import { bill, cargo, pay, value, tally } from './bill.ts';
import { journal } from './journal.ts';
import { TICK } from '../../shared/protocol.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { pick, shuffle, tidy } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { countIn, endMusic, NotTwice, shift } from '../../kit/match/music.ts';
import { Inbox, edges } from '../../kit/net/inbox.ts';

import { Latest, Tallies, xy } from '../../kit/match/diary.ts';

const last = new NotTwice(), records = new WeakMap<object,number[]>();
// Free rectangles may overlap one another. Cut the chosen footprint out of every one.
export function pack(items:P.Item[]) {
  type Slot={ x:number; y:number; l:number; d:number };
  const pieces=items.filter(i=>!spec(i).small).map(dims).sort((a,b)=>b.l*b.d-a.l*a.d);
  const layout:Slot[]=[];
  let slots:Slot[]=[{x:0,y:0,l:LENGTH,d:WIDTH}];
  const eps=1e-8;
  for (const piece of pieces) {
    let best:Slot|undefined, score=Infinity;
    for (const r of slots) for (const swap of [false,true]) {
      const l=swap?piece.d:piece.l, d=swap?piece.l:piece.d;
      const a=r.l-l, b=r.d-d, cost=Math.min(a,b)*10+Math.max(a,b);
      if (a>=-eps && b>=-eps && cost<score) { score=cost; best={x:r.x,y:r.y,l,d}; }
    }
    if (!best) return;
    layout.push(best);
    const {x,y,l,d}=best, next:Slot[]=[];
    for (const r of slots) {
      const X=r.x+r.l, Y=r.y+r.d;
      if (X<=x+eps || Y<=y+eps || r.x>=x+l-eps || r.y>=y+d-eps) { next.push(r); continue; }
      if (r.x<x-eps) next.push({...r,l:x-r.x});
      if (r.y<y-eps) next.push({...r,d:y-r.y});
      if (X>x+l+eps) next.push({...r,x:x+l,l:X-x-l});
      if (Y>y+d+eps) next.push({...r,y:y+d,d:Y-y-d});
    }
    slots=next.filter((r,j)=>!next.some((q,k)=>j!==k && r.x>=q.x && r.y>=q.y && r.x+r.l<=q.x+q.l && r.y+r.d<=q.y+q.d &&
      (k<j || q.l>r.l || q.d>r.d)));
  }
  return layout;
}
export function deal(h: House, crew: number, note: G.Note|null) {
  const count = Math.min(28,6+3*crew), small = Math.ceil(count/3), shows = Math.ceil(crew/2);
  let best:P.Item[] = [];
  // On full jobs, a wide piece early in the deal can use up the last square metre.
  // Retry with different furniture, never with a larger bed or a duplicate over the limit.
  for (let attempt=0;attempt<24;attempt++) {
    const items:P.Item[] = [], spots = shuffle([...h.spots]), used = new Map<ItemKind,number>();
    let area = LENGTH*WIDTH;
    function add(accept:(kind:ItemKind)=>boolean) {
      for (const spot of spots) {
        const { x,y,a } = spot;
        const names = shuffle(spot.for.filter(accept)).sort((a,b)=>(used.get(a)??0)-(used.get(b)??0));
        for (const name of names) {
          const copies = used.get(name) ?? 0;
          if (copies >= (name==='box'?3:2)) continue;
          const i = P.newItem(items.length+1,kindOf(name),x,y,heightAt(h,x,y),a), k=spec(i);
          const cost=k.small ? 0 : k.l*k.d;
          if (cost>area || items.some(j=>P.overlaps(i,j))) continue;
          items.push(i); area-=cost; used.set(name,copies+1); spots.splice(spots.indexOf(spot),1);
          return true;
        }
      }
      return false;
    }
    // Keep mixed spots available for the clock and chairs on larger jobs.
    const shelf = (spot: House['spots'][number])=>spot.for.every(name=>spec({kind:kindOf(name)}).small);
    spots.sort((a,b)=>+shelf(b)-+shelf(a));
    if (note==='vase') add(k=>k==='vase');
    add(k=>k==='gnome');
    if (note==='collector') add(k=>k==='gnome');
    while (items.length<small && add(k=>spec({kind:kindOf(k)}).small && k!=='gnome')) { /* shelf */ }
    const compact=attempt>=4;
    add(k=>k==='sofa' || !compact && k==='mattress');
    const clocks = Math.max(0,count-small-16);
    for (let j=0;j<shows;j++) add(k=>j<clocks || compact && j<2 ? k==='clock' : compact ? k==='tv' : SHOWPIECES.includes(k));
    add(k=>k==='chair' || k==='lamp');
    const ordinary = (k:ItemKind)=>!SHOWPIECES.includes(k) && !spec({kind:kindOf(k)}).small;
    if (compact) {
      // Use the narrowest pieces first when the wide ones leave unusable strips.
      for (const name of ['lamp','chair','rug','fridge','mirror','wardrobe','table']) {
        while (items.length<count && add(k=>k===name)) { /* pairs */ }
      }
    }
    while (items.length<count && add(ordinary)) { /* furniture */ }
    if (items.length>best.length && pack(items)) best=items;
    if (best.length===count || best.length===h.spots.length) break;
  }
  return best;
}
/** Deals a job. A pair of houses is two jobs, each sure to fit its half of the truck. */
export function furnish(h: House, crew: number, note: G.Note|null) {
  const { second } = h;
  if (second === undefined) return deal(h,crew,note);
  const here = deal({ ...h,spots:h.spots.filter(s=>s.x<second) },Math.ceil(crew/2),note);
  // Grandma has only the one vase.
  const there = deal({ ...h,spots:h.spots.filter(s=>s.x>=second) },Math.floor(crew/2),note==='vase' ? null : note);
  return [...here,...there].map((i,n)=>({ ...i,id:n+1 }));
}

export class MovingDayMatch implements GameMatch<G.View,G.Own,G.Input> {
  phase = new Phases<G.Phase>('ready',G.READY);
  time=0;
  result:string|null=null;
  seats:Seats<P.Mover>;
  world:P.World;
  house:number;
  invoice:G.Invoice|null=null;
  private ctx:ServerContext<G.Settings>;
  private inbox=new Map<P.Mover,Inbox<P.Control>>();
  private events=new Events<G.Event>();
  private diary:ReturnType<typeof journal>;
  private stats=new Tallies(tally);
  private plans=new Latest();
  private roster=new Map<number,G.Invoice['crew'][number]>();
  private departing=new Set<number>();
  private damage=0;
  private pet:G.PetStatus='loose';
  private keys=false;
  private driver=0;
  private countdown=0;
  private seconds=0;
  private prices=new Map<number,{ amount:number; due:number }>();
  private unloading=new Map<number,{due:number; amount:number}>();

  constructor(ctx:ServerContext<G.Settings>) {
    this.ctx=ctx;
    const s=ctx.settings;
    const house=s.house<0 ? last.pick(ctx,HOUSE_NAMES.length) : last.note(ctx,s.house);
    const people=ctx.players().filter(p=>p.connected).length;
    const robots=s.robots<0 ? 3-people : s.robots;
    // Settled here for the whole match, whoever comes and goes.
    this.house=house+(people+Math.max(0,robots)>G.CREW ? HOUSE_NAMES.length : 0);
    const h=HOUSES[this.house];
    this.seats=new Seats(ctx,(id,color)=>{
      const { x,y }=h.starts[this.seats.list.length%h.starts.length];
      const m=P.newMover(id,color,x,y,heightAt(h,x,y));
      this.inbox.set(m,new Inbox(P.IDLE,edges<P.Control>('grab','heave','turn')));
      return m;
    },G.NAMES,G.MOST);
    this.seats.addPeople();
    this.seats.staff(robots);
    this.remember();
    const note=s.notes===1 ? pick(G.noteNames) : G.noteNames.find(k=>G.NOTES[k].id===s.notes) ?? null;
    const items=furnish(h,this.seats.list.length,note), { x,y,z }=items.find(i=>spec(i).soft) ?? items[0];
    this.world={
      movers:this.seats.list,items,panels:housePanels(h).map(()=>0),truck:{x:h.truck.x,go:0},
      mods:{ note,vase:note==='vase'?items[0].id:0,neighbour:0 },
      pet:{ kind:h.pet,x,y,z,vx:0,vy:0,face:0,mood:'sleep',by:0,timer:0,hold:0 },
    };
    this.diary=journal(this,s,this.house);
    countIn(ctx,G.READY,'haul');
  }
  private box(id:number) { const m=this.seats.find(id); return m && this.inbox.get(m); }
  input(id:number,{seq,...k}:G.Input) { this.box(id)?.push(seq,k); }
  private remember() {
    for (const {id,color} of this.seats.list) this.roster.set(id,{id,color,name:this.seats.name(id) || this.roster.get(id)?.name || String(id)});
  }
  private hand(m:P.Mover,from:number) {
    if (this.world.pet?.by===from) this.world.pet.by=m.id;
    if (this.driver===from) {
      if (this.phase.is('play')) this.exit(m); else this.driver=m.id;
    }
  }
  join(id:number,color:number) {
    if (!this.seats.find(id)) this.seats.newcomer(id,color,bots=>bots[0],(m,from)=>this.hand(m,from));
    this.remember();
    this.box(id)?.reset(); this.diary.write('join',{id,name:this.seats.name(id)});
  }
  leave(id:number) {
    this.box(id)?.reset(); this.diary.write('leave',{id});
    if (this.driver===id && this.phase.is('play')) this.exit(this.seats.find(id)!);
  }
  remove(id:number) {
    const m=this.seats.find(id);
    if (!m) return;
    this.box(id)?.reset();
    if (this.ctx.settings.robots) this.seats.vacate(m,(s,from)=>this.hand(s,from));
    else {
      if (this.driver===id) this.exit(m);
      if (this.world.pet?.by===id) this.world.pet.by=0;
      this.inbox.delete(m); this.seats.drop(m); this.world.movers=this.seats.list;
    }
    this.remember();
    this.diary.write('remove',{id});
  }
  private tell(e:G.Event) {
    this.events.add(e);
    if (e.e!=='thud' || e.speed>3) this.diary.write('event',tidy(e));
  }
  private exit(m:P.Mover,puller?:P.Mover) {
    const h=HOUSES[this.house], w=this.world, {door}=truck(h,w.truck.x);
    const side=puller && puller.x<door.x ? 1 : -1;
    // The cab backs onto the edge of the lot. Try both diagonals, then farther down the road.
    const spots=puller ? [] : [{x:door.x,y:door.y+.55}];
    for (const sign of [side,-side]) for (const dy of [.85,1.35,.66]) {
      spots.push({x:door.x+sign*Math.sqrt(1.5**2-dy**2),y:door.y+dy});
    }
    for (let x=door.x-1.6;x>P.RADIUS;x-=.5) spots.push({x,y:door.y+.6});
    const walls=housePanels(h,w.truck.x);
    const p=spots.find(q=>q.x>=P.RADIUS && q.x<=h.w-P.RADIUS && q.y<=h.h-P.RADIUS &&
      !walls.some((r,n)=>w.panels[n]!==-1 && crosses(q,q,r,P.RADIUS)) &&
      w.movers.every(o=>o===m || P.apart(o,q)>=2*P.RADIUS))!;
    m.cab=false; m.x=p.x; m.y=p.y; m.z=heightAt(h,p.x,p.y,w.truck.x);
    if (puller) { m.lock=G.LOCKOUT; m.flat=.6; }
    this.driver=this.countdown=0;
    this.tell({e:'eject',id:m.id});
  }
  private cab(m:P.Mover,k:P.Control,h:House) {
    if (!this.phase.is('play') || !this.keys || m.hold || !this.driver && m.lock || m.flat || m.wet || this.world.pet?.by===m.id) return;
    const {door}=truck(h);
    if (!m.cab && P.apart(m,door)>G.CAB_REACH) return;
    if (k.grab && !m.grab) {
      if (this.driver) this.exit(this.seats.find(this.driver)!,this.driver===m.id ? undefined : m);
      else {
        m.cab=true; m.x=door.x; m.y=h.truck.y; m.z=.9; m.vx=m.vy=m.vz=0;
        this.driver=m.id; this.countdown=G.DRIVE;
        this.tell({e:'drive',id:m.id});
      }
      m.grab=true;
    } else if (m.cab) m.grab=k.grab;
  }
  private price(p:P.Item|P.Hit,amount:number,label:string) {
    if (amount) this.tell({e:'price',amount,label,x:p.x,y:p.y});
  }
  private event(e:G.Event,h:House) {
    this.tell(e);
    if (e.e==='pet' && (e.action==='saved'||e.action==='lost')) {
      this.pet=e.action;
      if (e.action==='saved') this.stats.of(e.id).pets++;
      this.tell({e:'price',x:e.x,y:e.y,amount:e.action==='saved'?G.PET_PAY:-G.PET_PAY,label:h.pet});
    }
    if (e.e==='flat') this.stats.of(e.id).flat++;
    if ((e.e==='thud'||e.e==='fall') && e.speed>G.NOISE && this.world.mods.note==='sleeper' && !this.world.mods.neighbour) {
      this.world.mods.neighbour=G.NEIGHBOUR;
      this.tell({e:'neighbour',...P.neighbour(h)});
    }
    if (e.e!=='break' && e.e!=='crack' && e.e!=='free') return;
    const kind='panel' in e?h.panels[e.panel].kind:'frame', s=this.stats.of(e.id);
    if (e.e==='break') { s.breaks++; if (kind==='plaster') s.holes++; if (kind==='window') s.windows++; }
    const cost=kind==='frame'?G.COST.frame:kind==='window'?G.COST.window:kind==='rail'?(e.e==='break'?G.COST.rail:0):
      (e.e==='break'?G.COST.hole:G.COST.crack)*(this.world.mods.note==='paper'?.5:1);
    this.damage+=cost; this.price(e,-cost,kind);
  }
  tick() {
    const p=this.phase, up=p.tick();
    this.time+=TICK;
    if (p.is('ready')) { if (up) p.enter('play',this.ctx.settings.time*60); return; }
    if (p.is('over')) {
      if (up) {
        const b=this.invoice!;
        this.result='★'.repeat(b.stars)+'☆'.repeat(5-b.stars)+' '+G.money(b.total)+': “'+b.review+'”';
        this.diary.end({result:this.result,invoice:b,stats:Object.fromEntries(this.stats)});
      }
      return;
    }
    const h=HOUSES[this.house], w=this.world, controls=new Map<number,P.Control>();
    w.mods.neighbour=Math.max(0,w.mods.neighbour-TICK);
    for (const m of w.movers) {
      const k=this.inbox.get(m)!.next();
      if (this.seats.connected(m.id)) this.cab(m,k,h);
      else {
        const bot=think(w,h,m.id,p.is('away')?0:p.left,TICK,id=>this.seats.connected(id));
        const plan=decision(m,w,bot);
        if (this.plans.changed(m.id,plan)) this.diary.write('robot',{id:m.id,plan});
        controls.set(m.id,bot);
      }
      if (!controls.has(m.id)) controls.set(m.id,k);
      const i=w.items.find(i=>i.id===m.hold);
      if (i) this.stats.of(m.id).weight+=spec(i).mass*Math.hypot(i.vx,i.vy)*TICK;
    }
    const old=w.items.map(i=>value(w,i)), aboard=w.items.map(i=>i.aboard);
    const hits=P.step(w,h,id=>controls.get(id)!,TICK);
    for (const e of [...hits,...thinkPet(w,h,hits,TICK)]) this.event(e,h);
    for (const s of this.stats.values()) s.delivered=0;
    w.items.forEach((i,n)=>{
      const now=value(w,i), loss=old[n]-now, s=this.stats.of(i.by);
      if (i.aboard) s.delivered+=now;
      if (loss) {
        s.loss+=loss;
        const pending=this.prices.get(i.id) ?? {amount:0,due:this.time+.1};
        pending.amount-=loss; this.prices.set(i.id,pending);
      }
      const pending=this.prices.get(i.id);
      if (pending && (pending.due<=this.time || up)) { this.price(i,pending.amount,spec(i).name); this.prices.delete(i.id); }
      if (aboard[n] && !i.aboard) this.unloading.set(i.id,{due:this.time+1,amount:now});
      if (!aboard[n] && i.aboard && !this.unloading.delete(i.id)) this.price(i,now,spec(i).name);
      const unloading=this.unloading.get(i.id);
      if (unloading && (unloading.due<=this.time || up && p.is('away'))) {
        this.price(i,-unloading.amount,spec(i).name); this.unloading.delete(i.id);
      }
    });
    const {loaded,worth}=cargo(w);
    if (Math.round(this.time/TICK)%60===0) this.diary.write('at',{phase:p.name,loaded,damage:this.damage,
      movers:w.movers.map(m=>({id:m.id,at:xy(m),hold:m.hold,robot:!this.seats.connected(m.id)}))});
    if (p.is('play')) {
      if (!this.keys && (loaded>=worth*G.KEY_SHARE || p.left<=G.KEY_TIME)) { this.keys=true; this.tell({e:'keys',id:0}); }
      if (p.left<=G.HURRY) shift(this.ctx,'scramble',['haul']);
      if (!up && !(this.driver && (this.countdown-=TICK)<=0) && !(loaded===worth && w.movers.every(m=>m.cab||m.aboard))) return;
      this.seconds=p.left; this.countdown=0; w.truck.go=TICK;
      if (this.driver) this.stats.of(this.driver).drove++;
      this.departing=new Set(w.movers.map(m=>m.id));
      if (w.pet && inside(truck(h,w.truck.x).bed,w.pet.x,w.pet.y)) for (const e of thinkPet(w,h,[],0)) this.event(e,h);
      this.tell({e:'away',id:this.driver}); p.enter('away',G.AWAY); shift(this.ctx,'scramble',['haul']); return;
    }
    if (!up) return;
    const scores=records.get(this.ctx.music) ?? [], best=scores[this.house] ?? null;
    this.remember();
    this.invoice=bill(w,this.damage,this.pet,this.seconds,best,this.stats,[...this.roster.values()],this.departing);
    scores[this.house]=Math.max(best ?? -Infinity,this.invoice.total); records.set(this.ctx.music,scores);
    p.enter('over',G.OVER); endMusic(this.ctx,'champ');
  }
  journal() { return this.diary.text(); }
  journalPage(from?:number) { return this.diary.page(from); }
  monitor() {
    return {facts:{House:HOUSES[this.house].name,Phase:this.phase.name,Loaded:cargo(this.world).loaded,Damage:this.damage},
      players:this.seats.list.map(m=>({id:m.id,name:this.seats.name(m.id),stats:{Delivered:this.stats.of(m.id).delivered,Flattened:this.stats.of(m.id).flat}}))};
  }
  viewFor(id:number):G.Own { return {ack:this.box(id)?.ack ?? 0}; }
  view():G.View {
    const {name:phase,left}=this.phase, w=this.world, {worth,loaded,total,damage}=pay(w,this.damage,this.pet,this.seconds);
    const world={movers:w.movers.map(m=>tidy(m)),items:w.items.map(({bumps:_,...i})=>tidy(i)),pet:w.pet && tidy(w.pet),panels:w.panels.slice(),mods:tidy(w.mods),truck:tidy(w.truck)};
    return {time:this.time,clock:this.ctx.music.now(),phase,left,house:this.house,world,events:this.events.take(),
      worth,loaded,total:this.invoice?.total ?? total,damage,pet:this.pet,keys:this.keys,driver:this.driver,countdown:this.countdown,invoice:this.invoice};
  }
}
export const movingDay=G.GAME.server({input:read,start:ctx=>new MovingDayMatch(ctx)});

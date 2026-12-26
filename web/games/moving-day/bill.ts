import { spec } from './items.ts';
import type { Item, World } from './physics.ts';
import * as G from './rules.ts';

export const tally = () => ({ weight:0, loss:0, breaks:0, holes:0, windows:0, flat:0, pets:0, drove:0, delivered:0 });
export type Tallies = Map<number,ReturnType<typeof tally>>;
export const worthOf = (w: World,i: Item) => i.id===w.mods.vase ? G.VASE : spec(i).worth;
export const value = (w: World,i: Item) => Math.round(worthOf(w,i)*Math.max(i.hp/100,G.WRECK));
export function cargo(w: World) {
  let worth=0, loaded=0, goods=0;
  for (const i of w.items) {
    const n=worthOf(w,i);
    worth+=n;
    if (i.aboard) { loaded+=n; goods+=value(w,i); }
  }
  return { worth,loaded,goods };
}
function awards(roster: G.Invoice["crew"],t: Tallies,left: number[]) {
  const out:G.Invoice['awards']=[];
  const crew=roster.map(({id})=>({ id,...t.get(id) ?? tally(), left:+left.includes(id) }));
  function give(title:string, key:Exclude<keyof typeof crew[number],'id'>) {
    const best=crew.sort((a,b)=>b[key]-a[key])[0];
    if (best?.[key]) { out.push({ id:best.id,title }); crew.shift(); }
  }
  give('Interior Decorator','holes'); give('Pet Person','pets'); give('Doormat','flat');
  give('Getaway Driver','drove'); give('Window Shopper','windows'); give('Human Wrecking Ball','breaks');
  give('Butterfingers','loss'); give('Heavy Lifter','weight'); give('Left Behind','left'); give('Employee of the Month','delivered');
  return out;
}
function review(w:World,pet:G.PetStatus,left:number[],damage:number,loaded:number,worth:number,stats:Tallies) {
  const has=(name:string,f:(i:Item)=>boolean)=>w.items.some(i=>spec(i).name===name && f(i));
  const all=[...stats.values()], wreck=(i:Item)=>!i.hp;
  if (w.mods.vase && w.items.some(i=>i.id===w.mods.vase && !i.hp)) return 'Grandma had that in one piece.';
  if (pet==='lost' && has('fishbowl',i=>i.aboard)) return 'They brought the wrong pet.';
  if (pet==='lost') return 'Still putting up posters.';
  if (pet==='saved' && !loaded) return 'An expensive pet taxi.';
  if (has('fishbowl',wreck)) return 'The fish came in a mug.';
  if (has('piano',wreck)) return 'All eighty-eight keys. In a bag.';
  if (has('mirror',wreck)) return 'See you in seven years.';
  if (has('clock',wreck)) return 'It still says moving day.';
  if (has('tv',wreck)) return 'The picture is mostly cracks.';
  if (has('vase',wreck)) return 'I counted six handles.';
  if (has('wardrobe',i=>i.toppled)) return 'The wardrobe is a chest now.';
  if (all.some(t=>t.holes>=2)) return 'Open plan was never discussed.';
  if (all.some(t=>t.holes)) return 'They left through the wall.';
  if (all.some(t=>t.windows>=2)) return 'A lovely cross breeze.';
  if (all.some(t=>t.windows)) return 'The window was closed.';
  if (all.some(t=>t.flat>=2)) return 'Same mover under it both times.';
  if (left.length===w.movers.length) return 'Who was driving?';
  if (left.length>1) return 'I gave them bus fare.';
  if (left.length) return 'One is still in the drive.';
  if (!loaded) return 'Where’s my stuff?';
  if (has('bath',i=>i.aboard) && !has('chair',i=>i.aboard)) return 'We sat in the bath.';
  if (has('gnome',i=>i.aboard) && loaded<worth*.3) return 'The gnome seems settled.';
  if (damage) return 'The repairs start Monday.';
  if (loaded<worth*.5) return 'Are they coming back?';
  if (loaded<worth) return 'We’ll get the rest on Sunday.';
  if (w.items.some(i=>i.hp<100)) return 'That side can face the wall.';
  if (pet==='saved') return 'Even the pet is unpacked.';
  return 'Nothing to report. Quite nice.';
}
export function pay(w:World,damage:number,pet:G.PetStatus,seconds=0,leftBehind:number[]=[]) {
  const { worth,loaded,goods }=cargo(w);
  const charged=Math.min(damage,G.HOUSE_CAP*worth);
  const speed=loaded>=worth*G.SPEED_SHARE ? Math.round(seconds*G.SPEED_PAY*worth*(w.mods.note==='tip'?2:1)) : 0;
  const gnomes=w.items.filter(i=>spec(i).name==='gnome');
  const lines=[{ label:'Goods delivered',amount:goods },{ label:'Speed',amount:speed }];
  if (w.mods.note==='collector') lines.push({ label:'Collector',amount:gnomes.length && gnomes.every(i=>i.aboard)?G.GNOME_BONUS:0 });
  lines.push({ label:'The house',amount:-charged },
    { label:'Pet',amount:pet==='saved'?G.PET_PAY:pet==='lost'?-G.PET_PAY:0 },
    { label:'Crew left behind',amount:-G.LEFT_COST*leftBehind.filter(id=>id>0).length });
  return { lines,worth,loaded,damage:charged,total:lines.reduce((n,l)=>n+l.amount,0) };
}
export function bill(w:World,damage:number,pet:G.PetStatus,seconds:number,best:number|null,stats:Tallies=new Map(),
  crew:G.Invoice['crew']=w.movers.map(({id,color})=>({id,color,name:String(id)})), departing?:Set<number>):G.Invoice {
  const leftBehind=w.movers.filter(m=>(!departing || departing.has(m.id)) && !m.aboard && !m.cab).map(m=>m.id);
  const { lines,worth,loaded,total }=pay(w,damage,pet,seconds,leftBehind);
  const stars=1+G.STARS.filter(s=>total>=s*worth).length;
  return { lines,total,worth,stars,review:review(w,pet,leftBehind,damage,loaded,worth,stats),
    record:best!==null && total>best,crew,awards:awards(crew,stats,leftBehind),leftBehind };
}

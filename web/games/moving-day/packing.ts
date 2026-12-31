import { clipboardStrip } from './camera.ts';
import { value, worthOf } from './bill.ts';
import { groundAt, inside, truck, type House, type Point } from './house.ts';
import { need, spec } from './items.ts';
import type { Item, World } from './physics.ts';

/** Sort by undamaged worth so dropping a heavy piece doesn't move its row under a finger. */
export const packingOrder = (w: World) =>
  w.items.filter(i => !i.aboard).sort((a,b) => worthOf(w,b) - worthOf(w,a) || a.id - b.id);

export function location(h: House, i: Item) {
  if (i.wet) return 'In the water';
  const { x, y } = i;
  const ground = groundAt(h,x,y);
  if (ground?.kind === 'road') {
    const { ramp, bed } = truck(h);
    return inside(ramp,x,y) ? 'Truck ramp' : inside(bed,x,y) ? 'In the truck' : 'Street';
  }
  const where = ground?.kind === 'stairs' ? 'Stairs' : h.rooms.find(r => inside(r.at,x,y))?.name ?? 'Outside';
  return h.second === undefined ? where : (x<h.second ? 'Left · ' : 'Right · ') + where;
}

export function pieceName(w: World, i: Item) {
  const kind = spec(i).name;
  return i.id === w.mods.vase ? 'Grandma’s vase' : kind === 'tv' ? 'TV' : kind[0].toUpperCase()+kind.slice(1);
}

export function entry(h: House, w: World, i: Item) {
  const hands = need(i,w.movers.length);
  const status = i.stuck ? 'Stuck' : w.movers.some(m => m.hold === i.id) ? 'In hand' :
    hands === 1 ? '1 mover' : hands + ' movers';
  return { name:pieceName(w,i), status, room:location(h,i), price:value(w,i) };
}

/** Leave space for the marker, the bar and the controls. Point out along the ray from the centre. */
export function pointer(p: Point, width: number, height: number, bar = 0) {
  // The compact clipboard covers just the left corner. Let a marker sit higher on its right.
  const paper = (width>=900 && height>=420) || p.x<285 ? clipboardStrip(width,height) : 0;
  const bottom = Math.max(height/2+2, height-66);
  const top = Math.min(bottom-2, Math.max(66,bar+paper+40));
  const cx = width/2, cy = (top+bottom)/2;
  const x = p.x-cx, y = p.y-cy;
  const scale = Math.min(1, Math.max(1,cx-78)/Math.abs(x), (bottom-cy)/Math.abs(y));
  const arrow = scale===1 ? '' : '→↘↓↙←↖↑↗'[(Math.round(Math.atan2(y,x)*4/Math.PI)+8)%8];
  return { x:cx+x*scale, y:cy+y*scale, arrow };
}

import type { Point } from './house.ts';

export type Space = { x: number; half: number; top: number; bottom: number };

/** The label hangs above a point, except for grips below it. Reserve its padded box. */
export function reserve(busy: Space[], p: Point, half: number, tall: number, kind:'mine'|'name'|'above'|'below') {
  const down = kind === 'below';
  let y = p.y + (down ? tall : 0);
  // All anchors are bottom centre. Each pass clears at least one obstacle.
  for (let i=0;i<busy.length;i++) {
    const hit = busy.find(q=>Math.abs(q.x-p.x)<half+q.half && y>q.top && y-tall<q.bottom);
    if (!hit) break;
    y = down ? hit.bottom+tall+1 : hit.top-1;
  }
  // A name several rows away looks like it belongs to another mover. Leave the
  // space free for grips and warnings. The local mover always gets first choice.
  if (kind==='name' && p.y-y>tall+2) return null;
  busy.push({x:p.x,half,top:y-tall,bottom:y});
  return y;
}

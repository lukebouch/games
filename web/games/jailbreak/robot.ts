import * as I from './items.ts';
import * as L from './level.ts';
import * as P from './physics.ts';
import type { Inmate } from './rules.ts';

export type Sight = { inv: readonly I.Slot[]; crops: readonly number[]; way: (from: L.Spot, to: L.Spot) => L.Spot };
const TRADER = L.NPCS.findIndex(n => n.id === 'trader');
const { offers: OFFERS } = I.SHOPS.trader;

/**
 * What a robot inmate does this tick. Also plays for anyone whose connection is down.
 * Robots farm wheat with the hoe, and sell it to the Trader when they have a lot.
 */
export function think(me: Inmate, s: Sight): P.Control {
  if (me.dead) return P.IDLE;
  const hoe = s.inv.findIndex(x => x && x[0] === I.item('hoe'));
  const slot = hoe >= 0 && hoe < I.HOTBAR ? hoe : 0;
  const go = (to: L.Spot): P.Control => {
    const w = s.way(me, to);
    const d = P.apart(me, w);
    return { ...P.IDLE, slot, dx: d > 0.05 ? (w.x - me.x) / d : 0, dy: d > 0.05 ? (w.y - me.y) / d : 0 };
  };
  const look = (at: L.Spot, h: number) => {
    const d = Math.max(0.1, P.apart(me, at));
    return { look: Math.atan2(at.x - me.x, at.y - me.y), pitch: Math.atan2(1.62 - h, d) };
  };
  const p = plan(me, s);
  if (p.doing === 'sell') {
    const npc = L.NPCS[TRADER];
    if (P.apart(me, npc) > 2.5) return go(npc);
    return {
      ...P.IDLE,
      slot,
      ...look(npc, 1.2),
      deal: I.shopDeal(
        TRADER,
        OFFERS.findIndex(o => o.give[0] === (I.count(s.inv, 'wheat') >= 16 ? 'wheat' : 'seeds')),
      ),
    };
  }
  if (p.doing === 'wait') return P.apart(me, WAIT) > 2 ? go(WAIT) : { ...P.IDLE, slot };
  const crop = L.CROPS[p.crop];
  const d = P.apart(me, crop);
  if (d > 1.8) return go(crop);
  // Back off a little if standing right on it, so the crosshair finds its top.
  return {
    ...P.IDLE,
    slot,
    ...look(crop, 0.2),
    hit: true,
    dx: d < 0.8 ? ((me.x - crop.x) / Math.max(d, 0.01)) * 0.3 : 0,
    dy: d < 0.8 ? ((me.y - crop.y) / Math.max(d, 0.01)) * 0.3 : 0,
  };
}

/** Where robots wait at the farm for wheat to ripen. */
const WAIT = { x: 30, y: 42 };
/**
 * What a robot is about: selling to the Trader once it has a lot, harvesting the nearest ripe crop, or waiting for one
 * to ripen.
 */
export type Plan = { doing: 'sell' } | { doing: 'harvest'; crop: number } | { doing: 'wait' };
export function plan(me: L.Spot, s: Pick<Sight, 'inv' | 'crops'>): Plan {
  if (I.count(s.inv, 'wheat') >= 48 || I.count(s.inv, 'seeds') >= 64) return { doing: 'sell' };
  let best = -1;
  s.crops.forEach((c, i) => {
    if (c >= 1 && (best < 0 || P.apart(me, L.CROPS[i]) < P.apart(me, L.CROPS[best]))) best = i;
  });
  return best < 0 ? { doing: 'wait' } : { doing: 'harvest', crop: best };
}

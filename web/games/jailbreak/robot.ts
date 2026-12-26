import { EYES } from './aim.ts';
import { HOTBAR, SHOPS, count, item, shopDeal, type ItemId, type Slot } from './items.ts';
import { CROPS, NPCS, type Spot } from './level.ts';
import { IDLE, apart, type Control } from './physics.ts';
import type { Inmate } from './rules.ts';

/** What a robot goes by: what it carries, how grown the crops are, and the way round the walls to a spot. */
type Knows = { inv: readonly Slot[]; crops: readonly number[]; way: (to: Spot) => Spot };

const TRADER = NPCS.findIndex(n => n.id === 'trader');
/** Where robots wait at the farm for wheat to ripen. */
const WAIT = { x: 30, y: 42 };
/** Robots go and sell once they have this much of either. */
const LOTS = { wheat: 48, seeds: 64 };

/**
 * What a robot is about: selling to the Trader once it has a lot, harvesting the nearest ripe crop, or waiting for one
 * to ripen.
 */
type Plan = { doing: 'sell' } | { doing: 'harvest'; crop: number } | { doing: 'wait' };
export function plan(me: Spot, { inv, crops }: Pick<Knows, 'inv' | 'crops'>): Plan {
  if (count(inv, 'wheat') >= LOTS.wheat || count(inv, 'seeds') >= LOTS.seeds) return { doing: 'sell' };
  let best = -1;
  crops.forEach((grown, i) => {
    if (grown >= 1 && (best < 0 || apart(me, CROPS[i]) < apart(me, CROPS[best]))) best = i;
  });
  return best < 0 ? { doing: 'wait' } : { doing: 'harvest', crop: best };
}

/**
 * What a robot inmate does this tick. Also plays for anyone whose connection is down.
 * Robots farm wheat with the hoe, and sell it to the Trader when they have a lot.
 */
export function think(me: Inmate, knows: Knows): Control {
  if (me.dead) return IDLE;
  const hoe = knows.inv.findIndex(x => x && x[0] === item('hoe'));
  const idle = { ...IDLE, slot: hoe >= 0 && hoe < HOTBAR ? hoe : 0 };
  const go = (to: Spot): Control => {
    const next = knows.way(to);
    const d = apart(me, next);
    return d > 0.05 ? { ...idle, dx: (next.x - me.x) / d, dy: (next.y - me.y) / d } : idle;
  };
  const p = plan(me, knows);
  if (p.doing === 'wait') return apart(me, WAIT) > 2 ? go(WAIT) : idle;
  if (p.doing === 'sell') {
    const trader = NPCS[TRADER];
    if (apart(me, trader) > 2.5) return go(trader);
    return { ...idle, ...lookAt(me, trader, 1.2), deal: sale(count(knows.inv, 'wheat') >= 16 ? 'wheat' : 'seeds') };
  }
  const crop = CROPS[p.crop];
  const d = apart(me, crop);
  if (d > 1.8) return go(crop);
  const harvest = { ...idle, ...lookAt(me, crop, 0.2), hit: true };
  if (d >= 0.8) return harvest;
  // Back off a little if standing right on it, so the crosshair finds its top.
  const away = Math.max(d, 0.01);
  return { ...harvest, dx: ((me.x - crop.x) / away) * 0.3, dy: ((me.y - crop.y) / away) * 0.3 };
}
/** Looks at something `h` metres up. */
const lookAt = (me: Spot, at: Spot, h: number) => ({
  look: Math.atan2(at.x - me.x, at.y - me.y),
  pitch: Math.atan2(EYES - h, Math.max(0.1, apart(me, at))),
});
const sale = (what: ItemId) =>
  shopDeal(
    TRADER,
    SHOPS.trader.offers.findIndex(o => o.give[0] === what),
  );

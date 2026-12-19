import type { Wire } from '../../shared/protocol.ts';
import * as P from './physics.ts';
import type { Ran } from './predict.ts';
import type { PlayerView, View } from './rules.ts';

/** Every member of a view, a truck, the wreck and a player, in the order the match makes them. */
const VIEW = ['clock', 'phase', 'left', 't', 'track', 'last', 'trucks', 'wreck', 'players', 'events'];
const TRUCK = Object.keys({ ...P.newTruck(0), ...P.IDLE }), WRECK = Object.keys(P.newWreck());
const PLAYER = ['id', 'color', 'bot', 'laps', 'tow', 'steals', 'whams'];
/** Of a truck on the road: x y z vx vy vz a w s off tow hauled dx, and of the wreck: x y z vx vy vz a s off grip loose, move in most views, as robot races measure it; the rest seldom does. */
const HOT = 13;

type Obj = Record<string, unknown>;
/** Whether `o` is a plain object whose members are `keys`, in that order: what JSON would write of it. */
function shaped(o: unknown, keys: readonly string[]): o is Obj {
  if (typeof o !== 'object' || o === null || Object.getPrototypeOf(o) !== Object.prototype) return false;
  let i = 0;
  for (const k in o) if (k !== keys[i++]) return false;
  return i === keys.length;
}
/** The truck the match made for a player: the last with that id, on both sides. */
function truckOf<T extends { id: unknown }>(trucks: readonly T[], id: number) {
  let t: T | undefined;
  for (const b of trucks) if (b.id === id) t = b;
  return t;
}

/**
 * A View as it travels: what moves of every truck on the road, then of the wreck, in one list `h`, in that order, and the
 * rest where it was. While the same trucks are on the road the list stays as long, so one patch is a run of small steps,
 * rather than a list per truck with a 0 for each member that stood still. A player's laps and tow are their truck's, so
 * they aren't sent. A view in which a truck, the wreck or a player doesn't have exactly the members the match gives them,
 * in its order, one of those that move isn't a number to the thousandth, or a player's laps or tow aren't their truck's,
 * travels as it is. It is made every time a view is sent, so it is written out, for speed.
 */
export type WireView = Omit<View, 'trucks' | 'wreck' | 'players'> & { trucks: Partial<Ran>[]; wreck: Partial<P.Wreck>; players: Omit<PlayerView, 'laps' | 'tow'>[]; h: number[] };

export const wire: Wire<View> = {
  pack(v): View | WireView {
    if (!shaped(v, VIEW) || !Array.isArray(v.trucks) || !Array.isArray(v.players)) return v;
    const ts = v.trucks, n = ts.length, trucks: Partial<Ran>[] = new Array(n), h: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = ts[i];
      if (!shaped(t, TRUCK)) return v;
      if (t.on !== true) { trucks[i] = t; continue; }
      h.push(t.x, t.y, t.z, t.vx, t.vy, t.vz, t.a, t.w, t.s, t.off, t.tow, t.hauled, t.dx);
      trucks[i] = { id: t.id, on: t.on, ghost: t.ghost, air: t.air, drift: t.drift, gas: t.gas, burn: t.burn, stun: t.stun, safe: t.safe, stuck: t.stuck, hook: t.hook, tug: t.tug, cool: t.cool, held: t.held, laps: t.laps, dy: t.dy, f: t.f, j: t.j };
    }
    const o = v.wreck;
    if (!shaped(o, WRECK)) return v;
    h.push(o.x, o.y, o.z, o.vx, o.vy, o.vz, o.a, o.s, o.off, o.grip, o.loose);
    // Each a number a patch can step: at most 3 decimals, and less than 1e9 either way. Anything else isn't equal to itself so.
    for (let i = 0; i < h.length; i++) { const x = h[i]; if (Math.round(x * 1000) / 1000 !== x || !(x < 1e9 && x > -1e9)) return v; }
    const ps = v.players, players: WireView['players'] = new Array(ps.length);
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i], t = shaped(p, PLAYER) && Number.isInteger(p.id) && truckOf(ts, p.id);
      if (!t || t.laps !== p.laps || t.tow !== p.tow) return v;
      players[i] = { id: p.id, color: p.color, bot: p.bot, steals: p.steals, whams: p.whams };
    }
    return { clock: v.clock, phase: v.phase, left: v.left, t: v.t, track: v.track, last: v.last, trucks, wreck: { by: o.by, rope: o.rope }, players, events: v.events, h };
  },
  unpack(w: View | WireView): View {
    if (!('h' in w)) return w;
    const h = w.h, n = w.trucks.length, trucks: Ran[] = new Array(n);
    let i = 0;
    for (let j = 0; j < n; j++) {
      const c = w.trucks[j] as Ran;
      trucks[j] = c.on !== true ? c : {
        id: c.id, on: c.on, ghost: c.ghost, x: h[i], y: h[i + 1], z: h[i + 2], vx: h[i + 3], vy: h[i + 4], vz: h[i + 5], air: c.air, a: h[i + 6], w: h[i + 7], s: h[i + 8], off: h[i + 9],
        drift: c.drift, gas: c.gas, burn: c.burn, stun: c.stun, safe: c.safe, stuck: c.stuck, hook: c.hook, tug: c.tug, cool: c.cool, held: c.held, laps: c.laps, tow: h[i + 10], hauled: h[i + 11], dx: h[i + 12], dy: c.dy, f: c.f, j: c.j,
      };
      if (c.on === true) i += HOT;
    }
    const o = w.wreck as P.Wreck;
    const wreck: P.Wreck = { x: h[i], y: h[i + 1], z: h[i + 2], vx: h[i + 3], vy: h[i + 4], vz: h[i + 5], a: h[i + 6], s: h[i + 7], off: h[i + 8], by: o.by, rope: o.rope, grip: h[i + 9], loose: h[i + 10] };
    const players = w.players.map(({ id, color, bot, steals, whams }): PlayerView => {
      const { laps, tow } = truckOf(trucks, id)!;
      return { id, color, bot, laps, tow, steals, whams };
    });
    return { clock: w.clock, phase: w.phase, left: w.left, t: w.t, track: w.track, last: w.last, trucks, wreck, players, events: w.events };
  },
};

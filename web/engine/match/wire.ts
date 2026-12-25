// How a view of a match travels, for browsers and the server alike.
import type { Wire } from '../../shared/protocol.ts';
import { ALIVE } from './states.ts';

/** [x, y, z, yaw, pitch], rounded. */
export type Stance = [x: number, y: number, z: number, yaw: number, pitch: number];
/** `p` is there only for those ALIVE. */
type Seen = { f: number; p?: Stance };
type Told = { players: Seen[] };
/**
 * A View as it travels: each player without `p`, and every `p` in one list at the end, five numbers a player, for those
 * ALIVE, in order. While the same players stay alive it stays as long, so one patch says how far each number moved,
 * rather than one per player who moved. ALIVE says exactly who has a `p`; a view in which it doesn't, or a `p` isn't its
 * player's last key, travels as it is.
 */
export type Packed<V extends Told> = Omit<V, 'players'> & { players: Omit<V['players'][number], 'p'>[]; p: number[] };

/** A player without `p`, which is put on the end of `list`. Null if ALIVE says otherwise or `p` isn't their last key. */
function lift(player: Seen, list: number[]): object | null {
  const rest: Record<string, unknown> = {};
  let last = '';
  for (const key in player) {
    if (key !== 'p') rest[key] = player[key as keyof Seen];
    last = key;
  }
  const at = player.p;
  if ((at !== undefined) !== !!(player.f & ALIVE)) return null;
  if (at !== undefined) {
    if (last !== 'p' || !Array.isArray(at) || at.length !== 5) return null;
    list.push(at[0], at[1], at[2], at[3], at[4]);
  }
  return rest;
}
export const wireOf = <V extends Told>(): Wire<V> => ({
  pack(v): V | Packed<V> {
    const p: number[] = [];
    const players: object[] = new Array(v.players.length);
    for (let i = 0; i < v.players.length; i++) {
      const rest = lift(v.players[i], p);
      if (!rest) return v;
      players[i] = rest;
    }
    return { ...v, players, p } as unknown as Packed<V>;
  },
  unpack(w: V | Packed<V>): V {
    if (!('p' in w)) return w;
    const { p } = w;
    const view: Record<string, unknown> = {};
    let next = 0;
    const place = (player: Seen) => {
      const whole: Seen = { ...player };
      if (player.f & ALIVE) {
        whole.p = [p[next], p[next + 1], p[next + 2], p[next + 3], p[next + 4]];
        next += 5;
      }
      return whole;
    };
    for (const key in w) {
      if (key === 'p') continue;
      view[key] = key === 'players' ? w.players.map(place) : w[key as keyof typeof w];
    }
    return view as V;
  },
});

/**
 * Whether a browser that has seen events up to `seen` already has all of a view's `full`, which may be for somebody
 * else's sake.
 */
export const keptUp = (
  was: { tick: number } | null,
  seen: number,
  now: { tick: number; full?: { last: number } },
): boolean => !!was && !!now.full && now.tick >= was.tick && seen >= now.full.last;

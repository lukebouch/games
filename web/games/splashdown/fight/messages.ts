// What a fight has the match and the browser say to each other, which protocol.ts adds everything else on the island
// to. Positions are metres, y up, `y` of a player is their feet.
// Yaw 0 looks along -z and grows to the left, pitch grows upward, like a three.js camera with rotation order YXZ.
export * from '../../../engine/control.ts';
import type { Packed, Vec } from '../../../engine/control.ts';
import type { Wire } from '../../../shared/protocol.ts';
import type { Body, Weapon } from './guns.ts';
import type { Odd } from '../arms/guns.ts';
import type { Ring } from './ring.ts';
import { MACHINE, ODD, PISTOL, RIFLE, RPG, SNIPER, type Gun, type Item } from './numbers.ts';

// ---- Browser to server

/**
 * USE throws or places what is in hand, once for each control that has it. DROP is a press of G and GADGET of E, for
 * whatever each is for just then. ITEM is what is in hand, three bits of it and then two more: not a press, so that a
 * lost control can't lose a choice. ZOOM is held while they look down their gun.
 */
export const FIRE = 4;
export const RELOAD = 8;
export const ITEM = 12583024;
export const USE = 128;
export const ZOOM = 256;
export const DROP = 1048576;
export const GADGET = 2097152;
export const MOVE = 1056964608;
export const holding = (item: Item) => ((item & 7) << 4) | ((item >> 3) << 22);
export const itemOf = (k: { b: number }) => (((k.b >> 4) & 7) | (((k.b >> 22) & 3) << 3)) as Item;
/**
 * What is in one of their slots changes places with what is in another, once for each control that has it, both counted
 * from 0, below 8. The same one twice moves nothing.
 */
export const moving = (from: number, to: number) => (from << 24) | (to << 27);
export const moveOf = (k: { b: number }): readonly [from: number, to: number] | null => {
  const from = (k.b >> 24) & 7;
  const to = (k.b >> 27) & 7;
  return from === to ? null : [from, to];
};
/**
 * Controls in order, oldest first, usually one. `seq` starts at 1 each time the game opens (the server forgets it on
 * join()) and goes up by 1 a tick, during the countdown and while out too. `t` is the server tick others were drawn at.
 */
export type Run = { a: 'run'; k: Packed[]; t?: number };
// ---- Server to browser, 30 times a second. Everything here is filled by the match.

/** ready: the countdown, in the plane. over: final scores, frozen, for OVER seconds before the match has a result. */
export type Phase = 'ready' | 'play' | 'over';

/**
 * Bits of PlayerView.f. SNIPING and PISTOLING say which gun they carry, both being the Machine Gun and neither the
 * Rifle, unless ROCKETING says it is the RPG. FIRING is set for views in which they fired. ODD_GUN is three bits more
 * for an odd gun, counted from 1, or 0 for the rest.
 */
export const ALIVE = 1;
export const CROUCHED = 2;
export const RELOADING = 4;
export const SHIELDED = 8;
export const GROUNDED = 16;
export const CLIMBING = 32;
export const AWAY = 64;
export const FIRING = 128;
export const WADING = 256;
export const SNIPING = 512;
export const PISTOLING = 16384;
export const ROCKETING = 4194304;
export const ODD_GUN = 58720256;
export const GUN_BITS = SNIPING | PISTOLING | ROCKETING | ODD_GUN;
export const gunBits = (g: Gun) =>
  g >= ODD
    ? (g - ODD + 1) << 23
    : g === SNIPER
      ? SNIPING
      : g === PISTOL
        ? PISTOLING
        : g === MACHINE
          ? SNIPING | PISTOLING
          : g === RPG
            ? ROCKETING
            : 0;
export const gunOf = (f: number): Gun =>
  f & ODD_GUN
    ? ((((f & ODD_GUN) >> 23) + ODD - 1) as Gun)
    : f & ROCKETING
      ? RPG
      : (f & (SNIPING | PISTOLING)) === (SNIPING | PISTOLING)
        ? MACHINE
        : f & SNIPING
          ? SNIPER
          : f & PISTOLING
            ? PISTOL
            : RIFLE;
export type PlayerView = {
  car?: number;
  /** Below 0 for a robot, which also has its name here. */
  id: number;
  bot?: string;
  /** The sort of player a robot is, such as Rusher or Marksman. */
  style?: string;
  /** Their room colour, an index into COLORS. Teams wear TEAM_COLORS instead. */
  color: number;
  /** RED, BLUE, or SOLO (-1). */
  team: number;
  /** How many they have soaked through. */
  splats: number;
  /** Somebody soaked them through, rather than the ring or the sea having them. */
  out?: 1;
  f: number;
  /** [x, y, z, yaw, pitch], rounded. Left out when not ALIVE. AWAY players are ALIVE for a while. */
  p?: [x: number, y: number, z: number, yaw: number, pitch: number];
  /** Goes up when they come in, so nobody is interpolated from where they last were. */
  life: number;
};

/**
 * A ball of water in flight. `at` and `v` are as fired, at the end of server tick `tick`. It flies exactly as
 * engine/ball.ts stepBall does.
 */
export type BallView = {
  b: number;
  by: number;
  seq: number;
  tick: number;
  at: Vec;
  v: Vec;
  gun: Gun;
  /** A sentry's of theirs fired it, so no control of theirs did. */ sentry?: 1;
};
/**
 * A mark left on the world. `by` gives the colour, and `c` is that colour's index: team with sides, else room colour,
 * so it outlives a player who left.
 */
export type Paint = {
  b: number;
  by: number;
  c: number;
  at: Vec;
  n: Vec;
  /** From a gun that leaves a mark of its own (numbers.ts GunSpec `leaves`). */ gun?: Odd;
};
export type Splat = {
  by: number;
  on: number;
  /** Caught outside the ring, so `by` is themselves. */ ring?: 1;
  /** Ran out of breath under water, likewise. */ sea?: 1;
};
/**
 * How someone went out for good: splatted, caught outside the ring, out of breath under water, away too long, or they
 * came after it began.
 */
export type Fate = 'splat' | 'ring' | 'sea' | 'away' | 'late';

/** Each has an `id` one higher than the one before, over the whole match. Ignore any id not above the highest seen. */
export type GameEvent = { id: number } &
  /**
   * A ball was fired by the control numbered `seq` of player `by`. Their own browser has already drawn it: match it up
   * by `seq` and take on its id `b`.
   */
  (
    | ({ e: 'shot' } & BallView)
    /** Ball `b` hit the world. Water splashes instead of keeping paint. `n` is the face's normal. Draw it here even if your own copy of the ball hit something else. */
    | ({ e: 'paint'; /** Part of a blast, which makes its own noise. */ quiet?: 1 } & Paint)
    | { e: 'toss'; by: number; at: Vec }
    /** A grenade went off, or with `rocket` an RPG's rocket, whose blast is smaller, or what `gun` fires. What it painted and hit have events of their own. */
    | { e: 'boom'; by: number; at: Vec; rocket?: 1; gun?: Odd }
    | { e: 'placed'; by: number; at: Vec }
    /** Ball `b` hit a player. `n` faces back along its flight. An `out` follows, unless it is `safe`: their shield or friendly fire rules stopped it counting. */
    | {
        e: 'hit';
        b: number;
        by: number;
        on: number;
        at: Vec;
        n: Vec;
        safe?: 1;
        /** It got them wetter, but not out. */ wet?: 1;
      }
    /** Ball `b` of `by`'s hit a sentry of the other side. `n` faces back along its flight. */
    | { e: 'ding'; b: number; by: number; at: Vec; n: Vec }
    /** A sentry of `of`'s was broken by `by`. */
    | { e: 'wreck'; of: number; by: number; at: Vec }
    /** Ball `b` vanished without hitting anything. */
    | { e: 'gone'; b: number }
    /** For the splat feed. */
    | ({ e: 'out' } & Splat)
    /** Someone came in. */
    | { e: 'back'; on: number; at: Vec }
    | { e: 'reload'; by: number }
  );

/**
 * Everything that otherwise only arrives as events. Sent to everyone in the next view after join() or watch(): replace
 * what you have with it.
 */
export type Full = {
  /** The highest event id this already includes. Events in the same view with a higher id still apply. */
  last: number;
  /** Oldest first, up to PAINT_KEPT. Already yours if you have the ball's id in `b`. */
  paint: Paint[];
  balls: BallView[];
  feed: Splat[];
};

export type View = {
  /** Counts server ticks from 0. One view is usually 2 after the last. */
  tick: number;
  /** The music clock. */
  clock: number;
  phase: Phase;
  /** Seconds left in this phase. */
  left: number;
  /** In join order. */
  players: PlayerView[];
  /** How many [red, blue] have still in, with sides. */
  teams?: [number, number];
  /** The ring, the same all match. How far it reaches now is worked out from `left` (ring.ts). */
  ring: Ring;
  /** Grenades in the air. Left out if there are none. */
  nades?: { id: number; by: number; p: Vec }[];
  /**
   * `yaw` is the middle of its arc, `aim` and `pitch` are where it points, and `end` is there once it is nearly broken.
   * Left out if there are none.
   */
  sentries?: { id: number; by: number; p: Vec; yaw: number; aim: number; pitch: number; end?: 1 }[];
  /** Since the last view, in order. */
  events: GameEvent[];
  full?: Full;
  /** Who won, decided once, in the "over" phase. Several is a tie. */
  won?: string[];
};
/**
 * A View as it travels: each player without `p`, and every `p` in one list at the end, five numbers a player, for those
 * ALIVE, in order. While the same players stay alive it stays as long, so one patch says how far each number moved,
 * rather
 * than one per player who moved. ALIVE says exactly who has a `p`; a view in which it doesn't, or a `p` isn't its
 * player's
 * last key, travels as it is.
 */
export type WireView = Omit<View, 'players'> & { players: Omit<PlayerView, 'p'>[]; p: number[] };
export const wire: Wire<View> = {
  pack(v): View | WireView {
    const players = v.players;
    const n = players.length;
    const list: Omit<PlayerView, 'p'>[] = new Array(n);
    const p: number[] = [];
    for (let i = 0; i < n; i++) {
      const pl = players[i];
      const o = {} as Record<string, unknown>;
      let last = '';
      for (const k in pl) {
        if (k !== 'p') o[k] = pl[k as keyof PlayerView];
        last = k;
      }
      const at = pl.p;
      if ((at !== undefined) !== !!(pl.f & ALIVE)) return v;
      if (at !== undefined) {
        if (last !== 'p' || !Array.isArray(at) || at.length !== 5) return v;
        p.push(at[0], at[1], at[2], at[3], at[4]);
      }
      list[i] = o as Omit<PlayerView, 'p'>;
    }
    return { ...v, players: list, p };
  },
  unpack(w: View | WireView): View {
    if (!('p' in w)) return w;
    const p = w.p;
    const view = {} as Record<string, unknown>;
    let j = 0;
    for (const k in w) {
      if (k === 'p') continue;
      view[k] =
        k !== 'players'
          ? w[k as keyof WireView]
          : w.players.map(pl => {
              const o: PlayerView = { ...pl };
              if (pl.f & ALIVE) {
                o.p = [p[j], p[j + 1], p[j + 2], p[j + 3], p[j + 4]];
                j += 5;
              }
              return o;
            });
    }
    return view as View;
  },
};
/**
 * Whether a browser that has seen events up to `seen` already has all of a view's `full`, which may be for somebody
 * else's sake.
 */
export const keptUp = (was: View | null, seen: number, v: View) =>
  !!was && !!v.full && v.tick >= was.tick && seen >= v.full.last;

/** From viewFor(). For SPECTATOR `ack` is 0 and the rest is left out. */
export type Own = {
  /** The last control the server has used. Replay those after it on top of `me`. */
  ack: number;
  /**
   * Exact, unrounded state to carry on predicting from. Left out while out. It is only stepped in the `play` phase: in
   * others show it as it is, free to look around.
   */
  me?: Body & Weapon;
  /** Matches PlayerView.life. When it changes, take `me` as it is and forget any smoothing. */
  life?: number;
  /** How many they have soaked through, and what they carry. */
  kit?: { streak: number; grenades: number; sentries: number };
  /** Ticks of protection left. */
  shield?: number;
  /** Who splatted them, or 0 if nobody did. Only while out. */
  by?: number;
  /** Ticks left to get back inside the ring, while outside it. */
  outside?: number;
  /** How they went out, for the rest of the match. */
  out?: Fate;
};

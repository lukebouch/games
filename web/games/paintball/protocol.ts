// What the match and the browser say to each other. Positions are metres, y up, `y` of a player is their feet.
// Yaw 0 looks along -z and grows to the left, pitch grows upward, like a three.js camera with rotation order YXZ.
import type { Wire } from '../../shared/protocol.ts';
import type { Body, Weapon } from './physics.ts';
import type { Ring } from './ring.ts';
import { BROUGHT, LEVELS, MACHINE, PISTOL, RPG, SNIPER, RIFLE, type Brought, type Gun, type Item } from './rules.ts';

// ---- Browser to server

/** USE throws or places what is in hand, once for each control that has it, and DROP likewise puts down or picks up their gun, in Capture the Flag. ITEM is what that is, three bits of it and then two more for what another game on this engine brings: not a press, so that a lost control can't lose a choice. ZOOM is held while they look down their gun or through their binoculars, LIGHT while their flashlight is on, and GUN_LIGHT while the light on their gun is, which shines only while they look down it. BRIGHT and GUN_BRIGHT are three bits each for how bright the flashlight and the gun's light are, of LEVELS. */
export const JUMP = 1, CROUCH = 2, FIRE = 4, RELOAD = 8, ITEM = 12583024, USE = 128, ZOOM = 256, LIGHT = 512, BRIGHT = 57344, GUN_LIGHT = 65536, GUN_BRIGHT = 917504, DROP = 1048576, GADGET = 2097152, MOVE = 1056964608, BUTTONS = 1073741823;
export const holding = (item: Item) => (item & 7) << 4 | item >> 3 << 22;
export const itemOf = (k: { b: number }) => (k.b >> 4 & 7 | (k.b >> 22 & 3) << 3) as Item;
/** In a game where what they carry has places they choose themselves: what is in one of them changes places with what is in another, once for each control that has it, both counted from 0, below 8. The same one twice moves nothing. */
export const moving = (from: number, to: number) => from << 24 | to << 27;
export const moveOf = (k: { b: number }): readonly [from: number, to: number] | null => { const from = k.b >> 24 & 7, to = k.b >> 27 & 7; return from === to ? null : [from, to]; };
export const bright = (level: number) => level << 13 & BRIGHT;
export const gunBright = (level: number) => level << 17 & GUN_BRIGHT;
/** Untrusted: past the brightest is the brightest. */
export const brightOf = (k: { b: number }) => Math.min(LEVELS - 1, (k.b & BRIGHT) >> 13);
export const gunBrightOf = (k: { b: number }) => Math.min(LEVELS - 1, (k.b & GUN_BRIGHT) >> 17);
/** What a player does in one 60 Hz tick. Both sides must run physics on a `tidy` one, so they agree exactly. */
export type Control = {
  /** Held buttons: JUMP | CROUCH | FIRE | RELOAD | ITEM | USE | ZOOM | LIGHT | BRIGHT | GUN_LIGHT | GUN_BRIGHT | DROP | GADGET | MOVE. */
  b: number;
  /** -1 to 1: right of, and ahead of, where they look. */
  side: number; fwd: number;
  yaw: number; pitch: number;
};
export const IDLE: Control = { b: 0, side: 0, fwd: 0, yaw: 0, pitch: 0 };
export const MAX_PITCH = 1.55;
/** Rounds and limits a control. The browser does this before predicting with it. */
export function tidy(k: Control): Control {
  const r = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 100) / 100, a = (n: number) => Math.round(n * 1e4) / 1e4;
  return { b: k.b & BUTTONS, side: r(k.side), fwd: r(k.fwd), yaw: a(Math.atan2(Math.sin(k.yaw), Math.cos(k.yaw))), pitch: a(Math.max(-MAX_PITCH, Math.min(MAX_PITCH, k.pitch))) };
}
/** [seq, buttons, side * 100, fwd * 100, yaw * 1e4, pitch * 1e4], all whole numbers. */
export type Packed = [seq: number, b: number, side: number, fwd: number, yaw: number, pitch: number];
/** Controls in order, oldest first, usually one. `seq` starts at 1 each time the game opens (the server forgets it on join()) and goes up by 1 a tick, during the countdown and while out too. `t` is the server tick others were drawn at. */
export type Run = { a: 'run'; k: Packed[]; t?: number };
export type Input = Run | SetRank;
/** An admin puts player `id` at rank `n` (from 1 to rules.ts SET_RANKS). Anyone else's is ignored. */
export type SetRank = { a: 'rank'; id: number; n: number };
export const MAX_BATCH = 12;
/** `k` must be tidy. */
export const pack = (seq: number, k: Control): Packed => [seq, k.b, Math.round(k.side * 100), Math.round(k.fwd * 100), Math.round(k.yaw * 1e4), Math.round(k.pitch * 1e4)];
/** Reads one untrusted packed control, or null if it is nonsense. Gives back exactly what was packed. */
export function unpack(p: unknown): { seq: number; k: Control } | null {
  if (!Array.isArray(p) || p.length !== 6 || !p.every(n => Number.isSafeInteger(n)) || p[0] < 1) return null;
  const [seq, b, side, fwd, yaw, pitch] = p as Packed;
  if (b < 0 || b > BUTTONS || Math.abs(side) > 100 || Math.abs(fwd) > 100 || Math.abs(yaw) > 31416 || Math.abs(pitch) > MAX_PITCH * 1e4) return null;
  return { seq, k: { b, side: side / 100, fwd: fwd / 100, yaw: yaw / 1e4, pitch: pitch / 1e4 } };
}

// ---- Server to browser, 30 times a second. Everything here is filled by the match.

export type Vec = [x: number, y: number, z: number];
/** Rounds for sending. Own state in `Own.me` is never rounded. */
export const mm = (n: number) => Math.round(n * 1000) / 1000;

/** ready: the countdown, frozen. switch: the completed round, before changing roles. over: final scores, frozen, for OVER seconds before the match has a result. */
export type Phase = 'ready' | 'play' | 'switch' | 'over';

/** Bits of PlayerView.f. SNIPING and PISTOLING say which gun they carry, both being the Machine Gun and neither the Rifle, unless ROCKETING says it is the RPG. FIRING is set for views in which they fired. SHINING is their flashlight being on, GUNLIT the light on the gun they look down, and PEERING is holding up their binoculars, all only at night. UNARMED is having put their gun down. GLARE and GUN_GLARE are three bits each for how bright those lights are. BRINGING is three more for a gun another game brings, counted from 1, or 0 for one of Paintball's own. */
export const ALIVE = 1, CROUCHED = 2, RELOADING = 4, SHIELDED = 8, GROUNDED = 16, CLIMBING = 32, AWAY = 64, FIRING = 128, WADING = 256, SNIPING = 512, RESPAWNING = 1024, SHINING = 2048, PEERING = 4096, UNARMED = 8192, PISTOLING = 16384, GUNLIT = 32768, GLARE = 458752, GUN_GLARE = 3670016, ROCKETING = 4194304, BRINGING = 58720256;
/** Either light of theirs is on. */
export const LIT = SHINING | GUNLIT;
export const glare = (level: number) => level << 16 & GLARE;
export const glareOf = (f: number) => Math.min(LEVELS - 1, (f & GLARE) >> 16);
export const gunGlare = (level: number) => level << 19 & GUN_GLARE;
export const gunGlareOf = (f: number) => Math.min(LEVELS - 1, (f & GUN_GLARE) >> 19);
export const GUN_BITS = SNIPING | PISTOLING | ROCKETING | BRINGING;
export const gunBits = (g: Gun) => g >= BROUGHT ? g - BROUGHT + 1 << 23 : g === SNIPER ? SNIPING : g === PISTOL ? PISTOLING : g === MACHINE ? SNIPING | PISTOLING : g === RPG ? ROCKETING : 0;
export const gunOf = (f: number): Gun => f & BRINGING ? ((f & BRINGING) >> 23) + BROUGHT - 1 as Gun : f & ROCKETING ? RPG : (f & (SNIPING | PISTOLING)) === (SNIPING | PISTOLING) ? MACHINE : f & SNIPING ? SNIPER : f & PISTOLING ? PISTOL : RIFLE;
export type PlayerView = {
  car?: number;
  /** Below 0 for a robot, which also has its name here. */
  id: number; bot?: string;
  /** The sort of player a robot is, such as Rusher or Marksman. */
  style?: string;
  /** Their room colour, an index into COLORS. Teams wear TEAM_COLORS instead. */
  color: number;
  /** RED, BLUE, or SOLO (-1). */
  team: number;
  /** Their own points: splats, or on the hill modes seconds held, or with flags captures. */
  score: number; splats: number; outs: number;
  f: number;
  /** [x, y, z, yaw, pitch], rounded. Left out when not ALIVE. AWAY players are ALIVE for a while. */
  p?: [x: number, y: number, z: number, yaw: number, pitch: number];
  /** Which life this is, so nobody is interpolated from where they were splatted to where they came back. */
  life: number;
  /** Their match rank, left out at 1. It shows on what they wear. */
  rank?: number;
};

/** A paintball in flight. `at` and `v` are as fired, at the end of server tick `tick`. It flies exactly as physics.ts stepBall does. */
export type BallView = { b: number; by: number; seq: number; tick: number; at: Vec; v: Vec; gun: Gun; /** A sentry's of theirs fired it, so no control of theirs did. */ sentry?: 1 };
/** A mark left on the world. `by` gives the colour, and `c` is that colour's index: team in team modes, else room colour, so it outlives a player who left. */
export type Paint = { b: number; by: number; c: number; at: Vec; n: Vec; /** From a gun that leaves a mark of its own (rules.ts GunSpec `leaves`). */ gun?: Brought };
export type Splat = { by: number; on: number; /** Caught outside Elimination's ring, so `by` is themselves. */ ring?: 1; /** Ran out of breath under water, likewise. */ sea?: 1 };
/** How someone went out for good, in Elimination or in overtime: splatted, caught outside the ring, out of breath under water, away too long, or they came after it began. */
export type Fate = 'splat' | 'ring' | 'sea' | 'away' | 'late';

/** Each has an `id` one higher than the one before, over the whole match. Ignore any id not above the highest seen. */
export type GameEvent = { id: number } & (
  /** A ball was fired by the control numbered `seq` of player `by`. Their own browser has already drawn it: match it up by `seq` and take on its id `b`. */
  | ({ e: 'shot' } & BallView)
  /** Ball `b` hit the world. Water splashes instead of keeping paint. `n` is the face's normal. Draw it here even if your own copy of the ball hit something else. */
  | ({ e: 'paint'; /** Part of a blast, which makes its own noise. */ quiet?: 1 } & Paint)
  | { e: 'toss'; by: number; at: Vec }
  /** A grenade went off, or with `rocket` an RPG's rocket, whose blast is smaller, or what `gun` fires. What it painted and hit have events of their own. */
  | { e: 'boom'; by: number; at: Vec; rocket?: 1; gun?: Brought }
  | { e: 'placed'; by: number; at: Vec }
  /** Ball `b` hit a player. `n` faces back along its flight. An `out` follows, unless it is `safe`: their shield, a base or friendly fire rules stopped it counting. */
  | { e: 'hit'; b: number; by: number; on: number; at: Vec; n: Vec; safe?: 1; /** It got them wetter, but not out. */ wet?: 1 }
  /** Ball `b` of `by`'s hit a sentry of the other side. `n` faces back along its flight. */
  | { e: 'ding'; b: number; by: number; at: Vec; n: Vec }
  /** A sentry of `of`'s was broken by `by`. */
  | { e: 'wreck'; of: number; by: number; at: Vec }
  /** Ball `b` vanished without hitting anything. */
  | { e: 'gone'; b: number }
  /** For the splat feed. */
  | ({ e: 'out' } & Splat)
  /** Someone came back or came in. */
  | { e: 'back'; on: number; at: Vec }
  /** Something happened to team `of`'s flag. `by` is 0 if it went home by itself. */
  | { e: 'flag'; of: 0 | 1; by: number; did: FlagDid }
  /** The hill changed hands (see Hill.by). */
  | { e: 'hill'; by: number }
  | { e: 'reload'; by: number });

/** Who is in the zone. On team modes `by` and `holders` are teams, else player ids. */
export type Hill = {
  /** The last to hold it alone, or null. They keep the flag while nobody is in it. */
  by: number | null;
  /** held: `by` is scoring. contested: several sides are in it. empty: nobody is. */
  state: 'held' | 'contested' | 'empty';
  holders: number[];
};

export type FlagState = 'home' | 'carried' | 'dropped';
/** take: carried off. drop: let go of. home: put back on its stand. score: brought to the other side's stand, which puts it back on its own. */
export type FlagDid = 'take' | 'drop' | 'home' | 'score';
/** One side's flag. */
export type FlagView = { state: FlagState; p: Vec; /** Who carries it. */ by?: number; /** Seconds until it goes home by itself, when dropped. */ left?: number };

/** Everything that otherwise only arrives as events. Sent to everyone in the next view after join() or watch(): replace what you have with it. */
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
  /** The clock ran out with the outcome still in play, so `play` goes on until it is settled, and `left` is the most that can take. Nobody splatted now comes back. */
  overtime?: 1;
  /** Index into MAPS, and a mode from rules.ts. Never change during a match. */
  map: number; mode: number;
  /** In join order. */
  players: PlayerView[];
  /** [red, blue] on team modes. */
  teams?: [number, number];
  /** On hill modes. */
  hill?: Hill;
  /** Attack & Defend. Capture time is in seconds. */
  round?: { number: number; attack: number; capture: number; result?: { winner: number; reason: 'capture' | 'wipe' | 'time' } };
  /** Red's flag and blue's, in Capture the Flag. */
  flags?: [FlagView, FlagView];
  /** Guns put down in Capture the Flag, each by its owner `by`. Left out if there are none. */
  guns?: { by: number; gun: Gun; p: Vec }[];
  /** Elimination's ring, the same all match. How far it reaches now is worked out from `left` (ring.ts). */
  ring?: Ring;
  /** Grenades in the air. Left out if there are none. */
  nades?: { id: number; by: number; p: Vec }[];
  /** `yaw` is the middle of its arc, `aim` and `pitch` are where it points, and `end` is there once it is nearly broken. Left out if there are none. */
  sentries?: { id: number; by: number; p: Vec; yaw: number; aim: number; pitch: number; end?: 1 }[];
  /** Since the last view, in order. */
  events: GameEvent[];
  full?: Full;
  /** Who won, decided once, in the "over" phase. Several is a tie. */
  won?: string[];
};
/**
 * A View as it travels: each player without `p`, and every `p` in one list at the end, five numbers a player, for those
 * ALIVE, in order. While the same players stay alive it stays as long, so one patch says how far each number moved, rather
 * than one per player who moved. ALIVE says exactly who has a `p`; a view in which it doesn't, or a `p` isn't its player's
 * last key, travels as it is.
 */
export type WireView = Omit<View, 'players'> & { players: Omit<PlayerView, 'p'>[]; p: number[] };
export const wire: Wire<View> = {
  pack(v): View | WireView {
    const players = v.players, n = players.length, list: Omit<PlayerView, 'p'>[] = new Array(n), p: number[] = [];
    for (let i = 0; i < n; i++) {
      const pl = players[i], o = {} as Record<string, unknown>;
      let last = '';
      for (const k in pl) { if (k !== 'p') o[k] = pl[k as keyof PlayerView]; last = k; }
      const at = pl.p;
      if ((at !== undefined) !== !!(pl.f & ALIVE)) return v;
      if (at !== undefined) { if (last !== 'p' || !Array.isArray(at) || at.length !== 5) return v; p.push(at[0], at[1], at[2], at[3], at[4]); }
      list[i] = o as Omit<PlayerView, 'p'>;
    }
    return { ...v, players: list, p };
  },
  unpack(w: View | WireView): View {
    if (!('p' in w)) return w;
    const p = w.p, view = {} as Record<string, unknown>;
    let j = 0;
    for (const k in w) {
      if (k === 'p') continue;
      view[k] = k !== 'players' ? w[k as keyof WireView] : w.players.map(pl => {
        const o: PlayerView = { ...pl };
        if (pl.f & ALIVE) { o.p = [p[j], p[j + 1], p[j + 2], p[j + 3], p[j + 4]]; j += 5; }
        return o;
      });
    }
    return view as View;
  },
};
/** Whether a browser that has seen events up to `seen` already has all of a view's `full`, which may be for somebody else's sake. */
export const keptUp = (was: View | null, seen: number, v: View) => !!was && !!v.full && v.tick >= was.tick && seen >= v.full.last;

/** From viewFor(). For SPECTATOR `ack` is 0 and the rest is left out. */
export type Own = {
  /** The last control the server has used. Replay those after it on top of `me`. */
  ack: number;
  /** Exact, unrounded state to carry on predicting from. Left out while out. It is only stepped in the `play` phase: in others show it as it is, free to look around. */
  me?: Body & Weapon;
  /** Matches PlayerView.life. When it changes, take `me` as it is and forget any smoothing. */
  life?: number;
  /** Splats since they were last out, and what they carry. */
  kit?: { streak: number; grenades: number; sentries: number };
  /** Their match rank (rules.ts rankOf) and whole match points, which last the whole match. */
  rank?: { n: number; points: number };
  /** Ticks of protection left. */
  shield?: number;
  /** Ticks until they come back, and who splatted them, or 0 if they were away too long. Only while out. */
  back?: number; by?: number;
  /** The gun they will come back with. Only while out. */
  gun?: Gun;
  /** They may still choose their gun, by holding the other. Left out while out, when they always may. */
  pick?: 1;
  /** In Elimination: ticks left to get back inside the ring, while outside it. */
  outside?: number;
  /** In Elimination, or in overtime: how they went out, for the rest of the match. */
  out?: Fate;
};

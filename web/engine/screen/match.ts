// The match as this browser last heard of it, and the field it is on.
import type { NadeView, PlayerView, SentryView } from '../match/events.ts';
import type { World } from '../world.ts';
import { TICK } from '../../shared/protocol.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { lerp } from '../../kit/math.ts';

/** What everything here goes by of a player, whatever else a game says of them. */
export type PlayerSeen = Pick<PlayerView, 'id' | 'bot' | 'team' | 'color' | 'f' | 'life' | 'car' | 'p'>;
/** `teams` is there if there are sides, and `left` is seconds left of the phase. */
export type ViewSeen = {
  tick: number;
  clock: number;
  phase: string;
  left: number;
  players: PlayerSeen[];
  teams?: readonly number[];
  nades?: NadeView[];
  sentries?: SentryView[];
};
/** `out` is how they went out for good, and `by` whoever did it. */
export type OwnSeen = { ack: number; by?: number; out?: string };

/** How long ago others are drawn, and how much longer they carry on as they went while a view is late, in seconds. */
export type Lag = { behind: number; guess: number };

export class Match<V extends ViewSeen = ViewSeen, O extends OwnSeen = OwnSeen> {
  readonly myId: number;
  readonly spectating: boolean;
  /** The last view, or null before there is one. */
  latest: V | null = null;
  own: O;
  /** The field, once it is there to be drawn, as the match has it now. */
  land: World | null = null;
  /** The views before it, for drawing others a moment ago. */
  readonly past = new Timeline<{ time: number; v: V }>();
  private readonly players = new Map<number, V['players'][number]>();
  private readonly lag: Lag;
  /** When the last view came, and the server's clock from ours, in seconds. */
  private arrived = 0;
  private offset = Infinity;

  constructor(myId: number, spectating: boolean, own: O, lag: Lag) {
    this.myId = myId;
    this.spectating = spectating;
    this.own = own;
    this.lag = lag;
  }
  /** There is something to show: only then is there a `view` and a `world`. */
  get on() {
    return !!this.land && !!this.latest;
  }
  get view(): V {
    return this.latest!;
  }
  get world(): World {
    return this.land!;
  }
  take(v: V, o: O, now: number) {
    this.latest = v;
    this.own = o;
    this.arrived = now;
    this.players.clear();
    for (const p of v.players) this.players.set(p.id, p);
    this.offset = Math.min(this.offset + 0.0002, now - v.tick * TICK);
    this.past.push({ time: v.tick * TICK, v }, now);
  }

  player(id: number): V['players'][number] | undefined {
    return this.players.get(id);
  }
  get mine() {
    return this.players.get(this.myId);
  }
  get teams() {
    return !!this.view.teams;
  }
  /** Your side, or -1 for none. */
  get side() {
    return this.teams ? (this.mine?.team ?? -1) : -1;
  }

  /** The music clock, as it goes on between views. */
  clock() {
    return this.latest ? this.latest.clock + performance.now() / 1000 - this.arrived : 0;
  }
  /** The tick the server has got to. */
  tickNow() {
    return (performance.now() / 1000 - this.offset) / TICK;
  }
  /** The views either side of the moment that others are drawn at, and how far between them it is. */
  shown(now: number) {
    return this.past.at(now, this.lag.behind, this.lag.guess);
  }
  /** That moment, as a tick of the server's. */
  shownTick() {
    const { a, b, f } = this.shown(performance.now() / 1000);
    return Math.round(lerp(a.time, b.time, f) / TICK);
  }
  /** As `shown`, but for things that stop dead while a view is late. */
  things(now: number) {
    return this.past.at(now, this.lag.behind);
  }
  /** Seconds of the match left, for the ring, as smoothly as the clock goes. */
  ringLeft() {
    const { phase, left } = this.view;
    if (phase === 'ready') return Infinity;
    return phase === 'over' ? 0 : left - (performance.now() / 1000 - this.arrived);
  }
}

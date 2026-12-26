import type { Field, Seen } from './field.ts';
import type { Flight, ShotView, Vec, View } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import type { Timeline } from '../../shared/client/timeline.ts';
import { clamp } from '../../kit/math.ts';

export const DELAY = 0.07; // how far in the past other tanks are drawn: views come every 1/30 s, so one can be a little late
/** How far a shot's time on screen may drift a second: it keeps its speed within a third of its real one. */
const DRIFT = 0.3;
const NEAR = 2; // squares from your tank that a shot is drawn in the present
const FAR = 7; // squares from your tank that it is as late as other tanks
const LONGEST = 0.4; // seconds a shot is flown on from the last view that has it
const UNANSWERED = 3; // ticks the server gets to confirm a shot after it has the input that fired it
const FURTHEST = 6; // moves the server's copy of a shot can have made by the time we hear of it

/** A shot fired here that the server hasn't told us of yet. */
type Guess = {
  seq: number;
  /** The tick it was fired on, and how it left the barrel. */
  tick: number;
  start: Flight;
  /** The server's copy: its id, how many moves it had made and when that was. */
  real?: { id: number; moves: number; time: number };
};

type Moment = {
  /** The server's time. */
  time: number;
  dt: number;
  /** How much of the next tick has gone by. */
  part: number;
  /** Your tank, while it lives. */
  from: Vec | null;
  color: number;
};
type Paint = (shot: Flight, color: number) => void;

/** Every shot in the air. Your own show the moment you fire, until the server's copy turns up. */
export class Shots {
  private guesses: Guess[] = [];
  /** How far in the past each shot is drawn. */
  private lags = new Map<number, number>();
  private ticks = 0;
  private readonly field: Field;
  private readonly timeline: Timeline<Seen>;

  constructor(field: Field, timeline: Timeline<Seen>) {
    this.field = field;
    this.timeline = timeline;
  }

  tick() {
    this.ticks++;
  }

  fired(seq: number, start: Flight) {
    this.guesses.push({ seq, tick: this.ticks, start });
  }

  /** A shot the server hasn't confirmed a few ticks after it got the input never happened. */
  answered(ack: number) {
    this.guesses = this.guesses.filter(s => s.real || s.seq + UNANSWERED > ack);
  }

  /** The same match on a new connection: shots the server never confirmed are let go. */
  rejoined() {
    this.guesses = this.guesses.filter(s => s.real);
  }

  /**
   * Hands a shot fired here over to the server's copy of it, working out how far along that copy is. False if none was
   * waiting.
   */
  confirm(id: number, view: View): boolean {
    const guess = this.guesses.find(s => !s.real);
    if (!guess) return false;
    const real = view.shots.find(s => s.id === id);
    if (!real) {
      this.guesses = this.guesses.filter(s => s !== guess); // it hit something straight away
      return true;
    }
    const { grid, map } = this.field;
    const s = { ...guess.start };
    let moves = 0;
    let best = Infinity;
    for (let k = 0; k <= FURTHEST; k++, grid.moveShot(s, TICK, map)) {
      const d = Math.hypot(s.x - real.x, s.y - real.y);
      if (d < best) {
        best = d;
        moves = k;
      }
    }
    guess.real = { id, moves, time: view.time };
    return true;
  }

  /**
   * Shots near your own tank are drawn in the present, so you can dodge what you see. Further off they ease back to the
   * moment other tanks are drawn at, so they hit what they seem to hit. Your own start out ahead, as fired.
   */
  draw(now: Moment, paint: Paint) {
    this.drawGuesses(now, paint);
    const was = this.lags;
    this.lags = new Map();
    const most = DRIFT * now.dt;
    for (const [id, s] of this.newest(now.time)) {
      const want = now.from ? DELAY * howFar(s, now.from) : DELAY;
      const old = was.get(id) ?? want;
      const lag = old + clamp(want - old, -most, most);
      this.lags.set(id, lag);
      const at = this.shotAt(id, now.time - lag);
      if (at) paint(at, s.color);
    }
  }

  private drawGuesses({ time, part, color }: Moment, paint: Paint) {
    const { grid, map } = this.field;
    for (const { tick, start, real } of this.guesses) {
      const moves = this.ticks - tick + part;
      if (real) {
        // From here on the server's copy is drawn, as far along as this one had come.
        this.lags.set(real.id, time - real.time - (moves - real.moves) * TICK);
        continue;
      }
      const s = { ...start };
      for (let left = moves * TICK; left > 1e-6 && s.bounces >= 0; left -= TICK)
        grid.moveShot(s, Math.min(left, TICK), map);
      if (s.bounces >= 0) paint(s, color);
    }
    this.guesses = this.guesses.filter(s => !s.real);
  }

  /** Every shot of the last few views, as last seen. */
  private newest(time: number) {
    const newest = new Map<number, ShotView>();
    for (const v of this.timeline.seen) {
      if (v.time <= time - DELAY - 0.2) continue;
      for (const s of v.shots) newest.set(s.id, s);
    }
    return newest;
  }

  /** A shot as it was at server time `t`, stepped on from the last view before then that has it. */
  private shotAt(id: number, t: number): Flight | null {
    const { grid, map } = this.field;
    const { seen } = this.timeline;
    let i = seen.length - 1;
    while (i > 0 && seen[i].time > t) i--;
    const v = seen[i];
    const from = v.shots.find(s => s.id === id);
    const next = seen[i + 1];
    if (!from || v.time > t) return null; // not fired yet
    // Gone from the next view means it hit something within a tick or two.
    const gone = next && !next.shots.some(s => s.id === id);
    const s = { ...from };
    if (v.phase === 'play') {
      let left = Math.min(t - v.time, gone ? TICK : LONGEST);
      for (; left > 1e-6 && s.bounces >= 0; left -= TICK) grid.moveShot(s, Math.min(left, TICK), map);
    }
    return s.bounces >= 0 ? s : null;
  }
}

/** 0 right by your tank, 1 far from it. */
const howFar = (s: Vec, from: Vec) => clamp((Math.hypot(s.x - from.x, s.y - from.y) - NEAR) / (FAR - NEAR), 0, 1);

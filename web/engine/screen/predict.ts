// Your own player, moved the moment you press something and corrected when the server answers. Nobody else is guessed at.
import { MAX_BATCH, pack, type Control, type Packed } from '../control.ts';
import type { Body } from '../body.ts';
import type { World } from '../world.ts';
import { Predictor as Keys } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';

/** Further out than this and it is a jump, not a correction. */
const JUMP = 3;

/** What a game's own tick does to `me`, and whether that fired a ball. */
export type Step<Me> = (w: World, me: Me, k: Control) => boolean;
/** The ball that leaves the gun of `me`, under this `id`, by the control numbered `seq`. */
export type Fire<Me, Ball> = (me: Me, k: Control, id: number, seq: number) => Ball;
/** What the server says of you: `me` is left out while you are out, and `life` goes up with every new one. */
export type Said<Me> = { ack: number; me?: Me; life?: number };
/** Controls as they are sent. */
export type Run = { a: 'run'; k: Packed[]; t?: number };

export class Predictor<Me extends Body, Ball, Own extends Said<Me> = Said<Me>> {
  private readonly step: Step<Me>;
  private readonly fire: Fire<Me, Ball>;
  constructor(step: Step<Me>, fire: Fire<Me, Ball>) {
    this.step = step;
    this.fire = fire;
  }
  me: Me | null = null;
  life = -1;
  /** Where you were a tick ago, for drawing between ticks. */
  was = { x: 0, y: 0, z: 0 };
  private keys = new Keys<Control>();
  private offs = new Smooth({ axes: ['x', 'y', 'z'], rate: 12 });
  private unsent: Packed[] = [];

  get seq() {
    return this.keys.seq;
  }
  /** How far you are drawn from where you now belong. Fades quickly. */
  get off() {
    return this.offs.get(0);
  }

  /** What the server says. Nothing moves unless the match is in `play`. True if this is a new life. */
  snap(w: World, own: Own, play: boolean): boolean {
    if (!own.me) {
      this.keys.snap(own.ack);
      this.me = null;
      this.life = -1;
      this.still();
      return false;
    }
    const before = this.me;
    const fresh = own.life !== this.life || !before;
    const me = (this.me = { ...own.me });
    this.life = own.life ?? -1;
    this.keys.snap(own.ack, play ? k => this.step(w, me, k) : null);
    const dx = fresh ? 0 : me.x - before!.x;
    const dy = fresh ? 0 : me.y - before!.y;
    const dz = fresh ? 0 : me.z - before!.z;
    if (fresh || Math.hypot(dx, dy, dz) > JUMP) {
      this.still();
    } else {
      this.offs.shift(0, before!, me);
      this.was.x += dx;
      this.was.y += dy;
      this.was.z += dz;
    }
    return fresh;
  }
  private still() {
    this.offs.forget(0);
    this.hold();
  }
  /** One tick of your own controls, which must be tidy. Returns the ball if one leaves the gun. */
  tick(w: World, k: Control, play: boolean, id: number): Ball | null {
    const { full } = this.keys;
    const { seq } = this.keys.send(k);
    const me = this.me;
    this.unsent.push(pack(seq, k));
    if (this.unsent.length > MAX_BATCH) this.unsent.shift();
    this.hold();
    // Too far behind to guess any further. The server will catch us up.
    if (full || !me || !play) return null;
    return this.step(w, me, k) ? this.fire(me, k, id, seq) : null;
  }
  private hold() {
    if (this.me) {
      this.was.x = this.me.x;
      this.was.y = this.me.y;
      this.was.z = this.me.z;
    }
  }
  /** Controls to send now. `t` is as in Input. */
  take(t?: number): Run | null {
    if (!this.unsent.length) return null;
    const k = this.unsent;
    this.unsent = [];
    return { a: 'run', k, t };
  }
  /** On a new connection the server counts our controls afresh, from 1. Those it never used are forgotten. */
  restart() {
    this.keys = new Keys<Control>();
    this.unsent = [];
  }
  fade(dt: number) {
    this.offs.fade(dt);
  }
  /** Where to draw your feet, `f` of the way through this tick. */
  at(f: number, out: { x: number; y: number; z: number }) {
    const { me, was, off } = this;
    if (!me) return false;
    out.x = was.x + (me.x - was.x) * f + off.x;
    out.y = was.y + (me.y - was.y) * f + off.y;
    out.z = was.z + (me.z - was.z) * f + off.z;
    return true;
  }
}

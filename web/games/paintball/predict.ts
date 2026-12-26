// Runs your own player ahead of the server, so moving and firing answer at once. Nobody else is guessed at.
import * as K from './protocol.ts';
import * as P from './physics.ts';
import type { World } from '../../engine/world.ts';
import { Predictor as Keys } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';

/** Further out than this and it is a jump, not a correction. */
const JUMP = 3;
type Me = P.Body & P.Weapon;

export class Predictor {
  /** Whether the match gives everyone the elytra, and lets guns be put down. */
  private readonly wings: boolean;
  private readonly drops: boolean;
  constructor(wings = false, drops = false) {
    this.wings = wings;
    this.drops = drops;
  }
  me: Me | null = null;
  life = -1;
  /** Where you were a tick ago, for drawing between ticks. */
  was = { x: 0, y: 0, z: 0 };
  private keys = new Keys<K.Control>();
  private offs = new Smooth({ axes: ['x', 'y', 'z'], rate: 12 });
  private unsent: K.Packed[] = [];

  get seq() {
    return this.keys.seq;
  }
  /** How far you are drawn from where you now belong. Fades quickly. */
  get off() {
    return this.offs.get(0);
  }

  /** What the server says. Nothing moves unless the match is in `play`. True if this is a new life. */
  snap(w: World, own: K.Own, play: boolean): boolean {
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
    this.keys.snap(own.ack, play ? k => P.stepAndTrigger(w, me, me, k, this.wings, undefined, this.drops) : null);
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
    if (this.me) {
      this.was.x = this.me.x;
      this.was.y = this.me.y;
      this.was.z = this.me.z;
    }
  }
  /** One tick of your own controls, which must be tidy. Returns the ball if one leaves the gun. */
  tick(w: World, k: K.Control, play: boolean, id: number): P.Ball | null {
    const { full } = this.keys;
    const { seq } = this.keys.send(k);
    const me = this.me;
    this.unsent.push(K.pack(seq, k));
    if (this.unsent.length > K.MAX_BATCH) this.unsent.shift();
    this.hold();
    // Too far behind to guess any further. The server will catch us up.
    if (full || !me || !play) return null;
    return P.stepAndTrigger(w, me, me, k, this.wings, undefined, this.drops) ? P.fire(me, me, k, id, seq) : null;
  }
  private hold() {
    if (this.me) {
      this.was.x = this.me.x;
      this.was.y = this.me.y;
      this.was.z = this.me.z;
    }
  }
  /** Controls to send now. `t` is as in Input. */
  take(t?: number): K.Run | null {
    if (!this.unsent.length) return null;
    const k = this.unsent;
    this.unsent = [];
    return { a: 'run', k, t };
  }
  /** On a new connection the server counts our controls afresh, from 1. Those it never used are forgotten. */
  restart() {
    this.keys = new Keys<K.Control>();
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

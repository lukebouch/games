// Runs your own plane ahead of the server, so it answers at once. Nobody else is guessed at.
import * as P from './physics.ts';
import type { Own } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { Predictor } from '../../kit/net/predictor.ts';
import { Smooth } from '../../kit/net/smooth.ts';

/** Further out than this and it is a jump, not a correction. */
const JUMP = 14;
export class Ahead {
  me: P.Body | null = null;
  /** A tick ago, for drawing between ticks. */
  was: P.Body | null = null;
  life = 0;
  /** We think we have hit something, and wait for the server to say. */
  crashed = false;
  private keys = new Predictor<P.Control>();
  private off = new Smooth({ axes: ['x', 'y', 'z'], across: ['x', 'y', 'z'], jump: JUMP, rate: 9 });

  /** What the server says. Nothing moves unless the match is in play. */
  snap(own: Own, going: boolean) {
    const before = this.me, fresh = own.life !== this.life || !before;
    this.life = own.life;
    if (!own.me) { this.keys.snap(own.ack); this.me = this.was = null; this.crashed = false; return; }
    const me = this.me = { ...own.me };
    this.crashed = false;
    this.keys.snap(own.ack, going ? k => this.run(k) : null);
    if (fresh) { this.off.forget(0); this.was = { ...me }; return; }
    this.off.shift(0, before!, me);
    const w = this.was!;
    w.x += me.x - before!.x; w.y += me.y - before!.y; w.z += me.z - before!.z; w.w += me.w - before!.w; w.u += me.u - before!.u; w.roll = Math.max(me.roll, w.roll + me.roll - before!.roll);
    // Turned as the correction turned it, so a loop doesn't jump where its angles swing round.
    Object.assign(w, P.euler(P.shifted(P.quat(w.yaw, w.pitch, w.bank), P.quat(before!.yaw, before!.pitch, before!.bank), P.quat(me.yaw, me.pitch, me.bank))));
  }
  private run(k: P.Control) { if (!this.crashed && this.me && P.step(this.me, k, TICK)) this.crashed = true; }
  /** One tick of our own controls. Gives back what to send. */
  tick(k: P.Control, going: boolean) {
    const full = this.keys.full, sent = this.keys.send(k);
    if (this.me) this.was = { ...this.me };
    if (!full && going) this.run(k);
    return sent;
  }
  fade(dt: number) { this.off.fade(dt); }
  /** On a new connection the server counts our controls from 1 again, so those it never used are forgotten. */
  restart() { this.keys.restart(); }
  /** How to draw it, `f` of the way through this tick. */
  at(f: number) {
    const { me, was } = this, o = this.off.get(0);
    if (!me || !was) return null;
    const mix = (a: number, b: number) => a + (b - a) * f, r = Math.abs(me.roll - was.roll) > 0.5 ? me.roll : mix(was.roll, me.roll);
    return { ...me, x: mix(was.x, me.x) + o.x, y: mix(was.y, me.y) + o.y, z: mix(was.z, me.z) + o.z, ...P.euler(P.slerp(P.quat(was.yaw, was.pitch, was.bank), P.quat(me.yaw, me.pitch, me.bank), f)), w: mix(was.w, me.w), u: mix(was.u, me.u), roll: r };
  }
}

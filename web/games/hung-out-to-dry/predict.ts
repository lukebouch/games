// Runs your own plane ahead of the server, so it answers at once. Nobody else is guessed at.
import * as P from './physics.ts';
import { Ease } from './ease.ts';
import type { Own } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle, turn } from '../../kit/math.ts';
import { Predictor } from '../../kit/net/predictor.ts';

/** Further out than this and it is a jump, not a correction. */
const JUMP = 24;
const AXES = ['x', 'y', 'z', 'yaw', 'pitch', 'w'] as const;
export class Ahead {
  me: P.Body | null = null;
  /** A tick ago, for drawing between ticks. */
  was: P.Body | null = null;
  life = 0;
  /** We think we have hit something, and wait for the server to say. */
  crashed = false;
  private keys = new Predictor<P.Control>();
  private off = new Ease(AXES.length, 10);
  private drawn = P.newBody(0, 0, 0, 0);

  /** What the server says. Nothing moves unless the match is in play. */
  snap(own: Own, going: boolean) {
    const { me: old, was: older } = this, fresh = own.life !== this.life || !old;
    this.life = own.life; this.crashed = false;
    if (!own.me) { this.keys.snap(own.ack); this.me = this.was = null; return; }
    const me = this.me = { ...own.me };
    this.was = null;
    this.keys.snap(own.ack, going ? k => this.run(k) : null);
    if (fresh) { this.off.clear(); this.was = { ...me }; return; }
    // With nothing to run again, it is taken to be going as it was.
    const was = this.was ??= { ...me, x: me.x + older!.x - old.x, y: me.y + older!.y - old.y, z: me.z + older!.z - old.z, yaw: me.yaw + turn(older!.yaw - old.yaw), pitch: me.pitch + older!.pitch - old.pitch, w: me.w + older!.w - old.w };
    if (Math.hypot(old.x - me.x, old.y - me.y, old.z - me.z) > JUMP) { this.off.clear(); return; }
    for (let i = 0; i < AXES.length; i++) {
      const a = AXES[i], d = (q: number) => (a === 'yaw' ? turn(q) : q);
      this.off.shift(i, d(old[a] - me[a]), (d(old[a] - older![a]) - d(me[a] - was[a])) / TICK);
    }
  }
  private run(k: P.Control) {
    const { me } = this;
    if (!me) return;
    if (this.was) Object.assign(this.was, me); else this.was = { ...me };
    if (!this.crashed && P.step(me, k, TICK)) this.crashed = true;
  }
  /** One tick of our own controls. Gives back what to send. */
  tick(k: P.Control, going: boolean) {
    const full = this.keys.full, sent = this.keys.send(k);
    if (!full && going) this.run(k); else if (this.me) this.was = { ...this.me };
    // A roll slips sideways and stops dead at its end, which nothing they press explains, so it is drawn coming to rest.
    const { me, was } = this;
    if (me && was && P.rolling(was) && !P.rolling(me)) { this.off.shift(0, 0, Math.cos(me.yaw) * me.side * P.SLIP); this.off.shift(2, 0, -Math.sin(me.yaw) * me.side * P.SLIP); }
    return sent;
  }
  fade(dt: number) { this.off.fade(dt); }
  /** On a new connection the server counts our controls from 1 again, so those it never used are forgotten. */
  restart() { this.keys.restart(); }
  /** How to draw it, `f` of the way through this tick. It is the same one every time, written over. */
  at(f: number) {
    const { me, was, off, drawn: d } = this;
    if (!me || !was) return null;
    Object.assign(d, me);
    for (let i = 0; i < AXES.length; i++) { const a = AXES[i]; d[a] = was[a] + (a === 'yaw' ? angle(me.yaw - was.yaw) : me[a] - was[a]) * f + off.get(i); }
    if (Math.abs(me.roll - was.roll) <= 0.5) d.roll = was.roll + (me.roll - was.roll) * f;
    return d;
  }
}

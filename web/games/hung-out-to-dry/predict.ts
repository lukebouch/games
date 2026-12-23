// Runs your own plane ahead of the server, so it answers at once. Nobody else is guessed at.
import * as P from './physics.ts';
import { Ease, bumped, soften } from './ease.ts';
import type { Own } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { angle, turn } from '../../kit/math.ts';
import { Predictor } from '../../kit/net/predictor.ts';

/** Further out than this and it is a jump, not a correction. */
const JUMP = 24;
/** How much of its speed is left a tick later when it comes to rest. */
const SLOWER = 0.94;
const AXES = ['x', 'y', 'z', 'yaw', 'pitch', 'w'] as const;
export class Ahead {
  me: P.Body | null = null;
  /** A tick ago, for drawing between ticks. */
  was: P.Body | null = null;
  life = 0;
  /** We think we have hit something, and wait for the server to say. */
  crashed = false;
  /** On a new connection, and it hasn't said anything yet. */
  private waiting = false;
  private keys = new Predictor<P.Control>();
  private off = new Ease(AXES.length, 10);
  private drawn = P.newBody(0, 0, 0, 0);
  private before = P.newBody(0, 0, 0, 0);
  /** How much of this tick has been drawn. */
  private f = 1;
  /** How far it was drawn, less the ticks since. */
  private gone = -Infinity;

  /** What the server says. Nothing moves unless the match is in play. */
  snap(own: Own, going: boolean) {
    const { me: old, was: older } = this, fresh = own.life !== this.life || !old;
    this.life = own.life; this.crashed = this.waiting = false;
    if (!own.me) { this.keys.snap(own.ack); this.me = this.was = null; return; }
    const me = this.me = { ...own.me };
    this.was = null;
    this.keys.snap(own.ack, going ? k => this.run(k) : null);
    if (fresh) { this.off.clear(); this.was = { ...me }; return; }
    if (this.crashed) this.was = { ...me };
    // With nothing to run again, it is taken to be going as it was.
    const was = this.was ??= { ...me, x: me.x + older!.x - old.x, y: me.y + older!.y - old.y, z: me.z + older!.z - old.z, yaw: me.yaw + turn(older!.yaw - old.yaw), pitch: me.pitch + older!.pitch - old.pitch, w: me.w + older!.w - old.w };
    for (let i = 0; i < AXES.length; i++) {
      const a = AXES[i], d = (q: number) => (a === 'yaw' ? turn(q) : q);
      const v = d(old[a] - older![a]) - d(me[a] - was[a]);
      this.off.shift(i, d(old[a] - me[a]) - v * (1 - this.f), v / TICK);
    }
    if (Math.hypot(this.off.get(0), this.off.get(1), this.off.get(2)) > JUMP) this.off.clear();
  }
  private run(k: P.Control) {
    const { me } = this;
    if (!me) return;
    const was = this.was ? Object.assign(this.was, me) : this.was = { ...me };
    if (this.crashed) return;
    if (P.step(me, k, TICK)) { this.crashed = true; return; }
    // As if it had been going there all along, if the ground put it there.
    const up = bumped(me, was.y);
    if (Math.abs(up) > 1e-3) { was.y += up; was.pitch = me.pitch; }
  }
  /** One tick of our own controls. Gives back what to send. */
  tick(k: P.Control, going: boolean) {
    const full = this.keys.full || this.waiting, sent = this.keys.send(k), { me, was: older } = this;
    this.fade(1); this.f = 0; this.gone--;
    if (!full && going) {
      if (me) Object.assign(this.before, me);
      this.run(k);
      if (me && !this.crashed) soften(this.off, this.before, me);
    } else if (me) {
      this.was = { ...me };
      // Too long without a word from the server and it comes to rest.
      if (full && older) for (const a of AXES) me[a] += (a === 'yaw' ? turn(me[a] - older[a]) : me[a] - older[a]) * SLOWER;
    }
    return sent;
  }
  /** Corrections go as far through the tick as it is drawn, or what a tick changes would show a little early or late. */
  private fade(f: number) { this.off.fade((f < this.f ? 1 + f - this.f : f - this.f) * TICK); this.f = f; }
  /** Draws it just where it is, as after nobody has looked for a while. */
  settle() { this.off.clear(); this.gone = -Infinity; }
  /** On a new connection the server counts our controls from 1 again, so those it never used are forgotten. */
  restart() { this.keys.restart(); this.waiting = true; }
  /** How to draw it, `f` of the way through this tick and `dt` seconds after the last time. It is the same one every time, written over. */
  at(f: number, dt: number) {
    const { me, was, off, drawn: d } = this, missed = Math.round(this.gone + dt / TICK - f);
    this.fade(f); this.gone = f;
    if (!me || !was) return null;
    // Ticks have gone by without us, as one may while a new connection is made. It flies on and is put right, or it would stand still for a frame.
    if (missed > 0) for (let i = 0; i < AXES.length; i++) { const a = AXES[i]; off.shift(i, (a === 'yaw' ? turn(me.yaw - was.yaw) : me[a] - was[a]) * missed, 0); }
    Object.assign(d, me);
    for (let i = 0; i < AXES.length; i++) { const a = AXES[i]; d[a] = was[a] + (a === 'yaw' ? angle(me.yaw - was.yaw) : me[a] - was[a]) * f + off.get(i); }
    if (Math.abs(me.roll - was.roll) <= 0.5) d.roll = was.roll + (me.roll - was.roll) * f;
    return d;
  }
}

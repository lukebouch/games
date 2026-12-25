// Runs your own plane ahead of the server, so it answers at once. Nobody else is guessed at.
import * as physics from '../physics.ts';
import { AXES, Ease, JUMP, apart, bumped, soften } from './ease.ts';
import type { Own } from '../rules.ts';
import { TICK } from '../../../shared/protocol.ts';
import { Predictor } from '../../../kit/net/predictor.ts';

/** How much of its speed is left a tick later when it comes to rest. */
const SLOWER = 0.94;
export class Ahead {
  me: physics.Body | null = null;
  /** A tick ago, for drawing between ticks. */
  was: physics.Body | null = null;
  life = 0;
  /** We think we have hit something, and wait for the server to say. */
  crashed = false;
  /** On a new connection, and it hasn't said anything yet. */
  private waiting = false;
  private keys = new Predictor<physics.Control>();
  private off = new Ease(AXES.length, 10);
  private shown = physics.newBody(0, 0, 0, 0);
  private before = physics.newBody(0, 0, 0, 0);
  /** How much of this tick has been drawn. */
  private part = 1;
  /** How far it was drawn, less the ticks since. */
  private gone = -Infinity;

  /** What the server says. Nothing moves unless the match is in play. */
  snap(own: Own, going: boolean) {
    const { me: old, was: older } = this;
    const fresh = own.life !== this.life || !old;
    this.life = own.life;
    this.crashed = this.waiting = false;
    if (!own.me) {
      this.keys.snap(own.ack);
      this.me = this.was = null;
      return;
    }
    const me = (this.me = { ...own.me });
    this.was = null;
    this.keys.snap(own.ack, going ? controls => this.run(controls) : null);
    if (fresh) {
      this.off.clear();
      this.was = { ...me };
      return;
    }
    if (this.crashed) this.was = { ...me };
    // With nothing to run again, it is taken to be going as it was.
    if (!this.was) {
      this.was = { ...me };
      for (const axis of AXES) this.was[axis] += apart(axis, older!, old);
    }
    for (const [i, axis] of AXES.entries()) {
      const faster = apart(axis, old, older!) - apart(axis, me, this.was);
      this.off.shift(i, apart(axis, old, me) - faster * (1 - this.part), faster / TICK);
    }
    if (Math.hypot(this.off.get(0), this.off.get(1), this.off.get(2)) > JUMP) this.off.clear();
  }
  private run(controls: physics.Control) {
    const { me } = this;
    if (!me) return;
    const was = this.was ? Object.assign(this.was, me) : (this.was = { ...me });
    if (this.crashed) return;
    if (physics.step(me, controls, TICK)) {
      this.crashed = true;
      return;
    }
    // As if it had been going there all along, if the ground put it there.
    const up = bumped(me, was.y);
    if (Math.abs(up) > 1e-3) {
      was.y += up;
      was.pitch = me.pitch;
    }
  }
  /** One tick of our own controls. Gives back what to send. */
  tick(controls: physics.Control) {
    const full = this.keys.full || this.waiting;
    const sent = this.keys.send(controls);
    const { me, was: older } = this;
    this.fade(1);
    this.part = 0;
    this.gone--;
    if (!full) {
      if (me) Object.assign(this.before, me);
      this.run(controls);
      if (me && !this.crashed) soften(this.off, this.before, me);
    } else if (me) {
      this.was = { ...me };
      // Too long without a word from the server and it comes to rest.
      if (older) {
        for (const axis of AXES) me[axis] += apart(axis, me, older) * SLOWER;
      }
    }
    return sent;
  }
  /**
   * Corrections go as far through the tick as it is drawn, or what a tick changes would show a little early or late.
   */
  private fade(part: number) {
    this.off.fade((part < this.part ? 1 + part - this.part : part - this.part) * TICK);
    this.part = part;
  }
  /** Draws it just where it is, as after nobody has looked for a while. */
  settle() {
    this.off.clear();
    this.gone = -Infinity;
  }
  /** On a new connection the server counts our controls from 1 again, so those it never used are forgotten. */
  restart() {
    this.keys.restart();
    this.waiting = true;
  }
  /**
   * How to draw it, `part` of the way through this tick and `dt` seconds after the last time. It is the same one every
   * time, written over.
   */
  at(part: number, dt: number) {
    const { me, was, off, shown: body } = this;
    const missed = Math.round(this.gone + dt / TICK - part);
    this.fade(part);
    this.gone = part;
    if (!me || !was) return null;
    // Ticks have gone by without us, as one may while a new connection is made. It flies on and is put right, or it
    // would stand still for a frame.
    if (missed > 0) {
      for (let i = 0; i < AXES.length; i++) off.shift(i, apart(AXES[i], me, was) * missed, 0);
    }
    Object.assign(body, me);
    for (let i = 0; i < AXES.length; i++) {
      const axis = AXES[i];
      body[axis] = was[axis] + apart(axis, me, was) * part + off.get(i);
    }
    if (Math.abs(me.roll - was.roll) <= 0.5) body.roll = was.roll + (me.roll - was.roll) * part;
    return body;
  }
}

// One tick of what you do: what is pressed, what comes of it at once, and telling the match.
import { fanned } from '../../../engine/ball.ts';
import { tidy, type Control } from '../../../engine/control.ts';
import { empty, reload } from '../../../engine/screen/gun-sounds.ts';
import { TICK } from '../../../shared/protocol.ts';
import { device } from '../../../kit/input/device.ts';
import type { Ball, Body, Weapon } from '../fight/guns.ts';
import { FIRE, JUMP, USE } from '../fight/messages.ts';
import { SENTRY, SNIPER, isThing, specOf } from '../fight/numbers.ts';
import { SNIPE_FOR } from './camera.ts';
import { soundOf } from './events.ts';
import type { Play } from './play.ts';
import { sentrySpot } from './sentry-spot.ts';

/** How far to one side what is in your hands sounds. */
const SIDE = 0.16;

export class Turn {
  private readonly play: Play;
  /** They asked to be something else, by the button for it. */
  private becomes = false;
  /** Out, and Jump has been let go since, so pressing it is asking to be something else. */
  private mayBecome = false;
  constructor(play: Play) {
    this.play = play;
  }
  become() {
    this.becomes = true;
  }
  tick() {
    const { match, between, feel, shots, spectator, strike, input } = this.play;
    if (!match.on) return;
    between.tick();
    feel.climb.tick(0);
    const { active } = input;
    const k = input.tick(TICK);
    if (input.menu && device() === 'pad' && k.go) input.resume();
    shots.tick(match.own.ack);
    if (match.spectating) {
      if (k.dx) spectator.cycle(k.dx);
      if (k.go) spectator.soar();
      return;
    }
    strike.steer(k);
    this.waitForJump(k, active);
    this.lookOn(k);
    this.move(tidy(k));
  }
  /**
   * Picking up a controller can dismiss the mouse prompt in the same tick, so Jump has to be let go while watching before
   * it counts. A fresh Space press after clicking Watch counts even before a frame with no jump in it.
   * `wasActive` is that they already played before this tick.
   */
  private waitForJump(k: ReturnType<Play['input']['tick']>, wasActive: boolean) {
    const { match, input, camera } = this.play;
    const { out } = match.own;
    if (!out || !wasActive || !input.active || camera.soul) this.mayBecome = false;
    else if (!(k.b & JUMP) || input.pressedSpace) this.mayBecome = true;
    if (!out || camera.soul || this.mayBecome || (wasActive && !(k.b & JUMP))) return;
    k.b &= ~JUMP;
    k.go = false;
  }
  /** On to watching somebody else, unless the same button turns them into something. */
  private lookOn(k: ReturnType<Play['input']['tick']>) {
    const { match, input, onlooker, isle } = this.play;
    if (this.becomes) {
      this.becomes = false;
      k.b |= JUMP;
      k.go = true;
    }
    const turns = isle.turns && match.own.out && k.b & JUMP;
    if (input.active && (k.dx || k.go) && !turns) onlooker.switchTo(k.dx < 0 ? -1 : 1);
  }
  private move(k: Control) {
    const { match, ahead, ctx, teacher, feel, ears, isle, carrying, input } = this.play;
    const going = match.view.phase === 'play';
    const { y, vy } = ahead.me ?? { y: 0, vy: 0 };
    const loading = !!ahead.me && ahead.me.reload > 0;
    const before = ahead.me;
    const ball = ahead.tick(match.world, k, going, match.myId);
    const sent = ahead.take(match.shownTick());
    if (sent) ctx.send(sent);
    if (!before && match.own.out && going) isle.after(k, ahead.seq);
    const m = ahead.me;
    if (!m || !going) return;
    // What they moved has moved.
    const row = isle.row();
    if (row) carrying.stow(row, true);
    teacher.watch(k, m, !!ball, loading);
    if (ball) this.fire(ball, m);
    if (!loading && m.reload > 0) ears.tell(reload(m.refill * TICK), SIDE, 0.9);
    if (feel.clicks(!!(k.b & FIRE), m.reload > 0 || !m.ammo)) ears.tell(empty, SIDE);
    if (k.b & USE && isThing(input.item)) isle.used();
    if (k.b & USE && input.item === SENTRY) this.place(k, m);
    feel.moved(m, y, vy, !isle.seat(match.myId));
  }
  private fire(ball: Ball, m: Body & Weapon) {
    const { shots, ahead, struggle, feel, ears, eyes } = this.play;
    struggle.fought(performance.now() / 1000);
    const { x, y, z } = ball;
    const fired = fanned(ball, ahead.seq).map((b, n) => shots.fire(b, m, m.gun, ahead.seq, n));
    feel.fired(specOf(m.gun));
    const { dx, dy, dz } = fired[0];
    if (eyes.outside) ears.sound(soundOf(m.gun), x + dx, y + dy, z + dz, 0.8);
    else ears.tell(soundOf(m.gun), 0.12, 0.8);
    if (m.gun === SNIPER && m.reload > 0 && eyes.magnified) eyes.watchShot(SNIPE_FOR);
  }
  /** The match sets the sentry down, if it can be. */
  private place(k: Control, m: Body) {
    const { hud, ears } = this.play;
    const at = sentrySpot(this.play, m, k.yaw);
    if (typeof at !== 'string') return;
    hud.say(at, performance.now() / 1000);
    ears.tell(empty, SIDE);
  }
}

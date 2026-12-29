// One tick of what you do: what is pressed, what comes of it at once, and telling the match.
import { DROP, FIRE, USE } from '../../../engine/screen/bits.ts';
import { click, empty, reload, swap, swipe } from '../../../engine/screen/gun-sounds.ts';
import { tidy, type Control } from '../../../engine/control.ts';
import { TICK } from '../../../shared/protocol.ts';
import { device } from '../../../kit/input/device.ts';
import type { Ball, Body, Weapon } from '../physics.ts';
import { SENTRY, SNIPER, specOf } from '../rules.ts';
import { SNIPE_FOR } from './camera.ts';
import { soundOf } from './events.ts';
import type { Play } from './play.ts';
import { sentrySpot } from './sentry-spot.ts';

/** How far to one side what is in your hands sounds. */
const SIDE = 0.16;

export class Turn {
  private readonly play: Play;
  constructor(play: Play) {
    this.play = play;
  }
  tick() {
    const { match, between, feel, shots, spectator, input, onlooker } = this.play;
    if (!match.on) return;
    between.tick();
    feel.climb.tick(0);
    const k = this.read();
    shots.tick(match.own.ack);
    if (match.spectating) {
      if (k.dx) spectator.cycle(k.dx);
      if (k.go) spectator.soar();
      return;
    }
    if (input.active && (k.dx || k.go)) onlooker.switchTo(k.dx < 0 ? -1 : 1);
    this.move(tidy(k));
  }
  private read() {
    const { input, ears } = this.play;
    const { light } = input;
    const { scopeLight } = input.prefs;
    const k = input.tick(TICK);
    this.play.orders.tick();
    if (input.light !== light || input.prefs.scopeLight !== scopeLight) ears.tell(click, 0.15);
    if (input.menu && device() === 'pad' && k.go) input.resume();
    return k;
  }
  private move(k: Control) {
    const { match, ahead, ctx, teacher, feel, ears } = this.play;
    const going = match.view.phase === 'play';
    const { y, vy } = ahead.me ?? { y: 0, vy: 0 };
    const loading = !!ahead.me && ahead.me.reload > 0;
    const armed = !ahead.me?.down;
    const swing = ahead.me?.swing ?? 0;
    const ball = ahead.tick(match.world, k, going, match.myId);
    const sent = ahead.take(match.shownTick());
    if (sent) ctx.send(sent);
    const m = ahead.me;
    if (!m || !going) return;
    teacher.watch(k, m, !!ball, loading);
    if (ball) this.fire(ball, m);
    if (m.swing > swing) this.swipe();
    if (!loading && m.reload > 0) ears.tell(reload(m.refill * TICK), SIDE, 0.9);
    if (feel.clicks(!!(k.b & FIRE), m.reload > 0 || !m.ammo)) ears.tell(empty, SIDE);
    this.putDown(k, m, armed);
    if (k.b & USE && this.play.input.item === SENTRY) this.place(k, m);
    feel.moved(m, y, vy);
  }
  private fire(ball: Ball, m: Body & Weapon) {
    const { shots, ahead, struggle, feel, ears, eyes } = this.play;
    struggle.fought(performance.now() / 1000);
    const { x, y, z } = ball;
    const s = shots.fire(ball, m, m.gun, ahead.seq);
    feel.fired(specOf(m.gun));
    if (eyes.outside) ears.sound(soundOf(m.gun), x + s.dx, y + s.dy, z + s.dz, 0.8);
    else ears.tell(soundOf(m.gun), 0.12, 0.8);
    if (m.gun === SNIPER && m.reload > 0 && eyes.magnified) eyes.watchShot(SNIPE_FOR);
  }
  private swipe() {
    this.play.struggle.fought(performance.now() / 1000);
    this.play.ears.tell(swipe, SIDE);
  }
  /** Putting the gun down or picking it up, or trying to from too far away. `armed` is that it was in hand. */
  private putDown(k: Control, m: Weapon, armed: boolean) {
    const { ears, feel, drops } = this.play;
    if (!m.down !== armed) {
      ears.tell(swap, SIDE);
      if (!m.down) feel.drawn();
    } else if (drops && k.b & DROP && m.down) ears.tell(empty, SIDE);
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

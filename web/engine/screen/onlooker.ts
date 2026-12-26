// Looking on while you are out: you see yourself fall, then whoever did it from behind, then where they fell in turn.
import { beside } from '../watching.ts';
import { cast } from '../world.ts';
import { still } from '../../kit/canvas/motion.ts';
import { angle, clamp, lerp } from '../../kit/math.ts';
import { ALIVE, AWAY } from '../match/states.ts';
import type { Body } from './bodies.ts';
import type { View } from './eyes.ts';
import type { Match, PlayerSeen, ViewSeen } from './match.ts';
import type { Play } from './play.ts';
import type { Fallen, Shoulder } from './shoulder.ts';

/** Seconds that you see yourself fall before you watch whoever did it. */
const FALL_FOR = 0.6;
/** Seconds to see them lie there before watching someone else, once out for good. */
const NEXT_AFTER = 3;
/** Seconds that the camera takes from where you fell to behind them, and how many more at most the further that is. */
const SWOOP = 0.5;
const LONGER = 0.4;
const FAR = 150;
/** How high over your feet the camera draws back from where you fell, how fast and how far. */
const CHEST = 1.55;
const DRAWN = 2.6;
const DRAW_SPEED = 6;
const CLEAR = 0.25;

type Watched<P extends PlayerSeen> = {
  readonly match: Match<ViewSeen & { players: P[] }>;
  readonly shoulder: Shoulder;
};

export class Onlooker<P extends PlayerSeen = PlayerSeen> {
  /** You are out, and have been told so. */
  dead = false;
  /** Who is watched, or 0. */
  chased = 0;
  /** Something else of yours has the camera. */
  elsewhere = false;
  /** Where they lie, or were last seen, which stays even if they come back first. */
  fallen: Fallen<P> | null = null;
  private readonly play: Pick<Play, 'hud' | 'eyes' | 'bodies' | 'input'> & Watched<P>;
  private diedAt = 0;
  private killer = 0;
  /** You have been on the field, so there is a place where you fell. */
  private placed = false;
  /** When whoever is watched went down, and how they were last drawn. */
  private fellAt = 0;
  private last: Body | null = null;
  /** Which way you looked when you began to watch them: the mouse turns the camera around them from there. */
  private lookFrom = 0;
  private readonly turned = { yaw: 0, pitch: 0 };
  /** The camera's way from where you fell to behind them: where it set off, when, and over how many seconds. */
  private swoop: (View & { at: number; for: number }) | null = null;
  constructor(play: Pick<Play, 'hud' | 'eyes' | 'bodies' | 'input'> & Watched<P>) {
    this.play = play;
  }
  /** You went out, by the hand of `killer`. */
  died(now: number, killer: number) {
    this.dead = true;
    this.diedAt = now;
    this.killer = killer;
    this.chased = 0;
    this.fallen = null;
  }
  /** You are on the field. */
  alive() {
    this.dead = false;
    this.chased = 0;
    this.fallen = null;
    this.play.shoulder.forget();
  }
  arrived() {
    this.placed = true;
    this.dead = false;
  }

  /** Someone still in to watch, a teammate first, or 0. */
  nextUp(from = 0, by: 1 | -1 = 1) {
    const { match, bodies } = this.play;
    const can = (id: number) => !!(match.player(id)!.f & ALIVE) && !!bodies.get(id)?.shown;
    return beside(match.view.players, match.myId, from, by, can);
  }
  /** On to watching someone else, from behind them. */
  moveTo(id: number) {
    this.chased = id;
    this.fallen = null;
    this.last = null;
    this.swoop = null;
    this.turnFromHere();
  }
  /** Whether they are out for good and watching, and so may choose whom. */
  get choosing() {
    const { match } = this.play;
    return !!match.own.out && !!this.chased && !this.elsewhere && match.latest?.phase === 'play';
  }
  /** The next one still in, either way round. */
  switchTo(by: 1 | -1) {
    const next = this.choosing ? this.nextUp(this.chased, by) : 0;
    if (next) this.moveTo(next);
  }
  /** Who they watch, or 0 for where they fell themselves, and whether there is anyone else to change to. */
  get choice() {
    const { chased } = this;
    if (!this.choosing) return null;
    return { id: chased === this.play.match.myId ? 0 : chased, more: !!this.nextUp(chased) };
  }

  /** Has the camera look on for a frame. False if there is nothing to look on at. */
  look(now: number, dt: number) {
    if (!this.dead) return false;
    if (this.chase(now, dt)) return true;
    const mine = this.placed && this.play.bodies.get(this.play.match.myId);
    if (!mine) return false;
    this.drawBack(mine, now, dt);
    return true;
  }
  /** Drawn back from where you fell, swinging round to face whoever did it, with you between. */
  private drawBack(b: Body, now: number, dt: number) {
    const { match, input, eyes } = this.play;
    const by = this.killerBody();
    if (by && by.shown) {
      const dx = by.x - b.x;
      const dy = by.y + 1.2 - (b.y + CHEST);
      const dz = by.z - b.z;
      const k = still() ? 1 : Math.min(1, dt * 10);
      input.yaw += angle(Math.atan2(-dx, -dz) - input.yaw) * k;
      input.pitch += (clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.6) - input.pitch) * k;
    }
    const far = Math.min(DRAWN, (now - this.diedAt) * DRAW_SPEED) + CLEAR;
    const s = Math.sin(input.yaw);
    const c = Math.cos(input.yaw);
    const wall = cast(match.world, b.x, b.y + CHEST, b.z, s, 0, c, far);
    const d = Math.max(0, (wall ? wall.dist : far) - CLEAR);
    const { cam } = eyes;
    cam.x = b.x + s * d;
    cam.y = b.y + CHEST;
    cam.z = b.z + c * d;
    cam.yaw = input.yaw;
    cam.pitch = input.pitch;
  }
  /** Whoever did it, if that wasn't yourself. */
  private killerBody() {
    const { match, bodies } = this.play;
    const { killer } = this;
    return killer !== match.myId && match.player(killer) ? bodies.get(killer) : undefined;
  }

  /**
   * Once you have fallen, behind whoever splatted you, or over where they fell. False if it isn't time yet, or there is
   * nobody to watch.
   */
  private chase(now: number, dt: number) {
    if (this.placed && now - this.diedAt < FALL_FOR) return false;
    const { match, bodies, input, shoulder } = this.play;
    const cut = !this.chased;
    if (cut && !this.begin(now)) return false;
    // Out for good: a moment after whoever is watched goes down, on to someone still in, a teammate first.
    if (match.own.out && this.fallen && now - Math.max(this.diedAt, this.fellAt) > NEXT_AFTER) {
      const next = this.nextUp();
      if (next) this.moveTo(next);
    }
    const p = match.player(this.chased);
    const d = bodies.get(this.chased);
    if (!this.fallen && d && (!p || !(p.f & ALIVE) || d.out >= 0)) {
      this.fallen = shoulder.fall(d, p, !!p && !!(p.f & AWAY), cut);
      this.fellAt = now;
    }
    const { turned } = this;
    turned.yaw = input.yaw - this.lookFrom;
    turned.pitch = input.pitch;
    if (!this.fallen && d) {
      this.last = d;
      this.behind(d, now, dt, cut);
      return true;
    }
    if (!this.fallen && this.last) this.fallen = shoulder.fall<P>(this.last, undefined, false, cut);
    if (this.fallen) shoulder.lie(this.fallen, dt, cut, turned);
    return true;
  }
  /** Chooses whom to watch first. False for nobody. */
  private begin(now: number) {
    const { match, bodies, hud, eyes } = this.play;
    const { killer, placed } = this;
    const known = this.killerBody();
    if (known && (known.life >= 0 || known.shown)) this.chased = killer;
    else if (placed) this.chased = match.myId;
    else this.chased = match.own.out ? this.nextUp() : 0;
    if (!this.chased) return false;
    hud.wipe();
    // From where you fell to over their shoulder, rather than a cut.
    const b = bodies.get(this.chased);
    const { cam } = eyes;
    this.swoop =
      this.chased === killer && placed && b && !still()
        ? { ...cam, at: now, for: SWOOP + Math.min(LONGER, Math.hypot(b.x - cam.x, b.z - cam.z) / FAR) }
        : null;
    this.turnFromHere();
    return true;
  }
  private turnFromHere() {
    const { input, shoulder } = this.play;
    this.lookFrom = input.yaw;
    input.pitch = 0;
    shoulder.forget();
  }
  private behind(d: Body, now: number, dt: number, cut: boolean) {
    const { shoulder, eyes } = this.play;
    const from = this.swoop;
    const along = from ? (now - from.at) / from.for : 1;
    if (!from || along >= 1) {
      this.swoop = null;
      shoulder.follow(d, dt, cut, this.turned);
      return;
    }
    // Where following them would put the camera, then only part of the way there from where it started.
    shoulder.follow(d, dt, true, this.turned);
    const k = along * along * (3 - 2 * along);
    const { cam } = eyes;
    cam.x = lerp(from.x, cam.x, k);
    cam.y = lerp(from.y, cam.y, k);
    cam.z = lerp(from.z, cam.z, k);
    cam.yaw = from.yaw + angle(cam.yaw - from.yaw) * k;
    cam.pitch = lerp(from.pitch, cam.pitch, k);
  }
}

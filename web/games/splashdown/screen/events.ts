// What the match says has just happened, as it is heard, seen and written up.
import * as sounds from '../../../engine/screen/gun-sounds.ts';
import { replaying } from '../../../shared/client/replay.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SHOTS, squirt } from '../arms/sounds.ts';
import { gunOf, type GameEvent, type Vec } from '../fight/messages.ts';
import { BLAST, ROCKET_BLAST, specOf, type Gun } from '../fight/numbers.ts';
import type { View } from '../protocol.ts';
import { raised, slumped } from '../rescue/sounds.ts';
import type { Play } from './play.ts';
import { armOf } from './shots.ts';
import { DROPS } from './streams.ts';

type Of<Kind extends GameEvent['e']> = Extract<GameEvent, { e: Kind }>;

export const soundOf = (g: Gun) => armOf(g)?.sound ?? SHOTS[g] ?? squirt;
const UP: Vec = [0, 1, 0];

export class Events {
  private readonly play: Play;
  constructor(play: Play) {
    this.play = play;
  }
  heard(e: GameEvent, v: View, now: number) {
    const { play } = this;
    const { shots, ears } = play;
    switch (e.e) {
      case 'shot':
        return this.shot(e);
      case 'paint':
        return shots.marked(e);
      case 'toss':
        if (e.by === play.match.myId) play.teacher.did('grenade');
        return ears.sound(sounds.toss, ...e.at, 0.8);
      case 'placed':
        if (e.by === play.match.myId) play.teacher.did('sentry');
        return ears.sound(sounds.placed, ...e.at, 0.8);
      case 'boom':
        return this.boom(e);
      case 'gone':
        return shots.drop(e.b);
      case 'ding':
        return this.ding(e);
      case 'wreck':
        return this.wreck(e);
      case 'hit':
        return this.hit(e, now);
      case 'out':
        return this.out(e, v, now);
      case 'down':
        return this.down(e, v, now);
      case 'up':
        return this.up(e, v, now);
      case 'back':
        return this.back(e);
      case 'reload':
        return this.reload(e);
    }
  }

  private shot(e: Of<'shot'>) {
    const { shots, ears, bodies, match } = this.play;
    shots.heard(e);
    if (e.sentry) ears.sound(armOf(e.gun)?.sound ?? sounds.sentry, ...e.at, 0.6);
    else if (e.by !== match.myId) {
      bodies.of(e.by).kick = 1;
      ears.sound(soundOf(e.gun), ...e.at, 0.7);
    }
  }
  private boom(e: Of<'boom'>) {
    const { ears, spray } = this.play;
    if (e.gun) {
      const { reach, marks } = specOf(e.gun).blast!;
      ears.sound(armOf(e.gun)?.burst ?? sounds.boom, ...e.at, 1);
      spray.burst(e.at, UP, DROPS, marks * 3, reach * 0.8);
      return;
    }
    ears.sound(sounds.boom, ...e.at, e.rocket ? 1.5 : 1.2);
    spray.burst(e.at, UP, DROPS, e.rocket ? 140 : 90, (e.rocket ? ROCKET_BLAST : BLAST) * 0.8);
  }
  private ding(e: Of<'ding'>) {
    const { shots, ears, spray, match, isle } = this.play;
    shots.drop(e.b);
    const soft = isle.soft(e.at);
    spray.burst(e.at, e.n, DROPS, 6, 1, false);
    ears.sound(soft ? sounds.splat : sounds.ding, ...e.at, 0.5);
    if (e.by === match.myId && !soft) ears.tell(sounds.safe);
  }
  private wreck(e: Of<'wreck'>) {
    const { ears, spray } = this.play;
    const [x, y, z] = e.at;
    ears.sound(sounds.boom, x, y, z, 0.6);
    spray.burst([x, y + 0.6, z], UP, DROPS, 40, 2);
  }
  private hit(e: Of<'hit'>, now: number) {
    const { shots, ears, spray, match, struggle, hud } = this.play;
    const mine = e.on === match.myId;
    const byMe = e.by === match.myId;
    shots.drop(e.b);
    if (mine) struggle.fought(now);
    else spray.burst(e.at, e.n, DROPS, e.safe ? 5 : 16, 1, !e.safe);
    if (byMe && !mine) {
      const did = didOf(e);
      hud.hit(did);
      ears.tell(HITS[did]);
    } else if (mine && e.safe) ears.tell(sounds.safe);
    ears.sound(sounds.splat, ...e.at, mine || byMe ? 0.55 : 1);
  }
  private out(e: Of<'out'>, v: View, now: number) {
    const { ears, spray, match, hud, bodies, eyes, input, spectator } = this.play;
    if (!replaying()) hud.splat(v, e, now);
    const b = bodies.of(e.on);
    b.out = 0;
    if (e.on === match.myId) {
      hud.mask(e.id);
      ears.tell(sounds.out);
      Object.assign(b, eyes.feet);
      b.yaw = input.yaw;
      b.shown = true;
    }
    if (b.shown) spray.burst([b.x, b.y + 1.1, b.z], UP, DROPS, 34, 1.35);
    spectator.notice(e.by, now);
  }
  /** Soaked through, but only as far as the ground. */
  private down({ by, on }: Of<'down'>, v: View, now: number) {
    const { ears, spray, match, hud, bodies } = this.play;
    if (!replaying()) hud.splat(v, { by, on, down: 1 }, now);
    const b = bodies.of(on);
    if (on === match.myId) return ears.tell(slumped);
    if (!b.shown) return;
    ears.sound(slumped, b.x, b.y + 0.5, b.z, 0.9);
    spray.burst([b.x, b.y + 0.9, b.z], UP, DROPS, 24, 1.1);
  }
  private up({ by, on }: Of<'up'>, v: View, now: number) {
    const { ears, match, hud, bodies } = this.play;
    if (!replaying()) hud.splat(v, { by, on, up: 1 }, now);
    const b = bodies.of(on);
    if (on === match.myId || by === match.myId) ears.tell(raised);
    else if (b.shown) ears.sound(raised, b.x, b.y + 1, b.z, 0.5);
  }
  private back(e: Of<'back'>) {
    const { ears, match, bodies } = this.play;
    bodies.of(e.on).out = -1;
    if (e.on !== match.myId) ears.sound(sounds.back, ...e.at, 0.4);
  }
  private reload(e: Of<'reload'>) {
    const { ears, match, bodies } = this.play;
    const b = bodies.of(e.by);
    b.load = 0;
    if (e.by === match.myId) return;
    const hands = () => ({ x: b.x, y: b.y + 1.2 - b.crouch * 0.45, z: b.z });
    const seconds = specOf(gunOf(match.player(e.by)?.f ?? 0)).reload * TICK;
    ears.sound(sounds.reload(seconds), b.x, hands().y, b.z, 0.5, { follow: hands });
  }
}
/** What a ball of yours did to whoever it hit. */
function didOf(e: Of<'hit'>) {
  if (e.safe) return 'safe';
  return e.wet ? 'wet' : 'out';
}
const HITS = { safe: sounds.safe, wet: sounds.splat, out: sounds.splatted };

// What the match says has just happened, as it is heard, seen and written up.
import * as sounds from '../../../engine/screen/gun-sounds.ts';
import type { Sound } from '../../../engine/screen/gun-sounds.ts';
import { replaying } from '../../../shared/client/replay.ts';
import { TICK } from '../../../shared/protocol.ts';
import { UNARMED, gunOf, type FlagDid, type GameEvent, type Vec, type View } from '../protocol.ts';
import { BLAST, BUCKET, MACHINE, PISTOL, RIFLE, SNIPER, TEAM_NAMES, specOf, type Shooter } from '../rules.ts';
import type { Play } from './play.ts';

type Of<Kind extends GameEvent['e']> = Extract<GameEvent, { e: Kind }>;

const SHOTS: Partial<Record<Shooter, Sound>> = {
  [RIFLE]: sounds.shot,
  [SNIPER]: sounds.snipe,
  [PISTOL]: sounds.pop,
  [MACHINE]: sounds.rattle,
  [BUCKET]: sounds.slosh,
};
export const soundOf = (g: Shooter) => SHOTS[g] ?? sounds.shot;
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
      case 'swipe':
        return this.swipe(e);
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
      case 'back':
        return this.back(e);
      case 'thaw':
        return this.thaw(e, now);
      case 'hill':
        return this.hill(e);
      case 'flag':
        return this.flag(e, now);
      case 'reload':
        return this.reload(e);
    }
  }

  private shot(e: Of<'shot'>) {
    const { shots, ears, bodies, match } = this.play;
    shots.heard(e);
    if (e.sentry) ears.sound(sounds.sentry, ...e.at, 0.6);
    else if (e.by !== match.myId) {
      if (e.gun !== BUCKET) bodies.of(e.by).kick = 1;
      ears.sound(soundOf(e.gun), ...e.at, 0.7);
    }
  }
  private swipe(e: Of<'swipe'>) {
    const { ears, brushes, match } = this.play;
    if (e.by === match.myId) return;
    brushes.swung(e.by, !!((match.player(e.by)?.f ?? 0) & UNARMED));
    ears.sound(sounds.swipe, ...e.at, 0.6);
  }
  private boom(e: Of<'boom'>) {
    const { ears, spray, colour } = this.play;
    ears.sound(sounds.boom, ...e.at, 1.2);
    spray.burst(e.at, UP, colour(e.by), 90, BLAST * 0.8);
  }
  private ding(e: Of<'ding'>) {
    const { shots, ears, spray, match, colour } = this.play;
    shots.drop(e.b);
    spray.burst(e.at, e.n, colour(e.by), 6, 1, false);
    ears.sound(sounds.ding, ...e.at, 0.5);
    if (e.by === match.myId) ears.tell(sounds.safe);
  }
  private wreck(e: Of<'wreck'>) {
    const { ears, spray, colour } = this.play;
    const [x, y, z] = e.at;
    ears.sound(sounds.boom, x, y, z, 0.6);
    spray.burst([x, y + 0.6, z], UP, colour(e.of), 40, 2);
  }
  private hit(e: Of<'hit'>, now: number) {
    const { shots, ears, spray, match, colour, struggle, hud } = this.play;
    const mine = e.on === match.myId;
    const byMe = e.by === match.myId;
    shots.drop(e.b);
    if (mine) struggle.fought(now);
    else spray.burst(e.at, e.n, colour(e.by), e.safe ? 5 : 16, 1, !e.safe);
    if (byMe && !mine) {
      hud.hit(e.safe ? 'safe' : 'out');
      ears.tell(e.safe ? sounds.safe : sounds.splatted);
    } else if (mine && e.safe) ears.tell(sounds.safe);
    ears.sound(sounds.splat, ...e.at, mine || byMe ? 0.55 : 1);
  }
  private out(e: Of<'out'>, v: View, now: number) {
    const { ears, spray, match, colour, hud, bodies, eyes, input, spectator } = this.play;
    if (!replaying()) hud.splat(v, e, now);
    const b = bodies.of(e.on);
    const c = colour(e.by);
    b.out = 0;
    b.paint = c;
    if (e.on === match.myId) {
      hud.mask(c, e.id);
      ears.tell(sounds.out);
      Object.assign(b, eyes.feet);
      b.yaw = input.yaw;
      b.shown = true;
    }
    if (b.shown) spray.burst([b.x, b.y + 1.1, b.z], UP, c, 34, 1.35);
    spectator.notice(e.by, now);
  }
  private back(e: Of<'back'>) {
    const { ears, match, bodies, views } = this.play;
    bodies.of(e.on).out = -1;
    if (e.on === match.myId) views.cameAt = e.at;
    else ears.sound(sounds.back, ...e.at, 0.4);
  }
  private thaw(e: Of<'thaw'>, now: number) {
    const { ears, hud, match, views } = this.play;
    // Beside a teammate, face their way instead of looking out from the nearest base.
    if (e.on === match.myId) views.cameAt = null;
    if (replaying()) return;
    if (e.on === match.myId) hud.say(`${hud.name(e.by)} thawed you!`, now);
    if (e.by === match.myId) {
      ears.tell(sounds.point);
      hud.say(`You thawed ${hud.name(e.on)}!`, now);
    }
  }
  private hill(e: Of<'hill'>) {
    const { ears, match } = this.play;
    const { mine } = match;
    const ours = match.teams ? mine?.team === e.by : e.by === match.myId;
    ears.tell(sounds.hill(!mine || ours));
  }
  private flag(e: Of<'flag'>, now: number) {
    if (replaying()) return;
    const { ears, match, hud, spectator } = this.play;
    const { mine } = match;
    const ours = mine?.team === e.of;
    const good = e.did === 'home' || e.did === 'drop' ? ours : !ours;
    const who = e.by === match.myId ? 'You' : hud.name(e.by);
    hud.say(flagWords(e.did, who, `${TEAM_NAMES[e.of]} flag`), now);
    ears.tell(e.did === 'score' && good ? sounds.earn : sounds.hill(!mine || good));
    if (e.did === 'take') spectator.notice(e.by, now);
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

function flagWords(did: FlagDid, who: string, flag: string) {
  switch (did) {
    case 'home':
      return `The ${flag} is back home`;
    case 'take':
      return `${who} took the ${flag}`;
    case 'drop':
      return `${who} dropped the ${flag}`;
    case 'score':
      return `${who} captured the ${flag}!`;
  }
}

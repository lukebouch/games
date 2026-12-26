// What is heard of the animals: what each says as it makes up its mind, as it is hit, and now and then to itself.
import type { Sound } from '../../../../engine/sounds.ts';
import { honks } from '../../forage/beasts.ts';
import type { Stage } from '../../parts.ts';
import { LEADER, YOUNG, type Name } from '../kinds.ts';
import * as S from '../sounds.ts';
import { BOLT, FLY, GO, HIDE, LEAP, LOOK, SOAR, SWARM, WARN, type Act } from '../way.ts';
import type { Beast } from './beasts.ts';

type Voice = readonly [idle: Sound | null, wary: Sound | null, off: Sound | null];
/** What each says to itself, says when it looks up, and says when it is off. */
const VOICE: Partial<Record<Name, Voice>> = {
  bison: [S.snort, S.snort, S.snort],
  moose: [S.moo, S.snort, S.snort],
  bear: [null, S.snort, S.roar],
  elk: [S.bugle, S.blow, S.blow],
  deer: [null, S.blow, S.blow],
  cow: [S.moo, S.moo, S.moo],
  fox: [S.yelp, null, S.yelp],
  marmot: [null, S.whistle, S.whistle],
  raccoon: [S.chitter, null, S.chitter],
  beaver: [null, S.slap, S.slap],
  roadrunner: [S.beep, S.beep, S.beep],
  hen: [S.cluck, S.cluck, S.cluck],
  crab: [null, S.click, S.click],
  seal: [S.bark, S.bark, S.bark],
  duck: [S.quack, S.quack, S.quack],
  goose: [S.honk, S.honk, S.honk],
  crow: [S.caw, S.caw, S.caw],
  pelican: [S.croak, null, S.croak],
  macaw: [S.squawk, S.squawk, S.squawk],
  eagle: [S.scream, null, null],
  bat: [null, null, S.squeal],
  rabbit: [null, null, S.squeal],
  armadillo: [null, null, S.squeal],
};
const MUTE: Voice = [null, null, null];
const voiceOf = (b: Beast) => VOICE[b.k.name as Name] ?? MUTE;
/** Seconds before one says anything again, and before another of its kind is heard going. */
const BREATH = 0.7;
const TOGETHER = 1.2;
/** How far off one may be that has something to say for itself, in metres. */
const EARSHOT = 55;

export class Voices {
  private readonly s: Stage;
  /** Seconds that have gone by. */
  now = 0;
  private chat = 2;
  /** When each kind was last heard going, by the first of them, so that a flock makes one noise. */
  private readonly gone = new Map<string, number>();

  constructor(s: Stage) {
    this.s = s;
  }
  private speak(b: Beast, sound: Sound | null, loud: number) {
    if (!sound || this.now - b.said <= BREATH) return;
    b.said = this.now;
    this.s.sound(sound, b.at.x, b.at.y + b.k.size[2] * 0.7, b.at.z, loud);
  }
  /** Whether it is the first of its kind in a while to be heard doing that, which it then has been. */
  private first(b: Beast, what: number): boolean {
    const herd = b.k.name + what;
    if (this.now - (this.gone.get(herd) ?? -9) <= TOGETHER) return false;
    this.gone.set(herd, this.now);
    return true;
  }
  /** It has just made up its mind to do something else than it `was` at. */
  changed(b: Beast, was: Act) {
    const [what] = b.act;
    const loud = b.k.temper ? 1.3 : 0.8;
    const [, wary, off] = voiceOf(b);
    if (what === FLY || what === SWARM) {
      if (!this.first(b, what)) return;
      this.s.sound(what === SWARM ? S.pour : S.burst, b.at.x, b.at.y + 1, b.at.z, 1.7);
      this.speak(b, off, 1.4);
      return;
    }
    if (what === WARN) {
      this.speak(b, b.k.name === 'bear' ? S.roar : S.snort, 1.5);
      return;
    }
    if (what === was[0]) return;
    if ((what === BOLT || what === HIDE || what === LEAP) && this.first(b, what)) this.speak(b, off, loud);
    if (what === LOOK && this.first(b, what)) this.speak(b, wary, loud * 0.8);
  }
  /** It has been splatted. */
  hit(b: Beast) {
    this.speak(b, voiceOf(b)[2] ?? S.yelp, 1);
  }
  /** One of those near by has something to say for itself, every few seconds. */
  frame(dt: number, all: readonly Beast[], grazed: readonly number[]) {
    this.now += dt;
    if ((this.chat -= dt) >= 0 || !all.length) return;
    this.chat = 1.6 + Math.random() * 3.4;
    const eye = this.s.field.cam.position;
    const near = all.filter(b => Math.hypot(b.at.x - eye.x, b.at.z - eye.z) < EARSHOT && atEase(b.act[0]));
    const b = near[Math.floor(Math.random() * near.length)];
    if (b) this.speak(b, honks(grazed, all.indexOf(b)) ? S.honk : idle(b), b.k.life === 'soar' ? 1 : 0.55);
  }
}
const atEase = (act: number) => act < BOLT || act === SOAR || act === GO;
/** What it says to itself. */
function idle(b: Beast): Sound | null {
  if (b.k.name === 'hen' && b.look === LEADER) return S.crow;
  return b.look === YOUNG ? null : voiceOf(b)[0];
}

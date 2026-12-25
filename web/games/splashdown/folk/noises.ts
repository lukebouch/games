// What is heard of the island's people: what they say, and what they are at.
import type { Sound } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import { creak } from '../toys/sounds.ts';
import { cluck } from '../wildlife/sounds.ts';
import { BOARDS, DOWN, FILLS, GONE, HABIT, HOVER, NAP, PACK, RISE, SAIL } from './act.ts';
import { CART, DUCKS, HIT, SLIDE, TWISTER, WAVE, WOKEN, type Cue } from './lines.ts';
import { GUS, HETTY, OOMPAH, PLUM } from './people.ts';
import { ownTime } from './moving.ts';
import { ahead, favourOf, isAsleep, type One } from './seen.ts';
import * as sounds from './sounds.ts';

/** How near somebody has to be to hear what they say, to hear them begin something and go on with it, and the band. */
const HEARD = 26;
const BEGINS = 45;
const NOISES = 48;
const BAND = 46;

const HIGH_VOICED = new Set<Cue>([HIT, DUCKS, WAVE, CART, TWISTER, SLIDE]);
function moodOf(cue: Cue): number {
  if (HIGH_VOICED.has(cue)) return 1;
  return cue === WOKEN ? -0.6 : 0;
}

export class Noises {
  private readonly stage: Stage;
  /** How many bars the band has played, if it had never stopped. */
  private bar = 0;
  constructor(stage: Stage) {
    this.stage = stage;
  }

  /** How far they are from whoever is looking. */
  far({ at }: One): number {
    const eye = this.stage.field.cam.position;
    return Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
  }
  private play({ at }: One, sound: Sound, loud: number) {
    const mouth = () => ({ x: at.x, y: at.y + 1.5, z: at.z });
    this.stage.sound(sound, at.x, at.y + 1.5, at.z, loud, { follow: mouth });
  }
  /** Somebody opens their mouth. */
  says(o: One, words: string, cue: Cue) {
    if (words && this.far(o) < HEARD) this.play(o, sounds.murmur(o.person.voice, words, moodOf(cue)), 0.9);
  }
  /** They have just begun that. */
  begins(o: One, what: number) {
    if (this.far(o) > BEGINS) return;
    if (what === PACK) this.play(o, sounds.click, 0.8);
    else if (what === DOWN) this.play(o, creak, 0.9);
  }
  /** One noise at a time from each, when it is due. */
  goesOn(o: One, dt: number) {
    const { act: what, rest } = o.bodies[0].pose;
    if (this.far(o) > NOISES || what === GONE) return;
    const now = ownTime(o, this.stage.now());
    /** True once every so many seconds. */
    const isDue = (each: number, from = 0) => Math.floor((now - from) / each) !== Math.floor((now - from - dt) / each);
    const { busy } = o.setting;
    if (busy && o.who === GUS && isDue(1 / 0.62, 0.72 / 0.62)) this.digs(o);
    else if (busy && o.who === PLUM && isDue(Math.PI / 2.6)) this.play(o, sounds.sweep, 0.7);
    else if (busy && o.who === HETTY && isDue(2.9)) this.play(o, cluck, 0.4);
    else if (what === NAP && rest > 1 && isDue(3.93)) this.play(o, sounds.snore, 0.7);
    else if (what === RISE && rest < 16 && isDue(rest < FILLS ? 1.2 : 2.8)) this.play(o, sounds.burner, 0.8);
    else if (what === HOVER && rest < FILLS && isDue(FILLS / 9)) this.play(o, sounds.puff, 0.7);
    else if (what === SAIL && rest > BOARDS && isDue((Math.PI * 2) / 2.3)) this.play(o, sounds.row, 0.8);
  }
  private digs(o: One) {
    this.play(o, sounds.pick, 0.55);
    const { x, z } = ahead(o.work, 1.05);
    this.stage.burst([x, o.work.y + 0.15, z], [0, 1, 0], '#8a6242', 5, 0.7, false);
  }
  /** A bar at a time of the Professor's tune, for as long as he is at it. */
  band(all: readonly One[], time: number) {
    const bar = Math.floor(time / sounds.BAR);
    if (bar === this.bar) return;
    this.bar = bar;
    const o = all.find(({ who }) => who === OOMPAH);
    if (!o || this.far(o) >= BAND || isAsleep(o)) return;
    if (o.setting.busy || (o.act[0] === HABIT && o.at.rest >= 0))
      this.play(o, sounds.oompah(bar, favourOf(o)?.thing === 'drumstick'), 0.5);
  }
}

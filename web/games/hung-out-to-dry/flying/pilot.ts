// Your own plane, a tick at a time: what your controls do at once, before the server has said a word, and what you
// hear of it.
import * as physics from '../physics.ts';
import * as rules from '../rules.ts';
import { aim } from '../line/line.ts';
import type { Pins } from '../line/pins.ts';
import * as sounds from '../sound/sounds.ts';
import type { Speaker } from '../sound/speaker.ts';
import type { Aloft } from './aloft.ts';
import { TICK } from '../../../shared/protocol.ts';

/** How your plane was a tick ago, to hear of what has changed. */
type Was = { boosting: boolean; roll: number; dry: boolean; pins: number; safe: boolean };

export class Pilot {
  /** What the server says is yours. */
  own: rules.Own = { ack: 0, me: null, pins: 0, pinIn: 0, out: 0, life: 0 };
  /** Our crash has been seen, though the server may not have said so. */
  wrecked = false;
  private was: Was = { boosting: false, roll: 0, dry: false, pins: rules.PINS, safe: false };
  /** Until another pin may be fired. */
  private rest = 0;
  private id: number;
  private sky: Aloft;
  private pins: Pins;
  private speaker: Speaker;
  private crashed: (at: rules.Vec) => void;
  constructor(id: number, sky: Aloft, pins: Pins, speaker: Speaker, crashed: (at: rules.Vec) => void) {
    this.id = id;
    this.sky = sky;
    this.pins = pins;
    this.speaker = speaker;
    this.crashed = crashed;
  }
  get boosting() {
    return this.was.boosting;
  }
  /** It is all over, and nobody boosts any more. */
  coast() {
    this.was.boosting = false;
  }
  /** One tick in play, once the controls have been sent. False if there is no plane to fly. */
  tick(controls: physics.Control) {
    const { sky, speaker, own } = this;
    const { me, crashed } = sky.ahead;
    if (!me) {
      this.was.boosting = this.wrecked = false;
      this.was.roll = 0;
      return false;
    }
    if (crashed && !this.wrecked) this.crashed([me.x, me.y, me.z]);
    this.wrecked = crashed;
    // Our own pins leave at once.
    this.rest = Math.max(0, this.rest - TICK);
    if (controls.fire && !this.rest && !crashed && own.pins > this.pins.guessed) {
      this.rest = rules.PIN_REST;
      speaker.tell(sounds.pin());
      this.pins.fire(this.id, [me.x, me.y, me.z], aim(me, this.foes()), true);
    }
    this.hear(me, controls);
    return true;
  }
  /** Says what has changed since the last tick. */
  private hear(me: physics.Body, controls: physics.Control) {
    const { was, own, speaker } = this;
    const boosting = physics.boosting(me, controls);
    const safe = !!((this.sky.shown!.players.find(p => p.id === this.id)?.f ?? 0) & rules.SAFE);
    if (boosting && !was.boosting) speaker.tell(sounds.boost);
    if (me.roll > was.roll + 0.5) speaker.tell(sounds.roll);
    if (me.dry && !was.dry) speaker.tell(sounds.spent);
    if (own.pins > was.pins) speaker.tell(sounds.reload);
    if (was.safe && !safe) speaker.tell(sounds.bare);
    was.boosting = boosting;
    was.roll = me.roll;
    was.dry = me.dry;
    was.pins = own.pins;
    was.safe = safe;
  }
  /** Whoever's line we could cut. */
  private foes() {
    const { players } = this.sky.shown!;
    const mine = players.find(p => p.id === this.id);
    if (!mine) return [];
    return players
      .filter(p => rules.rivals(mine, p) && !(p.f & rules.SAFE) && p.kinds && this.sky.drawn(p.id).on)
      .map(p => this.sky.drawn(p.id));
  }
}

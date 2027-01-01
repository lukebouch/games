// The one place everything that happens is answered: what is heard, what is said, what is seen and what is felt.
import * as rules from './rules.ts';
import { gate, GATES, lapTime } from './rally.ts';
import * as land from './land.ts';
import type { Aloft } from './flying/aloft.ts';
import type { Pilot } from './flying/pilot.ts';
import type { Hud } from './hud/hud.ts';
import type { Pour, Whisks } from './line/airborne.ts';
import type { Colors } from './line/colors.ts';
import type { Pins } from './line/pins.ts';
import type { Moments } from './marks/moments.ts';
import * as sounds from './sound/sounds.ts';
import type { Speaker } from './sound/speaker.ts';
import type { Viewer } from './watching/viewer.ts';
import { replaying } from '../../shared/client/replay.ts';

type Of<Kind> = Extract<rules.Event, { e: Kind }>;
/** Everything that has something to do with it. `me` is who we are, and `who` what somebody is called. */
export type Audience = {
  me: number;
  who: (id: number) => string;
  feed: (words: string) => void;
  hud: Hud;
  sky: Aloft;
  pilot: Pilot;
  viewer: Viewer;
  speaker: Speaker;
  colors: Colors;
  moments: Moments;
  whisks: Whisks;
  pour: Pour;
  pins: Pins;
};

export class Happenings {
  private to: Audience;
  constructor(audience: Audience) {
    this.to = audience;
  }
  /**
   * `was` is how everything was shown before it, and `held` how much on our line only we know of yet, if that is whose
   * it was.
   */
  answer(e: rules.Event, was: rules.View | null, held: number) {
    // What nobody saw would all be seen at once by whoever looks again.
    const show = !replaying() && !document.hidden;
    switch (e.e) {
      case 'take':
      case 'catch':
        return this.gained(e, show);
      case 'cut':
        return this.cut(e, held, show);
      case 'crash':
        return this.crash(e, held, show);
      case 'gate':
        return this.gate(e, show);
      case 'bank':
        return this.bank(e, was, held, show);
      case 'pin':
        return this.pin(e, show);
      case 'scrape':
      case 'splash':
        return this.touched(e, show);
      case 'warn':
        return this.to.speaker.tell(sounds.warn);
      case 'move':
        return this.moved(was, show);
    }
  }
  private plane(id: number) {
    return this.to.sky.shown!.players.find(p => p.id === id);
  }
  /** The start of a line about what somebody did. */
  private you(id: number) {
    return id === this.to.me ? 'You' : this.to.who(id);
  }
  private gained(e: Of<'take' | 'catch'>, show: boolean) {
    const { me, sky, speaker, colors, moments, whisks } = this.to;
    const n = this.plane(e.id)?.kinds.length ?? 1;
    const caught = e.e === 'catch';
    const sound = caught ? sounds.grab : sounds.take;
    colors.took(e.id, e.p, caught, sky.shown!.time);
    if (e.id === me) speaker.tell(sound(n));
    else speaker.from(e.p, vol => sound(n, vol * 0.5), 120);
    if (!show) return;
    if (caught) moments.caught(e.p);
    else moments.take(e.p);
    whisks.add(e.id, e.p);
  }
  private cut(e: Of<'cut'>, held: number, show: boolean) {
    const { me, who, feed, hud, sky, viewer, speaker, colors, moments } = this.to;
    colors.lost(e.on, e.n, sky.loose, held);
    if (e.on === me || e.by === me) speaker.tell(sounds.cut(e.on === me));
    else speaker.from(e.p, vol => sounds.cut(false, vol));
    if (show) moments.cut(e.p, e.n, sky.all.get(e.by));
    if (e.by === me) {
      hud.say(`You cut ${e.n} off ${who(e.on)}`, 'good');
      viewer.eye.knock(0.35);
    } else if (e.on === me) {
      hud.say(`${who(e.by)} cut ${e.n} off you`, 'bad');
      viewer.eye.knock(0.8);
    }
    if (show) feed(`${this.you(e.by)} cut ${e.n} off ${e.on === me ? 'you' : who(e.on)}`);
    viewer.happened(e.by);
  }
  private crash(e: Of<'crash'>, held: number, show: boolean) {
    const { me, sky, speaker, colors, pilot } = this.to;
    colors.lost(e.id, e.n, sky.loose, held);
    if (e.id !== me) speaker.from(e.p, sounds.crash, 340);
    if (e.id !== me || !pilot.wrecked) this.wreck(e.id, e.p, e.n, show);
  }
  /** Our own is seen as soon as it happens here, as the server always says the same a moment later. */
  wreck(id: number, at: rules.Vec, n = this.plane(id)?.kinds.length ?? 0, show = true) {
    const { me, sky, viewer, speaker, moments } = this.to;
    const plane = this.plane(id);
    if (id === me) {
      speaker.tell(sounds.crash());
      viewer.eye.knock(1);
    }
    const { color, team } = plane ?? { color: 0, team: rules.SOLO };
    if (show) moments.crash(at, id, n, sky.all.get(id), { color, team });
  }
  private gate(e: Of<'gate'>, show: boolean) {
    const { me, feed, hud, sky, viewer, speaker, moments } = this.to;
    const label = e.lap
      ? `Lap ${e.score / GATES.length} · ${lapTime(e.lap)}`
      : `Gate ${((e.score - 1) % GATES.length) + 1}`;
    if (e.id === me || e.id === viewer.watched) {
      speaker.tell(sounds.bank(e.lap ? 8 : 1));
      hud.say(label, e.lap ? 'good' : 'quiet');
      if (show)
        moments.bank(e.p, e.lap ? 8 : 1, sky.all.get(e.id), this.plane(e.id)?.color ?? 0, gate(e.score - 1).yaw);
    }
    if (show && e.lap) feed(`${this.you(e.id)} · ${label}`);
    if (e.lap) viewer.happened(e.id);
  }
  private bank(e: Of<'bank'>, was: rules.View | null, held: number, show: boolean) {
    const { me, feed, hud, sky, viewer, speaker, colors, moments, pour } = this.to;
    if (e.id === me) {
      speaker.tell(sounds.bank(e.n));
      hud.gain(e.n);
      viewer.eye.knock(0.4);
    } else {
      speaker.from(e.p, vol => sounds.bank(e.n, vol), 400);
    }
    if (show) {
      const plane = sky.all.get(e.id);
      const hoop = land.spots()[sky.shown!.hoop.at];
      const kinds = was?.players.find(p => p.id === e.id)?.kinds ?? '';
      feed(`${this.you(e.id)} delivered ${e.n}`);
      moments.bank(e.p, e.n, plane, this.plane(e.id)?.color ?? 0, hoop.yaw);
      if (plane) pour.add(e.id, plane, kinds, e.n, hoop, e.id === viewer.watched && viewer.chased);
    }
    colors.lost(e.id, e.n, [], held);
  }
  private pin(e: Of<'pin'>, show: boolean) {
    const { me, speaker, pins } = this.to;
    const mine = e.id === me;
    if (mine && pins.confirm(e.p, e.v)) return;
    if (mine) speaker.tell(sounds.pin());
    else speaker.from(e.p, sounds.pin);
    if (show) pins.fire(e.id, e.p, e.v, false);
  }
  /** The ground or the sea, without crashing. */
  private touched(e: Of<'scrape' | 'splash'>, show: boolean) {
    const { me, sky, viewer, speaker, moments } = this.to;
    const ground = e.e === 'scrape';
    const sound = ground ? sounds.scrape : sounds.splash;
    if (e.id === me) {
      speaker.tell(sound());
      if (ground) viewer.eye.knock(0.45);
    } else {
      speaker.from(e.p, sound, ground ? 140 : 160);
    }
    if (!show) return;
    const plane = sky.all.get(e.id);
    if (ground) moments.scrape(e.p, plane);
    else moments.splash(e.p, plane);
  }
  private moved(was: rules.View | null, show: boolean) {
    const { sky, speaker, moments } = this.to;
    speaker.tell(sounds.move);
    if (show && was) moments.move(land.spots()[was.hoop.at], land.spots()[sky.shown!.hoop.at]);
  }
}

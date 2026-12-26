// What you hear of the field: at a place, in your own ears, and what the field sounds like of itself.
import { Ambience, type Heard } from '../ambience.ts';
import { arenaAudio, type Motion } from '../spatial.ts';
import { sees, type World } from '../world.ts';
import { effect } from '../../shared/client/audio.ts';
import { horn, type Sound } from './gun-sounds.ts';
import * as sounds from './gun-sounds.ts';
import type { Play } from './play.ts';

/** Sounds are written against the music's clock, and start this many seconds back on it. */
const LEAD = 0.2;

export class Ears {
  /** The field is only being looked over, so nothing on it performs for them. */
  away = false;
  private readonly play: Pick<Play, 'field' | 'match' | 'eyes'>;
  private readonly audio: ReturnType<typeof arenaAudio>;
  private ambience: Ambience | null = null;
  /** The notes that a horn on the field plays from. */
  private readonly scale: () => Parameters<typeof horn>[1];
  private readonly hear = (h: Heard) => this.voice(h);

  constructor(play: Pick<Play, 'field' | 'match' | 'eyes'>, scale: () => Parameters<typeof horn>[1]) {
    this.play = play;
    this.scale = scale;
    this.audio = arenaAudio(play.eyes.cam);
    // Respond to a visible little performance, never to a hidden paint hit.
    play.field.hearScenery = (cue, x, y, z, loud) => {
      const { field, match, eyes } = play;
      const { cam } = eyes;
      if (this.away || !match.land || !field.inView(x, y, z, 0)) return false;
      if (!sees(match.land, cam.x, cam.y, cam.z, x, y, z)) return false;
      this.sound(sounds[cue], x, y, z, loud);
      return true;
    };
  }
  /** A sound at a place. */
  sound(s: Sound, x: number, y: number, z: number, loud = 1, motion?: Motion) {
    const { match } = this.play;
    const route = this.audio.source(match.world, { x, y, z }, loud, motion);
    if (route) effect(s, match.clock() - LEAD, route);
  }
  /** A sound in your own ears, `side` from -1 for the left to 1. */
  tell(s: Sound, side = 0, loud = 1) {
    effect(s, this.play.match.clock() - LEAD, this.audio.local(side, loud));
  }
  arrive(w: World) {
    this.ambience = new Ambience(w);
  }
  frame(dt: number, night: boolean) {
    this.audio.follow();
    // Battery saver spares these, as it spares every other sound: it saves on drawing.
    this.ambience?.tick(dt, this.play.eyes.cam, night, this.play.field.clock, this.hear);
  }
  /** Something at `at` was hit, and may ring. */
  strike(at: readonly number[]) {
    // By a clock that runs whether or not frames are drawn, so a hidden tab or a field not yet drawn still rings each
    // time.
    const rung = this.ambience?.ring(at, performance.now() / 1000);
    if (rung) this.voice(rung);
  }
  /** What is at a place is mixed afresh as the listener moves, as it lasts a while. */
  private voice(h: Heard) {
    const s = h.voice === 'alphorn' ? horn(h.note ?? 0, this.scale()) : sounds[h.voice];
    if (h.side === undefined) this.sound(s, h.x, h.y, h.z, h.loud, { follow: () => h });
    else this.tell(s, h.side, h.loud);
  }
}

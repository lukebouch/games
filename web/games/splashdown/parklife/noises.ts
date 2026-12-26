// What is heard of people at things in the park as each begins, and of the fires and hot springs that go on.
import type { Sound } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { CATCHES, sizeOf } from './fish.ts';
import { GLOWS } from './fishes.ts';
import { POOL } from './models.ts';
import * as sounds from './sounds.ts';
import { BITE, DRINK, FIRE, FLY, HOLD, LIGHT, LOOK, REEL, SOAK, TOAST, WAIT, type Doing, type Stand } from './stand.ts';
import type { Use } from './uses.ts';

/** From how far off a fire is heard, in metres, and a spring. */
const FIRE_HEARD = 26;
const SPRING_HEARD = FIRE_HEARD * 0.7;

/** Someone has just begun something. `was` is what they did before it, and `justNow` whether they really have only just. */
type Beginning = { u: Use; s: Stand; was: Doing | null; justNow: boolean; mine: boolean };

const isGrand = ({ fish, at }: Use) => !!CATCHES[fish] && (GLOWS.has(CATCHES[fish].id) || sizeOf(at) > 0.7);

export class Noises {
  private readonly stage: Stage;
  /** Seconds until each needs its next piece. */
  private crackles = 0;
  private bubbles = 0;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** In your own ears if it is yours, and from where they stand if not. */
  private from({ s, mine }: Beginning, sound: Sound, loud: number) {
    if (mine) this.stage.tell(sound);
    else this.stage.sound(sound, s.x, s.y + 1.2, s.z, loud);
  }
  private readonly beginnings: Record<Doing, (b: Beginning) => void> = {
    [WAIT]: ({ s, was, justNow, mine }) => {
      if (was === BITE) {
        if (mine) this.stage.tell(sounds.away);
      } else if (justNow) {
        this.stage.sound(sounds.cast, s.x, s.y + 1.2, s.z, 0.7);
      }
    },
    [BITE]: ({ s, mine }) => {
      const { x, y, z } = s.float!;
      this.stage.splash(x, y, z, 0.35);
      if (mine) this.stage.tell(sounds.dip);
      else this.stage.sound(sounds.plop, x, y, z, 0.8);
    },
    [REEL]: ({ s }) => this.stage.sound(sounds.haul, s.x, s.y + 1.2, s.z, 0.9),
    [HOLD]: b => this.from(b, sounds.tada(isGrand(b.u)), 0.8),
    [LOOK]: b => this.from(b, sounds.coin, 0.6),
    [LIGHT]: ({ s }) => this.stage.sound(sounds.strike, s.x, s.y + 0.3, s.z, 0.9),
    [TOAST]: () => {},
    [SOAK]: ({ s }) => this.stage.splash(s.x, s.y + POOL, s.z, 0.3),
    [DRINK]: ({ s }) => this.stage.sound(sounds.pour, s.x, s.y + 1.2, s.z, 0.9),
    [FLY]: ({ s }) => this.stage.sound(sounds.flutter, s.x, s.y + 1.2 + 1, s.z, 0.9),
  };
  begun(b: Beginning) {
    this.beginnings[b.u.what](b);
  }
  step(dt: number, view: View | null, stands: readonly (Stand | null)[]) {
    this.crackles -= dt;
    this.bubbles -= dt;
    if (view?.phase !== 'play') return;
    if (this.crackles <= 0) {
      this.crackles = sounds.PIECE;
      for (let i = 0; i < view.lit.length; i += FIRE) this.goesOn(stands[view.lit[i]], sounds.crackle, FIRE_HEARD, 0.8);
    }
    if (this.bubbles <= 0) {
      this.bubbles = sounds.PIECE;
      for (const n of view.park) {
        if (stands[n]?.kind === 'spring') this.goesOn(stands[n], sounds.bubble, SPRING_HEARD, 0.7);
      }
    }
  }
  /** Another piece of what one of them sounds like all the while, if it is near enough to be heard. */
  private goesOn(s: Stand | null | undefined, sound: Sound, far: number, loud: number) {
    const eye = this.stage.field.cam.position;
    if (s && Math.hypot(s.x - eye.x, s.z - eye.z) < far) this.stage.sound(sound, s.x, s.y + 0.4, s.z, loud);
  }
}

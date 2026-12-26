// Whatever people have thrown and set down, and a sentry of yours before it is.
import { Kits } from '../../../engine/screen/kits.ts';
import { AIR } from '../../../engine/screen/lights.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { waterBalloon } from '../arms/soakers.ts';
import { SENTRY, SENTRY_ARC } from '../fight/numbers.ts';
import type { Play } from './play.ts';
import { sentrySpot } from './sentry-spot.ts';

/** How big a balloon thrown by hand is. */
const BALLOON = 0.26;
const drawBalloon = (r: Rig, c: string) => waterBalloon(r, c, BALLOON);

export class Things {
  private readonly play: Play;
  private readonly kits: Kits;
  constructor(play: Play) {
    this.play = play;
    this.kits = new Kits(play, play.colour);
  }
  draw(now: number) {
    const { ahead, input, match, field, carrying } = this.play;
    const { kits } = this;
    kits.drawThrown(now, AIR, drawBalloon);
    kits.drawSentries(now, null);
    if (ahead.me && input.item === SENTRY && carrying.kit.sentries && match.view.phase === 'play') {
      const at = sentrySpot(this.play, ahead.me, input.yaw);
      if (typeof at !== 'string') kits.drawGuide(at, input.yaw, SENTRY_ARC);
    }
    field.things.light = AIR;
  }
}

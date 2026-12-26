// Whatever people have thrown, set down or put down, and a sentry of yours before it is.
import { Kits } from '../../../engine/screen/kits.ts';
import { HOT } from '../../../engine/shading.ts';
import { grenade } from '../gear-models.ts';
import { gunModel } from '../guns.ts';
import { SENTRY_ARC } from '../rules.ts';
import type { Play } from './play.ts';
import { sentrySpot } from './sentry-spot.ts';

/** How big a gun lying on the ground is, beside one in the hand. */
const GUN_SIZE = 0.68;

export class Things {
  private readonly play: Play;
  private readonly kits: Kits;
  constructor(play: Play) {
    this.play = play;
    this.kits = new Kits(play, play.colour);
  }
  draw(now: number) {
    const { ahead, input, match, air, camera, field } = this.play;
    const { kits } = this;
    kits.drawThrown(now, air, grenade);
    kits.drawSentries(now, camera.peering ? HOT : null);
    this.drawGuns(now);
    if (ahead.me && input.placing && match.view.phase === 'play') {
      const at = sentrySpot(this.play, ahead.me, input.yaw);
      if (typeof at !== 'string') kits.drawGuide(at, input.yaw, SENTRY_ARC);
    }
    field.things.light = air;
  }
  /** Guns put down, on their sides where they were left. */
  private drawGuns(now: number) {
    const { match, field, camera, air, colour } = this.play;
    const { things } = field;
    things.light = camera.peering ? HOT : air;
    for (const g of match.things(now).b.v.guns ?? []) {
      const [x, y, z] = g.p;
      if (!field.inView(x, y + 0.1, z, 1)) continue;
      const r = things.rig
        .reset()
        .move(x, y + 0.09, z)
        .ry(g.by * 2.3)
        .rz(Math.PI / 2)
        .scale(GUN_SIZE);
      gunModel(r, g.gun, colour(g.by));
    }
  }
}

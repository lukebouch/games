// Whatever people have thrown, set down or put down, and a sentry of yours before it is.
import { Kits } from '../../../engine/screen/kits.ts';
import { HOT } from '../../../engine/shading.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { grenade } from '../gear-models.ts';
import { gunModel } from '../guns.ts';
import { iceModel } from '../ice-model.ts';
import { FREEZE_TAG, SENTRY_ARC, THAW } from '../rules.ts';
import type { Play } from './play.ts';
import { crab, SANDCASTLE } from './sandcastle.ts';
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
    if (match.view.mode === FREEZE_TAG) {
      for (const { ice, team } of match.view.players) {
        if (!ice) continue;
        const [x, y, z] = ice.p;
        if (!field.inView(x, y + 1, z, 1.7)) continue;
        const eye = field.cam.position;
        iceModel(field.things.rig.reset().move(x, y, z), team, Math.atan2(eye.x - x, eye.z - z), ice.warm / THAW);
      }
    }
    if (match.world.name === SANDCASTLE) {
      const calm = still();
      for (const mark of match.world.marks ?? []) {
        if (mark.kind !== 'crab' || field.cam.position.distanceToSquared(mark) > 32 * 32) continue;
        const { x, y, z } = mark;
        if (field.inView(x, y, z, 2.3)) crab(field.things.rig.reset().move(x, y, z), calm ? 0 : now + x);
      }
    }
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

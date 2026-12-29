// Your own hands, and what is in them.
import type { Spot } from '../../../engine/screen/eyes.ts';
import { AT_REST, InHand } from '../../../engine/screen/in-hand.ts';
import { colorOf } from '../look.ts';
import { hands, muzzle, type Hold } from '../models.ts';
import { isGun, swingOf } from '../physics.ts';
import { RIFLE, SNIPER, outfitOf, type Shooter } from '../rules.ts';
import { EDGE } from './figures.ts';
import type { Play } from './play.ts';

export class Hands {
  private readonly play: Play;
  private readonly inHand: InHand;
  private readonly held: Hold = { ...AT_REST, outfit: 0, item: RIFLE };
  constructor(play: Play) {
    this.play = play;
    this.inHand = new InHand(play);
  }
  draw(now: number, dt: number) {
    const { field, ahead, input, match, night, camera, brushes } = this.play;
    const { held, inHand } = this;
    const m = ahead.me;
    const boxes = field.hands;
    boxes.begin();
    if (!m) return;
    inHand.shine(now);
    boxes.edge = EDGE / 2;
    inHand.hold(held, m, dt);
    const armed = isGun(input.item);
    held.c = colorOf(match.mine);
    held.outfit = outfitOf(match.own.rank?.n ?? 1);
    held.item = armed ? m.gun : input.item;
    held.torch = night && held.item !== SNIPER;
    held.slosh = swingOf(m);
    // An empty hand where the gun was.
    held.bare = !!m.down && armed;
    held.swipe = brushes.of(match.myId);
    if (held.bare && held.slosh < 0 && held.swipe === undefined) return;
    if (camera.handsInView) hands(boxes.rig.reset().ry(input.yaw).rx(input.pitch), held);
  }
  /** Where the end of `gun`, or the mouth of the bucket, is as it is drawn in your hands. */
  muzzle(gun: Shooter): Spot {
    const { field, input } = this.play;
    return this.inHand.endOf(muzzle(field.things.rig, this.held, gun, input.yaw, input.pitch, field.cam.fov));
  }
}

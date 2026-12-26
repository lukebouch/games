// Your own hands, and what is in them.
import type { Spot } from '../../../engine/screen/eyes.ts';
import { AT_REST, InHand } from '../../../engine/screen/in-hand.ts';
import { isGun } from '../fight/guns.ts';
import { RIFLE, type Gun } from '../fight/numbers.ts';
import { colorOf } from './look.ts';
import { hands, muzzle, type Hold } from './models.ts';
import type { Play } from './play.ts';

export class Hands {
  private readonly play: Play;
  private readonly inHand: InHand;
  private readonly held: Hold = { ...AT_REST, item: RIFLE };
  constructor(play: Play) {
    this.play = play;
    this.inHand = new InHand(play);
  }
  draw(now: number, dt: number) {
    const { field, ahead, input, match, camera, isle, carrying } = this.play;
    const { held, inHand } = this;
    const m = ahead.me;
    const boxes = field.hands;
    boxes.begin();
    if (!m) return;
    inHand.shine(now);
    inHand.hold(held, m, dt);
    held.c = colorOf(match.mine);
    held.gold = !!m.gold;
    held.wear = isle.dress(match.myId);
    held.item = isGun(input.item) ? m.gun : input.item;
    held.thing = carrying.thing?.hold;
    held.one = !!isle.hang(match.myId)?.grip;
    if (camera.handsInView && !isle.idle()) hands(boxes.rig.reset().ry(input.yaw).rx(input.pitch), held);
  }
  /** Where the end of `gun` is as it is drawn in your hands. */
  muzzle(gun: Gun): Spot {
    const { field, input } = this.play;
    return this.inHand.endOf(muzzle(field.things.rig, this.held, gun, input.yaw, input.pitch, field.cam.fov));
  }
}

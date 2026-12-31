// What is written over the field for a frame, and what the buttons on a touch screen are for now.
import { aimedAt } from '../../../engine/behind.ts';
import { coasterWords } from '../../../engine/screen/rails.ts';
import { relabel } from '../../../engine/screen/stage.ts';
import { liftAt } from '../../../engine/world.ts';
import { show } from '../../../kit/ui/dom.ts';
import { isGun, spreadOf } from '../fight/guns.ts';
import { GRENADE, GUNS, RIFLE, RPG, SENTRY, isThing, type Item } from '../fight/numbers.ts';
import { TOGETHER, infests } from '../rules.ts';
import type { Play } from './play.ts';

/** What the island's coaster is called. */
const COASTER = 'Comet';
/** What the button that zooms does with something else in hand. */
const ZOOMS: Partial<Record<Item, string>> = { [GRENADE]: 'Throw', [SENTRY]: 'Place', [RPG]: 'Map' };

export class Overlay {
  private readonly play: Play;
  private readonly at = { x: 0, y: 0, z: 0 };
  constructor(play: Play) {
    this.play = play;
  }
  draw(now: number, w: number, h: number) {
    const { play } = this;
    const aim = this.aim(w, h);
    play.names.draw(now, w, h, aim);
    play.map.draw(now, w, h);
    this.write(now, h, aim);
    if (play.match.spectating) play.spectator.hint();
    this.labelZones();
  }
  /**
   * Where a ball would go, from the middle of the screen. It stays there while they face themselves or look past what
   * they would hit.
   */
  private aim(w: number, h: number) {
    const { ahead, eyes, match, shots } = this.play;
    const middle = { x: 0, y: 0 };
    if (!ahead.me || eyes.back <= 0 || eyes.cam.yaw !== eyes.eye.yaw) return middle;
    const hit = aimedAt(match.world, eyes.eye, shots.targets());
    const { at } = this;
    const seen = eyes.project(hit.x, hit.y, hit.z, w, h, at) && at.x >= 0 && at.x <= w && at.y >= 0 && at.y <= h;
    return seen ? { x: at.x - w / 2, y: at.y - h / 2 } : middle;
  }
  private write(now: number, h: number, aim: { x: number; y: number }) {
    const { match, ahead, eyes, input, onlooker, board, camera, hud, isle, carrying, teacher, total, ctx } = this.play;
    const m = ahead.me;
    const { view, world } = match;
    const ask = (m && coasterWords(COASTER, world, m, view.players, view.tick)) ?? isle.ask();
    const lift = !!m && !!liftAt(world, m.x, m.y, m.z);
    const { choice } = onlooker;
    hud.update({
      v: view,
      own: match.own,
      now,
      myId: match.myId,
      map: match.world.name,
      spectating: match.spectating,
      gap: m && isGun(input.item) && !isle.idle() ? eyes.across(spreadOf(m), h) : 0,
      aim,
      gun: m?.gun ?? RIFLE,
      item: input.item,
      scoped: camera.throughScope,
      wide: camera.rifling,
      ammo: m?.ammo ?? 0,
      spare: m?.spare,
      reload: m?.reload ?? 0,
      hopper: m?.hopper ?? GUNS[RIFLE].hopper,
      refill: m?.refill ?? 1,
      alive: !!m,
      total,
      together: ctx.settings.party === TOGETHER,
      infests: infests(ctx.settings),
      ask,
      lesson: teacher.words(now, !!ask || lift),
      lift,
      status: view.phase === 'over' ? '' : isle.status(),
      way: isle.way(),
      idle: isle.idle(),
      carried: carrying.slots(now),
      meters: isle.meters(),
      radio: isle.radio(),
      scores: input.scores || board.up,
      cam: !!onlooker.chased,
      watch: choice && { ...choice, turns: match.own.gullWait ? null : isle.turns },
      soul: !!camera.soul,
    });
  }
  private labelZones() {
    const { zones, input, ahead, isle, carrying, camera, ctx } = this.play;
    input.gadget = ahead.me || camera.soul ? isle.gadget() : null;
    ctx.stage.classList.toggle('sd-soul', !!camera.soul);
    const { match, map } = this.play;
    input.canPing = !!ahead.me && match.teams && match.view.phase === 'play' && !map.up;
    show(zones.ping, input.canPing && input.active);
    show(zones.gadget, !!input.gadget);
    if (input.gadget) relabel(zones.gadget, input.gadget);
    zones.duck.classList.toggle('on', input.ducking);
    zones.zoom.classList.toggle('on', input.zoom);
    const { item } = input;
    relabel(zones.zoom, isThing(item) ? (carrying.thing?.act ?? 'Throw') : (ZOOMS[item] ?? 'Zoom'));
  }
}

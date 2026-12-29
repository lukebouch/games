// Shows a new player what to try next, while they can and nothing else needs the space or their attention.
import { climbable, type Climbable } from '../../../engine/screen/lessons.ts';
import { EYE } from '../../../engine/numbers.ts';
import { baseAt, inZone, sees } from '../../../engine/world.ts';
import { device } from '../../../kit/input/device.ts';
import { preference } from '../../../kit/input/store.ts';
import { Lessons, lessonsIn, type Lesson, type Now } from '../lessons.ts';
import type { Body, Weapon } from '../physics.ts';
import type { Play } from './play.ts';
import { sentrySpot } from './sentry-spot.ts';

/** What they have learned by playing, so that it is never asked again. */
const learned = preference<Lesson[]>('paintball:learned', [], lessonsIn);
/** Seconds between two looks at what is in front of them. */
const LOOKS = 0.25;
/** How near someone has to be to be told of the bucket, in metres: a step or two more than it reaches. */
const CLOSE = 7;

export class Teacher {
  private readonly play: Play;
  private readonly lessons = new Lessons(learned.get(), done => learned.set([...new Set([...learned.get(), ...done])]));
  private next = 0;
  /** What they could climb in front of them, and whether a sentry would stand there. */
  private near: Climbable | null = null;
  private room = false;
  private close = false;
  constructor(play: Play) {
    this.play = play;
  }
  did(lesson: Lesson) {
    this.lessons.did(lesson);
  }
  watch(...tick: Parameters<Lessons['watch']>) {
    this.lessons.watch(...tick);
  }
  /** `taken` is that there is something else to say there, and `choosing` that they could change their gun. */
  words(now: number, taken: boolean, choosing: boolean) {
    const m = this.play.ahead.me;
    return this.lessons.ask(m && !taken && !this.busy ? this.now(m, now, choosing) : null, device(), now);
  }
  private get busy() {
    const { match, input, board, hud, map, cards } = this.play;
    return (
      match.view.phase !== 'play' ||
      !input.active ||
      input.scores ||
      board.up ||
      hud.saying ||
      map.up ||
      match.own.outside !== undefined ||
      cards.up
    );
  }
  private someoneBy({ x, y, z }: Body) {
    const { shots, match } = this.play;
    const isBy = (o: Body | { x: number; y: number; z: number }) =>
      Math.hypot(o.x - x, o.y - y, o.z - z) < CLOSE && sees(match.world, x, y + EYE, z, o.x, o.y + 1, o.z);
    return shots.targets().some(isBy);
  }
  private now(m: Body & Weapon, now: number, choosing: boolean): Now {
    const { match, input, views } = this.play;
    const { view, world } = match;
    const { grenades, sentries } = views.kit;
    if (now >= this.next) {
      this.next = now + LOOKS;
      this.near = this.lessons.has('climb') ? null : climbable(world, m, input.yaw);
      this.close = this.play.settings.melee !== 1 && !this.lessons.has('slosh') && !m.slosh && this.someoneBy(m);
      this.room =
        !this.lessons.has('sentry') && sentries > 0 && typeof sentrySpot(this.play, m, input.yaw) !== 'string';
    }
    return {
      gun: m.gun,
      item: input.item,
      ammo: m.ammo,
      hopper: m.hopper,
      reload: m.reload,
      safe: !!baseAt(world, m.x, m.y, m.z),
      choosing,
      grenades,
      sentries,
      room: this.room,
      near: this.near,
      close: this.close,
      onHill: !view.round && !!view.hill && inZone(world.zone, m.x, m.y, m.z),
      contested: view.hill?.state === 'contested',
    };
  }
}

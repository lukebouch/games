// Shows a new player what to try next, while they can and nothing else needs the space or their attention.
import { climbable, type Climbable } from '../../../engine/screen/lessons.ts';
import { device } from '../../../kit/input/device.ts';
import { preference } from '../../../kit/input/store.ts';
import type { Body, Weapon } from '../fight/guns.ts';
import { Lessons, lessonsIn, type Lesson, type Now } from './lessons.ts';
import type { Play } from './play.ts';
import { LEARNED } from './saved.ts';
import { sentrySpot } from './sentry-spot.ts';

/** What they have learned by playing, so that it is never asked again. */
const learned = preference<Lesson[]>(LEARNED, [], lessonsIn);
/** Seconds between two looks at what is in front of them. */
const LOOKS = 0.25;

export class Teacher {
  private readonly play: Play;
  private readonly lessons = new Lessons(learned.get(), done => learned.set([...new Set([...learned.get(), ...done])]));
  private next = 0;
  /** What they could climb in front of them, and whether a sentry would stand there. */
  private near: Climbable | null = null;
  private room = false;
  constructor(play: Play) {
    this.play = play;
  }
  did(lesson: Lesson) {
    this.lessons.did(lesson);
  }
  watch(...tick: Parameters<Lessons['watch']>) {
    this.lessons.watch(...tick);
  }
  /** `taken` is that there is something else to say there. */
  words(now: number, taken: boolean) {
    const m = this.play.ahead.me;
    return this.lessons.ask(m && !taken && !this.busy ? this.now(m, now) : null, device(), now);
  }
  private get busy() {
    const { match, input, board, hud, map, isle } = this.play;
    return (
      match.view.phase !== 'play' ||
      !input.active ||
      input.scores ||
      board.up ||
      hud.saying ||
      map.up ||
      match.own.outside !== undefined ||
      isle.idle() ||
      isle.carried()
    );
  }
  private now(m: Body & Weapon, now: number): Now {
    const { match, input, carrying } = this.play;
    const { grenades, sentries } = carrying.kit;
    if (now >= this.next) {
      this.next = now + LOOKS;
      this.near = this.lessons.has('climb') ? null : climbable(match.world, m, input.yaw);
      this.room =
        !this.lessons.has('sentry') && sentries > 0 && typeof sentrySpot(this.play, m, input.yaw) !== 'string';
    }
    return {
      gun: m.gun,
      item: input.item,
      ammo: m.ammo,
      hopper: m.hopper,
      reload: m.reload,
      spare: m.spare,
      row: input.row,
      grenades,
      sentries,
      room: this.room,
      near: this.near,
    };
  }
}

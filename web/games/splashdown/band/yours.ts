// You at an instrument or in a seat: the camera that comes round to see you play, and what you are told to press.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle } from '../../../kit/math.ts';
import { POSES, type PoseName } from './company.ts';
import type { Furniture, Thing } from './furniture.ts';
import type { Here } from './here.ts';
import { ABOUT, type Kind } from './kinds.ts';

/** How the camera stands off from whoever plays: up, back, and round to the side of them, in metres and radians. */
const UP = 0.15;
const OFF = 3.3;
const ROUND: Partial<Record<Kind, number>> = { organ: 0.8, alphorn: 1.5, drums: 2.3 };
const ASIDE = 2.05;
/** Seconds that what to do is said for, and how many times. */
const TAUGHT = 7;
const LESSONS = 3;
const SITS_FOR: Partial<Record<PoseName, string>> = {
  lounge: 'to lie back',
  edge: 'to sit on the edge',
  throne: 'to sit on the throne',
  swing: 'to have a swing',
  seesaw: 'to get on the seesaw',
  rocker: 'to sit and rock',
};

export class Yours {
  /** What G would do for you (company.ts ToldOne), or 0. */
  offer = 0;
  private readonly here: Here;
  private readonly furniture: Furniture;
  private readonly lens = { yaw: 0, roll: 0, up: UP, back: OFF };
  private readonly given = [{ ...this.lens }, { ...this.lens }];
  /** How far round it is on its way to. */
  private facing = 0;
  private begun = 0;
  private lessons = 0;
  constructor(here: Here, furniture: Furniture) {
    this.here = here;
    this.furniture = furniture;
  }
  sat() {
    this.begun = this.here.time;
  }
  tookUp(t: Thing) {
    this.begun = this.here.time;
    this.lessons++;
    this.lens.yaw = 0;
    this.facing = angle(t.yaw + (ROUND[t.kind] ?? ASIDE) - this.here.stage.yaw());
  }
  /** Comes round, while you play. */
  frame(dt: number) {
    this.lens.yaw += (this.facing - this.lens.yaw) * (still() ? 1 : 1 - Math.exp(-dt * 3.5));
  }
  air() {
    const m = this.here.mine();
    if (!m || m.i < 0 || !this.here.people.has(this.here.stage.myId)) return null;
    // The one given last is what the arena goes by to tell how far it has turned.
    this.given.reverse();
    return Object.assign(this.given[0], this.lens);
  }
  /** An offer to do whatever G does here. */
  ask(): string | null {
    const m = this.here.stage.me();
    if (!m) return null;
    if (m.perch) return m.perch.i < 0 ? null : this.lesson();
    if (!this.offer) return null;
    const press = forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
    if (this.offer < 0) return `${press} ${SITS_FOR[POSES[-1 - this.offer]] ?? 'to sit down'}`;
    const t = this.furniture.things[this.offer - 1];
    return t ? `${press} to play ${ABOUT[t.kind].name}` : null;
  }
  private lesson() {
    if (this.here.time - this.begun > TAUGHT || this.lessons > LESSONS) return null;
    return forDevice({
      keys: 'Look up or down, lean with A and D, and click to show off',
      pad: 'Look up or down, lean left or right, and fire to show off',
      touch: 'Look up or down, lean left or right, and fire to show off',
    });
  }
}

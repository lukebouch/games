// Everyone at an instrument or in a seat, as a browser has them, and what all that is drawn of them shares: the time,
// the beat, and where it is seen from.
import type { Spot, Stage } from '../parts.ts';
import { newPosed, type Posed } from './poses.ts';

/** Somebody at an instrument or in a seat. */
export type Player = {
  id: number;
  /** Which instrument, or -1, and which of POSES they sit as if they don't play. */ i: number;
  pose: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** The tick they began. */ since: number;
  /** Which of what was brought to sit on they are in, or -1. */ of: number;
  /** How high and how busily they play, and how often they have shown off. */ high: number;
  busy: number;
  more: number;
  /** How they hold themselves, and where that puts them. */ p: Posed;
  at: Spot;
  /** Where they came from, and how much of the way from there they have come, 0 to 1. */ from: Spot;
  in: number;
  /** Which way they look. */ look: number;
  /** 1 as they show off, and less from there. */ flash: number;
  /** When they were first told of. */ told: number;
};

export class Here {
  readonly stage: Stage;
  readonly people = new Map<number, Player>();
  /** Seconds of frames so far, and the tick it is, with how far into the next. */
  time = 0;
  clock = 0;
  beat = 0;
  /** How dark it is, 0 to 1. */
  hour = 0;
  /** Where everyone is, as they were last drawn. */
  where: ((id: number) => Spot | undefined) | null = null;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** What you are at. */
  mine() {
    return this.stage.me()?.perch;
  }
  /** Yours is over as soon as you are off, without waiting for word of it. */
  about(id: number) {
    const p = this.people.get(id);
    return p && (id !== this.stage.myId || !this.stage.me() || this.mine()) ? p : null;
  }
  far(x: number, y: number, z: number) {
    const eye = this.stage.field.cam.position;
    return Math.hypot(x - eye.x, y - eye.y, z - eye.z);
  }
  /**
   * Somebody has sat down or taken something up, or gone from one to another. `i` is which instrument, or -1, and
   * `since` the tick.
   */
  settle(id: number, i: number, since: number): Player {
    const had = this.people.get(id);
    if (had && had.i === i && had.since === since) return had;
    const from = this.where?.(id);
    const p: Player = {
      id,
      i,
      pose: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      since,
      of: -1,
      high: 0,
      busy: 0,
      more: 0,
      p: had?.p ?? newPosed(),
      at: { x: 0, y: 0, z: 0 },
      from: from ? { x: from.x, y: from.y, z: from.z } : { x: NaN, y: 0, z: 0 },
      in: 0,
      look: NaN,
      flash: 0,
      told: this.time,
    };
    this.people.set(id, p);
    return p;
  }
}

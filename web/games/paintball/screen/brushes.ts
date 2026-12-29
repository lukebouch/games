// How far each swipe of a paintbrush has got: yours as you will be, and others' since word of them came.
import { TICK } from '../../../shared/protocol.ts';
import { BRUSH_REST, BRUSH_WIND, BRUSH_WIND_BARE } from '../rules.ts';
import type { Play } from './play.ts';

export class Brushes {
  private readonly play: Play;
  /** Seconds since each landed, or before that below 0. */
  private readonly others = new Map<number, number>();
  constructor(play: Play) {
    this.play = play;
  }
  /** Somebody else has started one, `bare` if with no gun. */
  swung(id: number, bare: boolean) {
    this.others.set(id, -(bare ? BRUSH_WIND_BARE : BRUSH_WIND) * TICK);
  }
  frame(dt: number) {
    for (const [id, t] of this.others) {
      if (t > BRUSH_REST * TICK) this.others.delete(id);
      else this.others.set(id, t + dt);
    }
  }
  /** Seconds since theirs landed, or undefined if they aren't at it. */
  of(id: number): number | undefined {
    const { ahead, between, match } = this.play;
    if (id !== match.myId || !ahead.me) return this.others.get(id);
    const { swing } = ahead.me;
    return swing > 0 ? (BRUSH_REST - swing + between.part) * TICK : undefined;
  }
}

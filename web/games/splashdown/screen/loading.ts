// Fetching the chosen island, and having it built, dressed and baked for the day of the match (preparing.ts): ahead of
// the match, while the room waits for it, and for the match itself.
import { lately } from '../../../engine/screen/open.ts';
import { MOWING, fetched, putUp } from '../../../engine/screen/loading.ts';
import { nextPaint } from '../../../engine/scene.ts';
import type { IslandLevel } from '../chart.ts';
import type { World } from '../../../engine/world.ts';
import { reportError } from '../../../shared/client/report.ts';
import { island } from '../island-file.ts';
import type { Ahead, Own, View } from '../protocol.ts';
import { ISLAND, MAPS } from '../maps.ts';
import type { Play } from './play.ts';
import { awake } from './ahead.ts';
import { forget, preparing, ready } from './preparing.ts';

/** How many milliseconds of it are done at a time while the room waits. */
const TINY = 6;

/** The map whose level is being fetched for the lobby, or -1. */
let fetching = -1;
/** The level for a match. A fetch the lobby began may be about to give up, and that isn't the match's own try. */
const levelFor = (map: number) => (fetching === map ? island(map).catch(() => island(map)) : island(map));

/** Gets the island ready for the day of the next match in tiny slices, so that the page stays smooth. */
export async function prepare(day: Ahead, signal: AbortSignal) {
  let level: IslandLevel | null = null;
  if (!ready(day.map)) {
    fetching = day.map;
    try {
      level = await island(day.map);
    } finally {
      if (fetching === day.map) fetching = -1;
    }
  }
  if (signal.aborted) return;
  const it = preparing(day, level);
  try {
    do {
      await awake(signal);
      await nextPaint();
    } while (!signal.aborted && !it.ahead(TINY));
  } catch (e) {
    forget();
    reportError('splashdown ahead', e);
  }
}

/** Has the island up for the match, and keeps what the match says until it is. */
export class Loading {
  private readonly play: Play;
  private begun = false;
  private waiting: [View, Own][] = [];
  constructor(play: Play) {
    this.play = play;
  }
  /** Keeps what the match said. The first of it says which day it is, and so begins. */
  hold(v: View, o: Own) {
    if (!this.begun) {
      this.begun = true;
      this.play.ctx.place(MAPS[this.play.ctx.settings.map].name);
      void this.build(v);
    }
    this.waiting.push([v, o]);
    this.waiting = lately(this.waiting);
  }
  forget() {
    this.waiting = [];
  }

  private async build(first: View) {
    const { ctx, say } = this.play;
    const gone = () => ctx.signal.aborted;
    say(MOWING);
    let level: IslandLevel | null = null;
    const { map } = ctx.settings;
    if (!ready(map)) {
      // Usually fetched already, while the room waited.
      level = await fetched(
        () => levelFor(map),
        { say, gone },
        'splashdown level',
        () => void this.build(first),
      );
      if (!level || gone()) return;
    }
    let up: World | null;
    try {
      up = await this.raise(first, level, gone);
    } catch (e) {
      console.error(e);
      reportError('splashdown field', e);
      const early = forget();
      if (gone()) return;
      // What was got ready while the room waited may be what is wrong, so all of it is done once more from nothing.
      if (early) await this.build(first);
      else say('The field couldn’t be drawn on this device.');
      return;
    }
    if (!up) return;
    const late = this.waiting;
    this.waiting = [];
    this.play.show(up, late);
  }
  /** Does whatever is still to be done to it, and puts it up. Null if nobody waits for it any more. */
  private async raise({ sky: [sky], dress = 0 }: View, level: IslandLevel | null, gone: () => boolean) {
    const { say, field, match, ctx } = this.play;
    const { map } = ctx.settings;
    const it = preparing({ map, sky, dress }, level);
    if (!it.got) {
      await nextPaint();
      if (gone()) return null;
      it.dress();
      await nextPaint();
      if (gone()) return null;
    }
    const { w, job } = it.got!;
    const { spectating } = match;
    const up = await putUp(field, w, job, { say, gone, night: false, spectating, signal: ctx.signal });
    if (!up) return null;
    // Unless the next match would be on the very same day, and could start straight away.
    if (map === ISLAND || ctx.settings.sky !== sky) it.release();
    return w;
  }
}

// Building the chosen island, then lighting it for the day of the match.
import { lately } from '../../../engine/screen/open.ts';
import { Baking, MOWING, fetched, putUp } from '../../../engine/screen/loading.ts';
import { nextPaint } from '../../../engine/scene.ts';
import type { IslandLevel } from '../chart.ts';
import type { World } from '../../../engine/world.ts';
import { reportError } from '../../../shared/client/report.ts';
import { withDress } from '../dress/world.ts';
import { island } from '../island-file.ts';
import { buildLevel } from '../assemble.ts';
import type { Own, View } from '../protocol.ts';
import { MAPS } from '../maps.ts';
import { DAYS } from '../skies/days.ts';
import { dress } from '../skies/dress.ts';
import { painted } from '../sound/habitat.ts';
import type { Play } from './play.ts';

/** Only hold on to one full island. Each can have hundreds of thousands of boxes. */
let built: { map: number; world: World } | null = null;
const ready = (map: number) => (built?.map === map ? built.world : null);
function assemble(map: number, level: IslandLevel) {
  const world = buildLevel(level);
  built = { map, world };
  dressed = null;
  return world;
}
/**
 * The island as last dressed for its day, and its bake. There are too many days to keep more than one, or more than its
 * one bake.
 */
let dressed: { base: World; key: number; w: World; job: Baking } | null = null;

/** The island as it looks on the day a match is played on, with everything that can be touched where it was. */
function dressFor(w: World, { sky: [n], dress: how = 0 }: View) {
  const key = how * DAYS.length + n;
  if (dressed?.base !== w || dressed.key !== key) {
    const day = painted(dress(withDress(w, how), DAYS[n]), w);
    dressed = { base: w, key, w: day, job: new Baking(day) };
  }
  return dressed;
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
      level = await fetched(
        () => island(map),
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
      if (!gone()) say('The field couldn’t be drawn on this device.');
      return;
    }
    if (!up) return;
    const late = this.waiting;
    this.waiting = [];
    this.play.show(up, late);
  }
  /** Builds it, if it never was, and puts it up. Null if nobody waits for it any more. */
  private async raise(first: View, level: IslandLevel | null, gone: () => boolean) {
    const { say, field, match, ctx } = this.play;
    const { map } = ctx.settings;
    let base = ready(map);
    if (!base) {
      await nextPaint();
      if (gone()) return null;
      base = ready(map) ?? assemble(map, level!);
      await nextPaint();
      if (gone()) return null;
    }
    const { w, job } = dressFor(base, first);
    const { spectating } = match;
    const up = await putUp(field, w, job, { say, gone, night: false, spectating, signal: ctx.signal });
    return up ? w : null;
  }
}

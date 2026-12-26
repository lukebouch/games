// Building the island and lighting it for its day: ahead of the match, while the lobby is up, and for the match itself.
import { lately } from '../../../engine/screen/open.ts';
import { Baking, MOWING, fetched, putUp } from '../../../engine/screen/loading.ts';
import { nextPaint } from '../../../engine/scene.ts';
import type { Level } from '../../../engine/level.ts';
import type { World } from '../../../engine/world.ts';
import { reportError } from '../../../shared/client/report.ts';
import { withDress } from '../dress/world.ts';
import { island } from '../island-file.ts';
import { buildLevel } from '../level.ts';
import type { Own, View } from '../protocol.ts';
import { NAME } from '../rules.ts';
import { DAYS } from '../skies/days.ts';
import { dress } from '../skies/dress.ts';
import { painted } from '../sound/habitat.ts';
import { landOf } from '../wildlife/land.ts';
import type { Play } from './play.ts';

/** The island once it has been built. Never change it. */
let built: World | null = null;
/**
 * The island as last dressed for its day, and its bake. There are too many days to keep more than one, or more than its
 * one bake.
 */
let dressed: { key: number; w: World; job: Baking } | null = null;

/** The island as it looks on the day a match is played on, with everything that can be touched where it was. */
function dressFor(w: World, { sky: [n], dress: how = 0 }: View) {
  const key = how * DAYS.length + n;
  if (dressed?.key !== key) {
    const day = painted(dress(withDress(w, how), DAYS[n]), w);
    dressed = { key, w: day, job: new Baking(day) };
  }
  return dressed;
}

/**
 * Builds the island while the lobby is quiet, so that a match has only to light it, and works out what can be told from
 * it before it is known which day it is. One that can't be fetched is tried again by the match.
 */
export async function prebuild() {
  if (built) return;
  try {
    await island();
  } catch {
    return;
  }
  await quiet();
  if (built) return;
  const w = (built = buildLevel(await island()));
  await quiet();
  landOf(w);
}
/** When the page has nothing else to do, or in two seconds. */
const quiet = () =>
  new Promise<void>(done => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: 2000 });
    else setTimeout(done, 200);
  });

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
      this.play.ctx.place(NAME);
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
    let level: Level | null = null;
    if (!built) {
      // Usually fetched already, in the lobby.
      level = await fetched(island, { say, gone }, 'splashdown level', () => void this.build(first));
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
  private async raise(first: View, level: Level | null, gone: () => boolean) {
    const { say, field, match, ctx } = this.play;
    if (!built) {
      await nextPaint();
      if (gone()) return null;
      built = buildLevel(level!);
      await nextPaint();
      if (gone()) return null;
    }
    const { w, job } = dressFor(built, first);
    const { spectating } = match;
    const up = await putUp(field, w, job, { say, gone, night: false, spectating, signal: ctx.signal });
    return up ? w : null;
  }
}

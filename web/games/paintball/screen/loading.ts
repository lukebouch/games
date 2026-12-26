// Building and baking the maps: ahead of the match, while the lobby is up, and for the match itself.
import { Baking, MOWING, fetched, putUp } from '../../../engine/screen/loading.ts';
import { lately } from '../../../engine/screen/open.ts';
import { byDay } from '../../../engine/lamps.ts';
import type { Level } from '../../../engine/level.ts';
import { nextPaint } from '../../../engine/scene.ts';
import type { World } from '../../../engine/world.ts';
import { reportError } from '../../../shared/client/report.ts';
import { buildLevel } from '../level.ts';
import { defenseAt } from '../maps/defense.ts';
import { levelOf } from '../maps/fetch.ts';
import type { Own, View } from '../protocol.ts';
import { fieldFor } from '../ring.ts';
import { ATTACK_DEFEND, MAP_NAMES, TEAM_BATTLE } from '../rules.ts';
import type { Play } from './play.ts';

/** How many milliseconds of baking are done at a time in the lobby. */
const TINY = 6;

/** Finished maps, built once from their level. Never change one. */
const worlds = new Map<number, World>();
/** Baked maps, kept for rematches. */
const baked = new Map<string, Baking>();
/** The one being baked, shared between the lobby and the match so that a match picks up where the lobby left off. */
let underway: { key: string; job: Baking } | null = null;
/** Goes up whenever whatever the lobby is baking is no longer wanted. */
let wanted = 0;

/** A relocated capture outline and flagpole need their own geometry, day and night. */
function keyOf(map: number, night: boolean, mode: number) {
  const moved = mode === ATTACK_DEFEND && defenseAt(MAP_NAMES[map])?.point;
  return `${map}${night ? ' night' : ''}${moved ? ' moved' : ''}`;
}
/** The map as it is played, from the one that was built. */
const played = (day: World, night: boolean, mode: number) => fieldFor(night ? day : byDay(day), mode);
function jobFor(key: string, w: World) {
  const done = baked.get(key);
  if (done) return done;
  if (underway?.key !== key) underway = { key, job: new Baking(w) };
  return underway.job;
}
function keepIfDone(key: string, job: Baking) {
  if (!job.shot) return;
  baked.set(key, job);
  if (underway?.job === job) underway = null;
}

/** Warms up a map in the lobby in tiny slices so the page stays smooth. */
export async function prebake(map: number, night: boolean, mode = TEAM_BATTLE) {
  const mine = ++wanted;
  if (map < 0) return;
  const key = keyOf(map, night, mode);
  const needless = () => mine !== wanted || baked.has(key);
  if (baked.has(key)) return;
  let level: Level;
  try {
    level = await levelOf(map);
  } catch {
    return;
  }
  if (needless()) return;
  let day = worlds.get(map);
  if (!day) {
    await nextPaint();
    if (needless()) return;
    worlds.set(map, (day = buildLevel(level)));
  }
  const job = jobFor(key, played(day, night, mode));
  do {
    await nextPaint();
    if (needless() || underway?.job !== job) return;
  } while (!job.run(TINY));
  keepIfDone(key, job);
}

/** Has the field up for each match's map, and keeps what the match says until it is. */
export class Loading {
  private readonly play: Play;
  private map = -1;
  private waiting: [View, Own][] = [];
  private stop: AbortController | null = null;
  constructor(play: Play) {
    this.play = play;
    play.ctx.signal.addEventListener('abort', () => {
      wanted++;
      this.stop?.abort();
    });
  }
  /** Asks for the map, if it isn't the one that is up already. */
  want(map: number) {
    if (this.map === map) return;
    this.map = map;
    this.play.ctx.place(MAP_NAMES[map] ?? '');
    this.play.match.land = null;
    this.forget();
    void this.build(map);
  }
  hold(v: View, o: Own) {
    this.waiting.push([v, o]);
    this.waiting = lately(this.waiting);
  }
  forget() {
    this.waiting = [];
  }

  private async build(map: number) {
    const { play } = this;
    const { ctx, say } = play;
    wanted++;
    this.stop?.abort();
    const stop = (this.stop = new AbortController());
    const gone = () => ctx.signal.aborted || stop.signal.aborted || this.map !== map;
    say(MOWING);
    let level: Level | null = null;
    if (!worlds.has(map)) {
      // Usually fetched already, when the room's settings named this map.
      const again = () => void this.build(map);
      level = await fetched(() => levelOf(map), { say, gone }, `paintball level ${map}`, again);
      if (!level || gone()) return;
    }
    let up: World | null;
    try {
      up = await this.raise(map, level, gone, stop.signal);
    } catch (e) {
      console.error(e);
      reportError(`paintball field ${map}${play.night ? ' night' : ''}`, e);
      if (!ctx.signal.aborted) say('The field couldn’t be drawn on this device.');
      return;
    }
    if (up) this.ready(up);
  }
  /** Builds it, if it never was, and puts it up. Null if nobody waits for it any more. */
  private async raise(map: number, level: Level | null, gone: () => boolean, signal: AbortSignal) {
    const { say, night, settings, field, match } = this.play;
    let day = worlds.get(map);
    if (!day) {
      await nextPaint();
      if (gone()) return null;
      worlds.set(map, (day = buildLevel(level!)));
      await nextPaint();
      if (gone()) return null;
    }
    const key = keyOf(map, night, settings.mode);
    const w = played(day, night, settings.mode);
    const job = jobFor(key, w);
    try {
      const up = await putUp(field, w, job, { say, gone, night, spectating: match.spectating, signal });
      return up ? w : null;
    } finally {
      keepIfDone(key, job);
    }
  }
  private ready(w: World) {
    const late = this.waiting;
    this.waiting = [];
    this.play.show(w, late);
  }
}

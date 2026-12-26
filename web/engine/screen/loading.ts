// Gets a field ready to be shown, a slice at a time so that the page stays alive, and says how it is coming.
import { bake, type Scene } from '../bake.ts';
import { nextPaint, type Field } from '../scene.ts';
import type { World } from '../world.ts';
import { Outdated } from '../../shared/client/load.ts';
import { reportError } from '../../shared/client/report.ts';
import type { Say } from './open.ts';

/**
 * How many milliseconds of a match's loading are done between one paint and the next. Each paint waited for is time
 * lost, and all that moves by then is a percentage.
 */
const SLICE = 28;
/** How much of the way baking is, as a percentage. */
const BAKED = 70;
export const MOWING = 'Mowing the grass…';

/** A field being baked, which can be left partway and gone back to. */
export class Baking {
  /** How far it has got, from 0 to 1, and what came of it, once it is done. */
  at = 0;
  shot: Scene | null = null;
  private readonly work: Generator<number, Scene>;
  constructor(w: World) {
    this.work = bake(w, true);
  }
  /** Goes on for a good `ms` milliseconds. True once it is done. */
  run(ms: number) {
    if (this.shot) return true;
    for (const from = performance.now(); ;) {
      const step = this.work.next();
      if (step.done) {
        this.shot = step.value;
        return true;
      }
      this.at = step.value;
      if (performance.now() - from > ms) return false;
    }
  }
}

/** What a level is loaded with: `gone` is that nobody waits for it any more. */
export type Loader = { say: Say; gone(): boolean };

/** Fetches a level, or says why not, with a button for `again`, and gives null. `fault` is what one is reported under. */
export async function fetched<T>(get: () => Promise<T>, { say, gone }: Loader, fault: string, again: () => void) {
  try {
    return await get();
  } catch (e) {
    console.error(e);
    reportError(fault, e);
    if (gone()) return null;
    if (e instanceof Outdated) say('The field didn’t load. Reload the page to try again.');
    else say('The field didn’t load. Check your connection.', again);
    return null;
  }
}

/** Bakes what is left to, then sends it all to the graphics card. False if nobody waits for it any more. */
export async function putUp(
  field: Field,
  w: World,
  job: Baking,
  { say, gone, night, spectating, signal }: Loader & { night: boolean; spectating: boolean; signal: AbortSignal },
) {
  const start = job.shot ? 0 : BAKED;
  if (!job.shot && job.at > 0) say(percent(job.at * BAKED));
  while (!job.shot && !job.run(SLICE)) {
    say(percent(job.at * BAKED));
    await nextPaint();
    if (gone()) return false;
  }
  if (gone()) return false;
  say(percent(start));
  await nextPaint();
  if (gone()) return false;
  const far = (p: number) => say(percent(Math.min(99, start + p * (100 - start))));
  await field.loadWorld(w, job.shot!, night, spectating, far, signal);
  return !gone();
}
const percent = (n: number) => `${MOWING} ${Math.round(n)}%`;

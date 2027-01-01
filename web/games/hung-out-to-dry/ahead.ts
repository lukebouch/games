// Has the next match got ready while the lobby waits to start it, if it is likely to be played here.
import { GAME } from './rules.ts';
import { unseen } from './shaders.ts';
import { easing, saving } from '../../kit/canvas/battery.ts';
import type { Part } from '../../shared/client/load.ts';

/** The half of it with three.js (scene/ready.ts). */
type Half = { prepare(turn: () => Promise<boolean>): Promise<void>; drop(): void };

/** How many milliseconds nothing is begun for, as people pass through and the host looks at one game after another. */
const SETTLED = 1000;
/**
 * How many milliseconds a finished one is held for. By then it has done most of its good, as the browser keeps the
 * shaders, and it takes up memory.
 */
const HELD = 120_000;
/** How often to look whether the page is back on show, in milliseconds. */
const LOOK = 1000;
const later = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

/** What the room is up to, as the page says on its body. */
function now() {
  const { screen, phase, game } = document.body.dataset;
  if (phase === 'match' && game === GAME.info.id) return 'playing';
  return screen === 'lobby' && phase === 'setup' ? 'waiting' : 'gone';
}
let able: boolean | null = null;
/** With a graphics card, in a browser that compiles shaders beside the page. Without either the lobby would stutter. */
function check() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  const parallel = !!gl?.getExtension('KHR_parallel_shader_compile');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return parallel;
}

let going: AbortController | null = null;
/**
 * Gets it ready for a browser that hasn't seen its shaders, unless that is going on already. A match takes over however
 * far it got. It is forgotten once the room turns to something else, or if the match is a long time coming.
 */
export async function getReady(half: Part<Half>) {
  if (going) return;
  const { signal } = (going = new AbortController());
  const watch = new MutationObserver(() => {
    const is = now();
    if (is === 'waiting') return;
    watch.disconnect();
    going?.abort();
    going = null;
    if (is === 'gone') half.now?.drop();
  });
  watch.observe(document.body, { attributeFilter: ['data-screen', 'data-phase', 'data-game'] });
  const on = () => !signal.aborted && now() === 'waiting';
  /** Once the page has been painted again, and somebody can see it and power needn't be saved. */
  const turn = async () => {
    while (on() && (document.hidden || saving() || easing())) await later(LOOK);
    if (on()) await new Promise(requestAnimationFrame);
    return on();
  };
  await later(SETTLED);
  if (!(await turn()) || !unseen() || !(able ??= check())) return;
  try {
    const { prepare } = await half();
    if (!(await turn())) return;
    await prepare(turn);
    await later(HELD);
    if (on()) half.now?.drop();
  } catch {
    // The match tries again, and says so if it can't either.
    half.now?.drop();
  }
}

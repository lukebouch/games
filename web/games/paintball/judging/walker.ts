// Sends someone to walk to every part of a map, to find what is hard to get over or through.
import { fits, newBody } from '../../../engine/body.ts';
import { Walker, type Nav } from '../../../engine/nav.ts';
import { overlaps, type World } from '../../../engine/world.ts';
import { step } from '../physics.ts';
import { where, type Say } from './report.ts';

/** One place is tried in each this many metres of each storey, of so many metres. */
const SQUARE = 8;
const STOREY = 3;
/** Ticks they may take to get to one. */
const PATIENCE = 60 * 100;
const CORNERS = [
  [-0.5, -0.5],
  [0.5, -0.5],
  [-0.5, 0.5],
  [0.5, 0.5],
];

/** Room to stand, not on the rim of something. */
function isRoomy(w: World, { x, y, z }: Nav, n: number) {
  return CORNERS.every(([i, j]) => {
    const cx = x[n] + i;
    const cz = z[n] + j;
    return fits(w, cx, y[n], cz) && overlaps(w, cx - 0.1, y[n] - 0.1, cz - 0.1, cx + 0.1, y[n] + 0.05, cz + 0.1);
  });
}
/** A place in each square of each storey, whichever is nearest its middle. */
function placesToTry(w: World, nav: Nav) {
  const inSquare = (v: number) => (((v % SQUARE) + SQUARE) % SQUARE) - SQUARE / 2;
  const fromMiddle = (n: number) => Math.hypot(inSquare(nav.x[n]), inSquare(nav.z[n]));
  const best = new Map<string, number>();
  for (let n = 0; n < nav.x.length; n++) {
    if (nav.off[n] || nav.low[n] || !isRoomy(w, nav, n)) continue;
    const storey = Math.floor(nav.y[n] / STOREY + 0.5);
    const key = `${Math.floor(nav.x[n] / SQUARE)} ${storey} ${Math.floor(nav.z[n] / SQUARE)}`;
    const was = best.get(key);
    if (was === undefined || fromMiddle(n) < fromMiddle(was)) best.set(key, n);
  }
  return best.values();
}
export function judgeWalk(w: World, nav: Nav, say: Say) {
  const [start] = w.spawns;
  const b = newBody(start.x, start.y, start.z);
  const walker = new Walker(nav);
  // Starts again from the first spawn, so one place it can't get past doesn't fail everything after it.
  const startAgain = () => Object.assign(b, newBody(start.x, start.y, start.z));
  for (const n of placesToTry(w, nav)) {
    const to = { x: nav.x[n], y: nav.y[n], z: nav.z[n] };
    if (!walker.goTo(b, n)) {
      say('walker', `A walker at ${where(b)} finds no way to ${where(to)}.`, to);
      startAgain();
      continue;
    }
    for (let t = 0; t < PATIENCE && !walker.arrived; t++) step(w, b, walker.control(b));
    if (walker.arrived) continue;
    const text = `A walker got stuck at ${where(b)} on its way to ${where(to)}.`;
    say('walker', `${text} Something there is hard to get over or through.`, b);
    startAgain();
  }
}

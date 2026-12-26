// Whether both sides have about as far to go to the hill and to the flags.
import { fits } from '../../../engine/body.ts';
import { nodeAt, path, pathSteps, type Nav } from '../../../engine/nav.ts';
import { isLarge, type Spawn, type World } from '../../../engine/world.ts';
import { capital, lengthOf, metres, nameOf, SIDE, where, type Say, type Spot } from './report.ts';

type Trip = { from: Spawn; far: number };
const meanOf = (trips: readonly Trip[]) => trips.reduce((sum, t) => sum + t.far, 0) / trips.length;
const standAt = (nav: Nav, p: Spot) => nodeAt(nav, p.x, p.y, p.z);

// ---- The hill
export function judgeHill(w: World, nav: Nav, sides: readonly Spawn[][], say: Say) {
  const hill = w.zone ? standAt(nav, w.zone) : -1;
  if (hill < 0) {
    say('hill', 'There is nowhere to stand on the hill.', w.zone ?? undefined);
    return;
  }
  if (!sides.every(list => list.length)) return;
  const trips = sides.map(list =>
    list
      .map((from): Trip => {
        const way = path(nav, standAt(nav, from), hill);
        return { from, far: way ? lengthOf(from, way) : NaN };
      })
      .sort((p, q) => p.far - q.far),
  );
  const lost = trips.flat().filter(t => Number.isNaN(t.far));
  for (const { from } of lost) say('hill', `There is no way from ${nameOf(from)} to the hill.`, from);
  if (lost.length) return;
  const [red, blue] = trips.map(meanOf);
  if (Math.abs(red - blue) >= 3)
    say(
      'hill',
      `The red side has ${metres(red)} m to go to the hill on average and blue ${metres(blue)} m. They must be within 3 m of each other.`,
    );
  judgeEnds(
    'nearest',
    trips.map(list => list[0]),
    5,
    say,
  );
  judgeEnds(
    'farthest',
    trips.map(list => list.at(-1)!),
    8,
    say,
  );
  const most = isLarge(w) ? 165 : 110;
  for (const { from, far } of trips.flat()) {
    const name = capital(nameOf(from));
    if (far >= most) say('hill', `${name} is ${metres(far)} m from the hill, and none may be ${most} m or more.`, from);
    if (far <= 25) say('hill', `${name} is only ${metres(far)} m from the hill, and none may be 25 m or less.`, from);
  }
}
/** Each side's nearest spawn, or its farthest, which is told of from the one that stands out. */
function judgeEnds(what: 'nearest' | 'farthest', ends: Trip[], most: number, say: Say) {
  const [near, far] = ends.sort((p, q) => p.far - q.far);
  if (far.far - near.far < most) return;
  const [a, b] = what === 'nearest' ? [near, far] : [far, near];
  say(
    'hill',
    `The ${SIDE[a.from.side]} side's ${what} spawn, at ${where(a.from)}, is ${metres(a.far)} m from the hill, ` +
      `and the ${SIDE[b.from.side]} side's is ${metres(b.far)} m. They must be within ${most} m of each other.`,
    a.from,
  );
}

// ---- The flags
/** How far a side has to go to somewhere, on average, or NaN if one of its spawns has no way there. */
function averageWay(nav: Nav, spawns: readonly Spawn[], side: number, to: Spot) {
  const goal = standAt(nav, to);
  let sum = 0;
  for (const from of spawns) {
    const steps = pathSteps(nav, standAt(nav, from), goal, undefined, side);
    let step = steps.next();
    while (!step.done) step = steps.next();
    if (!step.value) return NaN;
    sum += lengthOf(from, step.value);
  }
  return sum / spawns.length;
}
export function judgeFlags(w: World, nav: Nav, sides: readonly Spawn[][], say: Say) {
  const stands = [0, 1].map(side => w.stands.filter(s => s.side === side));
  for (const [side, list] of stands.entries()) {
    if (list.length !== 1)
      say('flags', `The ${SIDE[side]} side has ${list.length} flag stands and needs one.`, list[1]);
  }
  if (!stands.every(list => list.length === 1) || !sides.every(list => list.length)) return;
  for (const [side, [s]] of stands.entries()) {
    const name = `The ${SIDE[side]} flag stand at ${where(s)}`;
    const isByBase = w.bases.some(b => {
      const dx = Math.max(b.x0 - s.x, 0, s.x - b.x1);
      const dz = Math.max(b.z0 - s.z, 0, s.z - b.z1);
      return Math.hypot(dx, dz) < 6;
    });
    if (isByBase) say('flags', `${name} is within 6 m of a base. Move it out where it can be fought over.`, s);
    if (!fits(w, s.x, s.y, s.z)) say('flags', `${name} has no room to stand.`, s);
  }
  for (const { whose, most, of } of [
    { whose: 'its own', most: 4, of: (side: number) => side },
    { whose: 'the other side’s', most: 5, of: (side: number) => 1 - side },
  ]) {
    const [red, blue] = [0, 1].map(side => averageWay(nav, sides[side], side, stands[of(side)][0]));
    for (const [side, far] of [red, blue].entries()) {
      if (Number.isNaN(far))
        say('flags', `There is no way for the ${SIDE[side]} side to ${whose} flag stand.`, stands[of(side)][0]);
    }
    if (Math.abs(red - blue) >= most)
      say(
        'flags',
        `The red side has ${metres(red)} m to go to ${whose} flag stand and blue ${metres(blue)} m. ` +
          `They must be within ${most} m of each other.`,
      );
  }
}

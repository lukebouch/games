// How the island's people get from one moment to the next as drawn: gone along with their act, eased into it, and with
// an eye on whoever comes by.
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { World } from '../../../engine/world.ts';
import type { Spot } from '../parts.ts';
import type { Hour } from '../skies/today.ts';
import { beatNow } from '../sound/player.ts';
import { CROSS, DANCE, HABIT, HOVER, NAP, RISE, SAIL, SULK, WORK, crew, where, type At } from './act.ts';
import { HEAD, JOINTS, NOD, TURN, settle } from './doll.ts';
import { HOP, strike } from './stances.ts';
import { FETCH } from './favours.ts';
import { OTTERS } from './people.ts';
import { favourOf, type Body, type One } from './seen.ts';

/** What it is like out, and the time: seconds that go on, and those that stand still for whoever wants less motion. */
export type Weather = { hour: Hour; rain: number; cold: boolean };
export type Clock = { time: number; now: number };

/** How far something gets in `dt` toward where it is going, going faster the larger `rate` is. */
const ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
/** Each of them their own seconds, so that no two do it all together. */
export const ownTime = (o: One, now: number) => now + o.who * 3.1;

/** Moves one of them on to where they are at a tick, and whoever is with them. */
export function moves(o: One, tick: number, dt: number, w: World, clock: Clock, weather: Weather) {
  const act = tick < o.act[1] ? o.was : o.act;
  const { at, person } = o;
  where(w, person.pace, act, tick, at);
  if (person.with) {
    o.trail.add(at);
    crew(person.with, !!person.beside, o.trail, at, o.crew);
  }
  const beat = act[0] === DANCE && !still() ? beatNow() : null;
  for (let n = 0; n < o.bodies.length; n++) {
    const to = n ? o.crew[n - 1] : at;
    if (!to) continue;
    follows(o.bodies[n], to, act[0], dt);
    poses(o, n, act[0], clock, weather);
    if (beat !== null) o.bodies[n].pose.t = beat * HOP;
  }
}
/** One of those together goes along with where they should be. */
function follows(b: Body, to: At, what: number, dt: number) {
  const { pose } = b;
  const isRowing = what === SAIL;
  // They row with their backs to where they are going, as people do.
  const yaw = to.yaw + (isRowing ? Math.PI : 0);
  const jumps = Math.abs(to.x - b.x) + Math.abs(to.z - b.z) + Math.abs(to.y - b.y) > 4;
  const k = jumps ? 1 : ease(dt, 11);
  b.x += (to.x - b.x) * k;
  b.y += (to.y - b.y) * (jumps ? 1 : ease(dt, 16));
  b.z += (to.z - b.z) * k;
  b.yaw += angle(yaw - b.yaw) * (jumps ? 1 : ease(dt, 9));
  const walks = to.v > 0.05 && !isRowing && what !== HOVER && what !== RISE;
  pose.pace += ((walks ? 0.42 + 0.58 * Math.min(1, to.v / 4.2) : 0) - pose.pace) * ease(dt, 9);
  pose.step += (walks ? to.v * (to.v > 2 ? 3.3 : 4.8) : 0) * dt * (pose.n ? 1.25 : 1);
  if (!walks && pose.pace < 0.05) pose.step = 0;
}
/** What there is to see on the `n`th of them of what they are at. */
function poses(o: One, n: number, what: number, { time, now }: Clock, weather: Weather) {
  const { pose } = o.bodies[n];
  const isAbed = what === NAP && o.at.rest >= 0;
  const favour = favourOf(o);
  pose.act = what;
  pose.rest = o.at.rest;
  pose.t = ownTime(o, now);
  pose.coat = o.coat;
  // Only whoever leads has said it, but for the scouts, who all did.
  pose.talk = n && o.who !== OTTERS ? 9 : time - o.spoke;
  pose.cross = what === CROSS || what === SULK || time - o.hurt < 9;
  pose.wet = weather.rain > 0.25 && o.bare;
  pose.cold = weather.cold;
  pose.dark = weather.hour === 'night';
  pose.shut = isAbed || (now + o.who * 1.7 + n * 0.9) % 3.7 < 0.12;
  if (isAbed) pose.less = 'hat';
  else pose.less = favour?.sort === FETCH ? favour.thing! : '';
}

/** Turns their head to whoever is there, `far` metres off, if that is anywhere in front of them. */
export function regards(o: One, near: Spot | null, far: number, dt: number) {
  const what = o.bodies[0].pose.act;
  const k = ease(dt, 7);
  for (const b of o.bodies) {
    const to = near && isLooking(what, b.pose.t + b.pose.n) ? headingTo(b, near) : null;
    const canSee = to !== null && Math.abs(to) < (what === SULK ? 3.2 : 2);
    b.turned += ((canSee ? 1 : 0) - b.turned) * k;
    if (canSee) {
      const up = near!.y + 1.5 - b.y - b.look.hip - b.look.neck - 0.25;
      b.goal[HEAD] = clamp(to, -1.25, 1.25);
      b.nod = clamp(Math.atan2(up, Math.max(0.6, far)), -0.45, 0.4);
    }
  }
}
const headingTo = (b: Body, to: Spot) => angle(Math.atan2(b.x - to.x, b.z - to.z) - b.yaw - b.pose.j[TURN]);
/**
 * Now and then it is back to what they were at, and when they are not speaking to you, only a look to see whether you
 * are sorry.
 */
function isLooking(what: number, t: number): boolean {
  if (what === SULK) return t % 3.1 < 0.6;
  return what === WORK || what === HABIT ? Math.sin(t * 0.8) > -0.35 : true;
}

const scratch = new Float32Array(JOINTS);
/** Their joints on their way to where they ought to be. */
export function bends(b: Body, dt: number) {
  const looked = b.goal[HEAD];
  strike(b.look, b.pose, scratch);
  scratch[HEAD] += (looked - scratch[HEAD]) * b.turned;
  scratch[NOD] += (b.nod - scratch[NOD]) * b.turned;
  b.goal.set(scratch);
  b.goal[HEAD] = looked;
  const isQuick = b.pose.act === CROSS || b.pose.act === DANCE;
  settle(b.pose.j, scratch, b.seen ? ease(dt, isQuick ? 22 : 13) : 1);
  b.seen = true;
}

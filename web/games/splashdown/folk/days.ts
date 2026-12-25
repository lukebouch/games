// What each of the island's people does with their day: their work, a walk about the yard, a word with whoever comes by,
// a dance if there is a tune, and out of the way of anything that is about to happen to them.
import { ticks } from '../../../engine/numbers.ts';
import { sees } from '../../../engine/world.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Spot } from '../parts.ts';
import {
  CROSS,
  DANCE,
  DUCK,
  GIVE,
  GONE,
  HABIT,
  HAIL,
  HOVER,
  HURRY,
  IDLE,
  NAP,
  POINT,
  RUN,
  SULK,
  WALK,
  WORK,
  there,
} from './act.ts';
import { stand, straight } from './ground.ts';
import { GOES, leaves, packs } from './leaving.ts';
import { CART, TUNE } from './lines.ts';
import { dries } from './paint.ts';
import { hides, isThreatened, settlesDown } from './shelter.ts';
import { apart, isAway, yawTo, type Folk, type Village } from './village.ts';
import { offers, pitches } from './wants.ts';
import { HIGH, flees } from './wave.ts';

/** Metres: how near somebody is spoken to, and asked from. */
const CLOSE = 4.4;
const HAILS = 9;
/** Seconds between two times they call out. */
const CALLS = 40;
/** How far off they hear somebody play, in metres. */
const EARSHOT = 60;

/** What one of them does next. `wave` is whether the great wave is on. */
export function thinks(village: Village, f: Folk, wave: boolean) {
  const { host } = village;
  if (f.act[0] === GONE) return;
  if (f.going) {
    leaves(village, f);
    return;
  }
  if (!host.inside(f.at.x, f.at.z, GOES)) {
    packs(village, f);
    return;
  }
  if (getsAway(village, f, wave)) return;
  dries(village, f);
  if (!f.offer && host.ticks > f.next) offers(village, f);
  if (f.fled) {
    if (!wave && !isThreatened(village, f)) settlesDown(village, f);
    return;
  }
  dodges(village, f);
  if (minds(village, f)) return;
  if (host.ticks > f.until) passesTime(village, f);
}
/** Whether they have just begun to get out of the way of something great (tempest/). */
function getsAway(village: Village, f: Folk, wave: boolean): boolean {
  const now = village.host.ticks;
  if (!f.fled && !f.gift && isThreatened(village, f)) {
    hides(village, f);
    return true;
  }
  if (wave && !f.fled && !f.heed && f.at.y < HIGH) f.heed = village.after(village.span(2, 9));
  if (!f.heed || now < f.heed) return false;
  if (f.fled) {
    f.heed = 0;
    village.stopForNow(f, HOVER);
  } else {
    flees(village, f);
  }
  return true;
}

/** Whoever is about to be run over steps aside. */
function dodges(village: Village, f: Folk) {
  if (village.host.ticks < f.dodged || f.act[0] === NAP) return;
  for (const p of village.host.players) {
    const side = isRunOver(f, p);
    if (!side) continue;
    f.dodged = village.after(2.5);
    if (jumpsClear(village, f, p, side)) return;
  }
}
type Going = { vx: number; vz: number };
const rides = (p: Player): Going | undefined => (p.alive ? (jumper(p).drive ?? jumper(p).mount) : undefined);
/** 0 if they aren't about to be run over by that one, or else which side of them they had better go, -1 or 1. */
function isRunOver(f: Folk, p: Player): number {
  const going = rides(p);
  if (!going) return 0;
  const { vx, vz } = going;
  const v2 = vx * vx + vz * vz;
  const dx = f.at.x - p.body.x;
  const dz = f.at.z - p.body.z;
  if (v2 < 9 || Math.abs(dx) > 34 || Math.abs(dz) > 34 || Math.abs(f.at.y - p.body.y) > 3) return 0;
  const t = (dx * vx + dz * vz) / v2;
  const aside = (dx * vz - dz * vx) / Math.sqrt(v2);
  if (t < 0 || t > 1.5 || Math.abs(aside) > 2.4) return 0;
  return aside < 0 ? -1 : 1;
}
function jumpsClear(village: Village, f: Folk, p: Player, side: number): boolean {
  const { vx, vz } = rides(p)!;
  const v = Math.sqrt(vx * vx + vz * vz);
  const at = { x: f.at.x, y: f.at.y, z: f.at.z };
  for (const far of [side * 3, side * -3]) {
    const x = at.x + (vz / v) * far;
    const z = at.z - (vx / v) * far;
    const y = stand(village.world, x, z, at.y);
    if (y === null || !straight(village.world, at, { x, y, z })) continue;
    if (jumper(p).drive && village.rnd() < 0.5) village.say(f, CART);
    const yaw = yawTo({ x, z }, p.body);
    village.begin(f, there(CROSS, village.soon(f), RUN, yaw, village.spot, [{ x, y, z }]), 1.6);
    return true;
  }
  return false;
}

/** Whoever it is that is nearest. Robots are no company. */
function company({ host }: Village, f: Folk): { p: Player | null; far: number } {
  let p: Player | null = null;
  let far = HAILS;
  for (const o of host.players) {
    if (!o.alive || isRobot(o.id) || jumper(o).aboard || jumper(o).air || Math.abs(o.body.y - f.at.y) >= 3) continue;
    const d = apart(o.body, f.at);
    if (d < far) {
      far = d;
      p = o;
    }
  }
  return { p, far };
}
const BUSY = new Set([DUCK, GIVE, DANCE, CROSS, POINT]);
const isBusy = (f: Folk) => BUSY.has(f.act[0]) || (f.act[2] !== WALK && f.at.rest < 0);
/** Whether there is somebody by whom they have something to say to, or not to. */
function minds(village: Village, f: Folk): boolean {
  const now = village.host.ticks;
  const { p, far } = company(village, f);
  if (!p) return false;
  const isCross = (f.cross.get(p.id) ?? 0) > now;
  if (isBusy(f) || village.asleep(f) || now - f.shy <= ticks(isCross ? 2 : 5)) return false;
  const yaw = yawTo(f.at, p.body);
  if (isCross) {
    if (far >= 7) return false;
    if (f.act[0] !== SULK || now > f.until - 30) village.stop(f, SULK, yaw + Math.PI, 5);
    return true;
  }
  if (now - f.called > ticks(CALLS) && isInSight(village, f, p)) {
    f.called = now;
    pitches(village, f);
    village.stop(f, HAIL, yaw, 2);
    return true;
  }
  if (far >= CLOSE || village.errands.has(p.id) || now - f.called >= ticks(CALLS - 5)) return false;
  awaits(village, f, yaw);
  return true;
}
/** They turn to whoever they called to, and wait a while for an answer. */
function awaits(village: Village, f: Folk, yaw: number) {
  const now = village.host.ticks;
  if (f.act[0] !== IDLE || Math.cos(yaw - f.at.yaw) <= 0.9) {
    if (f.act[0] !== HAIL || now > f.until) village.stop(f, IDLE, yaw, 3);
  } else if (now - f.called < ticks(18)) {
    f.until = Math.max(f.until, now + 60);
  }
}
const isInSight = ({ world }: Village, { at }: Folk, { body }: Player) =>
  sees(world, at.x, at.y + 1.6, at.z, body.x, body.y + 1.4, body.z);

/** Nobody is near: they get on with it. */
function passesTime(village: Village, f: Folk) {
  const { work, bed } = f.home;
  const luck = village.rnd();
  const isAtWork = apart(f.at, work) < 0.5;
  if (village.night && f.person.night === 'bed' && village.host.ticks > f.up && !f.fled) {
    if (village.go(f, NAP, WALK, bed, bed.yaw, 60)) return;
  }
  if (isAtWork && f.act[0] === WORK && luck < 0.4) {
    village.stop(f, HABIT, work.yaw, village.span(4, 7));
    return;
  }
  if (luck < (isAtWork ? 0.75 : 0.25) && strolls(village, f)) return;
  if (village.go(f, WORK, WALK, work, work.yaw, village.span(14, 28))) return;
  // There is no way back from here, which there was on the way out: they make do.
  village.stop(f, WORK, f.at.yaw, 12);
}
/** Off to somewhere else in the yard, if they can think of anywhere. */
function strolls(village: Village, f: Folk): boolean {
  const { work, yard } = f.home;
  for (let i = 0; i < 6; i++) {
    const p = village.some(yard);
    const d = apart(p, f.at);
    if (d <= 2.5 || d >= 11 || apart(p, work) >= 12) continue;
    const what = village.rnd() < 0.55 ? HABIT : IDLE;
    if (village.go(f, what, WALK, p, village.rnd() * 6.28, village.span(3, 7))) return true;
  }
  return false;
}

/** Whether they would dance to a tune, if they aren't already. */
const hears = (village: Village, f: Folk) =>
  !isAway(f) && !f.fled && !village.asleep(f) && f.act[0] !== DUCK && f.at.rest >= 0 && !f.gift;
/** Whoever hears a tune and has nothing better to do. */
export function dance(village: Village, by: Spot) {
  for (const f of village.all) {
    if (apart(f.at, by) >= 30 || f.act[0] === DANCE || !hears(village, f)) continue;
    village.stop(f, DANCE, f.at.yaw, 9);
    if (village.rnd() < 0.7) village.say(f, TUNE);
  }
}
/** Whoever is about when somebody plays (band/) comes over and dances, for as long as it goes on. */
export function gather(village: Village, { body: b }: Player) {
  for (const f of village.all) {
    const far = apart(f.at, b);
    if (far > EARSHOT || !hears(village, f)) continue;
    if (f.act[0] === DANCE && far < 9) {
      f.until = Math.max(f.until, village.after(11));
      continue;
    }
    const yaw = yawTo(f.at, b) + (village.rnd() - 0.5) * 1.4;
    const x = b.x + Math.sin(yaw) * 5.5;
    const z = b.z + Math.cos(yaw) * 5.5;
    const y = stand(village.world, x, z, b.y);
    if (far < 7 || y === null || !village.go(f, DANCE, far > 20 ? HURRY : WALK, { x, y, z }, yaw, 11))
      village.stop(f, DANCE, yawTo(f.at, b), 11);
    if (village.rnd() < 0.4) village.say(f, TUNE);
  }
}

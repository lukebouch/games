// What people do for the island's people: taking on what one of them would like done, swapping a gun with them, and
// being thanked.
import { sees } from '../../../engine/world.ts';
import { ticks } from '../../../engine/numbers.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { GUN_OF, roundsOf } from '../gear.ts';
import { jumper, plainly } from '../parts.ts';
import { GIVE, HURRY, IDLE, POINT as POINTS, WORK, type At } from './act.ts';
import { CARRY, FAVOURS, FETCH, POINT, POSE } from './favours.ts';
import { stand } from './ground.ts';
import { ASK, HUFF, ONLY, STILL, SWAPPED, THANKS as THANKING, WOKEN } from './lines.ts';
import { BEATEN, DONE, OVER, SWAPS, TALK, TODO } from './told.ts';
import { apart, canTalk, yawTo, type Errand, type Folk, type Offer, type Village } from './village.ts';
import { chats } from './wants.ts';

/** Metres: how near thanks are given. */
const THANKS = 3.2;
/** Seconds until they would like something else done, once somebody has done the last. */
const NEXT = [35, 60] as const;
/** Seconds that word of an errand stays once there is nothing more to do for it. */
export const LINGERS = 3;

const sortOf = (offer: Offer) => FAVOURS[offer.favour].sort;
/** Whoever has to be gone to, once it is done. */
export const thanker = (village: Village, e: Errand): Folk =>
  sortOf(e.offer) === CARRY ? village.all[e.offer.on] : e.asker;

const isOnFoot = (p: Player) => {
  const b = jumper(p);
  return p.alive && !p.away && !b.aboard && !b.air && !b.drive && !b.seat && !b.rail && !b.ride;
};

// ---- Whom G is for
/** Whoever of them is most plainly in front of somebody there, and where the one of theirs is that is. */
export function facing(village: Village, p: Player): { f: Folk; at: At } | null {
  if (isRobot(p.id) || !isOnFoot(p)) return null;
  const b = p.body;
  let best: { f: Folk; at: At } | null = null;
  let least = Infinity;
  for (const f of village.all) {
    if (Math.abs(f.at.x - b.x) > 9 || Math.abs(f.at.z - b.z) > 9 || Math.abs(f.at.y - b.y) > 1.8 || !canTalk(f))
      continue;
    for (let n = 0; n <= f.crew.length; n++) {
      const at = n ? f.crew[n - 1] : f.at;
      const c = apart(at, b) < TALK ? plainly(p, at) : Infinity;
      if (c < least) {
        least = c;
        best = { f, at };
      }
    }
  }
  return best;
}
/** Whoever of them G is for, unless it is more plainly for something else. */
export function talksTo(village: Village, p: Player): Folk | null {
  const to = facing(village, p);
  if (!to) return null;
  const least = plainly(p, to.at);
  return village.host.reached(p).some(o => plainly(p, o) < least) ? null : to.f;
}

/** Somebody presses G in front of one of them. */
export function press(village: Village, p: Player, f: Folk) {
  const now = village.host.ticks;
  f.called = now;
  if (village.asleep(f)) {
    f.up = village.after(35);
    village.say(f, WOKEN, -1, true);
    village.stop(f, IDLE, yawTo(f.at, p.body), 4);
    return;
  }
  if ((f.cross.get(p.id) ?? 0) > now) {
    village.say(f, HUFF);
    return;
  }
  const e = village.errands.get(p.id);
  if (e && e.asker === f && e.stage === TODO) {
    asksAgain(village, p, e);
    return;
  }
  const { offer } = f;
  if (!offer || (offer.has && offer.favour !== SWAPS)) chats(village, f);
  else if (offer.favour === SWAPS) swaps(village, p, f, offer);
  else {
    takes(village, p, f, sortOf(offer) === CARRY ? DONE : TODO);
    village.say(f, ASK, offer.favour, true);
    shows(village, f, offer, 3);
  }
}
/** What is still to be done, once more, unless looking the right way was all it took. */
function asksAgain(village: Village, p: Player, e: Errand) {
  const { asker, offer } = e;
  if (sortOf(offer) === POINT && Math.cos(p.yaw - yawTo(p.body, offer.at)) > 0.94) {
    e.stage = DONE;
    return;
  }
  village.say(asker, ASK, offer.favour, true);
  shows(village, asker, offer, 2);
}
/** The gun in their hands for what is on the crate. */
function swaps(village: Village, p: Player, f: Folk, offer: Offer) {
  const { host } = village;
  const b = p.body;
  const face = yawTo(f.at, b);
  const had = host.disarm(p);
  if (!had) {
    village.say(f, ONLY, -1, true);
    village.stop(f, IDLE, face, 4);
    return;
  }
  host.lay(offer.kind, [b.x, b.y, b.z], offer.n);
  // What they were given is what they have to swap from now on.
  f.offer = { ...offer, kind: had.kind, n: had.n || roundsOf(GUN_OF[had.kind]!, false) };
  village.say(f, SWAPPED, -1, true);
  village.stop(f, GIVE, face, 2);
  host.did(p, 'swap', f.who);
}
/** They show which way it is. */
function shows(village: Village, f: Folk, offer: Offer, stays: number) {
  const sort = sortOf(offer);
  if (sort !== POSE) {
    village.stop(f, sort === POINT ? IDLE : POINTS, yawTo(f.at, offer.at), stays);
    return;
  }
  const { work } = f.home;
  if (apart(f.at, work) < 0.5 || !village.go(f, WORK, HURRY, work, work.yaw, 20)) village.stop(f, WORK, work.yaw, 20);
}

// ---- Who is on what
/** Somebody is to do what one of them would like done, or has it with them already. */
function takes(village: Village, p: Player, f: Folk, stage: number) {
  const offer = f.offer!;
  drops(village, p.id);
  village.errands.set(p.id, { asker: f, offer, stage, still: 0, till: 0 });
  if (stage === DONE && (sortOf(offer) === FETCH || sortOf(offer) === CARRY)) offer.has = p.id;
}
/** Whoever was to do it no longer is, and what they carried of it lies where they are. */
export function drops({ errands, host, world }: Village, id: number) {
  const e = errands.get(id);
  if (!e) return;
  const { offer } = e;
  if (offer.has === id) {
    offer.has = 0;
    const body = host.find(id)?.body;
    if (body && FAVOURS[offer.favour]?.sort === FETCH) {
      const y = stand(world, body.x, body.z, body.y);
      if (y !== null) offer.at = { x: body.x, y, z: body.z };
    }
  }
  errands.delete(id);
}
/** It is done, and here they are. */
function thanks(village: Village, p: Player, e: Errand) {
  const f = thanker(village, e);
  const { offer } = e;
  village.say(f, THANKING, offer.favour, true);
  village.stop(f, GIVE, yawTo(f.at, p.body), 2.4);
  f.gift = { to: p.id, at: village.after(0.8), offer };
  settles(village, e, p.id);
  village.host.did(p, 'favour', e.asker.who);
}
/** Nobody need do it any more, and in a while there is something else. */
function settles(village: Village, { asker, offer }: Errand, by: number) {
  const { errands } = village;
  offer.has = 0;
  asker.offer = null;
  asker.next = village.after(village.span(...NEXT));
  for (const [id, other] of errands) {
    if (other.offer === offer)
      errands.set(id, { ...other, stage: id === by ? OVER : BEATEN, till: village.after(LINGERS) });
  }
}
/** Their gift is laid down in front of whoever it is for, or where they were last seen. */
export function hands({ host }: Village, f: Folk) {
  const { to, offer } = f.gift!;
  const p = host.find(to);
  const b = p?.alive && apart(p.body, f.at) < 9 ? p.body : f.at;
  f.gift = null;
  host.lay(offer.kind, [b.x, b.y, b.z], offer.n);
}

// ---- Every tick
export function errandsGoOn(village: Village) {
  for (const p of village.host.players) {
    if (!isRobot(p.id)) goesOn(village, p);
  }
}
function goesOn(village: Village, p: Player) {
  const { errands, talks, host } = village;
  const e = errands.get(p.id);
  const f = talksTo(village, p);
  if (f) talks.set(p.id, f.i);
  else talks.delete(p.id);
  if (e && e.stage >= OVER && host.ticks > e.till) errands.delete(p.id);
  if (!isOnFoot(p)) return;
  if (!e || e.stage === TODO) finds(village, p);
  if (!e || e.stage >= OVER) return;
  if (e.stage === TODO && sortOf(e.offer) === POSE) poses(village, p, e);
  if (e.stage === DONE && isBack(thanker(village, e), p)) thanks(village, p, e);
}
/** Whether somebody has come to one of them to be thanked. */
const isBack = (f: Folk, { body }: Player) =>
  apart(f.at, body) < THANKS && Math.abs(f.at.y - body.y) < 1.8 && canTalk(f) && !f.gift;
/** Whoever walks into something that somebody wants back has it, asked or not. */
function finds(village: Village, p: Player) {
  const b = p.body;
  for (const f of village.all) {
    const { offer } = f;
    if (!offer || offer.favour < 0 || offer.has || sortOf(offer) !== FETCH) continue;
    if (apart(offer.at, b) < 1.3 && Math.abs(offer.at.y - b.y) < 1.5) {
      takes(village, p, f, DONE);
      return;
    }
  }
}
/** Keeping still in front of the easel, where they can be seen from it. */
function poses(village: Village, p: Player, e: Errand) {
  const { asker } = e;
  const b = p.body;
  const { work } = asker.home;
  const d = apart(b, work);
  const isSeen =
    d > 1.8 &&
    d < 26 &&
    Math.cos(yawTo(work, b) - work.yaw) > 0.8 &&
    apart(asker.at, work) < 0.6 &&
    sees(village.world, work.x, work.y + 1.7, work.z, b.x, b.y + 1.2, b.z);
  if (!isSeen || b.vx * b.vx + b.vz * b.vz > 0.1) {
    e.still = 0;
    return;
  }
  if (++e.still === ticks(0.6)) village.say(asker, STILL, -1, true);
  if (e.still > ticks(4)) e.stage = DONE;
  asker.until = Math.max(asker.until, village.host.ticks + 60);
}

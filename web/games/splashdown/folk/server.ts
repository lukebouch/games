// The server's side of the people who live on the island: who is about this match, what each is doing about whatever
// goes on round them, and what they would like done.
// Browsers are told only what each is doing (act.ts), never where they have got to.
import { seeded, shuffle } from '../../../kit/math.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import type { Vec } from '../../../engine/control.ts';
import { BALL_R } from '../../../engine/numbers.ts';
import { roundsOf, GUN_OF, KINDS, type Kind } from '../gear.ts';
import { jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import { cast, sees, type Post } from '../../../engine/world.ts';
import { ROOM, standsOf } from '../parklife/stand.ts';
import { CLEARINGS, LOOT, PLACES } from '../places.ts';
import { dayAt } from '../skies/today.ts';
import { dreadOf } from '../tempest/great.ts';
import { onto } from '../tempest/slide.ts';
import { fieldOf, strew, strewn } from '../toys/toy.ts';
import {
  CROSS,
  DANCE,
  DOWN,
  DOWNS,
  DUCK,
  GIVE,
  GONE,
  HABIT,
  HAIL,
  HOVER,
  HURRY,
  IDLE,
  NAP,
  OFF,
  PACK,
  POINT as POINTS,
  RISE,
  RUN,
  SAIL,
  SULK,
  Trail,
  UNDER,
  UPS,
  WALK,
  WATCH,
  WORK,
  crew,
  dm,
  here,
  lasts,
  newAt,
  there,
  where,
  type Act,
  type At,
} from './act.ts';
import { CARRY, FAVOURS, FETCH, POINT, POSE, SPLAT, type Favour } from './favours.ts';
import { lieOf, open, same, stand, straight, taken, way, type Lie } from './ground.ts';
import { settle, type Busy, type Site } from './homes.ts';
import * as L from './lines.ts';
import { lumpsOf, strikes } from './lumps.ts';
import { APART, FOLK, MANY, type Person } from './people.ts';
import { BEATEN, DONE, EXITS, LEFT, NONE, OVER, SWAPS, TALK, TODO, stain } from './told.ts';

/** Ticks before what they decide begins, so that word of it is everywhere by then, and between two thoughts. */
const REACT = 6;
const THINK = 10;
/** Metres: how near thanks are given, somebody is spoken to, and somebody is asked from. */
const THANKS = 3.2;
const CLOSE = 4.4;
const HAILS = 9;
/**
 * Seconds before the ring that they get ready to go, that somebody they were cross with is not spoken to, between two
 * times they call out, and that paint stays on them, dry and in the rain.
 */
const GOES = 48;
const HUFFS = 22;
const CALLS = 40;
const DRIES = 16;
const RAINS = 5;
/**
 * How near paint has to land to matter to them, how high up they are safe from the great wave, and how far they will
 * run to be.
 */
const NEAR = 4.5;
const HIGH = 9;
const FAR = 62;
/**
 * How near a twister comes before they are out of its way, as a share of how far animals keep, how low a roof is that
 * will do for it, and how far off to one side of an avalanche they will run, in metres.
 */
const NIGH = 0.8;
const ROOF = 7;
const ASIDE = 16;
/** Seconds until they would like something else done, once somebody has done the last. */
const NEXT = [35, 60] as const;
/** Paint kept on each of them. */
const COAT = 10;
/** How far off they hear somebody play, in metres. */
const EARSHOT = 60;
/**
 * How many of the places up from the great wave that are nearest are tried, the most metres looked at for a way to
 * each, and how many ticks before they run for it that is begun on.
 */
const UPS_TRIED = 3;
const LOOKED = 1500;
const AHEAD = 60;
/** Toys with a tune in them. */
const TUNES = ['bell', 'gong', 'chimes', 'piano', 'jukebox', 'cuckoo'];

const ticks = (seconds: number) => Math.round(seconds / TICK);
const off = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const yawTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(a.x - b.x, a.z - b.z);

type Offer = {
  f: number;
  kind: Kind;
  /** The balls in it, if somebody handed it over. */
  n?: number;
  at: Spot;
  on: number;
  has: number;
};
/** `x` and `z` are where they have to keep still for it, and `still` for how many ticks they have. */
type Errand = { f: Folk; o: Offer; stage: number; still: number; /** When word of it goes. */ till: number };
type Folk = {
  i: number;
  p: number;
  k: Person;
  home: Site;
  act: Act;
  was: Act;
  at: At;
  /** Done with what they are at, by then. */
  until: number;
  trail: Trail;
  crew: At[];
  coat: readonly number[];
  dries: number;
  cross: Map<number, number>;
  angry: number;
  /** When paint last came near, and how many times it has lately. */
  shy: number;
  scares: number;
  offer: Offer | null;
  next: number;
  said: number;
  line: readonly [number, number];
  called: number;
  /** How far they have got with going: 0 not at all, 1 packing, 2 on the way, 3 off. */
  going: number;
  /** They have run from the wave, or know of it by then. */
  fled: boolean;
  heed: number;
  /**
   * Ways up from the wave found before they need them, in the order they would be tried, for as long as they go on with
   * `act`.
   */
  ways?: {
    act: Act;
    done: boolean;
    all: { from: Spot; to: Spot; corners: Spot[] | null; lie: Lie }[];
  };
  /** Not in bed until then. */
  up: number;
  dodged: number;
  /** What they are handing over, to whom, and when they let go of it. */
  gift: {
    to: number;
    at: number;
    o: Offer;
  } | null;
};

/** `only` is for a page or a test that wants somebody of its own, in some home of theirs. */
export function folk(
  h: Host,
  sky: readonly [number, number] = [0, 0],
  room: readonly Busy[] = [],
  only?: readonly number[],
): Part & { readonly folk: readonly Folk[]; readonly posts: readonly Post[] } {
  // From where the toys have come to stand, which is never the same twice. Not a roll of the match's own dice, so
  // whatever else those are for comes out as it would without them.
  const rnd = seeded(
    room.reduce((a, b) => (a * 31 + Math.round(b.x * 10) * 7 + Math.round(b.z * 10)) % 2147483647, 7) + 2147483647,
  );
  const w = h.world;
  const span = (a: number, b: number) => a + rnd() * (b - a);
  const some = <T>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];
  const all: Folk[] = [];
  const errands = new Map<number, Errand>();
  const near = new Map<number, number>();
  const spot = newAt();
  const day = () => dayAt([...sky] as [number, number], h.left);
  const night = day().hour === 'night';
  let who: number[] = [];
  let met: { f: Folk; n: number } | null = null;
  let wave = false;
  let snow = false;

  // ---- Who is about, and where
  (function deal() {
    const stands = standsOf(w).flatMap(s => (s ? [{ x: s.x, z: s.z, r: ROOM[s.kind] }] : []));
    const busy: Busy[] = [...room, ...stands, ...(w.marks ?? []).map(m => ({ x: m.x, z: m.z, r: 3.4 }))];
    const many = only?.length ?? MANY[0] + Math.floor(rnd() * (MANY[1] - MANY[0] + 1));
    for (const p of only ??
      shuffle(
        FOLK.map((_, i) => i),
        rnd,
      )) {
      if (all.length >= many) break;
      const k = FOLK[p];
      for (const home of shuffle([...k.homes], rnd)) {
        if (all.some(f => (f.home.work.x - home[0]) ** 2 + (f.home.work.z - home[1]) ** 2 < APART ** 2)) continue;
        const s = settle(w, k, home, busy, rnd);
        if (!s) continue;
        // They come to work from somewhere about the place, so that whoever is with them has a way to be on.
        const from = s.yard.find(q => off(q, s.work) > 4.5 && straight(w, q, s.work)) ?? s.work;
        const act = there(WORK, -600, WALK, s.work.yaw, from, [s.work]);
        const f: Folk = {
          i: all.length,
          p,
          k,
          home: s,
          act,
          was: act,
          at: newAt(),
          until: ticks(span(6, 20)),
          trail: new Trail(6),
          crew: [],
          coat: [],
          dries: 0,
          cross: new Map(),
          angry: 0,
          shy: -9999,
          scares: 0,
          offer: null,
          next: 0,
          said: -9999,
          line: [0, -9999],
          called: -9999,
          going: 0,
          fled: false,
          heed: 0,
          up: 0,
          dodged: 0,
          gift: null,
        };
        where(w, k.pace, act, 0, f.at);
        f.trail.from(f.at, f.at.yaw, act);
        if (k.with) crew(k.with, !!k.beside, f.trail, f.at, f.crew);
        all.push(f);
        busy.push({ x: s.work.x, z: s.work.z, r: 8 });
        break;
      }
    }
    const at = (p: Spot & { yaw: number }) => [dm(p.x), dm(p.y), dm(p.z), Math.round(p.yaw * 100)];
    who = all.flatMap(f => [
      f.p,
      ...at(f.home.work),
      ...at(f.home.crate),
      ...at(f.home.bed),
      EXITS.indexOf(f.home.how),
      ...at(f.home.out),
    ]);
    litter();
    for (const f of all) f.home.yard = f.home.yard.filter(q => !taken(w, q.x, q.y, q.z));
    for (const f of all) offer(f);
    // Somebody always has something they would like done.
    for (const f of all) {
      if (!all.some(o => o.offer && o.offer.f !== SWAPS)) offer(f, 1);
    }
  })();
  /** Sets out what of theirs is in the way. */
  function litter() {
    strew(
      w,
      lumpsOf(who, night, i => all[i].act[0] === RISE || all[i].act[0] === GONE),
    );
  }

  // ---- What they would like done
  /** Something new, for whoever comes by: a favour if there is one to be done from here, or else a swap. */
  function offer(f: Folk, likely = 0.62) {
    const { work } = f.home;
    const kind = some(f.k.gives);
    f.offer = null;
    if (rnd() < likely) {
      for (const n of shuffle(
        FAVOURS.flatMap((v, i) => (v.who === f.p ? [i] : [])),
        rnd,
      )) {
        const about = aim(f, FAVOURS[n]);
        if (about) {
          f.offer = { f: n, kind, has: 0, ...about };
          return;
        }
      }
    }
    f.offer = { f: SWAPS, kind, at: work, on: -1, has: 0 };
  }
  /**
   * What a favour would be about just now, and where that is, or null if there is no doing it. Before play begins the
   * ring has yet to be anywhere, and what time is left is only the countdown's.
   */
  function aim(f: Folk, v: Favour): { at: Spot; on: number } | null {
    const { work } = f.home;
    const dry = (p: { x: number; z: number }) => !h.played || h.inside(p.x, p.z, 90);
    if (v.sort === POSE) return { at: work, on: -1 };
    if (v.sort === FETCH) {
      const near = [...LOOT, ...CLEARINGS]
        .map(([x, y, z]) => ({ x, y, z }))
        .filter(p => {
          const d = off(p, work);
          return (
            d > 20 &&
            d < 58 &&
            Math.abs(p.y - work.y) < 12 &&
            dry(p) &&
            !taken(w, p.x, p.y, p.z) &&
            stand(w, p.x, p.z, p.y) !== null &&
            open(w, p, 5, 0.4)
          );
        });
      return near.length ? { at: some(near), on: -1 } : null;
    }
    if (v.sort === SPLAT) {
      const near = (fieldOf(w)?.toys ?? []).filter(
        t => v.toys!.includes(t.k.name) && off(t, work) < 75 && Math.abs(t.y - work.y) < 22 && dry(t),
      );
      const t = near.length ? some(near) : null;
      return t && { at: { x: t.x, y: t.y, z: t.z }, on: t.i };
    }
    if (v.sort === CARRY) {
      const near = all.filter(
        o => o !== f && v.to!.includes(o.p) && !o.going && off(o.home.work, work) < 190 && dry(o.home.work),
      );
      const o = near.length ? some(near) : null;
      return o && { at: o.home.work, on: o.i };
    }
    const far = PLACES.flatMap((p, i) => {
      const d = off(p, work);
      return !p.sea && d > 60 && d < 330 ? [i] : [];
    });
    const on = some(far);
    return { at: { x: PLACES[on].x, y: work.y, z: PLACES[on].z }, on };
  }
  /** Whoever was to do it no longer is, and what they carried of it lies where they are. */
  function drop(id: number, stage = 0) {
    const e = errands.get(id);
    const p = h.find(id);
    if (!e) return;
    if (e.o.has === id) {
      e.o.has = 0;
      if (p && FAVOURS[e.o.f]?.sort === FETCH) {
        const y = stand(w, p.body.x, p.body.z, p.body.y);
        if (y !== null) e.o.at = { x: p.body.x, y, z: p.body.z };
      }
    }
    if (stage) errands.set(id, { ...e, stage, till: h.ticks + ticks(3) });
    else errands.delete(id);
  }
  function take(p: Player, f: Folk, o: Offer, stage: number) {
    drop(p.id);
    errands.set(p.id, { f, o, stage, still: 0, till: 0 });
    if (stage === DONE && (FAVOURS[o.f].sort === FETCH || FAVOURS[o.f].sort === CARRY)) o.has = p.id;
  }
  /** Whoever has to be gone to, once it is done. */
  const thanker = (e: Errand): Folk => (FAVOURS[e.o.f].sort === CARRY ? all[e.o.on] : e.f);
  /** It is done, and here they are. */
  function thank(p: Player, e: Errand) {
    const f = thanker(e);
    const { o } = e;
    const b = p.body;
    say(f, L.THANKS, o.f, true);
    stop(f, GIVE, yawTo(f.at, b), 2.4);
    f.gift = { to: p.id, at: h.ticks + ticks(0.8), o };
    settled(e, p.id);
    h.did(p, 'favour', e.f.p);
  }
  /** Nobody need do it any more, and in a while there is something else. */
  function settled(e: Errand, by: number) {
    e.o.has = 0;
    e.f.offer = null;
    e.f.next = h.ticks + ticks(span(...NEXT));
    for (const [id, x] of errands) {
      if (x.o === e.o) errands.set(id, { ...x, stage: id === by ? OVER : BEATEN, till: h.ticks + ticks(3) });
    }
  }
  /** Down in front of whoever it is for, or where they were last seen. */
  function hand(f: Folk) {
    const { to, o } = f.gift!;
    const p = h.find(to);
    const b = p?.alive && off(p.body, f.at) < 9 ? p.body : f.at;
    f.gift = null;
    h.lay(o.kind, [b.x, b.y, b.z], o.n);
  }

  // ---- What they say
  /** One of theirs for that, unless they have only just said something and this can wait. */
  function say(f: Folk, cue: L.Cue, n = -1, now = false) {
    if (!now && h.ticks - f.said < ticks(3.5)) return;
    const l = n < 0 ? L.linesOf(f.p, cue).length : 1;
    if (!l) return;
    f.said = h.ticks;
    f.line = [cue * 64 + (n < 0 ? Math.floor(rnd() * l) : n), h.ticks];
  }
  /** Something to pass the time, or about the weather. */
  function chat(f: Folk) {
    const d = day();
    say(f, rnd() < 0.4 && d.rain > 0.3 ? L.RAIN : rnd() < 0.4 && d.snow > 0.3 ? L.SNOW : L.CHAT);
  }
  /** Their offer, in their words. */
  const pitch = (f: Folk, now = false) => {
    const o = f.offer;
    if (!o) chat(f);
    else if (o.f === SWAPS) say(f, L.SWAP, -1, now);
    else say(f, L.ASK, o.f, now);
  };

  // ---- What they do
  const told = (f: Folk, tick: number) => (tick < f.act[1] ? f.was : f.act);
  /** Where they will be once word of what is next is everywhere, and that tick. */
  function from(f: Folk): number {
    const t = h.ticks + REACT;
    where(w, f.k.pace, told(f, t), t, spot);
    return t;
  }
  function begin(f: Folk, act: Act, stays: number) {
    f.was = told(f, h.ticks);
    f.act = act;
    f.until = act[1] + ticks(lasts(f.k.pace, act) + stays);
    if (act[0] === RISE || act[0] === GONE) litter();
  }
  /** Something to do right there. */
  function stop(f: Folk, what: number, yaw: number, stays: number) {
    const t = from(f);
    begin(f, here(what, t, spot, yaw), stays);
  }
  /** Something to do over there, if there is a way. */
  function go(f: Folk, what: number, pace: number, to: Spot, yaw: number, stays: number): boolean {
    const t = from(f);
    const a = { x: spot.x, y: spot.y, z: spot.z };
    if (off(a, to) < 0.3) {
      begin(f, here(what, t, a, yaw), stays);
      return true;
    }
    const corners = way(w, a, to);
    if (!corners) return false;
    begin(f, there(what, t, pace, yaw, a, corners), stays);
    return true;
  }
  const asleep = (f: Folk) => night && f.act[0] === NAP && off(f.at, f.home.bed) < 0.6;
  /** In the air, or on their way out: past asking. */
  const away = (f: Folk) => f.going > 0 || f.act[0] === HOVER;
  /** On their feet, or in bed, and able to talk. */
  const here_ = (f: Folk) => !away(f) && f.act[0] !== DUCK && f.act[0] !== DOWN && !(f.act[2] === RUN && f.at.rest < 0);
  /** Out of the way of paint: down where they are the first time, and the next, off to somewhere it can't see them. */
  function scare(f: Folk, x: number, z: number, by: Player | undefined) {
    const now = h.ticks;
    if (f.going > 1 || f.act[0] === HOVER || f.act[0] === GONE || now - f.shy < 24) return;
    f.scares = now - f.shy < ticks(12) ? f.scares + 1 : 1;
    f.shy = now;
    f.up = now + ticks(30);
    if (f.gift || f.fled) return;
    if (rnd() < 0.6) say(f, L.DUCKS);
    if (f.scares < 2) {
      stop(f, DUCK, yawTo(f.at, { x, z }) + Math.PI, span(2.2, 3.4));
      return;
    }
    if (f.act[0] === DUCK && f.at.rest < 0) return;
    const eye = by?.body;
    const hidden = (p: Spot) => (eye ? !sees(w, eye.x, eye.y + 1.5, eye.z, p.x, p.y + 1, p.z) : true);
    for (let i = 0; i < 24; i++) {
      const p = some(f.home.yard);
      const d = off(p, f.at);
      if (d < 3 || d > 18 || off(p, { x, z }) < 5 || (i < 18 && !hidden(p))) continue;
      if (go(f, DUCK, RUN, p, rnd() * 6.28, span(3.5, 6))) return;
    }
    stop(f, DUCK, f.at.yaw, 4);
  }

  /** Away before the ring gets there, a step at a time: into a suitcase, off with it to the way out, and out. */
  function leave(f: Folk, now: number) {
    const { home: s } = f;
    if (now < f.until) return;
    if (f.going === 1) {
      f.going = 2;
      if (go(f, OFF, HURRY, s.quay, s.out.yaw, 0.3)) return;
    }
    if (f.going === 2) {
      f.going = 3;
      const there = off(f.at, s.quay) < 1.2;
      const t = from(f);
      // Wherever they are if they can't get to it, there is always a hatch.
      if (!there || s.how === 'cellar') begin(f, here(DOWN, t, spot, f.at.yaw), 4.5);
      else if (s.how === 'balloon') begin(f, [...here(RISE, t, s.quay, f.at.yaw), 0], 34);
      else
        begin(
          f,
          [
            ...here(SAIL, t, s.out, s.out.yaw),
            Math.round(-Math.sin(s.out.yaw) * 100),
            Math.round(-Math.cos(s.out.yaw) * 100),
          ],
          17,
        );
      return;
    }
    begin(f, here(GONE, now, f.at, 0), 0);
  }
  function pack(f: Folk, now: number) {
    // Whatever they owe is left for whoever it is owed to, and nobody is sent on anything more for them.
    for (const [id, e] of errands) {
      if ((e.f === f || (e.stage === DONE && thanker(e) === f)) && e.stage < OVER) {
        if (e.stage === DONE && e.o.has !== -1) {
          h.lay(e.o.kind, [f.home.crate.x, f.home.crate.y, f.home.crate.z], e.o.n);
          e.o.has = 0;
        }
        errands.set(id, { ...e, stage: LEFT, till: now + ticks(3) });
      }
    }
    f.offer = null;
    f.next = Infinity;
    // Whoever is down there already stays there.
    if (f.act[0] === DOWN) {
      f.going = 3;
      f.until = now;
      return;
    }
    if (f.act[0] === HOVER) {
      f.going = 3;
      f.was = f.act;
      f.act = [RISE, now - UPS, ...f.act.slice(2, 7), 0];
      f.until = now + ticks(26);
      say(f, L.LEAVE, -1, true);
      return;
    }
    f.going = 1;
    say(f, L.LEAVE, -1, true);
    stop(f, PACK, f.at.yaw, 3.4);
  }
  /** The nearest places the great wave won't get to, from there. */
  const highs = (at: { x: number; z: number }) =>
    [...LOOT, ...CLEARINGS]
      .map(([x, y, z]) => ({ x, y, z }))
      .filter(p => p.y >= HIGH && off(p, at) < FAR && h.inside(p.x, p.z, 60))
      .sort((a, b) => off(a, at) - off(b, at))
      .slice(0, UPS_TRIED);
  /** Running up there by that way, from tick `t`, or null if it is too long a way round. `l` is how far off it is. */
  function climb(f: Folk, t: number, a: Spot, corners: Spot[], l: number): Act | null {
    const act = there(WATCH, t, RUN, 0, a, corners);
    return lasts(f.k.pace, act) > (l / f.k.pace[RUN]) * 2.2 + 4 ? null : act;
  }
  /**
   * Finds one of the ways that somebody who knows of the wave will ask for when they run for it, so that they needn't
   * all be found in that one tick.
   */
  function scout(now: number) {
    for (const f of all) {
      if (!f.heed || f.fled || f.going || now < f.heed - AHEAD || now >= f.heed) continue;
      if (f.ways?.act !== f.act) f.ways = { act: f.act, done: false, all: [] };
      const { ways } = f;
      if (ways.done) continue;
      // They set off when they next think after that, and from where they will be a moment later still.
      const on = f.heed + (((-(f.heed + f.i * 3) % THINK) + THINK) % THINK);
      const t = on + REACT;
      const at = where(w, f.k.pace, told(f, on), on, newAt());
      const a = where(w, f.k.pace, told(f, t), t, newAt());
      const to = highs(at)[ways.all.length];
      if (!to) {
        ways.done = true;
        continue;
      }
      const from = { x: a.x, y: a.y, z: a.z };
      const corners = way(w, from, to, LOOKED);
      ways.all.push({ from, to, corners, lie: lieOf(w) });
      ways.done = !!corners && !!climb(f, t, from, corners, off(to, at));
      return;
    }
  }
  /** Uphill from the great wave if there is time to get there, and otherwise up. */
  function flee(f: Folk) {
    f.fled = true;
    f.heed = 0;
    say(f, L.WAVE, -1, true);
    const { ways } = f;
    const is = (p: Spot, q: Spot) => p.x === q.x && p.y === q.y && p.z === q.z;
    let looked = false;
    f.ways = undefined;
    for (const p of highs(f.at)) {
      const t = from(f);
      const had = ways?.all.find(o => is(o.from, spot) && is(o.to, p) && same(o.lie, w));
      const corners = had ? had.corners : way(w, spot, p, LOOKED, looked);
      looked ||= !had;
      const act = corners && climb(f, t, spot, corners, off(p, f.at));
      if (act) {
        begin(f, act, 200);
        return;
      }
    }
    const under = open(w, f.at, 30, 1.6) ? f.at : (f.home.yard.find(p => open(w, p, 30, 1.6)) ?? f.at);
    if (off(under, f.at) > 0.5 && go(f, IDLE, RUN, under, 0, 0)) {
      f.heed = f.until;
      return;
    }
    begin(f, [...here(HOVER, from(f), spot, f.at.yaw), 0], 1e5);
  }
  /**
   * Whether a twister or an avalanche (tempest/) is as good as upon them. Whoever is out of its way already waits until
   * it is well past.
   */
  function threat(f: Folk): boolean {
    const d = dreadOf(w);
    return !!d && (d.until ? f.fled || d.until(f.at.x, f.at.z) < Infinity : off(d, f.at) < d.r * (f.fled ? 1 : NIGH));
  }
  /**
   * Under a roof from a twister, or off to one side of an avalanche, and wherever there is no time or room for that,
   * down a hatch.
   */
  function hide(f: Folk) {
    const { until } = dreadOf(w)!;
    f.fled = true;
    f.heed = 0;
    say(f, until ? L.SLIDE : L.TWISTER, -1, true);
    if (!until) {
      if (cast(w, f.at.x, f.at.y + 1.2, f.at.z, 0, 1, 0, ROOF)) {
        stop(f, DUCK, f.at.yaw, 1e5);
        return;
      }
    } else {
      const left = until(f.at.x, f.at.z) - 1.5;
      const aside = f.home.yard
        .filter(p => off(p, f.at) < Math.min(ASIDE, left * f.k.pace[RUN]) && until(p.x, p.z) === Infinity)
        .sort((a, b) => off(a, f.at) - off(b, f.at));
      for (const p of aside.slice(0, 3)) {
        if (go(f, WATCH, RUN, p, 0, 1e5)) return;
      }
    }
    begin(f, [...here(DOWN, from(f), spot, f.at.yaw), 0], 1e5);
  }
  /**
   * Down again, or home again, once the sea has gone back where it belongs, or up again once whatever it was has gone
   * over.
   */
  function settleDown(f: Folk, now: number) {
    f.fled = false;
    f.heed = 0;
    if (f.act[0] === DOWN) {
      f.was = f.act;
      f.act = [...f.act.slice(0, 7), Math.max(now + REACT, f.act[1] + ticks(UNDER)) + ticks(UNDER + 1)];
      f.until = f.act[7] + 20;
      return;
    }
    if (f.act[0] === HOVER) {
      const up = Math.max(now, f.act[1] + UPS);
      f.was = f.act;
      f.act = [...f.act.slice(0, 7), up + DOWNS];
      f.until = up + DOWNS + 20;
      return;
    }
    f.until = now + ticks(span(3, 14));
  }
  /** Whoever is about to be run over steps aside. */
  function dodge(f: Folk, now: number) {
    if (now < f.dodged || f.act[0] === NAP) return;
    for (const p of h.players) {
      const q = p.alive ? (jumper(p).drive ?? jumper(p).mount) : undefined;
      if (!q) continue;
      const v2 = q.vx * q.vx + q.vz * q.vz;
      const dx = f.at.x - p.body.x;
      const dz = f.at.z - p.body.z;
      if (v2 < 9 || Math.abs(dx) > 34 || Math.abs(dz) > 34 || Math.abs(f.at.y - p.body.y) > 3) continue;
      const t = (dx * q.vx + dz * q.vz) / v2;
      const v = Math.sqrt(v2);
      const aside = (dx * q.vz - dz * q.vx) / v;
      if (t < 0 || t > 1.5 || Math.abs(aside) > 2.4) continue;
      f.dodged = now + ticks(2.5);
      const at = { x: f.at.x, y: f.at.y, z: f.at.z };
      for (const s of aside < 0 ? [-3, 3] : [3, -3]) {
        const to = { x: at.x + (q.vz / v) * s, y: at.y, z: at.z - (q.vx / v) * s };
        const y = stand(w, to.x, to.z, at.y);
        if (y === null || !straight(w, at, { ...to, y })) continue;
        if (jumper(p).drive && rnd() < 0.5) say(f, L.CART);
        const yaw = yawTo(to, p.body);
        begin(f, there(CROSS, from(f), RUN, yaw, spot, [{ ...to, y }]), 1.6);
        return;
      }
    }
  }
  /** Nobody is near: they get on with it. */
  function pass(f: Folk) {
    const { work, yard, bed } = f.home;
    const now = h.ticks;
    const u = rnd();
    const home = off(f.at, work) < 0.5;
    if (night && f.k.night === 'bed' && now > f.up && !f.fled) {
      if (go(f, NAP, WALK, bed, bed.yaw, 60)) return;
    }
    if (home && f.act[0] === WORK && u < 0.4) {
      stop(f, HABIT, work.yaw, span(4, 7));
      return;
    }
    if (home ? u < 0.75 : u < 0.25) {
      for (let i = 0; i < 6; i++) {
        const p = some(yard);
        const d = off(p, f.at);
        if (
          d > 2.5 &&
          d < 11 &&
          off(p, work) < 12 &&
          go(f, rnd() < 0.55 ? HABIT : IDLE, WALK, p, rnd() * 6.28, span(3, 7))
        )
          return;
      }
    }
    if (go(f, WORK, WALK, work, work.yaw, span(14, 28))) return;
    // There is no way back from here, which there was on the way out: they make do.
    stop(f, WORK, f.at.yaw, 12);
  }

  function think(f: Folk, now: number) {
    if (f.act[0] === GONE) return;
    if (f.going) {
      leave(f, now);
      return;
    }
    if (!h.inside(f.at.x, f.at.z, GOES)) {
      pack(f, now);
      return;
    }
    if (!f.fled && !f.gift && threat(f)) {
      hide(f);
      return;
    }
    if (wave && !f.fled && !f.heed && f.at.y < HIGH) f.heed = now + ticks(span(2, 9));
    if (f.heed && now >= f.heed) {
      if (f.fled) {
        f.heed = 0;
        begin(f, [...here(HOVER, from(f), spot, f.at.yaw), 0], 1e5);
      } else {
        flee(f);
      }
      return;
    }
    if (f.coat.length && now > f.dries) {
      f.coat = f.coat.slice(1);
      f.dries = now + ticks(day().rain > 0.2 ? RAINS : DRIES);
    }
    if (!f.offer && now > f.next) offer(f);
    if (f.fled) {
      if (!wave && !threat(f)) settleDown(f, now);
      return;
    }
    dodge(f, now);
    // Whoever it is that is nearest. Robots are no company.
    let p: Player | null = null;
    let d = HAILS;
    for (const o of h.players) {
      if (o.alive && !isRobot(o.id) && !jumper(o).aboard && !jumper(o).air && Math.abs(o.body.y - f.at.y) < 3) {
        const e = off(o.body, f.at);
        if (e < d) {
          d = e;
          p = o;
        }
      }
    }
    const what = f.act[0];
    const busy =
      what === DUCK ||
      what === GIVE ||
      what === DANCE ||
      what === CROSS ||
      what === POINTS ||
      (f.act[2] !== WALK && f.at.rest < 0);
    const cross = !!p && (f.cross.get(p.id) ?? 0) > now;
    if (p && !busy && !asleep(f) && now - f.shy > ticks(cross ? 2 : 5)) {
      const yaw = yawTo(f.at, p.body);
      const turned = Math.cos(yaw - f.at.yaw) > 0.9;
      if (cross && d < 7) {
        if (what !== SULK || now > f.until - 30) stop(f, SULK, yaw + Math.PI, 5);
        return;
      }
      if (
        !cross &&
        now - f.called > ticks(CALLS) &&
        sees(w, f.at.x, f.at.y + 1.6, f.at.z, p.body.x, p.body.y + 1.4, p.body.z)
      ) {
        f.called = now;
        pitch(f);
        stop(f, HAIL, yaw, 2);
        return;
      }
      if (d < CLOSE && !errands.has(p.id) && now - f.called < ticks(CALLS - 5)) {
        if (what !== IDLE || !turned) {
          if (what !== HAIL || now > f.until) stop(f, IDLE, yaw, 3);
        } else if (now - f.called < ticks(18)) f.until = Math.max(f.until, now + 60);
        return;
      }
    }
    if (now > f.until) pass(f);
  }

  /** Whoever hears a tune and has nothing better to do. */
  function dance(by: Spot, talk: number) {
    for (const f of all) {
      if (
        off(f.at, by) < 30 &&
        !away(f) &&
        !f.fled &&
        !asleep(f) &&
        f.act[0] !== DANCE &&
        f.act[0] !== DUCK &&
        f.at.rest >= 0 &&
        !f.gift
      ) {
        stop(f, DANCE, f.at.yaw, 9);
        if (rnd() < talk) say(f, L.TUNE);
      }
    }
  }
  /** Whoever is about when somebody plays (band/) comes over and dances, for as long as it goes on. */
  function gather({ body: b }: Player) {
    for (const f of all) {
      const d = off(f.at, b);
      if (d > EARSHOT || away(f) || f.fled || asleep(f) || f.act[0] === DUCK || f.at.rest < 0 || f.gift) continue;
      if (f.act[0] === DANCE && d < 9) {
        f.until = Math.max(f.until, h.ticks + ticks(11));
        continue;
      }
      const a = yawTo(f.at, b) + (rnd() - 0.5) * 1.4;
      const x = b.x + Math.sin(a) * 5.5;
      const z = b.z + Math.cos(a) * 5.5;
      const y = stand(w, x, z, b.y);
      if (d < 7 || y === null || !go(f, DANCE, d > 20 ? HURRY : WALK, { x, y, z }, a, 11))
        stop(f, DANCE, yawTo(f.at, b), 11);
      if (rnd() < 0.4) say(f, L.TUNE);
    }
  }
  // ---- What people do about them
  const onFoot = (p: Player) => {
    const b = jumper(p);
    return p.alive && !p.away && !b.aboard && !b.air && !b.drive && !b.seat && !b.rail && !b.ride;
  };
  /** Whoever of them is most plainly in front of somebody there, and where the one of theirs is that is. */
  function facing(p: Player): { f: Folk; at: At } | null {
    const b = p.body;
    let best: { f: Folk; at: At } | null = null;
    let least = Infinity;
    if (isRobot(p.id) || !onFoot(p)) return null;
    for (const f of all) {
      if (Math.abs(f.at.x - b.x) > 9 || Math.abs(f.at.z - b.z) > 9 || Math.abs(f.at.y - b.y) > 1.8 || !here_(f))
        continue;
      for (let n = 0; n <= f.crew.length; n++) {
        const q = n ? f.crew[n - 1] : f.at;
        const c = off(q, b) < TALK ? plainly(p, q) : Infinity;
        if (c < least) {
          least = c;
          best = { f, at: q };
        }
      }
    }
    return best;
  }
  /** Whoever of them G is for, unless it is more plainly for something else. */
  function by(p: Player): Folk | null {
    const to = facing(p);
    const least = to ? plainly(p, to.at) : 0;
    return to && !h.reached(p).some(o => plainly(p, o) < least) ? to.f : null;
  }
  function press(p: Player, f: Folk, yaw: number) {
    const now = h.ticks;
    const b = p.body;
    const e = errands.get(p.id);
    const o = f.offer;
    const face = yawTo(f.at, b);
    f.called = now;
    if (asleep(f)) {
      f.up = now + ticks(35);
      say(f, L.WOKEN, -1, true);
      stop(f, IDLE, face, 4);
      return;
    }
    if ((f.cross.get(p.id) ?? 0) > now) {
      say(f, L.HUFF);
      return;
    }
    if (e && e.f === f && e.stage === TODO) {
      const v = FAVOURS[e.o.f];
      if (v.sort === POINT && Math.cos(yaw - yawTo(b, e.o.at)) > 0.94) {
        e.stage = DONE;
        return;
      }
      say(f, L.ASK, e.o.f, true);
      point(f, e.o, 2);
      return;
    }
    if (!o || (o.has && o.f !== SWAPS)) {
      chat(f);
      return;
    }
    if (o.f === SWAPS) {
      const had = h.disarm(p);
      if (!had) {
        say(f, L.ONLY, -1, true);
        stop(f, IDLE, face, 4);
        return;
      }
      h.lay(o.kind, [b.x, b.y, b.z], o.n);
      // What they were given is what they have to swap from now on.
      f.offer = { ...o, kind: had.kind, n: had.n || roundsOf(GUN_OF[had.kind]!, false) };
      say(f, L.SWAPPED, -1, true);
      stop(f, GIVE, face, 2);
      h.did(p, 'swap', f.p);
      return;
    }
    take(p, f, o, FAVOURS[o.f].sort === CARRY ? DONE : TODO);
    say(f, L.ASK, o.f, true);
    point(f, o, 3);
  }
  /** They show which way it is. */
  function point(f: Folk, o: Offer, stays: number) {
    const { sort } = FAVOURS[o.f];
    if (sort === POSE) {
      if (off(f.at, f.home.work) < 0.5 || !go(f, WORK, HURRY, f.home.work, f.home.work.yaw, 20))
        stop(f, WORK, f.home.work.yaw, 20);
    } else {
      stop(f, sort === POINT ? IDLE : POINTS, yawTo(f.at, o.at), stays);
    }
  }

  function people(now: number) {
    for (const p of h.players) {
      if (isRobot(p.id)) continue;
      const b = p.body;
      const foot = onFoot(p);
      const e = errands.get(p.id);
      const talks = by(p);
      if (talks) near.set(p.id, talks.i);
      else near.delete(p.id);
      if (e && e.stage >= OVER) {
        if (now > e.till) errands.delete(p.id);
      }
      if (!foot) continue;
      // Whoever walks into something that somebody wants back has it, asked or not.
      if (!e || e.stage === TODO) {
        for (const f of all) {
          const o = f.offer;
          if (
            o &&
            o.f >= 0 &&
            FAVOURS[o.f].sort === FETCH &&
            !o.has &&
            off(o.at, b) < 1.3 &&
            Math.abs(o.at.y - b.y) < 1.5
          ) {
            take(p, f, o, DONE);
            break;
          }
        }
      }
      if (!e || e.stage >= OVER) continue;
      if (e.stage === TODO && FAVOURS[e.o.f].sort === POSE) pose(p, e);
      const f = thanker(e);
      if (e.stage === DONE && off(f.at, b) < THANKS && Math.abs(f.at.y - b.y) < 1.8 && here_(f) && !f.gift) thank(p, e);
    }
  }
  /** Keeping still in front of the easel, where they can be seen from it. */
  function pose(p: Player, e: Errand) {
    const b = p.body;
    const { work } = e.f.home;
    const d = off(b, work);
    const seen =
      d > 1.8 &&
      d < 26 &&
      Math.cos(yawTo(work, b) - work.yaw) > 0.8 &&
      off(e.f.at, work) < 0.6 &&
      sees(w, work.x, work.y + 1.7, work.z, b.x, b.y + 1.2, b.z);
    if (!seen || b.vx * b.vx + b.vz * b.vz > 0.1) {
      e.still = 0;
      return;
    }
    if (++e.still === ticks(0.6)) say(e.f, L.STILL, -1, true);
    if (e.still > ticks(4)) e.stage = DONE;
    e.f.until = Math.max(e.f.until, h.ticks + 60);
  }

  // ---- Paint
  /** How far along a ball's way it meets something upright and as good as round, or null. */
  function meets(
    at: At,
    r: number,
    tall: number,
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
  ): number | null {
    const x = ox - at.x;
    const z = oz - at.z;
    const a = dx * dx + dz * dz;
    const c = x * x + z * z - r * r;
    const m = x * dx + z * dz;
    let f = 0;
    if (c > 0) {
      const s = m * m - a * c;
      if (m >= 0 || s < 0) return null;
      f = (-m - Math.sqrt(s)) / a;
    }
    const y = oy + dy * f - at.y;
    return f <= 1 && y > -BALL_R && y < tall + BALL_R ? f : null;
  }
  return {
    is: 'folk',
    folk: all,
    get posts() {
      return strewn(w);
    },
    reach: p => facing(p)?.at ?? null,
    press(p) {
      const f = by(p);
      if (f) press(p, f, p.yaw);
      return !!f;
    },
    tick() {
      const now = h.ticks;
      const on = !!w.surge;
      const slides = !!dreadOf(w)?.until;
      if (on !== wave) wave = on;
      // What is theirs is on top of the snow from now on, not under it.
      if (snow && !slides) {
        for (const f of all) {
          for (const p of [f.home.work, f.home.bed, f.home.quay, ...f.home.yard, ...(f.offer ? [f.offer.at] : [])])
            onto(w, p);
        }
      }
      snow = slides;
      for (const f of all) {
        if (f.act[0] === GONE) continue;
        where(w, f.k.pace, told(f, now), now, f.at);
        if (f.k.with) {
          f.trail.add(f.at);
          crew(f.k.with, !!f.k.beside, f.trail, f.at, f.crew);
        }
        if (f.gift && now >= f.gift.at) hand(f);
        if ((now + f.i * 3) % THINK === 0) think(f, now);
      }
      if (wave) scout(now);
      people(now);
    },
    did(p, what, which) {
      if (what === 'tune') {
        gather(p);
        return;
      }
      if (what !== 'toy') return;
      const e = errands.get(p.id);
      const t = fieldOf(w)?.toys[which];
      if (e?.stage === TODO && FAVOURS[e.o.f].sort === SPLAT && e.o.on === which) e.stage = DONE;
      if (t && TUNES.includes(t.k.name)) dance(t, 0.7);
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      let near = strikes(strewn(w), BALL_R, ox, oy, oz, dx, dy, dz);
      met = null;
      for (const f of all) {
        if (
          f.act[0] === GONE ||
          (f.act[0] === DOWN && f.at.rest > 2) ||
          Math.abs(f.at.x - ox) > 12 ||
          Math.abs(f.at.z - oz) > 12
        )
          continue;
        const { wide, tall } = f.k;
        const low = f.act[0] === NAP ? 0.5 : f.act[0] === DUCK && f.at.rest >= 0 ? 0.62 : 1;
        for (let n = 0; n <= f.crew.length; n++) {
          const q = meets(
            n ? f.crew[n - 1] : f.at,
            wide + BALL_R,
            tall * low * (n && !f.k.beside ? 0.75 : 1),
            ox,
            oy,
            oz,
            dx,
            dy,
            dz,
          );
          if (q !== null && (near === null || q < near)) {
            near = q;
            met = { f, n };
          }
        }
      }
      return near;
    },
    hit(p, at) {
      if (!met) return;
      const { f, n } = met;
      const o = n ? f.crew[n - 1] : f.at;
      const now = h.ticks;
      const side = Math.round((Math.atan2(at[0] - o.x, at[2] - o.z) - o.yaw + Math.PI * 9) / (Math.PI / 4)) & 7;
      const up = Math.max(0, Math.min(15, Math.round(((at[1] - o.y) / f.k.tall) * 15)));
      f.coat = [...f.coat, stain(h.teams ? p.team : p.color, n, side, up)].slice(-COAT);
      f.dries = now + ticks(DRIES);
      f.cross.set(p.id, now + ticks(HUFFS));
      f.up = now + ticks(30);
      f.shy = now;
      if (f.going > 1 || f.act[0] === HOVER || now < f.angry) return;
      f.angry = now + ticks(1.6);
      say(f, L.HIT, -1, true);
      if (f.fled || f.gift || f.going) return;
      f.scares++;
      if (f.scares > 2) {
        f.scares = 1;
        f.shy = now - 40;
        scare(f, p.body.x, p.body.z, p);
        return;
      }
      stop(f, CROSS, yawTo(f.at, p.body), 2.6);
    },
    painted(id, at) {
      for (const f of all) {
        if (Math.abs(at[0] - f.at.x) < NEAR && Math.abs(at[2] - f.at.z) < NEAR && Math.abs(at[1] - f.at.y - 1) < 4)
          scare(f, at[0], at[2], h.find(id));
      }
    },
    boom(p, at: Vec, reach) {
      for (const f of all) {
        if (off({ x: at[0], z: at[2] }, f.at) < reach + 7 && Math.abs(at[1] - f.at.y) < 12) scare(f, at[0], at[2], p);
      }
    },
    out(p) {
      drop(p.id);
      errands.delete(p.id);
      near.delete(p.id);
    },
    view: () => ({
      folk: {
        who,
        acts: all.map(f => f.act),
        coats: all.map(f => f.coat),
        wares: all.flatMap(({ offer: o }) =>
          o
            ? [o.f, KINDS.indexOf(o.kind), dm(o.at.x), dm(o.at.y), dm(o.at.z), o.on, o.has]
            : [NONE, -1, 0, 0, 0, -1, 0],
        ),
        says: all.flatMap(f => f.line),
      },
    }),
    own(id) {
      const e = errands.get(id);
      const talk = near.get(id);
      return { ...(e ? { errand: [e.f.i, e.stage] } : {}), ...(talk === undefined ? {} : { talk }) };
    },
  };
}

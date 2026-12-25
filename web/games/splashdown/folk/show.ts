// The browser's side of the people who live on the island: where each has got to and what they look like there, what
// stands about them, what they say, and what you have said you will do for one of them.
import { MeshLambertMaterial, Vector3 } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { Boxes, type Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SOAKED } from '../screen/streams.ts';
import type { Pin } from '../screen/minimap.ts';
import { ALIVE } from '../fight/messages.ts';
import { BALL_R } from '../../../engine/numbers.ts';
import { contact, lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { groundAt, waterAt, type Post, type World } from '../../../engine/world.ts';
import { KINDS, NAMES, kindOf } from '../gear.ts';
import { find } from '../models.ts';
import type { Mine, Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { beatNow } from '../sound/player.ts';
import { creak } from '../toys/sounds.ts';
import { fieldOf, strew, strewn } from '../toys/toy.ts';
import { cluck } from '../wildlife/sounds.ts';
import {
  BOARDS,
  CROSS,
  DANCE,
  DOWN,
  DUCK,
  FILLS,
  GONE,
  HABIT,
  HAIL,
  HOVER,
  IDLE,
  NAP,
  OFF,
  OPENS,
  PACK,
  RISE,
  SAIL,
  SULK,
  Trail,
  UNDER,
  WORK,
  crew,
  newAt,
  where,
  type Act,
  type At,
} from './act.ts';
import { ACROSS, Canvas, DOWN as LONG, type Sitter } from './canvas.ts';
import {
  HEAD,
  HOP,
  JOINTS,
  NOD,
  TURN,
  doll,
  newPose,
  settle,
  strike,
  type Joints,
  type Look,
  type Pose,
} from './doll.ts';
import { CARRY, FAVOURS, FETCH, POINT, POSE, SPLAT } from './favours.ts';
import { CASTS, open } from './ground.ts';
import type { Place } from './homes.ts';
import * as L from './lines.ts';
import { lumpsOf, strikes } from './lumps.ts';
import { LOOKS } from './looks.ts';
import { DOLLY, FOLK, GUS, HETTY, NELL, OOMPAH, OTTERS, OTTOLINE, PLUM, WICK, type Person } from './people.ts';
import {
  balloon,
  bed,
  boat,
  bunch,
  camp,
  easel,
  hatch,
  lie,
  line,
  onEasel,
  props,
  snores,
  type Setting,
} from './props.ts';
import * as S from './sounds.ts';
import { crate, isWorn, sign, suitcase, thing } from './things.ts';
import { DONE, EXITS, NONE, OVER, SWAPS, TODO, WARE, WHO } from './told.ts';
import { placeOf, saying, type Ware } from './words.ts';
import './style.css';

/** The most boxes there are for them all, and shadows under them. */
const MOST = 5200;
const SHADES = 64;
/**
 * Ticks ahead of the last word from the server that they are drawn at. What it decides starts later than that
 * (server.ts REACT), so nobody is ever seen to change their mind.
 */
const AHEAD = 3;
/**
 * How far off, in metres, somebody is drawn, what they have pitched, and what they work at, and from how far each is
 * drawn with less to it, and with less again.
 */
const SEEN = 230;
const PITCHED = 190;
const NEAR = 23;
const MID = 60;
/** How near they look at whoever comes by, and how near somebody has to be to hear what they say, and to see it. */
const LOOKS_AT = 9;
const HEARD = 26;
const READS = 5;
/** How far off a fight is no time to read, and for how many seconds after. */
const FIGHT = 18;
const CALM = 2.6;
const GLOW: Light = [1.5, 1.35, 1.1, 1];
const MARK: Light = [0.5, 0.5, 0.5, 1];
/** What the mark over somebody means: they would like something done, or would swap something. */
const WANTS = '#ffd84a';
const SWAPPING = '#6fe0d0';
const CLOTHS: Readonly<Record<number, string>> = {
  [PLUM]: '#8a4a78',
  [WICK]: '#2f3f5e',
  [DOLLY]: '#e0637c',
  [OTTOLINE]: '#a48fd0',
  [NELL]: '#3f6f7d',
  [GUS]: '#a5443a',
  [OTTERS]: '#4b7a58',
  [HETTY]: '#c2453b',
  [OOMPAH]: '#9c3a44',
};
const CASES: Readonly<Record<number, string>> = {
  [PLUM]: '#8a4a78',
  [WICK]: '#2f3f5e',
  [DOLLY]: '#e0637c',
  [OTTOLINE]: '#3a3340',
  [GUS]: '#7a5638',
  [HETTY]: '#6b86a8',
  [OOMPAH]: '#24304a',
};
const BOATS: Readonly<Record<number, string>> = { [WICK]: '#c0503e', [NELL]: '#3f86a8' };

/** One of them as drawn. */
type Body = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  look: Look;
  pose: Pose;
  goal: Joints;
  seen: boolean;
  turned: number;
  nod: number;
};
type One = {
  p: number;
  k: Person;
  bodies: Body[];
  work: Place;
  crate: Place;
  bed: Place;
  out: Place;
  how: number;
  act: Act;
  was: Act;
  at: At;
  crew: At[];
  trail: Trail;
  coat: readonly number[];
  ware: Ware;
  /** The tick they last spoke at, what they said, when, and for how long it stays up. */
  tick: number;
  words: string;
  spoke: number;
  stays: number;
  hurt: number;
  light: Float32Array;
  lit: number;
  bare: boolean;
  turn: number;
  heard: number;
  set: Setting;
  canvas: Canvas | null;
  float: number;
};

export const showFolk: Show = s => {
  const { field } = s;
  const boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  const shades = new Boxes(SHADES, contact());
  const r = boxes.rig;
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);
  field.adopt(shades);
  let v: View | null = null;
  let all: One[] = [];
  let who: readonly number[] | null = null;
  let wares: readonly number[] | null = null;
  let says: readonly number[] | null = null;
  let tick = 0;
  let time = 0;
  let since = 0;
  let turn = 0;
  let hour = 'day';
  let rain = 0;
  let cold = false;
  let errand: readonly [number, number] | null = null;
  let talk: number | undefined;
  let loud = -CALM;
  let bar = 0;
  let over = false;
  /**
   * What of theirs is in the way, and what it was worked out for: whoever is about, and how many balloons have gone.
   */
  let litter: readonly Post[] = [];
  let strewnFor: readonly number[] | null = null;
  let left = 0;
  let places: ((id: number) => Spot | undefined) | null = null;
  const LOST = new Float32Array(4);
  const paint = () => SOAKED;
  const sitters: Sitter[] = [];
  const point = new Vector3();
  /** The light on whatever is being drawn now, for when it stops shining. */
  let lamp: Light = MARK;
  const glow = (on: boolean) => {
    boxes.light = on ? GLOW : lamp;
  };

  // ---- What is said, over whoever says it
  const bubble = document.createElement('div');
  const by = document.createElement('b');
  const words = document.createElement('span');
  bubble.className = 'sd-said';
  bubble.append(by, words);
  s.hud.append(bubble);
  let speaker: One | null = null;
  let wide = 0;
  let tall = 0;
  let across = 1;
  let down = 1;
  let roof = 0;
  let looked = 0;
  /** How far down what is always said at the top of the screen comes. The radio is only there while it is on. */
  const above = () => {
    looked = time;
    roof = down * 0.13;
    for (const e of s.hud.querySelectorAll<HTMLElement>('.sd-radio')) {
      if (e.offsetHeight) roof = Math.max(roof, e.offsetTop + e.offsetHeight + 8);
    }
  };
  function show(o: One | null) {
    if (o === speaker && (!o || words.textContent === o.words)) return;
    speaker = o;
    bubble.classList.toggle('on', !!o);
    if (!o) return;
    by.textContent = o.k.name;
    words.textContent = o.words;
    wide = bubble.offsetWidth;
    tall = bubble.offsetHeight;
    across = s.hud.clientWidth;
    down = s.hud.clientHeight;
    above();
  }
  /** Over their head, wherever that is on the screen, but never over what you are aiming at. */
  function hang(o: One) {
    const b = o.bodies[0];
    point.set(b.x, b.y + o.k.tall + 0.35, b.z).project(field.cam);
    const x = ((point.x + 1) / 2) * across;
    const y = Math.min(((1 - point.y) / 2) * down, down / 2 - Math.min(70, down * 0.1)) - 12;
    if (point.z > 1 || point.z < 0 || x < -wide / 3 || x > across + wide / 3) {
      bubble.style.visibility = 'hidden';
      return;
    }
    if (time - looked > 0.15) above();
    const edge = across > 900 ? across * 0.225 : 8;
    const left = clamp(x - wide / 2, edge, Math.max(edge, across - wide - edge));
    const top = Math.max(roof, y - tall);
    bubble.style.visibility = '';
    bubble.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`;
    bubble.style.setProperty('--to', `${Math.round(clamp(x - left - wide / 2, 18 - wide / 2, wide / 2 - 18))}px`);
  }

  // ---- Who is about
  function meet(next: View) {
    const l = next.folk!.who;
    const w = s.world();
    const at = (i: number): Place => ({ x: l[i] / 10, y: l[i + 1] / 10, z: l[i + 2] / 10, yaw: l[i + 3] / 100 });
    who = l;
    all = [];
    wares = says = null;
    tick = next.tick;
    for (let i = 0; i * WHO < l.length; i++) {
      const n = i * WHO;
      const p = l[n];
      const k = FOLK[p];
      const act = next.folk!.acts[i];
      const work = at(n + 1);
      const one: One = {
        p,
        k,
        work,
        crate: at(n + 5),
        bed: at(n + 9),
        how: l[n + 13],
        out: at(n + 14),
        act,
        was: act,
        at: newAt(),
        crew: [],
        trail: new Trail(6),
        coat: [],
        ware: { f: NONE, kind: -1, x: 0, y: 0, z: 0, on: -1, has: 0 },
        bodies: LOOKS[p].map((look, j) => {
          const pose = newPose();
          pose.n = j;
          pose.paint = paint;
          pose.glow = glow;
          return {
            x: 0,
            y: 0,
            z: 0,
            yaw: 0,
            look,
            pose,
            goal: new Float32Array(JOINTS),
            seen: false,
            turned: 0,
            nod: 0,
          };
        }),
        tick: next.folk!.says[i * 2 + 1],
        words: '',
        spoke: -99,
        stays: 0,
        hurt: -99,
        light: new Float32Array([0.5, 0.5, 0.5, 1]),
        lit: -99,
        bare: true,
        turn: 0,
        heard: 0,
        set: { far: 0, t: 0, turn: 0, busy: false, dark: false, less: '', glow },
        canvas: p === OTTOLINE ? new Canvas() : null,
        float: work.y,
      };
      where(w, k.pace, act, tick, one.at);
      one.trail.from(one.at, one.at.yaw, act);
      if (w && p === NELL) {
        const q = ahead(work, CASTS);
        one.float = waterAt(w, q.x, groundAt(w, q.x, q.z) + 0.02, q.z) ?? work.y - 0.3;
      }
      all.push(one);
    }
  }
  const ahead = (p: Place, d: number, side = 0) => ({
    x: p.x - Math.sin(p.yaw) * d + Math.cos(p.yaw) * side,
    z: p.z - Math.cos(p.yaw) * d - Math.sin(p.yaw) * side,
  });
  const toy = (i: number) => {
    const w = s.world();
    return (w && fieldOf(w)?.toys[i]?.k.name) ?? 'thing';
  };
  const play = (o: One, sound: Sound, loudness = 1) =>
    s.sound(sound, o.at.x, o.at.y + 1.5, o.at.z, loudness, {
      follow: () => ({ x: o.at.x, y: o.at.y + 1.5, z: o.at.z }),
    });
  const offTo = (o: { x: number; y: number; z: number }) => {
    const c = field.cam.position;
    return Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z);
  };
  /** Somebody has opened their mouth. */
  function speak(o: One, words: string, cue: number) {
    o.words = words;
    o.spoke = time;
    o.stays = Math.min(7, 2.3 + words.length * 0.05);
    if (words && offTo(o.at) < HEARD)
      play(
        o,
        S.murmur(
          o.k.voice,
          words,
          cue === L.HIT || cue === L.DUCKS || cue === L.WAVE || cue === L.CART || cue === L.TWISTER || cue === L.SLIDE
            ? 1
            : cue === L.WOKEN
              ? -0.6
              : 0,
        ),
        0.9,
      );
  }
  /** What they have just begun. */
  function changed(o: One, act: Act) {
    o.was = o.act;
    o.act = act;
    if (offTo(o.at) > 45) return;
    if (act[0] === PACK) play(o, S.click, 0.8);
    else if (act[0] === DOWN) play(o, creak, 0.9);
  }
  /** Who that favour is for now: whoever asked, or whoever something is to be taken to. */
  const waits = (o: One) => (o.ware.f >= 0 && FAVOURS[o.ware.f].sort === CARRY ? (all[o.ware.on] ?? o) : o);
  /** Something of yours to do has got further. */
  function told(now: readonly [number, number] | null) {
    const was = errand;
    errand = now;
    if (!now || (was && was[0] === now[0] && was[1] === now[1])) return;
    if (!all[now[0]]) return;
    if (now[1] === TODO || now[1] === DONE) s.tell(S.agreed, 0, 0.7);
    else if (now[1] === OVER) s.tell(S.thanked, 0, 0.8);
  }

  // ---- Where they are, and what is heard of it
  function step(o: One, dt: number, w: World) {
    const t = tick + AHEAD;
    const act = t < o.act[1] ? o.was : o.act;
    const { at } = o;
    where(w, o.k.pace, act, t, at);
    if (o.k.with) {
      o.trail.add(at);
      crew(o.k.with, !!o.k.beside, o.trail, at, o.crew);
    }
    const off = offTo(at);
    const what = act[0];
    const sail = what === SAIL;
    const ease = 1 - Math.exp(-dt * 11);
    const still_ = s.now();
    const beat = what === DANCE && !still() ? beatNow() : null;
    for (let n = 0; n < o.bodies.length; n++) {
      const b = o.bodies[n];
      const q = n ? o.crew[n - 1] : at;
      const { pose } = b;
      if (!q) continue;
      // They row with their backs to where they are going, as people do.
      const yaw = q.yaw + (sail ? Math.PI : 0);
      const far = Math.abs(q.x - b.x) + Math.abs(q.z - b.z) + Math.abs(q.y - b.y) > 4;
      const k = far ? 1 : ease;
      b.x += (q.x - b.x) * k;
      b.y += (q.y - b.y) * (far ? 1 : 1 - Math.exp(-dt * 16));
      b.z += (q.z - b.z) * k;
      b.yaw += angle(yaw - b.yaw) * (far ? 1 : 1 - Math.exp(-dt * 9));
      const going = q.v > 0.05 && !sail && what !== HOVER && what !== RISE;
      pose.pace += ((going ? 0.42 + 0.58 * Math.min(1, q.v / 4.2) : 0) - pose.pace) * (1 - Math.exp(-dt * 9));
      pose.step += (going ? q.v * (q.v > 2 ? 3.3 : 4.8) : 0) * dt * (n ? 1.25 : 1);
      if (!going && pose.pace < 0.05) pose.step = 0;
      pose.act = what;
      pose.rest = at.rest;
      pose.t = what === DANCE && beat !== null ? beat * HOP : still_ + o.p * 3.1;
      pose.coat = o.coat;
      pose.talk = n && o.p !== OTTERS ? 9 : time - o.spoke;
      pose.cross = what === CROSS || what === SULK || time - o.hurt < 9;
      pose.wet = rain > 0.25 && o.bare;
      pose.cold = cold;
      pose.dark = hour === 'night';
      pose.shut = (what === NAP && at.rest >= 0) || (still_ + o.p * 1.7 + n * 0.9) % 3.7 < 0.12;
      const v = o.ware.f >= 0 ? FAVOURS[o.ware.f] : null;
      pose.less = what === NAP && at.rest >= 0 ? 'hat' : v?.sort === FETCH ? v.thing! : '';
    }
    if (off > 48 || o.heard > time || what === GONE) return;
    // One noise at a time from each, when it is due.
    const { set } = o;
    const t0 = still_ + o.p * 3.1;
    const on = (each: number, from = 0) => Math.floor((t0 - from) / each) !== Math.floor((t0 - from - dt) / each);
    const rest = at.rest;
    if (set.busy && o.p === GUS && on(1 / 0.62, 0.72 / 0.62)) {
      play(o, S.pick, 0.55);
      s.burst(
        [o.work.x - Math.sin(o.work.yaw) * 1.05, o.work.y + 0.15, o.work.z - Math.cos(o.work.yaw) * 1.05],
        [0, 1, 0],
        '#8a6242',
        5,
        0.7,
        false,
      );
    } else if (set.busy && o.p === PLUM && on(Math.PI / 2.6)) play(o, S.sweep, 0.7);
    else if (o.p === HETTY && set.busy && on(2.9)) play(o, cluck, 0.4);
    else if (what === NAP && rest > 1 && on(3.93)) play(o, S.snore, 0.7);
    else if (what === RISE && rest < 16 && on(rest < FILLS ? 1.2 : 2.8)) play(o, S.burner, 0.8);
    else if (what === HOVER && rest < FILLS && on(FILLS / 9)) play(o, S.puff, 0.7);
    else if (sail && rest > BOARDS && on((Math.PI * 2) / 2.3)) play(o, S.row, 0.8);
  }
  /** Turns their head to whoever is nearest, if that is anywhere in front of them. */
  function regard(o: One, dt: number) {
    let near: Spot | null = null;
    let d = LOOKS_AT;
    const what = o.bodies[0].pose.act;
    if (what !== NAP && what !== DUCK && what !== OFF && v) {
      for (const p of v.players) {
        if (!(p.f & ALIVE)) continue;
        const q = places?.(p.id);
        if (!q) continue;
        const e = Math.hypot(q.x - o.at.x, q.z - o.at.z);
        if (e < d && Math.abs(q.y - o.at.y) < 4) {
          d = e;
          near = q;
        }
      }
    }
    for (const b of o.bodies) {
      // Now and then back to what they were at, and when they are not speaking to you, only a look to see whether you
      // are sorry.
      const t = b.pose.t + b.pose.n;
      const held = what === SULK ? t % 3.1 < 0.6 : what === WORK || what === HABIT ? Math.sin(t * 0.8) > -0.35 : true;
      const to = near && held ? angle(Math.atan2(b.x - near.x, b.z - near.z) - b.yaw - b.pose.j[TURN]) : null;
      const k = 1 - Math.exp(-dt * 7);
      const ok = to !== null && Math.abs(to) < (what === SULK ? 3.2 : 2);
      b.turned += ((ok ? 1 : 0) - b.turned) * k;
      if (ok) {
        b.goal[HEAD] = clamp(to!, -1.25, 1.25);
        b.nod = clamp(Math.atan2(near!.y + 1.5 - b.y - b.look.hip - b.look.neck - 0.25, Math.max(0.6, d)), -0.45, 0.4);
      }
    }
  }

  // ---- Drawing
  const scratch = new Float32Array(JOINTS);
  function pose(b: Body, dt: number) {
    const looked = b.goal[HEAD];
    strike(b.look, b.pose, scratch);
    scratch[HEAD] += (looked - scratch[HEAD]) * b.turned;
    scratch[NOD] += (b.nod - scratch[NOD]) * b.turned;
    b.goal.set(scratch);
    b.goal[HEAD] = looked;
    const k = b.seen ? 1 - Math.exp(-dt * (b.pose.act === CROSS || b.pose.act === DANCE ? 22 : 13)) : 1;
    settle(b.pose.j, scratch, k);
    b.seen = true;
  }
  const shade = (x: number, y: number, z: number, yaw: number, w: number, l: number) => {
    shades.rig
      .reset()
      .move(x, y + 0.013, z)
      .ry(yaw)
      .box(w, 0.004, l, '#000');
  };
  function drawOne(o: One, zoom: number, dt: number, i: number) {
    const { at, set, ware } = o;
    const c = field.cam.position;
    const what = o.bodies[0].pose.act;
    const dist = Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) * zoom;
    const lift = Math.hypot(o.work.x - c.x, o.work.y - c.y, o.work.z - c.z) * zoom;
    const night = hour === 'night';
    const t = s.now();
    if (Math.min(dist, lift) > SEEN + 170) return;
    if (time - o.lit > 0.5 && (i + turn) % 7 === 0) {
      o.lit = time;
      field.light(at.x, at.y + 1.1, at.z, o.light);
      const w = s.world();
      if (w) o.bare = what === NAP || open(w, at, 30, 0.1);
    }
    lamp = boxes.light = o.light;
    const busy = what === WORK && at.rest > 0 && Math.abs(at.x - o.work.x) + Math.abs(at.z - o.work.z) < 0.7;
    set.busy = busy;
    set.t = t + o.p * 3.1;
    set.dark = night;
    set.less = ware.f >= 0 && FAVOURS[ware.f].sort === FETCH ? FAVOURS[ware.f].thing! : '';
    if (busy) set.turn += (o.bodies[0].pose.j[TURN] - set.turn) * (1 - Math.exp(-dt * 5));
    // What stands about
    if (lift < PITCHED) {
      const lod = (p: { x: number; y: number; z: number }) => {
        const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) * zoom;
        return d < NEAR ? 0 : d < MID ? 1 : 2;
      };
      if (lift < PITCHED * 0.8 && field.inView(o.work.x, o.work.y + 1, o.work.z, 2.6)) {
        set.far = lod(o.work);
        props(r.reset().move(o.work.x, o.work.y, o.work.z).ry(o.work.yaw), o.p, set);
        if (o.canvas) paintingOf(o, dt, lift, busy);
        if (set.far < 2 && o.p !== WICK && o.p !== NELL) {
          const q = ahead(o.work, 1.2);
          shade(q.x, o.work.y, q.z, o.work.yaw, 1.7, 1.2);
        }
      }
      if (field.inView(o.bed.x, o.bed.y + 1, o.bed.z, 2.4)) {
        set.far = lod(o.bed);
        r.reset().move(o.bed.x, o.bed.y, o.bed.z).ry(o.bed.yaw);
        if (night && o.k.night === 'bed') bed(r, o.p, set, what === NAP && at.rest >= 0, !!o.k.beside);
        else camp(r, o.p, set);
        if (set.far < 2) shade(o.bed.x, o.bed.y, o.bed.z, o.bed.yaw, 2, 2.1);
      }
      if (lift < 85 && field.inView(o.crate.x, o.crate.y + 0.6, o.crate.z, 1.2)) {
        r.reset().move(o.crate.x, o.crate.y, o.crate.z).ry(o.crate.yaw);
        crate(r, CLOTHS[o.p] ?? '#c0503e', ware.f === SWAPS, lod(o.crate));
        if (ware.kind >= 0 && ware.f !== NONE) {
          r.reset()
            .move(o.crate.x, o.crate.y + 0.53, o.crate.z)
            .scale(0.62);
          find(r, KINDS[ware.kind], t);
        }
        shade(o.crate.x, o.crate.y, o.crate.z, o.crate.yaw, 1.05, 0.85);
      }
    }
    way(o, zoom, what);
    if (what === GONE || dist > SEEN) return;
    // And them
    regard(o, dt);
    const many = o.bodies.length - (set.less === 'scout' ? 1 : 0);
    for (let n = 0; n < many; n++) {
      const b = o.bodies[n];
      const { pose: p } = b;
      if (!field.inView(b.x, b.y + 1, b.z, 1.7)) {
        b.seen = false;
        continue;
      }
      pose(b, dt);
      p.far = dist < NEAR ? 0 : dist < MID ? 1 : 2;
      let sunk = 0;
      if (what === DOWN) {
        const u = clamp((at.rest - OPENS) / (UNDER - OPENS), 0, 1);
        if (u >= 1) continue;
        sunk = u * u * (3 - 2 * u) * (o.k.tall + 0.3);
      }
      const away = what === SAIL ? gone(o) : 1;
      if (away <= 0.02) continue;
      r.reset()
        .move(b.x, b.y - sunk + (what === SAIL ? s.heave(b.x, b.z) + 0.02 : 0), b.z)
        .ry(b.yaw);
      if (away < 1) r.scale(away);
      if (what === NAP && at.rest >= 0) {
        r.reset().move(o.bed.x, o.bed.y, o.bed.z).ry(o.bed.yaw);
        lie(r, n);
        doll(r, b.look, p);
        if (p.far < 2)
          snores(
            r
              .reset()
              .move(o.bed.x, o.bed.y, o.bed.z)
              .ry(o.bed.yaw)
              .move(n ? 0.86 : 0, 1.25, 0.8),
            t,
            o.p * 0.37 + n * 0.21,
          );
        continue;
      }
      doll(r, b.look, p);
      if (n && !o.k.beside) {
        if (p.far < 2 && !at.up) shade(b.x, b.y, b.z, b.yaw, 0.55, 0.5);
        continue;
      }
      if (what === OFF && !n) {
        r.reset()
          .move(b.x, b.y, b.z)
          .ry(b.yaw)
          .move(o.k.wide + 0.12, 0.66 + Math.abs(Math.cos(p.step)) * 0.04, -0.02)
          .rx(Math.sin(p.step) * 0.12);
        suitcase(r, CASES[o.p] ?? '#b98a4e');
      }
      if (what === PACK && !n) {
        r.reset().move(b.x, b.y, b.z).ry(b.yaw).move(0, 0, -0.85);
        suitcase(r, CASES[o.p] ?? '#b98a4e', true);
      }
      if (p.far < 2 && !at.up && what !== SAIL && what !== DOWN) shade(b.x, b.y, b.z, b.yaw, o.k.wide * 2, 0.7);
    }
    if (o.p === NELL && busy && dist < 70) {
      const q = ahead(o.work, CASTS);
      line(r, o.bodies[0].pose.tip, q.x, o.float + s.heave(q.x, q.z), q.z, t);
    }
    // A mark over whoever has something for you, unless you are on something already or they are busy talking.
    if (
      dist < 34 &&
      ware.f !== NONE &&
      !ware.has &&
      !errand &&
      speaker !== o &&
      (what === IDLE || what === WORK || what === HABIT || what === HAIL) &&
      s.me() &&
      !s.me()!.air
    ) {
      const b = o.bodies[0];
      lamp = boxes.light = MARK;
      r.reset().move(b.x, b.y + o.k.tall + (b.pose.wet ? 0.95 : 0.5), b.z);
      sign(r, t, ware.f === SWAPS ? SWAPPING : WANTS, ware.f === SWAPS);
    }
  }
  /** How large a boat still is: it goes into the haze, more or less. */
  const gone = (o: One) => clamp((17 - o.at.rest) / 2.5, 0, 1);
  /** What they leave in, or will. */
  function way(o: One, zoom: number, what: number) {
    const { at, set, out, act } = o;
    const c = field.cam.position;
    const own = Math.hypot(act[4] / 10 - out.x, act[6] / 10 - out.z) < 1.3;
    const how = EXITS[o.how];
    const two = !!o.k.beside;
    const far = (x: number, y: number, z: number) => Math.hypot(x - c.x, y - c.y, z - c.z) * zoom;
    const lod = (d: number) => (d < NEAR + 6 ? 0 : d < MID + 25 ? 1 : 2);
    if (what === RISE || what === HOVER) {
      const d = far(at.x, at.y, at.z);
      const full = Math.min(1, at.rest / FILLS);
      if (d > 420) return;
      set.far = lod(d);
      if (what === RISE && how === 'balloon' && own) {
        if (field.inView(at.x, at.y + 4, at.z, 5)) {
          r.reset().move(at.x, at.y, at.z).ry(at.yaw);
          balloon(r, o.p, full, set, two);
        }
      } else {
        for (const b of o.bodies) {
          if (field.inView(b.x, b.y + 2.6, b.z, 2))
            bunch(r.reset().move(b.x, b.y, b.z).ry(b.yaw), full, set.t + b.pose.n, set.far);
        }
      }
      if (what === RISE && own) return;
    }
    if (what === GONE && how !== 'cellar') return;
    const d = far(out.x, out.y, out.z);
    const sail = what === SAIL;
    const x = sail ? at.x : out.x;
    const z = sail ? at.z : out.z;
    if ((sail ? far(x, at.y, z) : d) > PITCHED) {
      return;
    }
    set.far = lod(sail ? far(x, at.y, z) : d);
    if (how === 'boat') {
      if (!field.inView(x, out.y + 0.4, z, 2.4)) return;
      const k = sail ? gone(o) : 1;
      if (k > 0.02) {
        r.reset()
          .move(x, out.y + s.heave(x, z), z)
          .ry(out.yaw)
          .rz(Math.sin(set.t * 1.1) * 0.03)
          .scale(k);
        boat(r, BOATS[o.p] ?? '#c0503e', sail && at.rest > BOARDS ? set.t * 2.3 : null, set);
      }
      return;
    }
    if (how === 'balloon') {
      if (field.inView(x, out.y + 0.5, z, 1.8)) {
        balloon(r.reset().move(x, out.y, z).ry(out.yaw), o.p, 0, set, two);
        if (set.far < 2) shade(x, out.y, z, out.yaw, two ? 2.4 : 1.6, 1.6);
      }
    } else if (field.inView(x, out.y + 0.3, z, 1.6))
      hatch(r.reset().move(x, out.y, z).ry(out.yaw), what === DOWN && own ? ajar(at.rest) : 0, set.far, set);
    if (what === DOWN && !(how === 'cellar' && own) && field.inView(at.x, at.y + 0.3, at.z, 1.6))
      hatch(r.reset().move(at.x, at.y, at.z).ry(at.yaw), ajar(at.rest), set.far, set);
  }
  const ajar = (rest: number) => {
    const u = clamp(rest < UNDER ? rest / OPENS : 1 - (rest - UNDER - 0.3) / 0.7, 0, 1);
    return u * u * (3 - 2 * u);
  };
  /** Some more of her picture, if she is at it, and as much of it as can be made out from here. */
  function paintingOf(o: One, dt: number, d: number, busy: boolean) {
    const w = s.world();
    const { canvas, work } = o;
    if (!w || !canvas || d > 62) return;
    if (busy || !o.heard) {
      sitters.length = 0;
      for (const p of v!.players) {
        const q = p.f & ALIVE ? places?.(p.id) : undefined;
        if (q && Math.abs(q.x - work.x) < 60 && Math.abs(q.z - work.z) < 60)
          sitters.push({ x: q.x, y: q.y, z: q.z, c: s.colour(p.id) });
      }
      canvas.paint(
        w,
        work,
        sitters,
        hour === 'night' ? 0.55 : hour === 'day' ? 1 : 0.86,
        o.heard ? Math.max(1, Math.min(6, Math.round(dt * 150))) : ACROSS * LONG,
      );
      o.heard ||= 0.001;
    }
    easel(r.reset().move(work.x, work.y, work.z).ry(work.yaw));
    canvas.draw(onEasel(r), d < NEAR ? 1 : d < 40 ? 2 : 4);
    r.pop();
  }
  /** What has been lost and what is to be hit, with a mark over them for whoever is looking for them. */
  function lost(o: One, i: number, zoom: number) {
    const { ware } = o;
    const v = ware.f >= 0 ? FAVOURS[ware.f] : null;
    const mine = errand?.[0] === i && errand[1] === TODO;
    const c = field.cam.position;
    const t = s.now();
    if (!v) return;
    const d = Math.hypot(ware.x - c.x, ware.y - c.y, ware.z - c.z) * zoom;
    const lies = v.sort === FETCH && !ware.has;
    if (
      d > (mine ? 120 : 65) ||
      (!lies && !(mine && v.sort === SPLAT)) ||
      !field.inView(ware.x, ware.y + 1.5, ware.z, 2.5)
    )
      return;
    if (lies) {
      field.light(ware.x, ware.y + 0.6, ware.z, LOST);
      lamp = boxes.light = LOST;
      r.reset()
        .move(ware.x, ware.y + 0.02, ware.z)
        .ry((ware.x * 7) % 6);
      thing(r.scale(v.thing === 'hen' || v.thing === 'scout' ? 1 : 1.25), v.thing!, o.p, t);
      shade(ware.x, ware.y, ware.z, 0, 0.6, 0.5);
    }
    if (!mine && d > 22) return;
    lamp = boxes.light = MARK;
    r.reset()
      .move(ware.x, ware.y + (lies ? (v.thing === 'scout' ? 1.45 : 1.05) : 3.4), ware.z)
      .scale(mine ? Math.min(3, 1 + d / 45) : 0.8);
    sign(r, t, mine ? WANTS : '#fff6e0', false);
  }

  const flown = (o: One) => o.act[0] === RISE || o.act[0] === GONE;

  // ---- What you can do about one of them
  const onFoot = (m: Mine | null): m is Mine => !!m && !m.aboard && !m.air && !m.drive && !m.seat && !m.rail && !m.ride;
  /** Whoever G is for, as the server has it, so that what is said is what it does. */
  const reached = () => (talk === undefined || over || !onFoot(s.me()) ? null : (all[talk] ?? null));
  const sorry = (o: One) => o.act[0] === SULK;
  const dozing = (o: One) => o.act[0] === NAP && o.at.rest >= 0;
  /** What that would do, in a few words. */
  function would(o: One): string {
    const {
      ware,
      k: { short },
    } = o;
    const m = s.me();
    const mine = errand && errand[1] < OVER ? errand : null;
    const i = all.indexOf(o);
    if (dozing(o)) return `to wake ${short}`;
    if (sorry(o)) return `to say sorry to ${short}`;
    if (mine && mine[0] === i && mine[1] === TODO && FAVOURS[ware.f]?.sort === POINT)
      return `while you look towards ${placeOf(ware.on)}`;
    if (ware.f === SWAPS && ware.kind >= 0 && m?.bag && m.bag.length > 1)
      return `to swap your ${NAMES[kindOf(m)]} for ${kindOf(m) === KINDS[ware.kind] ? 'theirs' : `the ${NAMES[KINDS[ware.kind]]}`}`;
    return `to talk to ${short}`;
  }
  function meets(
    at: At,
    wide: number,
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
    const c = x * x + z * z - wide * wide;
    const m = x * dx + z * dz;
    let f = 0;
    if (c > 0) {
      const q = m * m - a * c;
      if (m >= 0 || q < 0) return null;
      f = (-m - Math.sqrt(q)) / a;
    }
    const y = oy + dy * f - at.y;
    return f <= 1 && y > -BALL_R && y < tall + BALL_R ? f : null;
  }

  return {
    is: 'folk',
    view(next, own) {
      const f = next.folk;
      v = next;
      over = next.phase === 'over';
      if (!f) return;
      if (f.who !== who && (!who || who.length !== f.who.length || f.who.some((n, i) => n !== who![i]))) meet(next);
      who = f.who;
      const d = today(next);
      const out = next.tick - tick;
      const m = s.me();
      if (d) {
        hour = d.hour;
        rain = d.rain;
        cold = d.season === 'winter' || d.snow > 0.15;
      }
      tick += Math.abs(out) > 30 ? out : out * 0.12;
      if (wares !== f.wares) {
        wares = f.wares;
        all.forEach((o, i) => {
          const n = i * WARE;
          const q = o.ware;
          q.f = f.wares[n];
          q.kind = f.wares[n + 1];
          q.x = f.wares[n + 2] / 10;
          q.y = f.wares[n + 3] / 10;
          q.z = f.wares[n + 4] / 10;
          q.on = f.wares[n + 5];
          q.has = f.wares[n + 6];
        });
      }
      all.forEach((o, i) => {
        if (o.act !== f.acts[i]) changed(o, f.acts[i]);
        if (o.coat !== f.coats[i]) {
          if (f.coats[i].length > o.coat.length) o.hurt = time;
          o.coat = f.coats[i];
        }
      });
      if (says !== f.says) {
        says = f.says;
        all.forEach((o, i) => {
          const [line, at] = [f.says[i * 2], f.says[i * 2 + 1]];
          if (at === o.tick) return;
          o.tick = at;
          if (next.tick - at < 1.5 / TICK)
            speak(
              o,
              saying(
                o.p,
                line,
                o.ware,
                o.at,
                all.map(q => q.p),
                toy,
              ),
              Math.floor(line / 64),
            );
        });
      }
      told(own.errand ?? null);
      talk = own.talk;
      // Paint that flies near you and isn't yours is no time for reading.
      for (const e of next.events) {
        if (e.e === 'reload' || e.e === 'back' || e.e === 'gone') continue;
        const at = 'at' in e ? e.at : null;
        if (
          ('on' in e && (e.on === s.myId || ('by' in e && e.by === s.myId))) ||
          (m && at && 'by' in e && e.by !== s.myId && Math.hypot(at[0] - m.x, at[2] - m.z) < FIGHT)
        )
          loud = time;
      }
    },
    frame(dt) {
      const w = s.world();
      if (!v?.folk || !w) return;
      time += dt;
      since += dt;
      tick += dt / TICK;
      turn++;
      const away = all.reduce((a, o) => a + +flown(o), 0);
      if (strewnFor !== who || left !== away) {
        strewnFor = who;
        left = away;
        litter = lumpsOf(who!, hour === 'night', i => flown(all[i]));
      }
      if (strewn(w, 'folk') !== litter) strew(w, litter);
      for (const o of all) step(o, dt, w);
      const b = Math.floor(time / S.BAR);
      if (b !== bar) {
        bar = b;
        const o = all.find(o => o.p === OOMPAH);
        if (o && offTo(o.at) < 46 && (o.set.busy || (o.act[0] === HABIT && o.at.rest >= 0)) && !dozing(o))
          play(o, S.oompah(b, o.ware.f >= 0 && FAVOURS[o.ware.f].thing === 'drumstick'), 0.5);
      }
    },
    draw(_, __, at) {
      places = at;
      boxes.begin();
      shades.begin();
      const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
      if (v?.folk) {
        for (let i = 0; i < all.length; i++) {
          drawOne(all[i], zoom, since, i);
          lost(all[i], i, zoom);
        }
      }
      since = 0;
      boxes.end();
      shades.end();
      // One of them at a time, the nearest of those still speaking.
      let best: One | null = null;
      let near = READS;
      if (time - loud > CALM && zoom > 0.75 && !over && s.me()) {
        for (const o of all) {
          const d = Math.hypot(o.at.x - s.me()!.x, o.at.y - s.me()!.y, o.at.z - s.me()!.z);
          if (o.words && time - o.spoke < o.stays && d < near) {
            near = d;
            best = o;
          }
        }
      }
      show(best);
      if (best) hang(best);
    },
    wear(id, rig) {
      for (const o of all) {
        if (o.ware.has === id && o.ware.f >= 0 && FAVOURS[o.ware.f].thing) {
          const k = FAVOURS[o.ware.f].thing!;
          if (isWorn(k)) rig.move(0, 2.02, 0);
          else rig.move(0.1, 1.15, 0.36).rz(1.1);
          thing(rig.scale(k === 'scout' || k === 'hen' ? 0.95 : 0.9), k, o.p, s.now());
          return;
        }
      }
    },
    ask() {
      const o = reached();
      return o && `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} ${would(o)}`;
    },
    pins() {
      const o = errand && errand[1] < OVER ? all[errand[0]] : null;
      const f = o && o.ware.f >= 0 ? FAVOURS[o.ware.f] : null;
      const out: Pin[] = [];
      if (!o || !f) return out;
      if (errand![1] === DONE || f.sort === POSE) {
        const q = waits(o);
        out.push({ x: q.at.x, z: q.at.z, c: WANTS, kind: 'spot', name: q.k.short.replace(/^the /, '') });
      } else {
        out.push({
          x: o.ware.x,
          z: o.ware.z,
          c: WANTS,
          kind: 'spot',
          name: f.sort === FETCH ? `the ${f.thing}` : f.sort === SPLAT ? `the ${toy(o.ware.on)}` : undefined,
        });
      }
      return out;
    },
    blocks(ox, oy, oz, dx, dy, dz) {
      let near = strikes(litter, BALL_R, ox, oy, oz, dx, dy, dz);
      for (const o of all) {
        const what = o.act[0];
        if (
          what === GONE ||
          (what === DOWN && o.at.rest > 2) ||
          Math.abs(o.at.x - ox) > 12 ||
          Math.abs(o.at.z - oz) > 12
        )
          continue;
        const low = what === NAP ? 0.5 : what === DUCK && o.at.rest >= 0 ? 0.62 : 1;
        for (let n = 0; n <= o.crew.length; n++) {
          const f = meets(
            n ? o.crew[n - 1] : o.at,
            o.k.wide + BALL_R,
            o.k.tall * low * (n && !o.k.beside ? 0.75 : 1),
            ox,
            oy,
            oz,
            dx,
            dy,
            dz,
          );
          if (f !== null && (near === null || f < near)) near = f;
        }
      }
      return near;
    },
    soft: ([x, y, z]) =>
      all.some(
        o =>
          o.act[0] !== GONE &&
          Math.abs(y - o.at.y - 1) < 2.2 &&
          (Math.hypot(o.at.x - x, o.at.z - z) < 1.1 || o.crew.some(q => Math.hypot(q.x - x, q.z - z) < 1)),
      ),
  };
};

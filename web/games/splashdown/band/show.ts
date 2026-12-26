// The browser's side of the band and of sitting about: the instruments where they were left, whoever plays them and
// what that brings, everyone who has sat down, and who has made friends.
import { MeshLambertMaterial } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle as turn, clamp } from '../../../kit/math.ts';
import { Boxes, type Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { BACK } from '../screen/models.ts';
import { BALL_R } from '../../../engine/numbers.ts';
import { lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import type { Post } from '../../../engine/world.ts';
import { strikes } from '../folk/lumps.ts';
import type { Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { today } from '../skies/today.ts';
import { beatNow } from '../sound/player.ts';
import { dark } from '../sound/wilds.ts';
import { ball } from '../toys/craft.ts';
import { creak } from '../toys/sounds.ts';
import { strew, strewn } from '../toys/toy.ts';
import { MADE, MAKES, PLANK, PLAYS, POSES, SET, SITS, bands, turnOf, type One } from './company.ts';
import { Heard, READY, crowdOf, type Musician } from './heard.ts';
import { ABOUT, KINDS, highOf, type Kind } from './kinds.ts';
import { left, rocker, seesaw, stands, throne, type Drawn } from './models.ts';
import { OVER, held, newPosed, planted, playing, rest, rocked, sitting, teeter, type Posed } from './poses.ts';
import { lumps } from './solid.ts';

/** The most boxes there are for all of it. */
const MOST = 2600;
/**
 * How far off an instrument is seen, in metres, from how far there is less to it, and how near its shadow is bothered
 * with.
 */
const SEEN = 110;
const FULL = 30;
const SHADED = 26;
/** How far off somebody is posed, and how far off notes are seen over them. */
const POSED = 150;
const NOTED = 70;
/** How the camera stands off from whoever plays: up, back, and round to the side of them, in metres and radians. */
const UP = 0.15;
const OFF = 3.3;
const ROUND: Partial<Record<Kind, number>> = { organ: 0.8, alphorn: 1.5, drums: 2.3 };
const ASIDE = 2.05;
/** Seconds somebody takes to sit down, that showing off shows, and that what to do is said for. */
const EASES = 0.28;
const FLASHES = 1.6;
const TAUGHT = 7;
/** How many it takes for an occasion. */
const OCCASION = 3;
/**
 * What goes up from an occasion: seconds between one and the next, how long each is up for, how far it gets in that,
 * and how far off it is seen.
 */
const RISES = 1.7;
const UPFOR = 17;
const HIGH = 30;
const FAR = 420;
const LIT: Light = [0.95, 0.95, 0.95, 0];
const PAPER = ['#ffb84d', '#ff8f5a', '#ffd97a'] as const;
const GLIMMER = '#eaff8a';

/** An instrument as it stands here. */
type Thing = {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  drawn: Drawn;
  light: Float32Array;
  by: Player | null;
};
type Seat = {
  make: (typeof MAKES)[number];
  x: number;
  y: number;
  z: number;
  yaw: number;
  light: Float32Array;
  /** How far over it is tipped, and how much it is rocked. */ tilt: number;
  go: number;
  /** Who is at each end. */ ends: [boolean, boolean];
  since: number;
};
/** Somebody at an instrument or in a seat. `i` is which instrument, or -1. */
type Player = {
  id: number;
  i: number;
  pose: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  since: number;
  of: number;
  high: number;
  busy: number;
  more: number;
  p: Posed;
  at: Spot;
  from: Spot;
  in: number;
  look: number;
  flash: number;
  told: number;
};
type Party = { x: number; y: number; z: number; from: number; until: number; many: number };

const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });
const SITS_FOR: Partial<Record<(typeof POSES)[number], string>> = {
  lounge: 'to lie back',
  edge: 'to sit on the edge',
  throne: 'to sit on the throne',
  swing: 'to have a swing',
  seesaw: 'to get on the seesaw',
  rocker: 'to sit and rock',
};
/** Two friends: a third and then a sixth. */
const chime: Sound = ({ t, out, n, tone }) => {
  for (const [k, i] of [2, 4, 7].entries()) {
    tone({ wave: 'sine', from: n(i) * 2, t: t + k * 0.11, len: 0.9, vol: 0.12, out });
    tone({ wave: 'triangle', from: n(i) * 4, t: t + k * 0.11, len: 0.25, vol: 0.03, out });
  }
};

export const showBand: Show = s => {
  const { field, myId } = s;
  const boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  const r = boxes.rig;
  const heard = new Heard(s);
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);
  let v: View | null = null;
  let set: readonly number[] | null = null;
  let made: readonly number[] | null = null;
  let posts: readonly Post[] = [];
  let beat = 0;
  let time = 0;
  let clock = 0;
  let offer = 0;
  let hour = 0;
  let where: ((id: number) => Spot | undefined) | null = null;
  let taught = 0;
  let begun = 0;
  let pals = new Set<number>();
  let knots: readonly number[] = [];
  let palsTold: readonly number[] | null = null;
  let first = true;
  const things: Thing[] = [];
  const seats: Seat[] = [];
  const people = new Map<number, Player>();
  const near: Kind[] = [];
  const parties = new Map<number, Party>();
  const musicians: Musician[] = [];
  const groups: One[][] = [];
  const view = { yaw: 0, roll: 0, up: UP, back: OFF };
  const given = [{ ...view }, { ...view }];
  let facing = 0;
  const mine = () => s.me()?.perch;
  const calm = () => still();
  /** Yours is over as soon as you are off, without waiting for word of it. */
  const about = (id: number) => {
    const p = people.get(id);
    return p && (id !== myId || !s.me() || mine()) ? p : null;
  };
  const offTo = (x: number, y: number, z: number) => {
    const c = field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  };

  function place(l: readonly number[], m: readonly number[]) {
    set = l;
    made = m;
    things.length = seats.length = 0;
    const light = (x: number, y: number, z: number) => {
      const o = new Float32Array(4);
      field.light(x, y, z, o);
      return o;
    };
    for (let i = 0; i < l.length; i += SET) {
      const [k, x, y, z, yaw, look] = l.slice(i, i + SET);
      things.push({
        kind: KINDS[k],
        x: x / 100,
        y: y / 100,
        z: z / 100,
        yaw: yaw / 100,
        drawn: { look, beat: 0, busy: 0, flash: 0, far: false },
        light: light(x / 100, y / 100 + 0.9, z / 100),
        by: null,
      });
    }
    for (let i = 0; i < m.length; i += MADE) {
      const [k, x, y, z, yaw] = m.slice(i, i + MADE);
      seats.push({
        make: MAKES[k],
        x: x / 100,
        y: y / 100,
        z: z / 100,
        yaw: yaw / 100,
        light: light(x / 100, y / 100 + 0.8, z / 100),
        tilt: MAKES[k] === 'seesaw' ? (i % 2 ? 1 : -1) * 0.22 : 0,
        go: 0,
        ends: [false, false],
        since: 0,
      });
    }
    posts = lumps(l, m);
  }
  /** Somebody has sat down or taken something up, or gone from one to another. */
  function settle(id: number, i: number, since: number): Player {
    const had = people.get(id);
    if (had && had.i === i && had.since === since) return had;
    const from = where?.(id);
    const p: Player = {
      id,
      i,
      pose: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      since,
      of: -1,
      high: 0,
      busy: 0,
      more: 0,
      p: had?.p ?? newPosed(),
      at: { x: 0, y: 0, z: 0 },
      from: from ? { x: from.x, y: from.y, z: from.z } : { x: NaN, y: 0, z: 0 },
      in: 0,
      look: NaN,
      flash: 0,
      told: time,
    };
    people.set(id, p);
    return p;
  }
  function told(next: View) {
    const b = next.band;
    const here = new Set<number>();
    for (let k = 0; k < b.plays.length; k += PLAYS) {
      const id = b.plays[k];
      const i = b.plays[k + 1];
      const t = things[i];
      if (!t) continue;
      const p = settle(id, i, b.plays[k + 5]);
      const fresh = p.told === time;
      here.add(id);
      p.x = t.x;
      p.y = t.y;
      p.z = t.z;
      p.yaw = t.yaw;
      if (id !== myId || !mine()) {
        p.high = b.plays[k + 2];
        p.busy = b.plays[k + 3];
        shown(p, b.plays[k + 4], fresh);
      }
      if (fresh && id === myId) {
        begun = time;
        taught++;
        view.yaw = 0;
        facing = turn(t.yaw + (ROUND[t.kind] ?? ASIDE) - s.yaw());
      }
    }
    for (let k = 0; k < b.sits.length; k += SITS) {
      const [id, pose, x, y, z, yaw, since, of] = b.sits.slice(k, k + SITS);
      const p = settle(id, -1, since);
      const fresh = p.told === time;
      here.add(id);
      p.pose = pose;
      p.x = x / 100;
      p.y = y / 100;
      p.z = z / 100;
      p.yaw = yaw / 100;
      p.of = of;
      if (fresh && !first && offTo(p.x, p.y, p.z) < 20) s.sound(creak, p.x, p.y, p.z, 0.35);
      if (fresh && id === myId) begun = time;
    }
    for (const id of people.keys()) {
      if (!here.has(id)) people.delete(id);
    }
    for (const t of things) t.by = null;
    for (const p of people.values()) {
      if (p.i >= 0) things[p.i].by = p;
    }
    if (b.pals !== palsTold) {
      palsTold = knots = b.pals;
      for (let i = 0; i < b.pals.length; i += 2) {
        const a = b.pals[i];
        const c = b.pals[i + 1];
        const other = a === myId ? c : c === myId ? a : 0;
        if (!other || pals.has(other)) continue;
        pals.add(other);
        if (!first && s.me()) {
          s.tell(chime, 0, 0.8);
        }
      }
    }
  }
  /** They have shown off, and how long ago. */
  function shown(p: Player, more: number, fresh: boolean) {
    if (more !== p.more && !fresh) {
      p.flash = 1;
      if (!calm() && offTo(p.x, p.y, p.z) < NOTED) s.burst([p.x, p.y + 1.7, p.z], [0, 1, 0], PAPER[2], 7, 0.8, false);
    }
    p.more = more;
  }
  /** Where a seat has got to, and whoever is in it with it. */
  function rock(dt: number) {
    for (const q of seats) q.ends[0] = q.ends[1] = false;
    for (const p of people.values()) {
      if (p.i < 0 && p.of >= 0 && seats[p.of] && about(p.id)) {
        const q = seats[p.of];
        const near = q.make !== 'seesaw' || Math.sin(p.yaw - q.yaw) ** 2 + (Math.cos(p.yaw - q.yaw) + 1) ** 2 < 1;
        q.ends[near ? 0 : 1] = true;
        q.since = Math.max(q.since, p.since);
      }
    }
    for (const q of seats) {
      const [near, far] = q.ends;
      const on = near || far;
      if (q.make === 'rocker') {
        q.go += ((on ? 1 : 0.12) - q.go) * Math.min(1, dt * 1.5);
        q.tilt = 0.13 * q.go * Math.sin(field.clock * 1.6 + q.x);
      } else if (q.make === 'seesaw') {
        const to =
          near && far && calm()
            ? 0
            : on
              ? teeter(clock * TICK - q.since * TICK, near, far) * 0.22
              : Math.sign(q.tilt || 1) * 0.22;
        q.tilt += (to - q.tilt) * (calm() ? 1 : 1 - Math.exp(-dt * (near && far ? 9 : 5)));
      }
    }
  }
  /** So that what they see is seen from where their eyes are, however tall they stand. */
  const lower = (p: Player, down: number) => {
    p.at.y -= down;
    p.p.up += down;
  };
  /** Works out how they hold themselves and where that puts them. */
  function hold(p: Player, dt: number) {
    const d = offTo(p.x, p.y, p.z);
    const me = p.id === myId;
    const k = calm() ? 1 : 1 - Math.exp(-dt * 9);
    const looks = me ? s.yaw() : (v?.players.find(q => q.id === p.id)?.p?.[3] ?? p.yaw);
    p.look = Number.isNaN(p.look) ? looks : turn(p.look + turn(looks - p.look) * k);
    p.flash = Math.max(0, p.flash - dt / FLASHES);
    p.in = calm() ? 1 : Math.min(1, p.in + dt / EASES);
    if (d > POSED && !me) {
      p.at.x = p.x;
      p.at.y = p.y;
      p.at.z = p.z;
      return;
    }
    if (p.i >= 0) {
      const t = things[p.i];
      const o = t.drawn;
      o.beat = beat;
      o.busy = p.busy;
      o.flash = p.flash;
      o.far = d > FULL;
      playing(p.p, t.kind, o, calm() ? 0 : 1);
      rest(p.p, p.at, p.x, p.y, p.z, p.yaw);
      // Not where it was they stood, but no more than a nod toward wherever they look, and not even that with their
      // mouth to something.
      if (t.kind !== 'alphorn' && t.kind !== 'conch') p.p.turn += clamp(turn(p.look - p.yaw), -0.4, 0.4) * 0.5;
      if (me && o.look < 0) lower(p, 0.3);
    } else {
      const pose = POSES[p.pose];
      const q = seats[p.of];
      let x = p.x;
      let y = p.y;
      let z = p.z;
      let tip = 0;
      let low = 0;
      let ahead = 0;
      if (pose === 'swing') {
        const a = 0.22 * Math.sin(1.5 * field.clock);
        const L = 4.1 - OVER;
        tip = -a;
        ahead = -L * Math.sin(a);
        y += L * (1 - Math.cos(a));
      } else if (pose === 'rocker' && q) {
        const [on, up] = rocked((tip = q.tilt), 0.46 + OVER);
        ahead = on;
        y += up;
      } else if (pose === 'rocker') {
        const a = 0.12 * Math.sin(1.6 * field.clock);
        const h = 0.42 + OVER;
        tip = -a;
        ahead = h * Math.sin(a);
        y -= h * (1 - Math.cos(a));
      } else if (pose === 'seesaw' && q) {
        const end = turn(p.yaw - q.yaw) ** 2 > 2 ? 1 : -1;
        tip = end * q.tilt;
        low = tip / 0.22;
        y += 0.07 - Math.sin(tip) * PLANK.out;
        ahead = PLANK.out * (1 - Math.cos(tip));
      }
      sitting(p.p, pose, calm() ? 0 : time, p.id, turn(p.look - p.yaw), tip, low);
      if (ahead) {
        x -= Math.sin(p.yaw) * ahead;
        z -= Math.cos(p.yaw) * ahead;
      }
      rest(p.p, p.at, x, y, z, p.yaw);
      lower(p, me && !mine()?.low ? 0.68 : 0.08);
    }
    if (p.in < 1 && !Number.isNaN(p.from.x)) {
      const k = p.in * p.in * (3 - 2 * p.in);
      if (Math.hypot(p.from.x - p.at.x, p.from.z - p.at.z) < 4) {
        p.at.x = p.from.x + (p.at.x - p.from.x) * k;
        p.at.y = p.from.y + (p.at.y - p.from.y) * k;
        p.at.z = p.from.z + (p.at.z - p.from.z) * k;
      }
    }
  }
  /** Everyone who plays, as they are to be heard, and whoever has turned it into an occasion. */
  function company() {
    musicians.length = groups.length = 0;
    const all: One[] = [];
    for (const p of people.values()) {
      if (p.i >= 0 && about(p.id))
        all.push({ id: p.id, kind: KINDS.indexOf(things[p.i].kind), x: p.x, z: p.z, since: p.since });
    }
    if (!all.length) return;
    const stretch = Math.floor(beat / 16);
    for (const g of bands(all)) {
      groups.push(g);
      let x = 0;
      let y = 0;
      let z = 0;
      for (const o of g) {
        const p = people.get(o.id)!;
        const { leads, turn } = turnOf(g, o.id, stretch);
        x += p.x / g.length;
        y += p.y / g.length;
        z += p.z / g.length;
        musicians.push({
          id: o.id,
          kind: things[p.i].kind,
          x: p.x,
          y: p.y + 1.2,
          z: p.z,
          high: p.high,
          busy: p.busy,
          more: p.more,
          salt: (o.id * 31 + p.since) & 0xffff,
          leads,
          turn,
          many: g.length,
        });
      }
      if (g.length < OCCASION) continue;
      const lead = g[0].id;
      musicians.push({
        id: crowdOf(lead),
        kind: null,
        x,
        y: y + 0.5,
        z,
        high: 0,
        busy: 1,
        more: 0,
        salt: 5,
        leads: 1,
        turn: 0,
        many: g.length,
      });
      const had = parties.get(lead) ?? { x, y, z, from: time, until: 0, many: 0 };
      had.x = x;
      had.y = y;
      had.z = z;
      had.until = time;
      had.many = g.length;
      parties.set(lead, had);
    }
  }

  // ---- What it brings
  const HUES = ['#f0503c', '#ffcf3f', '#2f7de0', '#4fbf4a', '#8f5be8', '#ff8a1f'] as const;
  /** Notes that go up from whoever plays, one to a beat. */
  function notes(p: Player, d: number) {
    if (d > NOTED || calm()) return;
    const c = s.colour(p.id);
    const c2 = field.cam.rotation.y;
    const many = 2 + p.busy;
    boxes.light = LIT;
    for (let i = 0; i < many; i++) {
      const f = (beat / 4 + i / many) % 1;
      const n = Math.floor(beat / 4 + i / many) * 7 + i * 3 + p.id;
      const side = Math.sin(n * 2.4);
      const k = Math.min(1, f * 7, (1 - f) * 3) * (0.8 + d * 0.012);
      r.reset()
        .move(p.at.x + side * (0.35 + f * 0.6), p.y + 1.85 + f * 1.35, p.at.z + Math.cos(n * 1.7) * 0.4)
        .ry(c2)
        .rz(0.16 * Math.sin(f * 9 + n))
        .scale(k);
      r.box(0.13, 0.09, 0.03, c, 0, 0, 0).box(0.024, 0.26, 0.024, c, 0.055, 0.12, 0);
      if (n % 3) r.box(0.09, 0.05, 0.024, c, 0.1, 0.23, 0);
      else
        r.box(0.13, 0.09, 0.03, c, 0.22, 0.02, 0)
          .box(0.024, 0.26, 0.024, c, 0.275, 0.14, 0)
          .box(0.24, 0.045, 0.024, c, 0.165, 0.26, 0);
    }
  }
  /** Fireflies, which come to anybody who plays after dark, the more the merrier. */
  function flies(g: One[]) {
    if (hour < 0.6) return;
    let x = 0;
    let z = 0;
    let y = 0;
    for (const o of g) {
      const p = people.get(o.id)!;
      x += p.x / g.length;
      z += p.z / g.length;
      y += p.y / g.length;
    }
    if (offTo(x, y, z) > 60 || !field.inView(x, y + 1.5, z, 6)) return;
    const t = calm() ? 0 : time;
    const n = Math.min(26, 6 + g.length * 5);
    boxes.light = LIT;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + t * (0.13 + (i % 5) * 0.035) * (i & 1 ? 1 : -1);
      const far = 1.4 + (i % 7) * 0.55 + 0.5 * Math.sin(t * 0.7 + i);
      const on = Math.sin(t * (1.1 + (i % 4) * 0.3) + i * 1.9);
      if (on > -0.2) {
        const k = 0.028 + 0.034 * on;
        r.reset()
          .move(
            x + Math.sin(a) * far,
            y + 0.7 + (i % 6) * 0.38 + 0.25 * Math.sin(t * 0.9 + i * 1.3),
            z + Math.cos(a) * far,
          )
          .box(k, k, k, GLIMMER);
      }
    }
  }
  /**
   * What goes up over an occasion, to be seen from a long way off: balloons by day, and paper lanterns once it is dark.
   */
  function rising(q: Party) {
    if (offTo(q.x, q.y + 12, q.z) > FAR || !field.inView(q.x, q.y + 14, q.z, 20)) return;
    const night = hour > 0.6;
    const t = calm() ? 60 : time - q.from;
    const last = t - (calm() ? 0 : time - q.until);
    for (let n = Math.max(0, Math.floor((t - UPFOR) / RISES)); n * RISES <= last; n++) {
      const age = calm() ? (n % 10) * 1.4 : t - n * RISES;
      if (age < 0 || age > UPFOR) continue;
      const f = age / UPFOR;
      const a = n * 2.4;
      const wide = 1.2 + f * 5;
      const x = q.x + Math.sin(a + f) * wide + (calm() ? 0 : Math.sin(time * 0.6 + n) * 0.4);
      const y = q.y + 2.1 + HIGH * f * (0.55 + 0.45 * f);
      const z = q.z + Math.cos(a + f) * wide;
      const k = Math.min(1, age * 1.5, (UPFOR - age) * 1.2) * 1.5;
      r.reset()
        .move(x, y, z)
        .ry(a + (calm() ? 0 : time * 0.2))
        .rz(calm() ? 0 : 0.1 * Math.sin(time * 0.9 + n))
        .scale(k);
      if (night) {
        boxes.light = LIT;
        r.box(0.5, 0.62, 0.5, PAPER[n % 3])
          .box(0.42, 0.72, 0.42, '#ffe9b0')
          .box(0.54, 0.05, 0.54, '#b9562f', 0, -0.32, 0);
      } else {
        boxes.light = field.things.light;
        const c = HUES[n % HUES.length];
        ball(r, 0.36, c, 0, 0, 0);
        r.box(0.52, 0.2, 0.5, c, 0, -0.24, 0)
          .box(0.09, 0.08, 0.09, c, 0, -0.42, 0)
          .box(0.018, 0.9, 0.018, '#f4ecd6', 0, -0.9, 0)
          .box(0.08, 0.16, 0.02, '#ffffff', -0.2, 0.16, -0.3);
      }
    }
  }
  /** An offer to do whatever G does here. */
  function hint(): string | null {
    const m = s.me();
    if (!m) return null;
    if (m.perch) {
      if (m.perch.i < 0 || time - begun > TAUGHT || taught > 3) return null;
      return forDevice({
        keys: 'Look up or down, lean with A and D, and click to show off',
        pad: 'Look up or down, lean left or right, and fire to show off',
        touch: 'Look up or down, lean left or right, and fire to show off',
      });
    }
    if (!offer) return null;
    const t = offer > 0 ? things[offer - 1] : null;
    return t
      ? `${press()} to play ${ABOUT[t.kind].name}`
      : offer < 0
        ? `${press()} ${SITS_FOR[POSES[-1 - offer]] ?? 'to sit down'}`
        : null;
  }
  return {
    is: 'band',
    view(next, own) {
      v = next;
      const b = next.band;
      if (!b) return;
      if (b.set !== set || b.made !== made) {
        if (set && set.length === b.set.length && set.every((n, i) => n === b.set[i])) {
          set = b.set;
          made = b.made;
        } else {
          place(b.set, b.made);
        }
      }
      offer = own.perch ?? 0;
      const d = today(next);
      hour = d ? dark(d) : 0;
      told(next);
      first = false;
    },
    frame(dt, tick, part) {
      const w = s.world();
      if (!v || !w) return;
      time += dt;
      clock = tick + part;
      if (strewn(w, 'band') !== posts) strew(w, posts, 'band');
      // By the music, or while there is none by the clock.
      beat = calm() ? 0 : (beatNow() ?? clock * TICK * 1.6);
      const me = mine();
      const my = me && people.get(myId);
      if (my && my.i >= 0) {
        my.high = highOf(field.cam.rotation.x, my.high);
        my.busy = me.busy;
        shown(my, me.more, my.more === 0 && me.t < 5);
        view.yaw += (facing - view.yaw) * (calm() ? 1 : 1 - Math.exp(-dt * 3.5));
      }
      rock(dt);
      for (const p of people.values()) hold(p, dt);
      company();
      near.length = 0;
      for (const t of things) {
        if (offTo(t.x, t.y, t.z) < READY && !near.includes(t.kind)) near.push(t.kind);
      }
      heard.frame(dt, musicians, near);
      for (const [id, q] of parties) {
        if (time - q.until > UPFOR) parties.delete(id);
      }
    },
    seat: id => about(id)?.at ?? null,
    hang: id => about(id)?.p ?? null,
    // The one given last is what the arena goes by to tell how far it has turned.
    air() {
      const m = mine();
      if (!m || m.i < 0 || !people.has(myId)) return null;
      given.reverse();
      return Object.assign(given[0], view);
    },
    idle: () => !!mine(),
    wear(id, rig) {
      const p = about(id);
      const t = p && p.i >= 0 ? things[p.i] : null;
      let n = 0;
      for (let i = 0; i < knots.length; i += 2) {
        const other = knots[i] === id ? knots[i + 1] : knots[i + 1] === id ? knots[i] : 0;
        if (!other || n > 2) continue;
        // A ribbon in their colour, tied round a shoulder.
        const c = s.colour(other);
        rig.push();
        rig.m.set(BACK);
        rig
          .move(-0.27 + n * 0.09, 0.255, -0.2)
          .box(0.07, 0.05, 0.5, c)
          .box(0.13, 0.05, 0.07, c, 0, 0.035, -0.06)
          .box(0.05, 0.05, 0.05, '#fff6e0', 0, 0.045, -0.06)
          .box(0.045, 0.16, 0.02, c, -0.02, -0.07, -0.26)
          .pop();
        n++;
      }
      if (t && p) held(rig, t.kind, t.drawn, p.p);
    },
    draw(_, light, at) {
      where = at;
      boxes.begin();
      if (v) {
        for (const t of things) {
          const d = offTo(t.x, t.y, t.z);
          const o = t.drawn;
          if (d > SEEN || !field.inView(t.x, t.y + 1, t.z, t.kind === 'alphorn' ? 4 : 1.8)) continue;
          const p = t.by && about(t.by.id);
          o.far = d > FULL;
          if (!p) o.flash = 0;
          boxes.light = t.light;
          const put = () => r.reset().move(t.x, t.y, t.z).ry(t.yaw);
          if (o.look >= 0) {
            stands(put(), t.kind, o);
            if (!p) {
              o.beat = 0;
              left(put(), t.kind, o);
            }
          }
          if (p) planted(put(), t.kind, o);
          if (o.look >= 0 && d < SHADED)
            field.shades.rig
              .reset()
              .move(t.x, t.y + 0.012, t.z)
              .ry(t.yaw)
              .box(
                t.kind === 'drums' ? 1.9 : 0.9,
                0.004,
                t.kind === 'drums' ? 1.1 : 0.7,
                '#000',
                0,
                0,
                t.kind === 'guitar' ? -0.1 : -0.65,
              );
        }
        for (const q of seats) {
          const d = offTo(q.x, q.y, q.z);
          if (d > SEEN || !field.inView(q.x, q.y + 0.8, q.z, 2.4)) continue;
          boxes.light = q.light;
          r.reset().move(q.x, q.y, q.z).ry(q.yaw);
          if (q.make === 'throne') throne(r, d > FULL);
          else if (q.make === 'seesaw') seesaw(r, q.tilt, Math.abs(Math.round(q.x)), d > FULL);
          else rocker(r, q.tilt, Math.abs(Math.round(q.x)), d > FULL);
          if (d < SHADED)
            field.shades.rig
              .reset()
              .move(q.x, q.y + 0.012, q.z)
              .ry(q.yaw)
              .box(
                q.make === 'throne' ? 1.5 : 0.8,
                0.004,
                q.make === 'seesaw' ? 3.4 : q.make === 'throne' ? 1.4 : 0.8,
                '#000',
              );
        }
        for (const p of people.values()) {
          if (p.i >= 0 && about(p.id) && field.inView(p.x, p.y + 2, p.z, 2)) notes(p, offTo(p.x, p.y, p.z));
        }
        for (const g of groups) flies(g);
        field.things.light = light;
        for (const q of parties.values()) rising(q);
      }
      boxes.end();
    },
    ask: hint,
    finds(x, z) {
      for (const id of pals) {
        const p = where?.(id);
        if (p && Math.abs(p.x - x) < 1 && Math.abs(p.z - z) < 1) return true;
      }
      return false;
    },
    blocks: (...way) => strikes(posts, BALL_R, ...way),
  };
};

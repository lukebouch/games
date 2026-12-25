// The browser's side of the small animals that take to people: where each has got to beside its person, how it looks
// from here, what it says, and the scenes the rest of them wait in.
import { MeshLambertMaterial } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SOAKED } from '../screen/streams.ts';
import { contact, lit } from '../../../engine/shading.ts';
import type { Sound } from '../../../engine/sounds.ts';
import { cast, type Post, type World } from '../../../engine/world.ts';
import { PLAYS } from '../band/company.ts';
import { CRAFT } from '../fleet/drive.ts';
import { drawnFleet } from '../fleet/show.ts';
import { standsOf } from '../parklife/stand.ts';
import type { Show, Spot } from '../parts.ts';
import { drawnTrain } from '../railway/show.ts';
import type { View } from '../protocol.ts';
import { strew, strewn } from '../toys/toy.ts';
import { bundle, drawPal, newDrawn, settlePal, type Drawn } from './drawn.ts';
import {
  ABOARD,
  GLADLY,
  GOING,
  GROUND,
  MOPES,
  POINTS,
  ROOTS,
  SHAKES,
  SHOULDER,
  follows,
  go,
  newLead,
  newPal,
  put,
  type Lead,
  type Pal,
} from './go.ts';
import {
  BEG,
  CRAB,
  DIG,
  DOG,
  DUCK,
  FOX,
  GREET,
  HOP,
  KID,
  KINDS,
  LOOK,
  PARROT,
  PIGLET,
  RACCOON,
  ROLL,
  SIT,
  SLEEP,
  SNIFF,
  SPIN,
  kindOf,
  nameOf,
} from './kinds.ts';
import type { About } from './moves.ts';
import { ROOM, TALL, postsAt, scene, seatIn } from './scenes.ts';
import { rideIn } from './seats.ts';
import * as S from './sounds.ts';
import { carNo, placeIn } from './train.ts';
import { BUTT, EACH, GLAD, HEEL, POINT, RIDE, STAY, WAIT, type Act } from './told.ts';

/** The most boxes there are for them all, and shadows under them. */
const MOST = 5200;
const SHADES = 20;
/** How far off they are drawn, in metres, and within what they are drawn in full and in part. */
const SEEN = 95;
const FULL = 13;
const PART = 34;
const SCENES = 150;
/** How far off one is heard where it waits. */
const CALLS = 62;
/** Ticks behind the server's last word that everybody else is drawn at, near enough. */
const LATE = 6;
type One = {
  n: number;
  look: number;
  kind: number;
  pal: Pal;
  d: Drawn;
  lead: Lead;
  act: Act;
  sign: number;
  signed: number;
  by: number;
  wet: number;
  about: About;
  light: Float32Array;
  lit: number;
  /** Where its scene is, and how much of that is over, eased. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  met: number;
  done: number;
  home: { x: number; y: number; z: number; yaw: number };
  shine: Float32Array;
  /** When it next has something to say, how long it says it, and which way its ears are turned. */
  chat: number;
  talks: number;
  hark: number | null;
  was: number;
  gone: number;
  drops: number;
  /** Its person is playing something. */
  sings: boolean;
};

export const showPals: Show = s => {
  const { field, myId, burst } = s;
  const boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  const shades = new Boxes(SHADES, contact());
  const r = boxes.rig;
  boxes.mesh.receiveShadow = true;
  field.adopt(boxes);
  field.adopt(shades);
  let v: View | null = null;
  let all: One[] = [];
  let movers: Pal[] = [];
  let posts: Post[] = [];
  let who: readonly number[] | null = null;
  let tick = 0;
  let time = 0;
  let since = 0;
  let turn = 0;
  let offered = 0;
  let pats = 0;
  let world: World | null = null;
  let looked = 0;
  const eye = { x: 0, y: 0, z: 0 };
  const off = (x: number, y: number, z: number) => Math.hypot(x - eye.x, y - eye.y, z - eye.z);

  function meet(told: NonNullable<View['pals']>) {
    all = [];
    posts = [];
    for (let i = 0, n = 0; i < told.who.length; i += EACH, n++) {
      const look = told.who[i];
      const kind = look & 7;
      const x = told.who[i + 1] / 10;
      const y = told.who[i + 2] / 10;
      const z = told.who[i + 3] / 10;
      const yaw = told.who[i + 4] / 100;
      const home = seatIn(kind, x, y, z, yaw);
      const pal = newPal(KINDS[kind], n);
      put(pal, home.x, home.y, home.z, home.yaw);
      posts.push(...postsAt(kind, x, y, z, yaw));
      const look_ = { x: 0, y: 0, z: 0 };
      const o: One = {
        n,
        look,
        kind,
        pal,
        d: newDrawn(),
        lead: newLead(),
        act: told.acts[n],
        sign: told.signs[n * 2],
        signed: told.signs[n * 2 + 1],
        by: told.with[n],
        wet: told.wets[n],
        light: new Float32Array([0.6, 0.6, 0.6, 1]),
        lit: -1,
        x,
        y,
        z,
        yaw,
        met: told.met[n],
        done: told.met[n],
        home,
        shine: new Float32Array([0.6, 0.6, 0.6, 1]),
        chat: 2 + n * 1.3,
        talks: 0,
        hark: null,
        was: GOING,
        gone: 0,
        drops: 0,
        sings: false,
        about: { t: 0, look: look_, joy: 0, far: false, floor: (fx, fz, fy) => floorAt(world!, fx, fz, fy) },
      };
      spots.set(o, look_);
      all.push(o);
    }
    movers = all.map(o => o.pal);
  }
  /** Where each looks, kept so that nothing is made anew each frame. */
  const spots = new Map<One, { x: number; y: number; z: number }>();
  /** The floor under a foot, from about that high. */
  function floorAt(w: World, x: number, z: number, y: number): number {
    const h = cast(w, x, y + 0.62, z, 0, -1, 0, 1.75);
    return h && h.dist > 1e-6 ? h.y : y;
  }

  // ---- What they say, and what comes off them
  const voice = (o: One, sound: Sound, loud: number, talks = 0.4) => {
    const { pal } = o;
    o.talks = talks;
    if (off(pal.x, pal.y, pal.z) < 80)
      s.sound(sound, pal.x, pal.y + pal.kind.hip * 1.5, pal.z, loud, {
        follow: () => ({ x: pal.x, y: pal.y + pal.kind.hip * 1.5, z: pal.z }),
      });
  };
  const fling = (o: One, c: string, n: number, wide: number, up = 0.4, x = 0, z = 0) => {
    const { pal } = o;
    if (!still() && off(pal.x, pal.y, pal.z) < 45)
      burst(
        [(pal.x + pal.hx) / 2 + x, pal.y + pal.kind.hip * up, (pal.z + pal.hz) / 2 + z],
        [0, 1, 0],
        c,
        n,
        wide,
        false,
      );
  };
  /** The ground it stands on, as clods and dust. */
  const earth = (o: One) => {
    const w = world!;
    return w.terrain.cap[Math.floor(o.pal.z + w.d / 2) * w.w + Math.floor(o.pal.x + w.w / 2)] || '#b99a6a';
  };
  /** Glad of somebody. */
  function cheers(o: One) {
    const { kind } = o;
    if (kind === DOG) voice(o, S.woof(2, 1.12), 0.9);
    else if (kind === DUCK) {
      voice(o, S.quack, 0.8);
      voice(o, S.peeps(6), 0.9);
    } else if (kind === PARROT) voice(o, S.squawk, 0.7);
    else if (kind === FOX) voice(o, S.yelp, 0.7);
    else if (kind === RACCOON) voice(o, S.chitter, 0.8);
    else if (kind === PIGLET) voice(o, S.oink(3), 0.8);
    else if (kind === KID) {
      voice(o, S.maa, 0.8);
      voice(o, S.tinkle, 0.8);
    } else {
      voice(o, S.clack, 0.9);
    }
  }
  /** What each says to itself where it waits, to be heard from a good way off. */
  function calls(o: One) {
    const { kind } = o;
    const loud = 1.5;
    if (kind === DOG) voice(o, S.woof(1 + Math.floor(Math.random() * 3)), loud);
    else if (kind === DUCK) voice(o, Math.random() < 0.5 ? S.quack : S.peeps(5), loud * 0.8);
    else if (kind === PARROT)
      voice(o, Math.random() < 0.5 ? S.says(1 + Math.floor(Math.random() * 3)) : S.squawk, loud);
    else if (kind === FOX) voice(o, S.yelp, loud * 0.8);
    else if (kind === RACCOON) {
      voice(o, S.rattle, loud);
      if (Math.random() < 0.4) voice(o, S.chitter, loud * 0.6);
    } else if (kind === PIGLET) voice(o, Math.random() < 0.5 ? S.wheee : S.oink(3), loud);
    else if (kind === KID) voice(o, S.maa, loud);
    else voice(o, Math.random() < 0.6 ? S.chink : S.clack, loud);
  }
  /** Along with somebody, and only now and then. */
  function chats(o: One) {
    const { kind, pal } = o;
    const d = pal.doing;
    const going = o.lead.v > 3;
    if (kind === DUCK) {
      // She has something to say about being hurried, and everybody hears it. Creeping, they all keep their voices
      // down.
      if (o.lead.crouch || pal.doing === SLEEP) {
        voice(o, S.mutter, 0.25, 0.1);
        o.chat = 7;
        return;
      }
      voice(o, S.quack, going ? 0.95 : 0.5, 0.3);
      voice(o, S.peeps(going ? 5 : 2), going ? 0.9 : 0.5, 0.3);
      o.chat = (going ? 1.7 : 6) + Math.random() * (going ? 1.6 : 7);
      return;
    }
    o.chat = 7 + Math.random() * 11;
    if (d === SLEEP) return;
    if (o.sings) {
      voice(
        o,
        kind === DOG
          ? S.howl
          : kind === KID
            ? S.maa
            : kind === PIGLET
              ? S.wheee
              : kind === FOX
                ? S.yelp
                : kind === PARROT
                  ? S.says(3)
                  : S.chitter,
        0.8,
        1,
      );
      o.chat = 4 + Math.random() * 6;
      return;
    }
    if (d === MOPES) {
      if (kind === DOG || kind === FOX) voice(o, S.whine, 0.7);
      else calls(o);
      return;
    }
    if (kind === DOG) {
      if (d === BEG || d === LOOK) voice(o, d === BEG ? S.whine : S.woof(1), 0.5);
    } else if (kind === PIGLET) voice(o, S.oink(1 + Math.floor(Math.random() * 3)), 0.45);
    else if (kind === KID) voice(o, S.maa, 0.4);
    else if (kind === RACCOON) voice(o, S.chitter, 0.35);
    else if (kind === CRAB && pal.place === GROUND) voice(o, S.clack, 0.4);
  }
  /** It has begun something else. */
  function begins(o: One) {
    const { pal, kind } = o;
    const d = pal.doing;
    if (d === SHAKES) {
      voice(o, S.shake, 0.9);
      o.drops = 0.95;
    } else if (d === DIG || d === ROOTS) voice(o, S.snuffle, 0.6);
    else if (d === SNIFF && kind !== DUCK && kind !== CRAB && kind !== PARROT) voice(o, S.snuffle, 0.25, 0);
    else if (d === GREET && kind === DOG) voice(o, S.whine, 0.3);
    else if (d === ROLL && kind === PIGLET) voice(o, S.oink(3), 0.5);
  }
  /** The server's word that it is about something else. */
  function changed(o: One, act: Act) {
    const was = o.act[0];
    const what = act[0];
    const { kind } = o;
    o.act = act;
    if (what === POINT) voice(o, S.growl, 0.6, 0);
    else if (what === BUTT) voice(o, S.snort, 0.7);
    else if (what === STAY) o.chat = 2.5;
    else if (what === GLAD) {
      cheers(o);
      if (o.by === myId && was === HEEL) pats++;
      if (was === WAIT || was === STAY) {
        if (kind === RACCOON && !o.done) voice(o, S.clang, 1);
        if (kind === PIGLET && !o.done) voice(o, S.gate, 0.9);
        if (kind === CRAB) voice(o, S.chink, 1);
      }
    }
  }

  // ---- Where each looks, and what it is about while it waits
  /** The nearest person to a spot, within so many metres. */
  function near(x: number, y: number, z: number, most: number, at: (id: number) => Spot | undefined): Spot | null {
    let best: Spot | null = null;
    for (const p of v!.players) {
      const q = at(p.id);
      if (!q || !(p.f & 1) || Math.abs(q.y - y) > 5) continue;
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < most) {
        most = d;
        best = q;
      }
    }
    return best;
  }
  function waits(o: One, dt: number, by: Spot | null) {
    const { pal, kind } = o;
    const u = (time + o.n * 5.3) % 13;
    let d = SIT;
    if (kind === DOG) d = by ? GREET : u < 5 ? SIT : LOOK;
    else if (kind === DUCK) d = u < 8 ? SNIFF : SIT;
    else if (kind === PARROT) d = u < 4 ? SPIN : LOOK;
    else if (kind === FOX) d = by ? SIT : SLEEP;
    else if (kind === RACCOON) d = SIT;
    else if (kind === PIGLET) d = by ? BEG : u < 7 ? SNIFF : LOOK;
    else if (kind === KID) d = by ? LOOK : u < 3 ? HOP : LOOK;
    else d = by ? LOOK : SLEEP;
    if (d !== pal.doing) {
      pal.doing = d;
      pal.since = 0;
    }
    pal.since = d === GREET && pal.since > 3.4 ? 0 : d === BEG && pal.since > 5 ? 0 : pal.since + dt;
    pal.still = 9;
    pal.v = 0;
    pal.here = true;
    pal.act = o.act;
    // Little jumps, on the spot, to show that it could if it liked.
    if (kind === KID && d === HOP) {
      const h = (u % 0.9) / 0.5;
      pal.y = o.home.y + (h < 1 ? 0.8 * h * (1 - h) : 0);
    } else {
      pal.y = o.home.y;
    }
    pal.hy = pal.y;
  }
  /** `person` is whoever it is with, where they are drawn. */
  function looks(o: One, person: Spot | undefined, by: Spot | null) {
    const { pal, about } = o;
    const l = spots.get(o)!;
    const d = pal.doing;
    const to = (x: number, y: number, z: number) => {
      l.x = x - pal.x;
      l.y = y - pal.y;
      l.z = z - pal.z;
      about.look = l;
    };
    about.look = null;
    if (o.act[0] === WAIT) {
      if (by) to(by.x, by.y + 1.5, by.z);
      return;
    }
    const mate = d === GREET ? movers.find(q => q.n === pal.mate) : undefined;
    if (mate) to(mate.x, mate.y + mate.kind.hip * 1.3, mate.z);
    else if (d === POINTS) to(pal.fx, pal.y + 0.7, pal.fz);
    else if (d === MOPES) {
      if (by && Math.hypot(by.x - pal.x, by.z - pal.z) < 7) to(by.x, by.y + 1.5, by.z);
    } else if (!person) return;
    else if (
      d === SIT ||
      d === BEG ||
      d === GLADLY ||
      (d === LOOK && pal.faces && Math.hypot(pal.fx - person.x, pal.fz - person.z) < 1.5)
    ) {
      if (pal.place === GROUND) to(person.x, person.y + 1.55, person.z);
    }
    // Ahead of them, it looks back to see whether they are coming.
    else if (d === GOING && (time + o.n * 3.1) % 5.5 < 1.5) to(person.x, person.y + 1.4, person.z);
  }

  /** Whether they are at an instrument. */
  const plays = (id: number) => {
    const { plays } = v!.band;
    for (let i = 0; i < plays.length; i += PLAYS) {
      if (plays[i] === id) return true;
    }
    return false;
  };
  /** How wet they are, in hundredths. */
  const wetness = (id: number) => {
    for (let i = 0; i < v!.soaks.length; i += 2) {
      if (v!.soaks[i] === id) return v!.soaks[i + 1];
    }
    return 0;
  };
  function draws(o: One, zoom: number) {
    const { pal } = o;
    const size = pal.kind.size;
    const seen = off(pal.x, pal.y, pal.z) * zoom;
    const shoulder = pal.place === SHOULDER && o.by === myId;
    if (!pal.here || seen > SEEN || !field.inView(pal.x, pal.y + size[2] / 2, pal.z, o.kind === DUCK ? 3 : 1)) return;
    // Not across the eyes of whoever it sits on.
    if (shoulder && inside()) return;
    if (o.lit < 0 || (o.n + turn) % 10 === 0) {
      o.lit = time;
      field.light(pal.x, pal.y + 0.4, pal.z, o.light);
    }
    boxes.light = o.light;
    r.reset().move(pal.x, pal.y, pal.z);
    drawPal(
      r,
      o.d,
      pal,
      o.about,
      o.look,
      seen < FULL ? 0 : seen < PART ? 1 : 2,
      o.about.t,
      o.hark,
      o.kind === RACCOON && o.sign ? bundle : null,
      o.act[0] === WAIT && !o.met,
    );
    const y = pal.place === GROUND && !pal.leap && !pal.swims;
    if (y && seen < 45)
      shades.rig
        .reset()
        .move((pal.x + pal.hx) / 2, Math.min(pal.y, pal.hy) + 0.02, (pal.z + pal.hz) / 2)
        .ry(Math.atan2(pal.hx - pal.x, pal.hz - pal.z))
        .box(size[1] * 1.3, 0.004, size[0] * 0.95, '#000');
  }
  /** Whether you look out of your own eyes, rather than at yourself from behind. */
  const inside = () => {
    const m = s.me();
    const c = field.cam.position;
    return !!m && Math.hypot(c.x - m.x, c.z - m.z) < 0.5 && c.y - m.y < 2.1;
  };
  const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

  return {
    is: 'pal',
    view(next, own) {
      const told = next.pals;
      offered = own.pal ?? 0;
      v = next;
      if (!told) {
        all = [];
        movers = [];
        return;
      }
      const out = next.tick - tick;
      tick += Math.abs(out) > 30 ? out : out * 0.12;
      if (who !== told.who && (!who || who.length !== told.who.length || who.some((n, i) => n !== told.who[i])))
        meet(told);
      who = told.who;
      for (const o of all) {
        const by = told.with[o.n];
        const act = told.acts[o.n];
        const sign = told.signs[o.n * 2];
        const signed = told.signs[o.n * 2 + 1];
        if (by !== o.by) {
          o.by = by;
          o.lead = newLead();
        }
        if (act !== o.act && (act[0] !== o.act[0] || act[1] !== o.act[1])) changed(o, act);
        o.act = act;
        o.met = told.met[o.n];
        if (signed !== o.signed) {
          o.signed = signed;
          if (o.kind === PARROT && sign) voice(o, S.says(sign), 1, 1.1);
          if (o.kind === KID && sign) {
            voice(o, S.bonk, 1.2);
            fling(o, '#fff1c9', 10, 1.3);
          }
          if (o.kind === RACCOON && !sign && o.sign) voice(o, S.chitter, 0.7);
        }
        o.sign = sign;
        if (told.wets[o.n] !== o.wet) {
          o.wet = told.wets[o.n];
          if (o.wet) {
            fling(o, SOAKED, 14, 1.4, 1.3);
            voice(
              o,
              o.kind === DOG
                ? S.woof(1, 1.3)
                : o.kind === DUCK
                  ? S.quack
                  : o.kind === PIGLET
                    ? S.wheee
                    : o.kind === KID
                      ? S.maa
                      : o.kind === CRAB
                        ? S.clack
                        : o.kind === PARROT
                          ? S.squawk
                          : S.yelp,
              0.8,
            );
          }
        }
      }
    },
    frame(dt) {
      const w = s.world();
      if (!v || !w) return;
      world = w;
      if (posts.length && strewn(w, 'pals') !== posts) strew(w, posts, 'pals');
      time += dt;
      since += dt;
      tick += dt / TICK;
      turn++;
    },
    draw(_, __, at) {
      boxes.begin();
      shades.begin();
      const w = world;
      if (v && w && all.length) {
        const c = field.cam.position;
        const zoom = Math.tan((field.cam.fov * Math.PI) / 360) / 0.754;
        const dt = Math.min(since, 0.1);
        const over = v.phase === 'over';
        eye.x = c.x;
        eye.y = c.y;
        eye.z = c.z;
        since = 0;
        for (const o of all) {
          const { pal, lead, about } = o;
          const person = o.by
            ? (at(o.by) as (Spot & { yaw?: number; crouch?: number | boolean }) | undefined)
            : undefined;
          const mine = o.by === myId;
          const tide = s.me()?.tide;
          if (person)
            follows(
              lead,
              w,
              pal.kind,
              person.x,
              person.y,
              person.z,
              mine ? s.yaw() : (person.yaw ?? 0),
              !!person.crouch && +person.crouch > 0.5,
              dt,
              tide,
            );
          const near_ = off(pal.x, pal.y, pal.z);
          const what = o.act[0];
          const by = what === WAIT || what === STAY ? near(pal.x, pal.y, pal.z, 8, at) : null;
          const was = pal.place;
          const wasSwimming = pal.swims;
          const leapt = pal.leap;
          if (what === WAIT) {
            if (pal.act !== o.act) {
              put(pal, o.home.x, o.home.y, o.home.z, o.home.yaw);
              pal.damp = 0;
            }
            waits(o, dt, by);
          } else {
            const ship = what === RIDE ? drawnFleet.all[o.act[2]] : undefined;
            const foe = what === BUTT ? (at(o.act[2]) ?? null) : null;
            go(
              w,
              pal,
              o.act,
              o.wet,
              person || o.by ? lead : null,
              dt,
              tick - (mine ? 0 : LATE),
              movers,
              ship
                ? rideIn(ship, CRAFT.indexOf(ship.kind), o.act[3])
                : what === RIDE
                  ? placeIn(drawnTrain.cars[carNo(o.act[2])], carNo(o.act[2]), o.act[3])
                  : null,
              foe,
              near_ < 60 ? fireBy(w, lead) : null,
              tide,
            );
            // Everybody dances with whoever has won, or plays something, and a duck is never happier than when its
            // person is soaked.
            o.sings = plays(o.by);
            if (
              (over || o.sings || (o.kind === DUCK && wetness(o.by) > 25)) &&
              what === HEEL &&
              pal.doing !== GOING &&
              !pal.leap
            ) {
              if (pal.doing !== GLADLY) pal.since = 0;
              pal.doing = GLADLY;
              pal.since = (pal.since % 1.6) + dt;
            }
          }
          if (!pal.here) {
            o.was = GOING;
            continue;
          }
          if (pal.doing !== o.was) {
            o.was = pal.doing;
            if (near_ < 50) begins(o);
          }
          about.t = s.now() + o.n * 2.7;
          about.far = near_ * zoom > PART * 1.3;
          about.joy = over || (person && o.kind === DUCK && lead.on && pal.swims) ? 1 : 0.7;
          looks(o, person, by);
          // From where it is now, which on its first frame is not where it was.
          if (off(pal.x, pal.y, pal.z) * Math.min(zoom, 1) < SEEN * 1.3) settlePal(o.d, pal, about, dt, o.look);
          o.talks = Math.max(0, o.talks - dt);
          o.d.w.says = o.talks > 0 ? 1 : 0;
          if (o.talks > 0) o.d.m.mouth = Math.max(o.d.m.mouth, 0.7);
          // A fox's ears go round to whatever it is that it hears.
          const hark =
            o.kind === FOX && o.sign && what !== WAIT
              ? angle(angle(((o.sign - 1) * Math.PI) / 8 + Math.PI) - pal.yaw)
              : null;
          o.hark = hark === null ? null : o.hark === null ? hark : o.hark + angle(hark - o.hark) * Math.min(1, dt * 9);
          stirs(o, dt, near_, was, wasSwimming, !!leapt);
          if ((o.chat -= dt) < 0) {
            if (what === WAIT) {
              o.chat = 4 + Math.random() * 6;
              if (near_ < CALLS) calls(o);
            } else if (near_ < 45) chats(o);
            else o.chat = 3;
          }
          draws(o, zoom);
        }
        for (const o of all) {
          o.done += clamp(o.met - o.done, -1, dt * 1.6);
          const d = off(o.x, o.y, o.z) * zoom;
          if (d > SCENES || !field.inView(o.x, o.y + TALL[o.kind] / 2, o.z, ROOM[o.kind] + 0.6)) continue;
          if ((o.n + turn) % 30 === 0 || o.shine[0] === 0.6) field.light(o.x, o.y + 1.4, o.z, o.shine);
          boxes.light = o.shine;
          scene(
            r.reset().move(o.x, o.y, o.z).ry(o.yaw),
            o.kind,
            o.n + (o.look >> 6),
            o.done,
            d < 22 ? 0 : d < 60 ? 1 : 2,
            s.now(),
          );
        }
      }
      boxes.end();
      shades.end();
    },
    ask() {
      const o = all[Math.abs(offered) - 1];
      if (!o || !s.me()) {
        looked = 0;
        return null;
      }
      if (offered > 0) return `${press()} to ${kindOf(o.look).kind}`;
      // Only while they stand and look at it, and until they know.
      if (pats > 1) return null;
      const m = s.me()!;
      const a = Math.abs(angle(Math.atan2(m.x - o.pal.x, m.z - o.pal.z) - s.yaw()));
      looked = a < 0.7 ? looked + 1 : 0;
      return looked > 30 ? `${press()} to ${o.pal.kind.pat} ${nameOf(o.look)}` : null;
    },
  };

  /**
   * What comes of how it goes: drops off a wet coat, earth from under its paws, water where it goes in, and its bell.
   */
  function stirs(o: One, dt: number, d: number, was: number, swam: boolean, leapt: boolean) {
    const { pal, kind } = o;
    const on = (each: number) => Math.floor(time / each) !== Math.floor((time - dt) / each);
    if (d > 45) return;
    if (o.drops > 0) {
      o.drops -= dt;
      if (on(0.07)) fling(o, SOAKED, 5, 2.1, 1.1);
    }
    if (pal.damp > 0.7 && pal.doing === GOING && on(0.35)) fling(o, SOAKED, 1, 0.3, 0.6);
    if ((pal.doing === DIG || pal.doing === ROOTS) && pal.since > 0.6 && pal.since < 5 && on(0.17)) {
      const s = Math.sin(pal.yaw);
      const c = Math.cos(pal.yaw);
      if (!still())
        burst([pal.x + s * 0.1, pal.y + 0.06, pal.z + c * 0.1], [s * 0.9, 0.7, c * 0.9], earth(o), 3, 0.7, false);
      if (on(0.7)) voice(o, S.digs, 0.5, 0);
    }
    if (pal.swims !== swam && Math.abs(pal.v) > 0.3)
      s.splash(pal.x, pal.y + (kindOf(o.look).float ?? 0.2), pal.z, pal.swims ? 0.3 : 0.15);
    if (leapt && !pal.leap && pal.place === GROUND) {
      if (pal.swims) s.splash(pal.x, pal.y + 0.3, pal.z, 0.4);
      else if (kind === KID) voice(o, S.tinkle, 0.5, 0);
    }
    if (kind === KID && pal.place === GROUND && pal.v > 2 && on(0.31)) voice(o, S.tinkle, 0.22, 0);
    if (pal.doing === SHAKES && kind === PARROT && on(0.5)) voice(o, S.flutter, 0.3, 0);
    if ((pal.place === SHOULDER) !== (was === SHOULDER) && kind === PARROT) voice(o, S.flutter, 0.4, 0);
    if (pal.place === ABOARD && kind === DOG && was !== ABOARD) voice(o, S.woof(2, 1.1), 0.8);
  }
  /** A fire that is lit, close by whoever that is. */
  function fireBy(w: World, l: Lead): Spot | null {
    const lit = v!.lit;
    if (!lit?.length || l.v > 1) return null;
    const stands = standsOf(w);
    for (let i = 0; i < lit.length; i += 2) {
      const f = stands[lit[i]];
      if (f && Math.abs(f.x - l.x) < 6 && Math.abs(f.z - l.z) < 6 && Math.abs(f.y - l.y) < 2) return f;
    }
    return null;
  }
};

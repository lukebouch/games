// The browser's side of the small animals that take to people: where each has got to beside its person, how it looks
// from here, and the scenes the rest of them wait in. What they say is in voices.ts.
import { MeshLambertMaterial } from 'three';
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { angle, clamp } from '../../../kit/math.ts';
import { Boxes, type Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { contact, lit } from '../../../engine/shading.ts';
import { cast, type Post, type World } from '../../../engine/world.ts';
import { PLAYS } from '../band/company.ts';
import { CRAFT } from '../fleet/drive.ts';
import { drawnFleet } from '../fleet/show.ts';
import { FIRE, standsOf } from '../parklife/stand.ts';
import type { Show, Shown, Stage } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import { drawnTrain } from '../railway/show.ts';
import { SOAKED } from '../screen/streams.ts';
import { strew, strewn } from '../toys/toy.ts';
import { bundle, drawPal, settlePal } from './drawn.ts';
import { follows, go } from './go.ts';
import { DIG, DOG, DUCK, FOX, KID, PARROT, RACCOON, kindOf, nameOf } from './kinds.ts';
import {
  ABOARD,
  GLADLY,
  GOING,
  GROUND,
  ROOTS,
  SHAKES,
  SHOULDER,
  lies,
  newLead,
  newMoment,
  put,
  type Lead,
  type Moment,
  type Spot,
} from './pal.ts';
import { ROOM, TALL, postsAt, scene } from './scenes.ts';
import { rideIn } from './seats.ts';
import { UNLIT, newOne, type One, type Pals } from './seen.ts';
import * as sounds from './sounds.ts';
import { BUTT, EACH, GLAD, HEEL, RIDE, STAY, WAIT, type Act } from './told.ts';
import { carNo, placeIn } from './train.ts';
import { begins, calls, chats, complains, turns, type Say } from './voices.ts';
import { looks, waits } from './waiting.ts';

/** The most boxes there are for them all, and shadows under them. */
const MOST = 5200;
const SHADES = 20;
/** How far off they are drawn, in metres, and within what they are drawn in full and in part. */
const SEEN = 95;
const FULL = 13;
const PART = 34;
/** The same for the scenes they wait in. */
const SCENES = 150;
const SCENE_FULL = 22;
const SCENE_PART = 60;
/** How far off anything it says is heard, one that waits calls out, and one with somebody speaks up. */
const HEARD = 80;
const CALLS = 62;
/** Within what whatever flies off one can be made out, it is heard to begin something, and it cares for a fire. */
const NEAR = 45;
const BEGINS = 50;
const WARMS = 60;
/** Ticks behind the server's last word that everybody else is drawn at, near enough. */
const LATE = 6;
/** Seconds that drops fly off one that shakes itself. */
const SPRAYS = 0.95;

/** Someone as they are drawn: more is known of them than where. */
type Person = Spot & { yaw?: number; crouch?: number | boolean };
type At = (id: number) => Spot | undefined;

export const showPals: Show = stage => new PalShow(stage);

class PalShow implements Shown {
  readonly is = 'pal';
  private readonly stage: Stage;
  private readonly boxes = new Boxes(MOST, lit(new MeshLambertMaterial()));
  private readonly shades = new Boxes(SHADES, contact());
  private latest: View | null = null;
  /** The world as the match has it now, and what is solid of their scenes in it. */
  private moment: Moment | null = null;
  private posts: Post[] = [];
  private all: One[] = [];
  /** What the server first said of them all, which stays as it is for a match. */
  private who: readonly number[] = [];
  /** The match's tick, near enough, seconds and frames that only go on, and seconds since they were last drawn. */
  private tick = 0;
  private time = 0;
  private frames = 0;
  private since = 0;
  /** What G would do (told.ts ToldOne), how often it has patted, and frames they have looked at their own. */
  private offered = 0;
  private pats = 0;
  private looked = 0;
  /** Where the camera is. */
  private readonly eye = { x: 0, y: 0, z: 0 };

  constructor(stage: Stage) {
    this.stage = stage;
    this.boxes.mesh.receiveShadow = true;
    stage.field.adopt(this.boxes);
    stage.field.adopt(this.shades);
  }

  // ---- What the server says
  view(next: View, own: Own) {
    const told = next.pals;
    this.offered = own.pal ?? 0;
    this.latest = next;
    if (!told) {
      this.all = [];
      return;
    }
    const out = next.tick - this.tick;
    this.tick += Math.abs(out) > 30 ? out : out * 0.12;
    const { who } = this;
    if (who !== told.who && (who.length !== told.who.length || who.some((n, i) => n !== told.who[i]))) this.meets(told);
    this.who = told.who;
    for (const o of this.all) this.hears(o, told);
  }
  private meets(told: Pals) {
    const floor = (x: number, z: number, y: number) => floorAt(this.moment!.world, x, z, y);
    this.all = Array.from({ length: told.who.length / EACH }, (_, n) => newOne(told, n, floor));
    this.posts = this.all.flatMap(o => postsAt(o.kind, o.x, o.y, o.z, o.yaw));
    if (this.moment) this.moment.others = this.all.map(o => o.pal);
  }
  private hears(o: One, told: Pals) {
    const act = told.acts[o.n];
    const by = told.with[o.n];
    if (by !== o.by) {
      o.by = by;
      o.lead = newLead();
    }
    if (act[0] !== o.act[0] || act[1] !== o.act[1]) this.changes(o, act);
    o.act = act;
    o.met = told.met[o.n];
    this.signs(o, told.signs[o.n * 2], told.signs[o.n * 2 + 1]);
    if (told.wets[o.n] !== o.wet) {
      o.wet = told.wets[o.n];
      if (o.wet) {
        this.fling(o, SOAKED, 14, 1.4, 1.3);
        complains(this.say, o);
      }
    }
  }
  private changes(o: One, act: Act) {
    const was = o.act[0];
    o.act = act;
    if (act[0] === GLAD && o.by === this.stage.myId && was === HEEL) this.pats++;
    turns(this.say, o, was);
  }
  /** It shows something, or no longer does (told.ts signs). */
  private signs(o: One, sign: number, signed: number) {
    if (signed !== o.signed) {
      o.signed = signed;
      if (o.kind === PARROT && sign) this.say(o, sounds.says(sign), 1, 1.1);
      if (o.kind === KID && sign) {
        this.say(o, sounds.bonk, 1.2);
        this.fling(o, '#fff1c9', 10, 1.3);
      }
      if (o.kind === RACCOON && !sign && o.sign) this.say(o, sounds.chitter, 0.7);
    }
    o.sign = sign;
  }

  // ---- Each frame
  frame(dt: number) {
    const world = this.stage.world();
    if (!this.latest || !world) return;
    this.moment ??= newMoment(
      world,
      this.all.map(o => o.pal),
    );
    this.moment.world = world;
    if (this.posts.length && strewn(world, 'pals') !== this.posts) strew(world, this.posts, 'pals');
    this.time += dt;
    this.since += dt;
    this.tick += dt / TICK;
    this.frames++;
  }
  draw(_now: number, _light: Light, at: At) {
    const { boxes, shades, latest, moment, eye } = this;
    boxes.begin();
    shades.begin();
    if (latest && moment && this.all.length) {
      const { cam } = this.stage.field;
      const zoom = Math.tan((cam.fov * Math.PI) / 360) / 0.754;
      eye.x = cam.position.x;
      eye.y = cam.position.y;
      eye.z = cam.position.z;
      moment.dt = Math.min(this.since, 0.1);
      moment.tide = this.stage.me()?.tide;
      this.since = 0;
      for (const o of this.all) this.goesOn(o, latest, moment, zoom, at);
      for (const o of this.all) this.drawScene(o, moment.dt, zoom);
    }
    boxes.end();
    shades.end();
  }
  private off({ x, y, z }: Spot): number {
    return Math.hypot(x - this.eye.x, y - this.eye.y, z - this.eye.z);
  }

  // ---- One of them
  /** Everything about one of them this frame. */
  private goesOn(o: One, view: View, moment: Moment, zoom: number, at: At) {
    const { pal, lead, about } = o;
    const { dt, world, tide } = moment;
    const person = o.by ? (at(o.by) as Person | undefined) : undefined;
    if (person) {
      const { x, y, z, crouch } = person;
      const yaw = o.by === this.stage.myId ? this.stage.yaw() : (person.yaw ?? 0);
      follows(lead, world, pal.kind, { x, y, z, yaw, crouch: Number(crouch) > 0.5 }, dt, tide);
    }
    const far = this.off(pal);
    const what = o.act[0];
    const by = what === WAIT || what === STAY ? nearest(view, pal, at) : null;
    const was = pal.place;
    const swam = pal.swims;
    const leapt = !!pal.leap;
    if (what === WAIT) this.waits(o, dt, by);
    else this.moves(o, view, moment, !!person, far, at);
    if (!pal.here) {
      o.was = GOING;
      return;
    }
    if (pal.doing !== o.was) {
      o.was = pal.doing;
      if (far < BEGINS) {
        if (pal.doing === SHAKES) o.drops = SPRAYS;
        begins(this.say, o);
      }
    }
    const paddles = !!person && o.kind === DUCK && lead.on && pal.swims;
    about.t = this.stage.now() + o.n * 2.7;
    about.far = far * zoom > PART * 1.3;
    about.joy = view.phase === 'over' || paddles ? 1 : 0.7;
    looks(o, this.time, person, by, moment.others);
    // From where it is now, which on its first frame is not where it was.
    if (this.off(pal) * Math.min(zoom, 1) < SEEN * 1.3) settlePal(o.drawn, pal, about, dt, o.look);
    speaks(o, dt);
    harks(o, dt);
    if (far <= NEAR) {
      this.scatters(o, dt);
      this.lands(o, dt, was, swam, leapt);
    }
    this.chats(o, dt, far);
    this.drawOne(o, zoom);
  }
  private waits(o: One, dt: number, by: Spot | null) {
    const { pal, home } = o;
    if (pal.act !== o.act) {
      put(pal, home.x, home.y, home.z, home.yaw);
      pal.damp = 0;
    }
    waits(o, this.time, dt, by);
  }
  private moves(o: One, view: View, moment: Moment, isDrawn: boolean, far: number, at: At) {
    const { pal, act, by, lead } = o;
    const what = act[0];
    moment.tick = this.tick - (by === this.stage.myId ? 0 : LATE);
    moment.act = act;
    moment.soaked = o.wet;
    moment.lead = isDrawn || by ? lead : null;
    moment.seat = what === RIDE ? seatIn(act) : null;
    moment.foe = what === BUTT ? (at(act[2]) ?? null) : null;
    moment.fire = far < WARMS ? fireBy(view, moment.world, lead) : null;
    go(pal, moment);
    o.sings = plays(view, by);
    if (what === HEEL && pal.doing !== GOING && !pal.leap && this.dances(o, view)) {
      if (pal.doing !== GLADLY) pal.since = 0;
      pal.doing = GLADLY;
      pal.since = (pal.since % 1.6) + moment.dt;
    }
  }
  /**
   * Everybody dances with whoever has won, or plays something, and a duck is never happier than when its person is
   * soaked.
   */
  private dances(o: One, view: View): boolean {
    return view.phase === 'over' || o.sings || (o.kind === DUCK && wetness(view, o.by) > 25);
  }
  private chats(o: One, dt: number, far: number) {
    if ((o.chat -= dt) >= 0) return;
    if (o.act[0] === WAIT) {
      o.chat = 4 + Math.random() * 6;
      if (far < CALLS) calls(this.say, o);
    } else if (far < NEAR) chats(this.say, o);
    else o.chat = 3;
  }
  /** True once every so many seconds. */
  private each(seconds: number, dt: number): boolean {
    return Math.floor(this.time / seconds) !== Math.floor((this.time - dt) / seconds);
  }
  /** Drops off a wet coat, and earth from under its paws. */
  private scatters(o: One, dt: number) {
    const { pal } = o;
    if (o.drops > 0) {
      o.drops -= dt;
      if (this.each(0.07, dt)) this.fling(o, SOAKED, 5, 2.1, 1.1);
    }
    if (pal.damp > 0.7 && pal.doing === GOING && this.each(0.35, dt)) this.fling(o, SOAKED, 1, 0.3, 0.6);
    const digs = (pal.doing === DIG || pal.doing === ROOTS) && pal.since > 0.6 && pal.since < 5;
    if (digs && this.each(0.17, dt)) {
      this.digs(o);
      if (this.each(0.7, dt)) this.say(o, sounds.digs, 0.5, 0);
    }
  }
  private digs({ pal }: One) {
    if (still()) return;
    const sin = Math.sin(pal.yaw);
    const cos = Math.cos(pal.yaw);
    const { terrain, w, d } = this.moment!.world;
    const earth = terrain.cap[Math.floor(pal.z + d / 2) * w + Math.floor(pal.x + w / 2)] || '#b99a6a';
    const at = [pal.x + sin * 0.1, pal.y + 0.06, pal.z + cos * 0.1];
    this.stage.burst(at, [sin * 0.9, 0.7, cos * 0.9], earth, 3, 0.7, false);
  }
  /**
   * Water where it goes in or comes out, its bell, its wings, and what it says of getting into something. `was`, `swam`
   * and `leapt` are how it was a frame ago.
   */
  private lands(o: One, dt: number, was: number, swam: boolean, leapt: boolean) {
    const { pal, kind } = o;
    const { splash } = this.stage;
    if (pal.swims !== swam && Math.abs(pal.speed) > 0.3)
      splash(pal.x, pal.y + (pal.kind.float ?? 0.2), pal.z, pal.swims ? 0.3 : 0.15);
    if (leapt && !pal.leap && pal.place === GROUND) {
      if (pal.swims) splash(pal.x, pal.y + 0.3, pal.z, 0.4);
      else if (kind === KID) this.say(o, sounds.tinkle, 0.5, 0);
    }
    if (kind === KID && pal.place === GROUND && pal.speed > 2 && this.each(0.31, dt))
      this.say(o, sounds.tinkle, 0.22, 0);
    if (kind === PARROT) {
      if (pal.doing === SHAKES && this.each(0.5, dt)) this.say(o, sounds.flutter, 0.3, 0);
      if ((pal.place === SHOULDER) !== (was === SHOULDER)) this.say(o, sounds.flutter, 0.4, 0);
    }
    if (kind === DOG && pal.place === ABOARD && was !== ABOARD) this.say(o, sounds.woof(2, 1.1), 0.8);
  }

  // ---- What is heard of one, and what flies off it
  private readonly say: Say = (o, sound, loud, talks = 0.4) => {
    const { pal } = o;
    const at = () => ({ x: pal.x, y: pal.y + pal.kind.hip * 1.5, z: pal.z });
    o.talks = talks;
    if (this.off(pal) >= HEARD) return;
    const { x, y, z } = at();
    this.stage.sound(sound, x, y, z, loud, { follow: at });
  };
  /** Drops of a colour, or whatever that is, thrown out from the middle of it, `up` as many times as high as its hips. */
  private fling({ pal }: One, colour: string, count: number, wide: number, up = 0.4) {
    if (still() || this.off(pal) >= NEAR) return;
    const at = [(pal.x + pal.hx) / 2, pal.y + pal.kind.hip * up, (pal.z + pal.hz) / 2];
    this.stage.burst(at, [0, 1, 0], colour, count, wide, false);
  }

  // ---- How it looks
  private drawOne(o: One, zoom: number) {
    const { pal } = o;
    const { field, myId } = this.stage;
    const [long, wide, tall] = pal.kind.size;
    const far = this.off(pal) * zoom;
    if (far > SEEN || !field.inView(pal.x, pal.y + tall / 2, pal.z, o.kind === DUCK ? 3 : 1)) return;
    // Not across the eyes of whoever it sits on.
    if (pal.place === SHOULDER && o.by === myId && this.isInside()) return;
    if (!o.isLit || (o.n + this.frames) % 10 === 0) {
      o.isLit = true;
      field.light(pal.x, pal.y + 0.4, pal.z, o.light);
    }
    this.boxes.light = o.light;
    o.style.far = detail(far, FULL, PART);
    o.style.brings = o.kind === RACCOON && o.sign ? bundle : undefined;
    o.style.bare = o.act[0] === WAIT && !o.met;
    drawPal(this.boxes.rig.reset().move(pal.x, pal.y, pal.z), o.drawn, pal, o.about, o.look, o.style);
    if (far < NEAR && pal.place === GROUND && !pal.leap && !pal.swims)
      this.shades.rig
        .reset()
        .move((pal.x + pal.hx) / 2, Math.min(pal.y, pal.hy) + 0.02, (pal.z + pal.hz) / 2)
        .ry(lies(pal))
        .box(wide * 1.3, 0.004, long * 0.95, '#000');
  }
  /** Whether you look out of your own eyes, rather than at yourself from behind. */
  private isInside(): boolean {
    const me = this.stage.me();
    const { x, y, z } = this.stage.field.cam.position;
    return !!me && Math.hypot(x - me.x, z - me.z) < 0.5 && y - me.y < 2.1;
  }
  private drawScene(o: One, dt: number, zoom: number) {
    const { field } = this.stage;
    o.done += clamp(o.met - o.done, -1, dt * 1.6);
    const far = this.off(o) * zoom;
    if (far > SCENES || !field.inView(o.x, o.y + TALL[o.kind] / 2, o.z, ROOM[o.kind] + 0.6)) return;
    if ((o.n + this.frames) % 30 === 0 || o.shine[0] === UNLIT) field.light(o.x, o.y + 1.4, o.z, o.shine);
    this.boxes.light = o.shine;
    const rig = this.boxes.rig.reset().move(o.x, o.y, o.z).ry(o.yaw);
    scene(rig, o.kind, o.n + (o.look >> 6), o.done, detail(far, SCENE_FULL, SCENE_PART), this.stage.now());
  }

  // ---- What G would do
  ask(): string | null {
    const o = this.all[Math.abs(this.offered) - 1];
    const me = this.stage.me();
    if (!o || !me) {
      this.looked = 0;
      return null;
    }
    if (this.offered > 0) return `${press()} to ${kindOf(o.look).kind}`;
    // Only while they stand and look at it, and until they know.
    if (this.pats > 1) return null;
    const off = Math.abs(angle(Math.atan2(me.x - o.pal.x, me.z - o.pal.z) - this.stage.yaw()));
    this.looked = off < 0.7 ? this.looked + 1 : 0;
    return this.looked > 30 ? `${press()} to ${o.pal.kind.pat} ${nameOf(o.look)}` : null;
  }
}
const press = () => forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' });

/** 0 within `full` metres, 1 within `part`, and 2 beyond that. */
function detail(far: number, full: number, part: number): number {
  if (far < full) return 0;
  return far < part ? 1 : 2;
}
/** The floor under a foot, from about that high. */
function floorAt(w: World, x: number, z: number, y: number): number {
  const hit = cast(w, x, y + 0.62, z, 0, -1, 0, 1.75);
  return hit && hit.dist > 1e-6 ? hit.y : y;
}

// ---- One of them, as time goes by
/** Its mouth is open for as long as it has something to say. */
function speaks(o: One, dt: number) {
  o.talks = Math.max(0, o.talks - dt);
  o.drawn.wee.says = o.talks > 0 ? 1 : 0;
  if (o.talks > 0) o.drawn.moves.mouth = Math.max(o.drawn.moves.mouth, 0.7);
}
/** A fox's ears go round to whatever it is that it hears. */
function harks(o: One, dt: number) {
  const { style } = o;
  if (o.kind !== FOX || !o.sign || o.act[0] === WAIT) {
    style.hark = null;
    return;
  }
  const to = angle(angle(((o.sign - 1) * Math.PI) / 8 + Math.PI) - o.pal.yaw);
  style.hark = style.hark === null ? to : style.hark + angle(to - style.hark) * Math.min(1, dt * 9);
}

// ---- What is about them
/** Where its place is in whatever carries its person, as that is drawn. */
function seatIn([, , ride, n]: Act): Moment['seat'] {
  const ship = drawnFleet.all[ride];
  if (ship) return rideIn(ship, CRAFT.indexOf(ship.kind), n);
  return placeIn(drawnTrain.cars[carNo(ride)], carNo(ride), n);
}
/** The nearest person to one, near enough for it to care. */
function nearest({ players }: View, { x, y, z }: Spot, at: At): Spot | null {
  let best: Spot | null = null;
  let near = 8;
  for (const p of players) {
    const spot = at(p.id);
    if (!spot || !(p.f & 1) || Math.abs(spot.y - y) > 5) continue;
    const d = Math.hypot(spot.x - x, spot.z - z);
    if (d < near) {
      near = d;
      best = spot;
    }
  }
  return best;
}
/** A fire that is lit, close by whoever that is, once they stand still. */
function fireBy({ lit }: View, w: World, lead: Lead): Spot | null {
  if (!lit?.length || lead.speed > 1) return null;
  const stands = standsOf(w);
  for (let i = 0; i < lit.length; i += FIRE) {
    const fire = stands[lit[i]];
    if (fire && Math.abs(fire.x - lead.x) < 6 && Math.abs(fire.z - lead.z) < 6 && Math.abs(fire.y - lead.y) < 2)
      return fire;
  }
  return null;
}
/** Whether they are at an instrument. */
function plays({ band }: View, id: number): boolean {
  for (let i = 0; i < band.plays.length; i += PLAYS) {
    if (band.plays[i] === id) return true;
  }
  return false;
}
/** How wet they are, in hundredths. */
function wetness({ soaks }: View, id: number): number {
  for (let i = 0; i < soaks.length; i += 2) {
    if (soaks[i] === id) return soaks[i + 1];
  }
  return 0;
}

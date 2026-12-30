// The browser's side of the people who live on the island: where each has got to and what they look like there, what
// stands about them, what they say, and what you have said you will do for one of them.
import { forDevice } from '../../../kit/input/device.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { BALL_R } from '../../../engine/numbers.ts';
import type { Post } from '../../../engine/world.ts';
import { KINDS, NAMES, kindOf } from '../gear.ts';
import type { Mine, Show, Shown, Spot, Stage } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import type { Pin } from '../screen/minimap.ts';
import { SOAKED } from '../screen/streams.ts';
import { today } from '../skies/today.ts';
import { fieldOf, strew, strewn } from '../toys/toy.ts';
import { GONE, NAP, WORK } from './act.ts';
import { PITCHED, WANTS, drawHome, drawLost } from './belongings.ts';
import { Bubble } from './bubble.ts';
import { TURN } from './doll.ts';
import { Drawing } from './drawing.ts';
import { CARRY, FETCH, POINT, POSE, SPLAT, type Favour } from './favours.ts';
import { drawFigures, drawMark } from './figures.ts';
import { open } from './ground.ts';
import { meets } from './hits.ts';
import { lumpsOf, strikes } from './lumps.ts';
import { moves, ownTime, type Weather } from './moving.ts';
import { Noises } from './noises.ts';
import { drawParting } from './partings.ts';
import { favourOf, hasFlown, isAsleep, isSulking, newOne, type One } from './seen.ts';
import { agreed, thanked } from './sounds.ts';
import { isWorn, thing } from './things.ts';
import { DONE, OVER, SWAPS, TODO, WARE, WHO, type Told, type ToldOne } from './told.ts';
import { chartOf } from '../chart.ts';
import { placeOf, saying } from './words.ts';
import './style.css';

type Folk = NonNullable<Told['folk']>;
/**
 * Ticks ahead of the last word from the server that they are drawn at. What it decides starts later than that
 * (village.ts REACT), so nobody is ever seen to change their mind.
 */
const AHEAD = 3;
/** How far off somebody is drawn, in metres, and how much further off all that is theirs may still be in sight. */
const SEEN = 230;
const ABOUT = 170;
/** How near somebody has to be to see what they say. */
const READS = 5;
/** How far off a fight is no time to read, and for how many seconds after. */
const FIGHT = 18;
const CALM = 2.6;

export const showFolk: Show = stage => new FolkShow(stage);

class FolkShow implements Shown {
  readonly is = 'folk';
  private readonly stage: Stage;
  private readonly weather: Weather = { hour: 'day', rain: 0, cold: false };
  private readonly clock = { time: 0, now: 0 };
  private readonly drawing: Drawing;
  private readonly bubble: Bubble;
  private readonly noises: Noises;
  private latest: View | null = null;
  private all: One[] = [];
  /** What was last told of them (told.ts), to know what of it is new. */
  private who: readonly number[] | null = null;
  private wares: readonly number[] | null = null;
  private says: readonly number[] | null = null;
  /** The match's tick, near enough, and seconds since they were last drawn. */
  private tick = 0;
  private since = 0;
  /** What you are to do for one of them, whom G is for, and when there was last a fight about you. */
  private errand: ToldOne['errand'] | null = null;
  private talk: number | undefined;
  private fought = -CALM;
  private isOver = false;
  /** What of theirs is in the way, and what it was worked out for: whoever is about, and how many balloons have gone. */
  private litter: readonly Post[] = [];
  private littered: readonly number[] | null = null;
  private flown = 0;

  constructor(stage: Stage) {
    this.stage = stage;
    this.drawing = new Drawing(stage, this.weather);
    this.bubble = new Bubble(stage);
    this.noises = new Noises(stage);
  }

  // ---- What the server says
  view(next: View, own: Own) {
    const told = next.folk;
    this.latest = next;
    this.isOver = next.phase === 'over';
    if (!told) return;
    const { who } = this;
    if (told.who !== who && (!who || who.length !== told.who.length || told.who.some((n, i) => n !== who[i])))
      this.meets(told, next.tick);
    this.who = told.who;
    const out = next.tick - this.tick;
    this.tick += Math.abs(out) > 30 ? out : out * 0.12;
    this.looksUp(next);
    if (this.wares !== told.wares) this.learns(told.wares);
    this.all.forEach((o, i) => this.changes(o, told, i));
    if (this.says !== told.says) this.hears(told.says, next.tick);
    this.sets(own.errand ?? null);
    this.talk = own.talk;
    if (next.events.some(e => this.isFight(e))) this.fought = this.clock.time;
  }
  /** Whoever is about in a new match. */
  private meets(told: Folk, tick: number) {
    const world = this.stage.world();
    const brush = { paint: () => SOAKED, glow: this.drawing.glow };
    this.tick = tick;
    this.wares = this.says = null;
    this.all = Array.from({ length: told.who.length / WHO }, (_, i) => newOne(told, i, tick, world, brush));
  }
  private looksUp(next: View) {
    const day = today(next);
    if (!day) return;
    this.weather.hour = day.hour;
    this.weather.rain = day.rain;
    this.weather.cold = day.season === 'winter' || day.snow > 0.15;
  }
  private learns(wares: readonly number[]) {
    this.wares = wares;
    this.all.forEach(({ ware }, i) => {
      const n = i * WARE;
      ware.favour = wares[n];
      ware.kind = wares[n + 1];
      ware.x = wares[n + 2] / 10;
      ware.y = wares[n + 3] / 10;
      ware.z = wares[n + 4] / 10;
      ware.on = wares[n + 5];
      ware.has = wares[n + 6];
    });
  }
  private changes(o: One, { acts, coats }: Folk, i: number) {
    if (o.act !== acts[i]) {
      o.was = o.act;
      o.act = acts[i];
      this.noises.begins(o, o.act[0]);
    }
    if (o.coat !== coats[i]) {
      if (coats[i].length > o.coat.length) o.hurt = this.clock.time;
      o.coat = coats[i];
    }
  }
  private hears(says: readonly number[], tick: number) {
    const who = this.all.map(o => o.who);
    this.says = says;
    this.all.forEach((o, i) => {
      const line = says[i * 2];
      const at = says[i * 2 + 1];
      if (at === o.tick) return;
      o.tick = at;
      if (tick - at >= 1.5 / TICK) return;
      o.words = saying(o.who, line, o.ware, o.at, who, this.toyName, chartOf(this.stage.world()).places);
      o.spoke = this.clock.time;
      o.stays = Math.min(7, 2.3 + o.words.length * 0.05);
      this.noises.says(o, o.words, Math.floor(line / 64));
    });
  }
  private readonly toyName = (i: number): string => {
    const world = this.stage.world();
    return (world && fieldOf(world)?.toys[i]?.k.name) ?? 'thing';
  };
  /** Something of yours to do has got further. */
  private sets(now: ToldOne['errand'] | null) {
    const was = this.errand;
    this.errand = now;
    if (!now || (was && was[0] === now[0] && was[1] === now[1])) return;
    const [i, stage] = now;
    if (!this.all[i]) return;
    if (stage === TODO || stage === DONE) this.stage.tell(agreed, 0, 0.7);
    else if (stage === OVER) this.stage.tell(thanked, 0, 0.8);
  }
  /** Paint that flies near you and isn't yours is no time for reading. */
  private isFight(e: View['events'][number]): boolean {
    if (e.e === 'reload' || e.e === 'back' || e.e === 'gone') return false;
    const { myId } = this.stage;
    const by = 'by' in e ? e.by : undefined;
    if ('on' in e && (e.on === myId || ('by' in e && by === myId))) return true;
    const me = this.stage.me();
    return (
      !!me && 'at' in e && !!e.at && 'by' in e && by !== myId && Math.hypot(e.at[0] - me.x, e.at[2] - me.z) < FIGHT
    );
  }

  // ---- Each frame
  frame(dt: number) {
    const { clock, all } = this;
    const world = this.stage.world();
    if (!this.latest?.folk || !world) return;
    clock.time += dt;
    clock.now = this.stage.now();
    this.since += dt;
    this.tick += dt / TICK;
    this.drawing.frames++;
    this.litters();
    if (strewn(world, 'folk') !== this.litter) strew(world, this.litter);
    for (const o of all) {
      moves(o, this.tick + AHEAD, dt, world, clock, this.weather);
      this.noises.goesOn(o, dt);
    }
    this.noises.band(all, clock.time);
  }
  private litters() {
    const { all, who } = this;
    const flown = all.reduce((n, o) => n + +hasFlown(o), 0);
    if (this.littered === who && this.flown === flown) return;
    this.littered = who;
    this.flown = flown;
    this.litter = lumpsOf(who!, this.drawing.isNight, i => hasFlown(all[i]));
  }
  draw(_now: number, _light: Light, at: (id: number) => Spot | undefined) {
    const { drawing, clock } = this;
    drawing.view = this.latest;
    drawing.at = at;
    drawing.dt = this.since;
    drawing.time = clock.time;
    drawing.begin();
    if (this.latest?.folk) {
      for (let i = 0; i < this.all.length; i++) {
        this.drawOne(this.all[i], i);
        drawLost(drawing, this.all[i], this.errand?.[0] === i && this.errand[1] === TODO);
      }
    }
    drawing.end();
    this.since = 0;
    this.bubble.show(this.speaker(), clock.time);
  }
  private drawOne(o: One, i: number) {
    const { drawing, stage } = this;
    const far = drawing.farTo(o.at);
    const home = drawing.farTo(o.work);
    if (Math.min(far, home) > SEEN + ABOUT) return;
    this.lights(o, i);
    this.setsOut(o);
    if (home < PITCHED) drawHome(drawing, o, home);
    drawParting(drawing, o);
    if (o.bodies[0].pose.act === GONE || far > SEEN) return;
    drawFigures(drawing, o, far);
    // Unless you are on something already or they are busy talking.
    const me = stage.me();
    if (!this.errand && this.bubble.speaker !== o && me && !me.air) drawMark(drawing, o, far);
  }
  /** The light on one of them and whether they are under a roof, looked at now and then. */
  private lights(o: One, i: number) {
    const { drawing, stage } = this;
    const { at } = o;
    if (drawing.time - o.lit > 0.5 && (i + drawing.frames) % 7 === 0) {
      const world = stage.world();
      o.lit = drawing.time;
      stage.field.light(at.x, at.y + 1.1, at.z, o.light);
      if (world) o.bare = o.bodies[0].pose.act === NAP || open(world, at, 30, 0.1);
    }
    drawing.lights(o.light);
  }
  /** How what is theirs is to be drawn (props/setting.ts). */
  private setsOut(o: One) {
    const { drawing } = this;
    const { setting, at, work } = o;
    const { act, j } = o.bodies[0].pose;
    const favour = favourOf(o);
    setting.busy = act === WORK && at.rest > 0 && Math.abs(at.x - work.x) + Math.abs(at.z - work.z) < 0.7;
    setting.t = ownTime(o, drawing.now);
    setting.dark = drawing.isNight;
    setting.less = favour?.sort === FETCH ? favour.thing! : '';
    if (setting.busy) setting.turn += (j[TURN] - setting.turn) * (1 - Math.exp(-drawing.dt * 5));
  }
  /** One of them at a time, the nearest of those still speaking. */
  private speaker(): One | null {
    const { time } = this.clock;
    const me = this.stage.me();
    if (time - this.fought <= CALM || this.drawing.zoom <= 0.75 || this.isOver || !me) return null;
    let best: One | null = null;
    let near = READS;
    for (const o of this.all) {
      if (!o.words || time - o.spoke >= o.stays) continue;
      const far = Math.hypot(o.at.x - me.x, o.at.y - me.y, o.at.z - me.z);
      if (far < near) {
        near = far;
        best = o;
      }
    }
    return best;
  }
  /** What somebody is bringing back to one of them, on their head or in their hand. */
  wear(id: number, rig: Rig) {
    for (const o of this.all) {
      const brought = o.ware.has === id && favourOf(o)?.thing;
      if (!brought) continue;
      if (isWorn(brought)) rig.move(0, 2.02, 0);
      else rig.move(0.1, 1.15, 0.36).rz(1.1);
      thing(rig.scale(brought === 'scout' || brought === 'hen' ? 0.95 : 0.9), brought, o.who, this.stage.now());
      return;
    }
  }

  // ---- What you can do about one of them
  /** The server says whom G is for, so that what is said is what it does. */
  ask(): string | null {
    const o = this.talk === undefined || this.isOver || !isOnFoot(this.stage.me()) ? undefined : this.all[this.talk];
    if (!o) return null;
    return `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} ${this.would(o)}`;
  }
  /** What that would do, in a few words. */
  private would(o: One): string {
    const { ware } = o;
    const { short } = o.person;
    const me = this.stage.me();
    if (isAsleep(o)) return `to wake ${short}`;
    if (isSulking(o)) return `to say sorry to ${short}`;
    if (this.isFor(o) && favourOf(o)?.sort === POINT)
      return `while you look towards ${placeOf(ware.on, chartOf(this.stage.world()).places)}`;
    if (ware.favour === SWAPS && ware.kind >= 0 && me?.bag && me.bag.length > 1) {
      const mine = kindOf(me);
      const theirs = KINDS[ware.kind];
      return `to swap your ${NAMES[mine]} for ${mine === theirs ? 'theirs' : `the ${NAMES[theirs]}`}`;
    }
    return `to talk to ${short}`;
  }
  /** Whether you have still to do what that one asked. */
  private isFor(o: One): boolean {
    return !!this.errand && this.errand[1] === TODO && this.all[this.errand[0]] === o;
  }
  pins(): Pin[] {
    if (!this.errand || this.errand[1] >= OVER) return [];
    const o = this.all[this.errand[0]];
    const favour = o && favourOf(o);
    if (!favour) return [];
    if (this.errand[1] === DONE || favour.sort === POSE) {
      // Whoever asked, or whoever something is to be taken to.
      const { at, person } = favour.sort === CARRY ? (this.all[o.ware.on] ?? o) : o;
      return [{ x: at.x, z: at.z, c: WANTS, kind: 'spot', name: person.short.replace(/^the /, '') }];
    }
    return [{ x: o.ware.x, z: o.ware.z, c: WANTS, kind: 'spot', name: this.lookedFor(o, favour) }];
  }
  private lookedFor({ ware }: One, { sort, thing: lost }: Favour): string | undefined {
    if (sort === FETCH) return `the ${lost}`;
    return sort === SPLAT ? `the ${this.toyName(ware.on)}` : undefined;
  }

  // ---- What a ball meets
  blocks(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null {
    return meets(this.all, strikes(this.litter, BALL_R, ox, oy, oz, dx, dy, dz), ox, oy, oz, dx, dy, dz);
  }
  soft([x, y, z]: readonly number[]): boolean {
    return this.all.some(
      ({ act, at, crew }) =>
        act[0] !== GONE &&
        Math.abs(y - at.y - 1) < 2.2 &&
        (Math.hypot(at.x - x, at.z - z) < 1.1 || crew.some(q => Math.hypot(q.x - x, q.z - z) < 1)),
    );
  }
}
const isOnFoot = (m: Mine | null) => !!m && !m.aboard && !m.air && !m.drive && !m.seat && !m.rail && !m.ride;

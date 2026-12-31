// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import * as rules from './rules.ts';
import { gate } from './rally.ts';
import { LapBook } from './splits.ts';
import * as land from './land.ts';
import * as physics from './physics.ts';
import * as sounds from './sound/sounds.ts';
import { Aloft } from './flying/aloft.ts';
import { Pilot } from './flying/pilot.ts';
import { Steer } from './flying/steer.ts';
import { Happenings } from './happenings.ts';
import { Hud } from './hud/hud.ts';
import { HIDE, Pour, Whisks } from './line/airborne.ts';
import { Colors } from './line/colors.ts';
import { Pins } from './line/pins.ts';
import { Moments } from './marks/moments.ts';
import { take, type Readying } from './scene/ready.ts';
import type { World } from './scene/scene.ts';
import { Ears } from './sound/ears.ts';
import { Engine } from './sound/engine.ts';
import { Passing } from './sound/passing.ts';
import { Speaker } from './sound/speaker.ts';
import { Lap } from './watching/lap.ts';
import { Viewer } from './watching/viewer.ts';
import { padReader } from '../../shared/client/pad.ts';
import { replaying } from '../../shared/client/replay.ts';
import { still } from '../../kit/canvas/motion.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { clamp } from '../../kit/math.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el } from '../../kit/ui/dom.ts';

export { drop, prepare } from './scene/ready.ts';

type Ctx = Context<rules.Settings, rules.Input>;
type Say = (words: string | null, part?: number) => void;
const WASHING = 'Hanging out the washing…';
/** How long it is got ready for at a time, in milliseconds, before the page has a turn. */
const SLICE = 24;
/** The last seconds of a match, which are counted. */
const COUNTED = 10;
/** Seconds before the start at which your engine is heard to catch, and is running. */
const CATCHES = 2.75;
const RUNS = 1.35;
/** The stick goes to the server in this many steps each way. */
const STEPS = 64;
const step = (v: number) => Math.round(v * STEPS) / STEPS;

/** Gets it ready a slice at a time, so the page stays alive. False if the game was left meanwhile. */
async function finish(job: Readying, signal: AbortSignal, say: Say) {
  while (!job.run(SLICE)) {
    say(WASHING, job.at);
    await new Promise(resolve => setTimeout(resolve));
    if (signal.aborted) return false;
  }
  return true;
}

export async function flight(ctx: Ctx, say: Say): Promise<Screen<rules.View, rules.Own> | null> {
  const job = take();
  const { world } = job;
  ctx.signal.addEventListener('abort', () => world.dispose());
  world.told = lost => say(lost ? 'The graphics stopped. Waiting for them to come back…' : null);
  say(WASHING, job.at);
  sounds.rehearse();
  if (!(await finish(job, ctx.signal, say))) return null;
  return new Flight(ctx, world, () => say(null));
}

class Flight implements Screen<rules.View, rules.Own> {
  private ctx: Ctx;
  private world: World;
  private box: HTMLElement;
  /** Says that the first frame has been drawn. */
  private shown: () => void;
  private pegs: land.Peg[];
  private sky: Aloft;
  private pilot: Pilot;
  private steer: Steer;
  private viewer: Viewer;
  private colors: Colors;
  private moments: Moments;
  private whisks: Whisks;
  private pour: Pour;
  private pins: Pins;
  private hud: Hud;
  private speaker: Speaker;
  private engine: Engine;
  private ears: Ears;
  private passing: Passing;
  private pads = padReader();
  private lap: Lap | null = null;
  private times?: LapBook;
  /** The second that was last counted down to. */
  private counted = 0;
  private ready = false;
  /** Our engine has been heard to start. */
  private started = false;

  constructor(ctx: Ctx, world: World, shown: () => void) {
    const { myId, signal, spectating } = ctx;
    const { canvas } = world;
    this.ctx = ctx;
    this.world = world;
    if (!spectating && ctx.settings.mode === rules.RALLY) this.times = new LapBook();
    this.shown = shown;
    this.box = el('div', 'hd-box', canvas);
    ctx.stage.append(this.box);
    this.engine = new Engine(signal);
    this.ears = new Ears(signal, this.engine);
    this.pegs = land.pegs();
    this.colors = new Colors();
    this.moments = new Moments(world);
    this.sky = new Aloft(spectating ? null : myId, {
      happened: (e, was, held) => happenings.answer(e, was, held),
      renamed: (from, to) => {
        for (const keeper of [this.colors, this.moments, world.planes, world.washing]) keeper.renamed(from, to);
      },
      gone: id => this.moments.gone(id),
    });
    this.viewer = new Viewer(world.cam, this.sky, world.wreck, spectating ? null : myId);
    const cam = this.viewer.eye.at;
    this.speaker = new Speaker(cam, () => this.sky.shown!.clock);
    this.passing = new Passing(this.speaker);
    this.whisks = new Whisks(cam, world.washing, this.colors);
    this.pour = new Pour(cam, world.washing, this.colors);
    this.pins = new Pins(world.washing, this.moments, this.speaker);
    this.pilot = new Pilot(myId, this.sky, this.pins, this.speaker, at => happenings.wreck(myId, at));
    this.steer = new Steer(ctx, canvas, this.box, {
      flying: () => !spectating && !!this.sky.shown && this.sky.shown.phase !== 'over',
      changed: words => this.hud.say(words),
      look: (x, y) => this.viewer.eye.glance.turn(x, y),
    });
    const who = (id: number) => this.who(id);
    this.hud = new Hud(ctx, {
      canvas,
      cam: world.cam,
      eye: cam,
      steer: this.steer,
      who,
      worn: (id, i, kind) => this.colors.worn(id, i, kind),
    });
    const happenings = new Happenings({ ...this.parts(), me: myId, who, feed: words => ctx.feed(words) });
    world.wreck.landed = (piece, hard, at) => this.speaker.from(at, vol => sounds.clatter(piece, hard, vol), 160);
    if (spectating) this.viewer.listen(canvas, signal);
    this.openToScripts();
  }
  private parts() {
    const { sky, pilot, viewer, colors, moments, whisks, pour, pins, hud, speaker } = this;
    return { sky, pilot, viewer, colors, moments, whisks, pour, pins, hud, speaker };
  }
  /** For measuring and looking from outside (scripts/hung-out-visit.ts). */
  private openToScripts() {
    const { eye } = this.viewer;
    (globalThis as { hungOutToDry?: unknown }).hungOutToDry = {
      sky: this.sky,
      cam: eye.at,
      stats: () => this.world.stats(),
      from: (at: number[] | null) => {
        eye.from = at;
      },
    };
  }
  /** What somebody is called, even if they have left. */
  private who(id: number) {
    if (isRobot(id)) return robotName(rules.NAMES, id);
    const player = this.ctx.players().find(p => p.id === id);
    return player ? player.name : this.sky.shown?.deeds?.find(d => d.id === id)?.name || 'Someone';
  }
  private plane(id: number) {
    return this.sky.shown!.players.find(p => p.id === id);
  }

  // ---- whenever a view comes ----
  view(view: rules.View, own: rules.Own) {
    const { sky, viewer, steer } = this;
    const was = sky.shown?.phase;
    const { life } = sky.ahead;
    this.pilot.own = own;
    sky.view(view, own, performance.now() / 1000);
    const shown = sky.shown!;
    if (own.life !== life && own.me) {
      this.pins.forget();
      viewer.eye.cut();
      if (life) this.speaker.tell(sounds.back);
    }
    this.colors.settle(shown.players, sky.loose);
    this.whisks.settle(shown.players);
    this.countDown(shown);
    const going = shown.phase === 'play';
    if (was === 'ready' && going) this.go(true);
    else if (!going || shown.left < this.ctx.settings.minutes * 60 - 1) this.go(false);
    const { watched, auto } = viewer;
    if (this.times) {
      const mine = view.players.find(p => p.id === this.ctx.myId);
      if (mine?.rally) this.times.read(mine.score, mine.rally, own.assisted);
    }
    this.hud.view(shown, { id: watched, what: `Watching ${this.who(watched)}`, auto }, this.times?.line(view.time));
    steer.show(going);
    if (shown.phase !== was) steer.offer();
  }
  private countDown({ phase, left }: rules.View) {
    const second = Math.ceil(left);
    const counts = phase === 'ready' || (phase === 'play' && second <= COUNTED);
    if (counts && second !== this.counted) this.speaker.tell(sounds.tick);
    this.counted = second;
  }
  /** It is larger than whatever else the page says there (style.css). */
  private go(on: boolean) {
    this.ctx.banner(on ? 'Go!' : '');
    this.ctx.stage.toggleAttribute('data-go', on);
  }
  /** Back on a new connection to the same match. */
  rejoined() {
    this.sky.rejoined();
  }

  // ---- every tick ----
  tick() {
    const { sky, pilot, steer } = this;
    const { controls, fired } = steer.read();
    if (fired && !sky.shown?.rally && !pilot.own.pins && pilot.own.me) this.speaker.tell(sounds.empty);
    if (this.ctx.spectating) {
      this.choose();
      return;
    }
    if (sky.shown?.phase !== 'play') return;
    // Holding Retry through the countdown must not send a second request on takeoff.
    if (sky.shown.rally) controls.fire = fired;
    const sent = sky.tick({ ...controls, x: step(controls.x), y: step(controls.y) });
    this.ctx.send({ ...sent, at: Math.round(sky.moment * 100) });
    this.whisks.settle(sky.shown.players);
    // Whoever steers with the mouse comes back flying straight, not the way that they crashed.
    if (!pilot.tick(controls)) steer.center();
  }
  /** Someone looking on, with a controller. */
  private choose() {
    const pad = this.pads();
    if (pad?.hit('right', 'RB')) this.viewer.cycle(1);
    else if (pad?.hit('left', 'LB')) this.viewer.cycle(-1);
    else if (pad?.hit('A')) this.viewer.free();
  }

  // ---- every frame ----
  frame(now: number, dt: number, part: number) {
    const { sky, pilot, viewer, world, ctx } = this;
    if (!sky.shown || ctx.signal.aborted) return;
    const { clientWidth: width, clientHeight: height } = this.box;
    this.place(now, dt, part);
    viewer.eye.glance.held = this.steer.looking;
    viewer.look(now, dt, pilot.boosting, this.lap);
    this.paint(now, dt);
    world.render(dt, width, height);
    this.hud.frame(width, height, {
      snap: sky.shown,
      all: sky.all,
      watched: viewer.watched,
      apart: ctx.spectating && viewer.atHoop,
      me: sky.ahead.me,
      own: pilot.own,
    });
    this.hear(sky.shown, dt);
    if (!this.ready) {
      this.ready = true;
      this.shown();
    }
  }
  /** Puts everyone where they are now. */
  private place(now: number, dt: number, part: number) {
    const { sky } = this;
    const over = sky.shown!.phase === 'over';
    sky.frame(performance.now() / 1000, dt, part, !over);
    this.colors.settle(sky.shown!.players, sky.loose);
    if (!over) {
      this.moor(now);
      return;
    }
    if (!this.lap) {
      const { world, moments, speaker } = this;
      this.lap = new Lap({ world, moments, speaker, sky }, sky.shown!, !this.ready);
      this.pilot.coast();
    }
    this.lap.frame(dt);
  }
  /** Until the start they hold their places in the row like boats at a mooring, and are back in them by then. */
  private moor(now: number) {
    const { sky } = this;
    const bob = still() ? 0 : clamp((sky.untilStart - 0.25) * 1.6, 0, 1);
    if (!bob) return;
    for (const { id } of sky.shown!.players) {
      const plane = sky.drawn(id);
      plane.y += Math.sin(now * 1.9 + id * 2.1) * 0.55 * bob;
      plane.x += Math.sin(now * 1.1 + id) * 0.5 * bob;
      plane.w = Math.sin(now * 1.4 + id * 1.7) * 0.16 * bob;
      plane.pitch = Math.cos(now * 1.9 + id * 2.1) * 0.05 * bob;
    }
  }
  private paint(now: number, dt: number) {
    const { sky, world, moments, whisks, pour, pins } = this;
    const { washing } = world;
    const shown = sky.shown!;
    const parade = this.lap?.begun ? this.lap : null;
    // Things go where they are going, but nothing whirls for whoever would rather it didn't.
    const spin = still() ? 0 : 1;
    world.begin();
    whisks.age(dt);
    for (const p of shown.players) this.paintPlane(p, parade, dt, spin);
    for (let i = 0; i < this.pegs.length; i++) {
      if (rules.hung(shown.pegs, i)) washing.peg(i, now, dt);
    }
    if (!parade) {
      for (const piece of sky.loose) washing.drop(piece, sky.fall(piece), this.colors.dropped(piece));
    }
    pour.draw(now, dt, sky.all, spin);
    pins.draw(now, dt, sky.all, spin);
    if (!parade) this.paintHoop(shown, now, dt);
    moments.update(dt);
  }
  private paintPlane(p: rules.Plane, parade: Lap | null, dt: number, spin: number) {
    const { world, viewer, whisks } = this;
    const plane = this.sky.drawn(p.id);
    if (!plane.on) return;
    const ours = p.id === viewer.watched && !parade;
    const fast = !!(plane.flags & rules.BOOSTING) || (ours && !this.ctx.spectating && this.pilot.boosting);
    const kinds = parade ? parade.line(p.id) : p.kinds;
    world.wreck.gone(p.id);
    world.planes.put(p, plane, physics.lean(plane), fast, dt);
    this.moments.fly(p.id, plane, dt, fast, ours && viewer.chased);
    const hide = ours || parade ? HIDE : null;
    world.washing.trail(p.id, plane, kinds, { hide, fast, worn: whisks.dress }, dt);
    whisks.draw(p.id, plane, kinds, spin);
  }
  private paintHoop({ hoop, rally }: rules.View, now: number, dt: number) {
    if (rally) {
      const score = this.plane(this.viewer.watched)?.score ?? 0;
      const at = gate(score);
      this.world.hoops.put({ at, next: gate(score + 1), left: rules.STAY, wanted: true, racing: true }, now, dt);
      if (!replaying()) this.moments.lather(at, 5, dt);
      return;
    }
    const at = land.spots()[hoop.at];
    const leaving = hoop.left < rules.WARN;
    const wanted = (this.plane(this.viewer.watched)?.kinds.length ?? 0) > 0;
    this.world.hoops.put({ at, next: leaving ? land.spots()[hoop.next] : null, left: hoop.left, wanted }, now, dt);
    if (replaying()) return;
    const idle = wanted ? 5 : 0;
    this.moments.lather(at, leaving ? 5 + (rules.WARN - hoop.left) * 1.6 : idle, dt);
  }
  /** The engine, everything there is round about, and whatever goes by. */
  private hear(shown: rules.View, dt: number) {
    const { sky, viewer, pilot, engine, ctx } = this;
    const { watched, atHoop } = viewer;
    const cam = viewer.eye.at;
    const plane = sky.all.get(watched);
    const idle = shown.phase === 'ready';
    if (idle && !this.started && !ctx.spectating && sky.untilStart < CATCHES) {
      this.started = true;
      this.speaker.tell(sounds.start);
    }
    const runs = shown.phase === 'play' || (idle && sky.untilStart < RUNS);
    engine.set({
      v: plane?.on && !atHoop && runs ? plane.v / physics.CRUISE : 0,
      boost: pilot.boosting || !!((plane?.flags ?? 0) & rules.BOOSTING),
      many: this.plane(watched)?.kinds.length ?? 0,
      idle,
    });
    this.ears.frame(dt, cam, shown, sky.all, atHoop || shown.phase === 'over' ? 0 : watched, watched);
    this.passing.frame(cam, shown.players, sky.all, watched);
    this.pins.whizz(cam, ctx.myId);
  }
}

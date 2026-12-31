// A match on screen: puts its parts together, and has them do their work in turn. Each does one thing, and reaches the
// others through here.
import { Between } from '../../../kit/net/between.ts';
import { Field } from '../../../engine/scene.ts';
import { Spray } from '../../../engine/spray.ts';
import { Bells } from '../../../engine/screen/bells.ts';
import { Bodies } from '../../../engine/screen/bodies.ts';
import { CLIMBING, CROUCHED, GROUNDED } from '../../../engine/match/states.ts';
import { Countdown } from '../../../engine/screen/countdown.ts';
import { Ears } from '../../../engine/screen/ears.ts';
import { Eyes } from '../../../engine/screen/eyes.ts';
import { Feel } from '../../../engine/screen/feel.ts';
import type { Say } from '../../../engine/screen/open.ts';
import { AIR } from '../../../engine/screen/lights.ts';
import { Match } from '../../../engine/screen/match.ts';
import { NameTags } from '../../../engine/screen/name-tags.ts';
import { Onlooker } from '../../../engine/screen/onlooker.ts';
import { blurOf } from '../../../engine/screen/options.ts';
import { Rails } from '../../../engine/screen/rails.ts';
import { Settling } from '../../../engine/screen/settling.ts';
import { Shoulder } from '../../../engine/screen/shoulder.ts';
import { Spectator } from '../../../engine/screen/spectator.ts';
import { Board, Box, attachProbe, newCanvas, touchZone, touchZones } from '../../../engine/screen/stage.ts';
import { Struggle } from '../../../engine/screen/struggle.ts';
import { hearVoices } from '../../../engine/screen/voices.ts';
import type { World } from '../../../engine/world.ts';
import * as probe from '../../../shared/client/probe.ts';
import { replay } from '../../../shared/client/replay.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Context } from '../../../kit/game.ts';
import { device } from '../../../kit/input/device.ts';
import { lerp } from '../../../kit/math.ts';
import { captureScene } from '../capture-scene.ts';
import { HAND_BOXES } from '../guns.ts';
import { Hud } from '../hud.ts';
import { Input } from '../input.ts';
import { lighting } from '../lighting.ts';
import { colorOf } from '../look.ts';
import { daylightUrl } from '../maps/daylight.ts';
import { songOf } from '../music.ts';
import { swingOf } from '../physics.ts';
import { Predictor } from '../predict.ts';
import { GLARE, GUN_BITS, GUN_GLARE, LIT, RESPAWNING, SLOSHING, UNARMED, gunBits, gunOf } from '../protocol.ts';
import type { Own, PlayerView, View } from '../protocol.ts';
import { radiusOf } from '../ring.ts';
import { BEHIND, EXPLORE, GUESS_AHEAD, TEAM_COLORS, isFlag, isNight, played, specOf, type Settings } from '../rules.ts';
import type { Input as Sent } from '../wire.ts';
import { Benchmark } from './benchmark.ts';
import { toldOf } from './broadcast.ts';
import { Brushes } from './brushes.ts';
import { Camera } from './camera.ts';
import { Cards } from './cards.ts';
import { Cover, cornerButtons } from './cover.ts';
import { Dark } from './dark.ts';
import { Events } from './events.ts';
import { Figures } from './figures.ts';
import { Flags } from './flags.ts';
import { Hands } from './hands.ts';
import { Loading } from './loading.ts';
import { MatchMap } from './map.ts';
import { optionsFor } from './options.ts';
import { Orders } from './orders.ts';
import { Overlay } from './overlay.ts';
import { Shots } from './shots.ts';
import { Teacher } from './teacher.ts';
import { Things } from './things.ts';
import { Turn } from './turn.ts';
import { Views } from './views.ts';
import { Visit } from './visit.ts';

/** In the open air by night. */
const NIGHT_AIR: Light = [0.07, 0.07, 0.07, 1];
/** What of PlayerView's `f` your own browser knows better. */
const MINE = CROUCHED | GROUNDED | CLIMBING | GUN_BITS | UNARMED | SLOSHING | LIT | GLARE | GUN_GLARE;

export class Play {
  readonly ctx: Context<Settings, Sent>;
  readonly say: Say;
  /** As they are played, and what follows from them: exploring has no sides, and `drops` is that guns can be put down. */
  readonly settings: Settings;
  readonly night: boolean;
  readonly exploring: boolean;
  readonly drops: boolean;
  readonly air: Light;
  /** The colour of whoever has this id. */
  readonly colour = (id: number) => colorOf(this.match.player(id));
  /** On your side, shown on the map and named wherever they are: your team, or in Explore everyone. */
  readonly mate = (p: PlayerView) => {
    const { mine } = this.match;
    return this.exploring || (!!mine && mine.team >= 0 && mine.team === p.team);
  };

  // What is known and felt.
  readonly match: Match<View, Own>;
  readonly ahead: Predictor;
  readonly between = new Between();
  readonly feel = new Feel();
  readonly rails = new Rails();
  readonly eyes: Eyes;
  readonly bodies: Bodies;

  // What it is drawn on, and what is over it.
  readonly canvas = newCanvas();
  readonly field: Field;
  readonly zones;
  readonly hud: Hud;
  readonly board: Board;
  readonly map: MatchMap;
  readonly input: Input;
  readonly cover: Cover;
  readonly cards: Cards;
  readonly orders: Orders;
  readonly struggle: Struggle;
  readonly benchmark: Benchmark;

  // What the match brings.
  readonly views: Views;
  readonly events: Events;
  readonly ears: Ears;
  readonly spray: Spray;
  readonly shots: Shots;
  readonly brushes = new Brushes(this);
  readonly countdown: Countdown;
  readonly teacher: Teacher;

  // Where it is seen from, and what is seen.
  readonly shoulder: Shoulder;
  readonly onlooker: Onlooker<PlayerView>;
  readonly spectator: Spectator;
  readonly camera: Camera;
  readonly dark: Dark;
  readonly names: NameTags<PlayerView>;
  readonly flags: Flags;
  readonly hands: Hands;
  readonly visit: Visit;
  readonly settling: Settling;

  private readonly box: Box;
  private readonly loader: Loading;
  private readonly bells: Bells;
  private readonly figures: Figures;
  private readonly things: Things;
  private readonly overlay: Overlay;
  private readonly turn: Turn;

  /** Throws if there is no WebGL. */
  constructor(ctx: Context<Settings, Sent>, say: Say) {
    const { signal, spectating, myId } = ctx;
    const settings = played(ctx.settings);
    this.ctx = ctx;
    this.say = say;
    this.settings = settings;
    this.night = isNight(settings);
    this.exploring = settings.mode === EXPLORE;
    this.drops = isFlag(settings.mode);
    this.air = this.night ? NIGHT_AIR : AIR;
    this.field = new Field(this.canvas, {
      name: 'paintball',
      lighting: lighting.get(),
      sides: TEAM_COLORS,
      daylight: daylightUrl,
      hands: HAND_BOXES,
    });
    this.match = new Match(myId, spectating, { ack: 0 }, { behind: BEHIND, guess: GUESS_AHEAD });
    this.ahead = new Predictor(settings.elytra === 1, this.drops, settings.melee === 1);
    this.eyes = new Eyes(this.field.cam, () => !!this.ahead.me);
    this.bodies = new Bodies(this, {
      reload: f => specOf(gunOf(f)).reload,
      mine: (f, going) => this.seenAs(f, going),
      inside: () => null,
    });
    this.zones = {
      ...touchZones('pb-touch'),
      melee:
        settings.melee === 1
          ? touchZone('pb-touch', 'melee', 'Swipe your paintbrush', 'Brush')
          : touchZone('pb-touch', 'melee', 'Slosh your bucket', 'Slosh'),
      ...(this.drops ? { drop: touchZone('pb-touch', 'drop', 'Drop your gun', 'Drop') } : {}),
    };
    this.onlooker = new Onlooker<PlayerView>(this);
    attachProbe(this, () => !this.onlooker.dead && !!this.ahead.me);
    this.box = new Box('pb-box', this.canvas, ctx);
    this.cards = new Cards(this);
    this.hud = new Hud(ctx.stage, signal, ctx.players, myId, {
      choose: g => this.cards.choose(g),
      use: i => (i === 'light' ? this.input.flick() : this.cards.use(i)),
      turn: by => this.onlooker.switchTo(by),
    });
    this.map = new MatchMap(this);
    const corner = cornerButtons(this);
    if (!spectating) ctx.stage.append(...Object.values(this.zones), corner.gear, corner.viewer, corner.chart);
    const cover = () => this.cover.update();
    this.input = new Input(this.canvas, this.zones, () => this.playing, cover, signal);
    // Touch uses the whole screen for the map. Leave it closed until they ask for it.
    if (device() === 'touch') this.input.prefs.map = false;
    this.input.night = this.night;
    this.canvas.onclick = () => {
      if (this.playing && !this.input.active) this.input.resume();
    };
    this.cover = new Cover(this, corner);
    this.struggle = new Struggle(this, 'pb-slow', { kept: lighting, resume: () => this.cover.resume(), cover });
    this.orders = new Orders(this);
    this.visit = new Visit(this);
    this.teacher = new Teacher(this);
    this.views = new Views(this);
    this.events = new Events(this);
    this.ears = new Ears(this, () => songOf(this.match.view.map).scale);
    this.countdown = new Countdown(this.ears);
    this.loader = new Loading(this);
    this.settling = new Settling(this.field, say);
    this.spray = new Spray(
      this.field,
      this.eyes.cam,
      () => this.match.world,
      (...sound) => this.ears.sound(...sound),
    );
    this.shots = new Shots(this);
    this.shoulder = new Shoulder(this);
    this.spectator = new Spectator(this, this.canvas, () => this.input.prefs, toldOf(this));
    this.camera = new Camera(this);
    this.dark = new Dark(this);
    this.benchmark = new Benchmark(this);
    this.bells = new Bells(this);
    this.flags = new Flags(this);
    this.figures = new Figures(this);
    this.things = new Things(this);
    this.hands = new Hands(this);
    this.names = new NameTags<PlayerView>(this, {
      mate: this.mate,
      hidden: () => false,
      veiled: () => false,
      known: (p, d) => this.dark.known(p, d),
    });
    this.overlay = new Overlay(this);
    this.turn = new Turn(this);
    ctx.options(optionsFor(this));
    this.board = new Board(this.hud.scores, signal);
    if (spectating) this.spectator.listen(() => this.board.turn());
    signal.addEventListener('abort', () => this.field.dispose());
    if (signal.aborted) this.field.dispose();
    // Spectators hear everyone.
    if (!spectating) hearVoices(this, f => !!(f & RESPAWNING));
  }

  /** There is a match to play, on a field that is up. */
  get playing() {
    const { match, benchmark } = this;
    return !match.spectating && document.body.dataset.phase === 'match' && !!match.land && !benchmark.on;
  }
  get loading() {
    return !this.match.land || this.settling.on;
  }
  /** You, as others see you but without the wait. */
  private seenAs(f: number, going: boolean) {
    const m = this.ahead.me!;
    return (
      (f & ~MINE) |
      (m.crouch ? CROUCHED : 0) |
      (m.ground || !going ? GROUNDED : 0) |
      (m.climb ? CLIMBING : 0) |
      gunBits(m.gun) |
      (m.down ? UNARMED : 0) |
      (swingOf(m) >= 0 ? SLOSHING : 0) |
      (this.night ? this.dark.mine : 0)
    );
  }

  view(v: View, o: Own) {
    this.loader.want(v.map);
    if (this.match.land) this.views.take(v, o);
    else this.loader.hold(v, o);
  }
  /** The field is ready to be shown, and `late` is what the match has said meanwhile. */
  show(w: World, late: [View, Own][]) {
    this.match.land = w;
    this.ears.arrive(w);
    this.bells.arrive(w);
    this.settling.begin();
    this.eyes.overlook(w);
    replay(late, ([v, o]) => this.views.take(v, o));
    this.cover.update();
  }
  /** The same match on a new connection. What was held for a field yet to come is no base for the whole view to come. */
  rejoined() {
    this.ahead.restart();
    this.loader.forget();
    this.shots.forget();
  }
  tick() {
    this.turn.tick();
  }

  frame(now: number, dt: number, part: number) {
    const { match, input, box, visit } = this;
    if (document.body.dataset.phase !== 'match' && input.locked) input.unlock();
    if (!match.spectating) this.cover.frame();
    if (!match.on) return;
    this.move(now, dt, part);
    const { width: w, height: h } = box;
    if (!w || !h) return;
    const shot = visit.shot ?? captureScene(match.view);
    if (shot) {
      visit.draw(shot, dt, w, h);
      if (!visit.shot) this.overlay.write(now, h, null);
    } else this.draw(now, dt, w, h);
    this.settling.frame(now, dt);
  }
  /** Moves everyone, and then the camera. */
  private move(now: number, dt: number, part: number) {
    const { match, between, ahead, rails, feel, input } = this;
    between.frame(dt, part);
    if (!match.spectating) this.struggle.frame();
    ahead.fade(dt);
    const { a, b, f } = match.shown(now);
    const past = lerp(a.time, b.time, f);
    if (rails.move(match.world.coaster, ahead.me?.ride, between.part, past, dt, input)) feel.climb.reset();
    this.bodies.move(now, dt);
    this.brushes.frame(dt);
    this.bells.frame();
    this.camera.frame(now, dt);
    this.benchmark.frame();
    this.ears.frame(dt, this.night);
  }
  private draw(now: number, dt: number, w: number, h: number) {
    const { field, eyes, ahead, input, match, benchmark, camera } = this;
    const { cam } = eyes;
    field.updateFrustum(w, h);
    if (this.night) this.dark.light();
    this.hands.draw(now, dt);
    const blur = blurOf(input.prefs) / 100;
    field.turnBlur.update(cam.yaw, cam.pitch, dt, ahead.me && input.active && !eyes.zoom ? blur : 0);
    this.drawThings(now, dt, blur);
    this.drawRing();
    probe.beginRender();
    const handsToo = !!ahead.me && !eyes.outside && !benchmark.on;
    const scoped = camera.sniping || camera.peering;
    field.render(this.settling.on ? 0 : dt, handsToo, w, h, this.rails.time, scoped);
    probe.endRender();
    if (!benchmark.on && match.on) this.overlay.draw(now, w, h);
  }
  private drawThings(now: number, dt: number, blur: number) {
    const { field, match } = this;
    const { things } = field;
    things.begin();
    field.streaks.begin();
    field.shades.begin();
    field.ghosts.begin();
    this.figures.draw(now);
    this.shots.draw(dt, blur);
    this.things.draw(now);
    this.spray.draw(match.world, dt, things.rig);
    this.flags.drawStanding(now);
    this.flags.drawCarried(now);
    things.light = this.air;
  }
  private drawRing() {
    const { ring, phase } = this.match.view;
    if (!ring || phase === 'over') {
      this.field.ring(null);
      return;
    }
    const left = this.match.ringLeft();
    this.field.ring({ x: ring.x, z: ring.z, r: radiusOf(ring, left), closing: left <= ring.s });
  }
}

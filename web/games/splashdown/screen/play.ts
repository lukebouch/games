// A match on screen: puts its parts together, and has them do their work in turn. Each does one thing, and reaches the
// others through here.
import { Between } from '../../../kit/net/between.ts';
import { Field } from '../../../engine/scene.ts';
import { Spray } from '../../../engine/spray.ts';
import { murky, type World } from '../../../engine/world.ts';
import { Bells } from '../../../engine/screen/bells.ts';
import { CLIMBING, CROUCHED, GROUNDED } from '../../../engine/match/states.ts';
import { Bodies, type Body } from '../../../engine/screen/bodies.ts';
import { Countdown } from '../../../engine/screen/countdown.ts';
import { Ears } from '../../../engine/screen/ears.ts';
import { Eyes } from '../../../engine/screen/eyes.ts';
import { Feel } from '../../../engine/screen/feel.ts';
import { AIR } from '../../../engine/screen/lights.ts';
import { Match } from '../../../engine/screen/match.ts';
import { NameTags } from '../../../engine/screen/name-tags.ts';
import { Onlooker } from '../../../engine/screen/onlooker.ts';
import type { Say } from '../../../engine/screen/open.ts';
import { blurOf } from '../../../engine/screen/options.ts';
import { Rails } from '../../../engine/screen/rails.ts';
import { Settling } from '../../../engine/screen/settling.ts';
import { Shoulder } from '../../../engine/screen/shoulder.ts';
import { Spectator } from '../../../engine/screen/spectator.ts';
import { Board, Box, attachProbe, newCanvas, touchZone, touchZones } from '../../../engine/screen/stage.ts';
import { Strike } from '../../../engine/screen/strike.ts';
import { Struggle } from '../../../engine/screen/struggle.ts';
import { hearVoices } from '../../../engine/screen/voices.ts';
import { LIGHTING, type Lighting } from '../../../engine/lighting.ts';
import * as probe from '../../../shared/client/probe.ts';
import { replay } from '../../../shared/client/replay.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Context } from '../../../kit/game.ts';
import { device } from '../../../kit/input/device.ts';
import { oneOf, preference } from '../../../kit/input/store.ts';
import { lerp } from '../../../kit/math.ts';
import { lob } from '../fight/guns.ts';
import { GUN_BITS, gunBits, gunOf, type PlayerView } from '../fight/messages.ts';
import {
  BEHIND,
  EYE,
  EYE_LOW,
  GUESS_AHEAD,
  ROCKET_BLAST,
  ROCKET_REACH,
  TEAM_COLORS,
  specOf,
} from '../fight/numbers.ts';
import { circleOf, isClosing } from '../fight/ring.ts';
import { NAMES } from '../gear.ts';
import type { Own, View } from '../protocol.ts';
import { ride } from '../ride.ts';
import type { Settings } from '../rules.ts';
import { MAJOR } from '../sound/music.ts';
import type { Input as Sent } from '../wardrobe/wish.ts';
import { Aloft } from './aloft.ts';
import { toldOf } from './broadcast.ts';
import { Camera } from './camera.ts';
import { Carrying } from './carrying.ts';
import { Cover, cornerButtons } from './cover.ts';
import { Events } from './events.ts';
import { Figures } from './figures.ts';
import { given } from './giving.ts';
import { HAND_BOXES } from './guns.ts';
import { Hands } from './hands.ts';
import { Hud } from './hud.ts';
import { Input } from './input.ts';
import { Loading } from './loading.ts';
import { colorOf } from './look.ts';
import { MatchMap } from './map.ts';
import { optionsFor } from './options.ts';
import { Overlay } from './overlay.ts';
import { Predictor } from './predict.ts';
import { LIGHT } from './saved.ts';
import { Shots } from './shots.ts';
import { Teacher } from './teacher.ts';
import { Things } from './things.ts';
import { Turn } from './turn.ts';
import { Views } from './views.ts';

const lighting = preference<Lighting>(LIGHT, 'Auto', oneOf(...LIGHTING));
/** What of PlayerView's `f` your own browser knows better. */
const MINE = CROUCHED | GROUNDED | CLIMBING | GUN_BITS;

export class Play {
  readonly ctx: Context<Settings, Sent>;
  readonly say: Say;
  /** Seconds that the match is played for. */
  readonly total: number;
  /** The colour of whoever has this id. */
  readonly colour = (id: number) => colorOf(this.match.player(id));
  /** On your side, shown on the map and named wherever they are. */
  readonly mate = (p: PlayerView) => {
    const { mine } = this.match;
    return !!mine && mine.team >= 0 && mine.team === p.team;
  };

  // What is known and felt.
  readonly match: Match<View, Own>;
  readonly ahead = new Predictor();
  readonly between = new Between();
  readonly feel = new Feel();
  readonly rails = new Rails();
  readonly eyes: Eyes;
  readonly bodies: Bodies;
  /** The island as it was built, before anything happened to it. */
  plain: World | null = null;
  /** Everything on the island that a level hasn't: the plane, the way down, the finds and all its parts. */
  readonly isle: ReturnType<typeof ride>;

  // What it is drawn on, and what is over it.
  readonly canvas = newCanvas();
  readonly field: Field;
  readonly zones = {
    ...touchZones('sd-touch'),
    drop: touchZone('sd-touch', 'drop', 'Take'),
    gadget: touchZone('sd-touch', 'gadget', 'Use'),
    ping: touchZone('sd-touch', 'ping', 'Ping a spot for your team', 'Ping'),
  };
  readonly hud: Hud;
  readonly board: Board;
  readonly map: MatchMap;
  readonly input: Input;
  readonly carrying: Carrying;
  readonly cover: Cover;
  readonly struggle: Struggle;

  // What the match brings.
  readonly views: Views;
  readonly events: Events;
  readonly ears: Ears;
  readonly spray: Spray;
  readonly shots: Shots;
  readonly countdown: Countdown;
  readonly teacher: Teacher;
  readonly strike: Strike;

  // Where it is seen from, and what is seen.
  readonly shoulder: Shoulder;
  readonly onlooker: Onlooker<PlayerView>;
  readonly spectator: Spectator;
  readonly camera: Camera;
  readonly aloft: Aloft;
  readonly names: NameTags<PlayerView>;
  readonly hands: Hands;
  readonly settling: Settling;

  private readonly box: Box;
  private readonly loader: Loading;
  private readonly bells: Bells;
  private readonly figures: Figures;
  private readonly things: Things;
  private readonly overlay: Overlay;
  private readonly turn: Turn;
  /** Where whatever the island draws of somebody goes. */
  private readonly placeOf = (id: number) =>
    id === this.match.myId && this.ahead.me ? this.eyes.feet : this.bodies.get(id);

  /** Throws if there is no WebGL. */
  constructor(ctx: Context<Settings, Sent>, say: Say) {
    const { signal, spectating, myId } = ctx;
    this.ctx = ctx;
    this.say = say;
    this.total = ctx.settings.minutes * 60;
    this.field = new Field(this.canvas, {
      name: 'splashdown',
      lighting: lighting.get(),
      sides: TEAM_COLORS,
      watery: true,
      hands: HAND_BOXES,
    });
    this.match = new Match(myId, spectating, { ack: 0 }, { behind: BEHIND, guess: GUESS_AHEAD });
    this.eyes = new Eyes(this.field.cam, () => !!this.ahead.me);
    this.bodies = new Bodies(this, {
      reload: f => specOf(gunOf(f)).reload,
      mine: (f, going) => this.seenAs(f, going),
      inside: id => this.isle.seat(id) ?? null,
    });
    this.onlooker = new Onlooker<PlayerView>(this);
    attachProbe(this, () => !this.onlooker.dead && !!this.ahead.me);
    this.box = new Box('sd-box', this.canvas, ctx);
    this.turn = new Turn(this);
    this.hud = new Hud(ctx.stage, signal, ctx.players, myId, by => {
      if (by) this.onlooker.switchTo(by);
      else this.turn.become();
    });
    const corner = cornerButtons(this);
    if (!spectating) ctx.stage.append(...Object.values(this.zones), ...Object.values(corner));
    const cover = () => this.cover.update();
    this.input = new Input(this.canvas, this.zones, () => this.playing, cover, signal);
    this.map = new MatchMap(this);
    this.zones.ping.hidden = true;
    this.zones.ping.addEventListener(
      'pointerdown',
      e => {
        e.preventDefault();
        this.input.ping();
      },
      { signal },
    );
    // There it hides what they play with, so it is never up before they ask for it.
    if (device() === 'touch') this.input.prefs.map = false;
    this.canvas.onclick = () => {
      if (this.playing && !this.input.active) this.input.resume();
    };
    this.cover = new Cover(this, corner);
    this.struggle = new Struggle(this, 'sd-slow', { kept: lighting, resume: () => this.cover.resume(), cover });
    this.carrying = new Carrying(this);
    ctx.options(optionsFor(this));
    this.teacher = new Teacher(this);
    this.views = new Views(this);
    this.events = new Events(this);
    this.ears = new Ears(this, () => MAJOR);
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
    this.strike = new Strike(this, { name: NAMES.rpg, reach: ROCKET_REACH, blast: ROCKET_BLAST, lob });
    this.isle = ride(given(this));
    this.hud.keep = this.isle.keepsake;
    this.aloft = new Aloft(this);
    this.input.viewing = () => this.aloft.turnView();
    this.shoulder = new Shoulder(this);
    this.spectator = new Spectator(this, this.canvas, () => this.input.prefs, toldOf(this));
    this.camera = new Camera(this);
    this.bells = new Bells(this);
    this.figures = new Figures(this);
    this.things = new Things(this);
    this.hands = new Hands(this);
    this.names = new NameTags<PlayerView>(this, {
      mate: this.mate,
      hidden: id => this.isle.hides(id),
      veiled: d => this.isVeiled(d),
      known: (_, d) => this.isClear(d),
    });
    this.overlay = new Overlay(this);
    this.board = new Board(this.hud.scores, signal);
    if (spectating) this.spectator.listen(() => this.board.turn());
    signal.addEventListener('abort', () => this.field.dispose());
    if (signal.aborted) this.field.dispose();
    // Spectators hear everyone.
    if (!spectating) hearVoices(this, () => false);
  }

  /** There is a match to play, on a field that is up. */
  get playing() {
    return !this.match.spectating && document.body.dataset.phase === 'match' && !!this.match.land;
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
      gunBits(m.gun)
    );
  }
  /** Something such as smoke hides them from here. */
  private isVeiled(d: Body) {
    const { cam } = this.eyes;
    return this.isle.veils(cam.x, cam.y, cam.z, d.x, d.y + 1.2, d.z);
  }
  /** Nobody is made out through deep water. */
  private isClear(d: Body) {
    const { cam } = this.eyes;
    const up = d.crouch > 0.5 ? EYE_LOW : EYE;
    return !murky(this.match.world, cam.x, cam.y, cam.z, d.x, d.y + up, d.z);
  }

  view(v: View, o: Own) {
    if (this.match.land) this.views.take(v, o);
    else this.loader.hold(v, o);
  }
  /** The field is ready to be shown, and `late` is what the match has said meanwhile. */
  show(w: World, late: [View, Own][]) {
    this.match.land = this.plain = w;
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
    const { match, input, box } = this;
    if (document.body.dataset.phase !== 'match' && input.locked) input.unlock();
    if (!match.spectating) this.cover.frame();
    if (!match.on) return;
    this.move(now, dt, part);
    const { width: w, height: h } = box;
    if (!w || !h) return;
    this.draw(now, dt, w, h);
    this.overlay.draw(now, w, h);
    this.settling.frame(now, dt);
  }
  /** Moves the island and everyone on it, and then the camera. */
  private move(now: number, dt: number, part: number) {
    const { match, between, ahead, rails, feel, input } = this;
    between.frame(dt, part);
    if (!match.spectating) this.struggle.frame();
    ahead.fade(dt);
    const { a, b, f } = match.shown(now);
    const past = lerp(a.time, b.time, f);
    if (rails.move(match.world.coaster, ahead.me?.ride, between.part, past, dt, input)) feel.climb.reset();
    this.isle.frame(dt, past / TICK, between.part);
    this.aloft.frame(dt);
    this.bodies.move(now, dt);
    this.bells.frame();
    this.camera.frame(now, dt);
    this.ears.frame(dt, false);
  }
  private draw(now: number, dt: number, w: number, h: number) {
    const { field, eyes, ahead, input, camera } = this;
    const { cam } = eyes;
    field.updateFrustum(w, h);
    this.hands.draw(now, dt);
    const blur = blurOf(input.prefs) / 100;
    field.turnBlur.update(cam.yaw, cam.pitch, dt, ahead.me && input.active && !eyes.zoom ? blur : 0);
    this.drawThings(now, dt, blur);
    this.drawRing();
    probe.beginRender();
    const handsToo = !!ahead.me && !eyes.outside;
    field.render(this.settling.on ? 0 : dt, handsToo, w, h, this.rails.time, camera.sniping);
    probe.endRender();
  }
  private drawThings(now: number, dt: number, blur: number) {
    const { field, match } = this;
    const { things } = field;
    things.begin();
    field.streaks.begin();
    field.shades.begin();
    field.ghosts.begin();
    this.figures.draw(now);
    this.shots.draw(now, dt, blur);
    this.isle.draw(now, AIR, this.placeOf);
    this.things.draw(now);
    this.spray.draw(match.world, dt, things.rig);
    things.light = AIR;
  }
  private drawRing() {
    const { ring, phase } = this.match.view;
    if (phase === 'over') {
      this.field.ring(null);
      return;
    }
    const left = this.match.ringLeft();
    this.field.ring({ ...circleOf(ring, left), closing: isClosing(ring, left) });
  }
}

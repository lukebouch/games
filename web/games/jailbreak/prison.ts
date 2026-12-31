// The game on screen. Fetched with three.js the first time it is opened, so nothing else may import it.
import { EYES, aim, guardShape } from './aim.ts';
import { Camera } from './camera.ts';
import { cards } from './cards.ts';
import { Cast } from './cast.ts';
import { compass } from './compass.ts';
import { controls, heading, hint, type Controls } from './controls.ts';
import { aimedAt } from './crosshair.ts';
import { happen, type Effects } from './events.ts';
import { Hud, Toast } from './hud.ts';
import { HOTBAR, ITEMS } from './items.ts';
import { Labels } from './labels.ts';
import { roomAt } from './level.ts';
import { Look } from './look.ts';
import { Menu } from './menu.ts';
import { IDLE } from './physics.ts';
import { predict } from './predict.ts';
import { NAMES, type Inmate, type Input, type Own, type Settings, type View } from './rules.ts';
import { World } from './scene.ts';
import * as sounds from './sounds.ts';
import { Spectate } from './spectate.ts';
import { effect, type Kit } from '../../shared/client/audio.ts';
import { TICK } from '../../shared/protocol.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { device } from '../../kit/input/device.ts';
import { stepping } from '../../kit/input/focus.ts';
import { onKey } from '../../kit/input/guard.ts';
import { clamp } from '../../kit/math.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el, show } from '../../kit/ui/dom.ts';

/** Radians a second the arrow keys and the right stick turn the view, across and up and down. */
const TURN = 2.6;
const TILT = 1.6;
/** Seconds the screen is red at the edges for, and between looks at whether the hotbar has changed. */
const FLASH = 0.4;
const HUD_EVERY = 0.08;

const seconds = () => performance.now() / 1000;

export function prison(ctx: Context<Settings, Input>): Screen<View, Own> {
  const field = el('div', 'ld-field');
  const canvas = el('canvas');
  const over = el('div', 'ld-over');
  const red = el('div', 'ld-red');
  field.append(canvas, over, red);
  ctx.stage.append(field);
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-label', 'A prison');
  let world: World;
  try {
    world = new World(canvas);
  } catch (e) {
    field.remove();
    throw e;
  }
  ctx.signal.addEventListener('abort', () => world.dispose());
  return new Prison(ctx, world, { field, canvas, over, red });
}

/** What the prison is drawn on: words float in `over`, and `red` turns red when you are hurt. */
type Layers = { field: HTMLElement; canvas: HTMLCanvasElement; over: HTMLElement; red: HTMLElement };

class Prison implements Screen<View, Own> {
  private ctx: Context<Settings, Input>;
  private world: World;
  private layers: Layers;

  /** The last view, what came with it for you alone, and when they came. */
  private seen: View | null = null;
  private own: Own | null = null;
  private seenAt = 0;
  private ahead;
  /** The best keycard you had when the doors were last opened. */
  private level = -1;

  private input;
  private look: Look;
  private hud: Hud;
  private compass;
  private menu: Menu;
  private toast: Toast;
  private knockedOut = el('div', 'ld-dead', 'You were knocked out! Waking up in the hall…');
  private showCards;
  private cast: Cast;
  private labels: Labels;
  private camera: Camera;
  private watched = new Spectate();
  private effects: Effects;

  /** The view has been turned the way you woke up facing. */
  private faced = false;
  private wasHit = false;
  /** What was held to open or close a menu does nothing until it is let go. */
  private spent = false;
  private steps = stepping();
  private flash = 0;
  private hudAt = 0;

  constructor(ctx: Context<Settings, Input>, world: World, layers: Layers) {
    const { stage, signal, myId, spectating } = ctx;
    this.ctx = ctx;
    this.world = world;
    this.layers = layers;
    this.ahead = predict(myId);
    this.camera = new Camera(world);
    this.input = controls(ctx, layers.field);
    this.look = new Look({
      field: layers.field,
      canvas: layers.canvas,
      signal,
      spectating,
      playing: () => this.playing,
      busy: () => !!this.menu.open,
    });
    this.hud = new Hud(stage, signal);
    this.compass = compass(stage, signal);
    this.compass.show(null);
    this.menu = new Menu({
      stage,
      signal,
      pay: ctx.settings.pay,
      carried: () => this.own && { money: this.own.money, inv: this.own.inv, armor: this.ahead.find(myId)?.armor ?? 0 },
      position: () => {
        const me = this.me;
        return me && { x: me.x, y: me.y, level: me.level, yaw: this.look.yaw };
      },
      turned: () => this.menuTurned(),
      closed: () => this.look.take(),
    });
    this.toast = new Toast(stage);
    stage.append(this.knockedOut);
    this.knockedOut.hidden = true;
    this.listen();

    const nameOf = (id: number) => this.nameOf(id);
    const play: Effects['play'] = (sound, x) => this.play(sound, x);
    this.showCards = cards(ctx, nameOf);
    this.labels = new Labels(layers.over, world);
    this.cast = new Cast(world, this.labels, {
      nameOf,
      helmetOff: at => {
        play(sounds.slam(false), at.x);
        this.labels.float('His helmet came off!', at, { color: '#ffd75a', big: true, up: 3.6 });
      },
    });
    const { cast, labels, toast } = this;
    this.effects = { me: myId, spectating, cast, labels, toast, nameOf, play, flash: () => (this.flash = FLASH) };
  }
  private listen() {
    const { menu, hud, look, camera } = this;
    const { signal } = this.ctx;
    /** Keys that only do anything while you play. */
    const whilePlaying = (act: () => false | void) => () => (this.playing ? act() : false);
    const digits = Array.from({ length: HOTBAR }, (_, to) => [
      `Digit${to + 1}`,
      whilePlaying(() => {
        if (!menu.send(to)) hud.pick(to);
      }),
    ]);
    onKey(
      signal,
      {
        ...Object.fromEntries(digits),
        KeyE: whilePlaying(() => {
          menu.toggleBag();
          look.take();
        }),
        Escape: () => {
          if (!menu.open) return false;
          menu.close();
        },
        KeyM: whilePlaying(() => {
          menu.toggleMap();
          look.take();
        }),
        KeyV: whilePlaying(() => {
          if (menu.open) return false;
          camera.swap();
        }),
      },
      { buttons: true },
    );
    const turnWheel = (e: WheelEvent) => {
      if (!menu.open) hud.pick(hud.slot + Math.sign(e.deltaY));
    };
    this.layers.field.addEventListener('wheel', turnWheel, { signal, passive: true });
  }

  private get playing() {
    return !this.ctx.spectating && this.seen?.phase === 'play';
  }
  private get me() {
    return this.ahead.find(this.ctx.myId);
  }
  private nameOf(id: number) {
    if (isRobot(id)) return robotName(NAMES, id);
    return this.ctx.players().find(p => p.id === id)?.name ?? 'Someone';
  }
  private play(sound: (k: Kit) => void, x?: number) {
    if (!this.seen) return;
    const pan = x === undefined ? 0 : clamp((x - this.world.cam.position.x) / 12, -1, 1);
    effect(sound, this.seen.clock + seconds() - this.seenAt, pan);
  }

  // ---- what the server says ----
  view(v: View, own: Own) {
    const { ctx, world } = this;
    const was = this.seen;
    this.seen = v;
    this.own = own;
    this.seenAt = seconds();
    this.ahead.snap(v.players, v.time, own.ack, v.phase === 'play');
    world.setFarm(v.crops, v.ores);
    const me = v.players.find(p => p.id === ctx.myId);
    const level = me?.level ?? 0;
    if (level !== this.level) {
      this.level = level;
      world.setLevel(level);
    }
    for (const e of v.events) happen(e, this.effects);
    if (!ctx.spectating && was?.phase === 'ready' && v.phase === 'play')
      this.toast.say('Farm wheat with your hoe, then sell it to the Trader in the hall.', { seconds: 5 });
    ctx.clock(v.phase === 'play' && me ? `$${own.money} · ${roomAt(me)}` : '');
    if (ctx.spectating) this.watched.view(v, this.seenAt, ctx, id => this.nameOf(id));
    ctx.marks(new Map(v.players.map(s => [s.id, { out: s.dead, note: '' }])));
    this.showCards(v);
    show(this.knockedOut, !!me?.dead);
    if (v.phase !== 'play') this.look.free();
    if (this.menu.open && v.phase !== 'play') this.menu.close();
    else this.showMenu();
  }
  private showMenu() {
    this.menu.show();
    this.input.show(this.playing && !this.menu.open);
  }
  private menuTurned() {
    this.spent = true;
    this.look.liftFinger();
    if (this.menu.open) this.look.free();
    this.input.show(this.playing && !this.menu.open);
  }
  /** Back on a new connection, where the server counts our controls from 1 again: those it never used are forgotten. */
  rejoined() {
    this.ahead.keys.restart();
  }

  // ---- every tick: controls ----
  tick() {
    const { menu, look, ahead } = this;
    const use = this.input.read();
    const step = this.steps(menu.open ? use.menuWay.dx : 0, menu.open ? use.menuWay.dy : 0, seconds());
    if (this.seen?.phase !== 'play') return;
    if (this.ctx.spectating) {
      ahead.run(ahead.send(IDLE, false)); // the server never answers a spectator
      return;
    }
    this.useMenu(use, !!step);
    this.faceAsWoken();
    const { way, turn, hit, alt, jump } = use;
    if (!menu.open) look.turn(turn.x * TURN * TICK, turn.y * TILT * TICK);
    if (hit.on && !this.wasHit) this.openShop();
    this.wasHit = hit.on;
    if (!hit.on && !alt.on && !jump.on) this.spent = false;
    const free = !menu.open;
    const act = free && !this.spent;
    const sent = ahead.send({
      ...heading(free ? way.x : 0, free ? way.y : 0, look),
      hit: act && hit.on,
      alt: act && alt.on,
      jump: act && jump.on,
      look: look.yaw,
      pitch: look.pitch,
      slot: this.hud.slot,
      deal: menu.takeDeal(),
    });
    this.ctx.send(sent);
    for (const h of ahead.run(sent)) {
      if (h.e === 'swing' && h.id === this.ctx.myId) this.play(sounds.swing(!!this.me?.armed));
    }
  }
  /** Opens, closes and goes round the menus, and picks from the hotbar. `step` is a push of the stick. */
  private useMenu(use: ReturnType<Controls['read']>, step: boolean) {
    const { menu, hud } = this;
    if (menu.open && device() === 'pad') {
      menu.steer(use.menuWay, step, use.choose.hit);
      if (menu.open && use.close.hit) menu.close();
    }
    if (use.bag.hit) menu.toggleBag();
    else if (use.map.hit) menu.toggleMap();
    if (!menu.open) hud.pick(hud.slot + +use.next.hit - +use.prev.hit);
  }
  private faceAsWoken() {
    if (this.faced || !this.me) return;
    this.look.yaw = this.me.face;
    this.faced = true;
  }
  /** A click on a shopkeeper opens their shop. */
  private openShop() {
    const { me, menu } = this;
    if (menu.open || this.spent || !me) return;
    const target = this.target(me);
    if (target?.kind === 'npc') menu.openShop(target.i);
  }
  /** What the crosshair is on, worked out here too so it can be named. */
  private target(me: Inmate) {
    const { seen, look } = this;
    if (!seen) return null;
    return aim(
      { x: me.x, y: me.y, h: EYES + me.z, yaw: look.yaw, pitch: look.pitch },
      { ores: seen.ores.map(o => !!o), guards: seen.guards.map(guardShape), level: me.level },
    );
  }

  // ---- every frame: drawing ----
  frame(now: number, dt: number) {
    const { seen, layers, ctx, me } = this;
    if (!seen) return;
    this.ahead.off.fade(dt);
    this.toast.tick();
    this.drawEveryone(seen, dt);
    this.labels.drift(dt);
    if (ctx.spectating) this.camera.watch(this.cast, this.watched.focus);
    else this.camera.follow(me, this.cast, this.look);
    this.flash = Math.max(0, this.flash - dt);
    layers.red.style.opacity = String(this.flash * 1.6);
    this.look.showHint();
    if (now - this.hudAt > HUD_EVERY) {
      this.hudAt = now;
      this.drawHud(seen);
    }
    this.world.render(dt, layers.field.clientWidth, layers.field.clientHeight);
  }
  private drawEveryone(seen: View, dt: number) {
    const { cast, ahead, ctx, camera } = this;
    const yourself = ctx.spectating || camera.behind;
    cast.begin();
    for (const s of ahead.bodies) cast.inmateAt(s, ahead.off.get(s.id), s.id !== ctx.myId || yourself, dt);
    for (const g of seen.guards) cast.guardAt(g, dt);
    for (const c of seen.cops) cast.copAt(c, dt);
    cast.end(this.me);
  }
  private drawHud(seen: View) {
    const { me, own, hud } = this;
    if (!this.playing || !me || !own) {
      this.compass.show(null);
      hud.hide();
      if (!this.ctx.spectating) this.ctx.hint('');
      return;
    }
    const held = own.inv[hud.slot];
    const target = this.menu.open ? null : this.target(me);
    const aimed = target && aimedAt(target, held ? ITEMS[held[0]].id : null, seen, own);
    this.compass.show(me.dead || aimed ? null : this.menu.pointer());
    hud.show(me, own, aimed, seconds());
    this.ctx.hint((device() === 'touch' && this.toast.words) || hint(!!this.menu.open));
  }
}
